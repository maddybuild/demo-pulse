// PULSE record verification. Compares an extracted/authored RECORD against SOURCE facts and reports every way the record could
// differ from the authoritative source in a clinically meaningful way. Findings are never auto-resolved: the verdict is
// PASS (no findings), REVIEW (only review-level findings) or BLOCKED (any blocker). Unsupported content fails safe.
import { checkOperators } from './checks/operators.mjs'
import { checkNumbers, checkScriptTokens, checkSplitWords, checkCoverage, checkQualifiers, checkRepeatAndMaximum, checkHeadings, checkHierarchy, checkTable, checkFigures, checkAttribution } from './checks/content.mjs'
import { detectConflicts } from './checks/conflicts.mjs'
import { assessCalculators } from './checks/calculator.mjs'

// Lines of one printed sentence are wrapped by the page; a new bullet, a heading or a line after sentence-ending punctuation starts a new sentence.
// In a table or multi-column layout the extraction lists the cells of one row side by side before the next row, so a wrapped cell's second line is
// not adjacent to its first. Where lines carry geometry (x0, top), a line that sits directly below an open line of the same column (same left
// edge, within about one line height) continues that line instead of being appended to whatever line happened to precede it.
export function joinWrapped(lines) {
  const chains = [] // { x0, top, text }
  const ends = (t) => /[.;:!?)]\s*$/.test(t.trimEnd().slice(-2))
  lines.forEach((l, i) => {
    const t = String(l.text ?? '')
    const newSentence = l.bullet || l.heading || /^[•▪○●\-–]\s/.test(t)
    const geo = Number.isFinite(l.x0) && Number.isFinite(l.top)
    let host = null
    const gap = (c) => l.top - c.top
    if (!newSentence && chains.length) {
      const last = chains[chains.length - 1]
      if (!geo || !last.geo) { if (!ends(last.text)) host = last }
      else {
        // same column, directly below (the next row's cells may have been listed in between)
        for (let k = chains.length - 1; k >= 0 && k >= chains.length - 12 && !host; k--) {
          const c = chains[k]
          if (c.geo && Math.abs(c.x0 - l.x0) <= 3 && gap(c) > 4 && gap(c) < 18 && !ends(c.text)) host = c
        }
        // hanging indent of a wrapped paragraph line, immediately after its first line
        if (!host && !ends(last.text) && Math.abs(last.x0 - l.x0) <= 40 && gap(last) > 4 && gap(last) < 22) host = last
      }
    }
    if (host) { host.text += ' ' + t; if (geo) host.top = l.top }
    else chains.push({ text: t, x0: l.x0, top: l.top, geo })
  })
  return chains.map((c) => c.text).join('\n')
}

export * from './text.mjs'
export * from './checks/operators.mjs'
export * from './checks/content.mjs'
export * from './checks/conflicts.mjs'
export * from './checks/calculator.mjs'

/**
 * source: { lines:[{text,page,underlined?}], headings?:[], depths?:[], tables?:[{rows}], figures?:[{page}], sections?:[{heading,items}], populations?:[{heading,items}], facts?:[...] }
 * record: { text, headings?:[], depths?:[], tables?:[{rows}], figures?:[{page,disclosedOmission?}], sections?:[...], populations?:[...], calculator?:[drug...] }
 * options: { underlineMeansOrEqual, recognizedHeadings, qualifiers, routes, populations }
 */
export function verifyRecord(source, record, options = {}) {
  // Agency markup that is not printed content (for example internal placeholders such as "[symbol:p12-1]") is removed from the record text only.
  const ignore = (options.ignorePatterns ?? []).map((p) => (p instanceof RegExp ? p : new RegExp(p, 'g')))
  const stripped = ignore.reduce((t, re) => t.replace(re, ' '), String(record.text ?? ''))
  record = { ...record, text: stripped }
  const sourceText = joinWrapped(source.lines ?? [])
  const f = []
  f.push(...checkOperators(source.lines ?? [], record.text, options))
  f.push(...checkNumbers(sourceText, record.text))
  f.push(...checkScriptTokens(sourceText, record.text))
  f.push(...checkSplitWords(sourceText, record.text))
  if (options.coverage !== false) f.push(...checkCoverage(sourceText, record.text))
  f.push(...checkRepeatAndMaximum(sourceText, record.text))
  f.push(...checkQualifiers(sourceText, record.text, options))
  if (source.headings) f.push(...checkHeadings(source.headings, record.headings ?? [], { recognized: options.recognizedHeadings }))
  if (source.depths) f.push(...checkHierarchy(source.depths, record.depths ?? []))
  ;(source.tables ?? []).forEach((t, i) => f.push(...checkTable(t.rows, record.tables?.[i]?.rows ?? [])))
  if (source.figures) f.push(...checkFigures(source.figures, record.figures ?? []))
  if (source.sections) f.push(...checkAttribution(source.sections, record.sections ?? [], { kind: 'PROVIDER' }))
  if (source.populations) f.push(...checkAttribution(source.populations, record.populations ?? [], { kind: 'POPULATION' }))
  if (source.facts) f.push(...detectConflicts(source.facts))
  let calculators = null
  if (record.calculator) {
    calculators = assessCalculators(record.calculator, () => sourceText)
    for (const r of calculators.rows) f.push(...r.findings)
  }
  const verdict = f.some((x) => x.severity === 'blocker') ? 'BLOCKED' : f.length ? 'REVIEW' : 'PASS'
  return { verdict, findings: f, counts: f.reduce((m, x) => ({ ...m, [x.code]: (m[x.code] ?? 0) + 1 }), {}), calculators }
}
