// Content fidelity: omissions and additions of dose-bearing tokens, qualifiers, repeat/maximum statements, headings, hierarchy, tables, figures.
import { norm, words, numericTokens, diffMultiset, finding } from '../text.mjs'

// Words that change clinical meaning when dropped. Agency-configurable (providerLevels/populations); these are neutral defaults.
export const DEFAULT_QUALIFIERS = ['if', 'unless', 'only', 'except', 'not', 'do not', 'never', 'must', 'until', 'before', 'after', 'maximum', 'max', 'repeat', 'every', 'once', 'twice', 'each', 'total', 'per']
export const DEFAULT_ROUTES = ['iv', 'io', 'im', 'in', 'po', 'sq', 'sl', 'et', 'ett', 'neb', 'nebulized', 'inhaled']
export const DEFAULT_POPULATIONS = ['adult', 'adults', 'pediatric', 'pediatrics', 'peds', 'child', 'children', 'infant', 'neonate', 'newborn', 'geriatric']

const sentences = (t) => String(t ?? '').split(/(?<=[.;:!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean)

// Numbers present in the source but absent from the record (omission) and the reverse (unsupported addition).
export function checkNumbers(sourceText, candidateText) {
  const src = numericTokens(sourceText), cand = numericTokens(candidateText)
  const missing = diffMultiset(src, cand), added = diffMultiset(cand, src)
  const f = []
  if (missing.length) f.push(finding('NUMBER_OMITTED', 'blocker', `Dose-bearing value(s) in the source are missing from the record: ${[...new Set(missing)].slice(0, 12).join(', ')}.`, { values: missing }))
  if (added.length) f.push(finding('NUMBER_UNSUPPORTED', 'blocker', `Value(s) in the record are not in the source: ${[...new Set(added)].slice(0, 12).join(', ')}.`, { values: added }))
  return f
}

// Chemical / measurement terms whose subscript digit is part of the word (ETCO2, SpO2, FiO2, H2O). When the extraction separates the subscript
// from its word the record reads "ETCO" and a stray "2" appears elsewhere; a token present in the source and missing from the record is surfaced.
const SCRIPT_TOKEN = /(?<![A-Za-z0-9])[A-Za-z]*[A-Z][A-Za-z]{0,4}[2-9](?![A-Za-z0-9])/g
export function checkScriptTokens(sourceText, candidateText) {
  const toks = (t) => (String(t ?? '').match(SCRIPT_TOKEN) ?? []).filter((x) => /^(?:[A-Za-z]*(?:CO|O|H|N|HCO|SpO|SaO|PaO|FiO|PaCO|ETCO|PCO|PO))[2-9]$/.test(x))
  const missing = diffMultiset(toks(sourceText), toks(candidateText))
  return missing.length ? [finding('SCRIPT_TOKEN_MISSING', 'blocker', `Term(s) printed with a subscript are missing from the record: ${[...new Set(missing)].join(', ')} (the subscript may have been separated from its word).`, { values: missing })] : []
}

// A word split by the extraction ("H andle", "B alance"): the source prints it as one word, the record carries a 1-2 letter fragment followed by
// the rest. Counted against the source so a legitimately printed pair ("A patient", "R wave") is not flagged.
export function checkSplitWords(sourceText, candidateText) {
  const tok = (t) => String(t ?? '').split(/[^A-Za-z]+/).filter(Boolean)
  const src = tok(sourceText), cand = tok(candidateText)
  const srcWords = new Set(src.map((w) => w.toLowerCase()))
  const srcPairs = new Set(src.slice(1).map((w, i) => `${src[i]} ${w}`.toLowerCase()))
  const bad = []
  for (let i = 0; i + 1 < cand.length; i++) {
    const a = cand[i], b = cand[i + 1]
    if (a.length > 2 || b.length < 3 || !/^[A-Z]/.test(a)) continue
    const joined = (a + b).toLowerCase()
    if (srcWords.has(joined) && !srcPairs.has(`${a} ${b}`.toLowerCase())) bad.push(`${a} ${b}`)
  }
  return bad.length ? [finding('WORD_SPLIT', 'blocker', `Word(s) printed as one word are split in the record: ${[...new Set(bad)].slice(0, 10).join(', ')}.`, { values: bad })] : []
}

// Bidirectional word coverage. Omission: a word the source prints that the record lacks (silent loss). Addition: a word the record carries that the
// source does not print (an unsupported insertion). Counted as multisets of alphabetic words of 2+ letters, so repeated words are not hidden by one
// occurrence and nothing depends on word order (order is checked by the sentence- and hierarchy-level checks). Reported with the words themselves.
export function checkCoverage(sourceText, candidateText) {
  const toks = (t) => String(t ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z]+/).filter((w) => w.length >= 2)
  const missing = diffMultiset(toks(sourceText), toks(candidateText)), added = diffMultiset(toks(candidateText), toks(sourceText))
  const f = []
  // If both texts hold exactly the same letters, the difference is only how the letters are grouped into words (character spacing in the source,
  // a word split by a font change): nothing was lost or added, so it is surfaced for a human look instead of blocking.
  const letters = (t) => [...String(t ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z]/g, '')].sort().join('')
  if ((missing.length || added.length) && letters(sourceText) === letters(candidateText)) {
    return [finding('WORD_SPACING', 'review', `The same letters appear in the source and the record but are grouped into words differently (source: ${[...new Set(missing)].slice(0, 8).join(', ')}; record: ${[...new Set(added)].slice(0, 8).join(', ')}). No letter was lost or added.`, { missing, added })]
  }
  if (missing.length) f.push(finding('WORDS_OMITTED', 'blocker', `Word(s) printed in the source are missing from the record: ${[...new Set(missing)].slice(0, 15).join(', ')}${missing.length > 15 ? ', ...' : ''} (${missing.length} in all).`, { values: missing }))
  if (added.length) f.push(finding('WORDS_ADDED', 'blocker', `Word(s) in the record are not printed in the source: ${[...new Set(added)].slice(0, 15).join(', ')}${added.length > 15 ? ', ...' : ''} (${added.length} in all).`, { values: added }))
  return f
}

// Qualifier / route / population words. Counting, not presence: a route or population word that appears four times in the source and
// three times in the record has lost one occurrence even though the word still "exists" somewhere in the record.
export function checkQualifiers(sourceText, candidateText, { qualifiers = DEFAULT_QUALIFIERS, routes = DEFAULT_ROUTES, populations = DEFAULT_POPULATIONS } = {}) {
  const f = []
  const count = (text, q) => {
    const t = ' ' + norm(text).replace(/[/]+/g, ' ').replace(/[^a-z0-9%<>=\u2264\u2265 -]+/g, ' ').replace(/\s+/g, ' ') + ' '
    let n = 0, i = 0
    while ((i = t.indexOf(' ' + q + ' ', i)) !== -1) { n++; i += q.length + 1 }
    return n
  }
  const groups = [['QUALIFIER_MISSING', 'review', qualifiers], ['ROUTE_MISSING', 'blocker', routes], ['POPULATION_MISSING', 'blocker', populations]]
  for (const [code, severity, list] of groups) {
    for (const q of list) {
      const s = count(sourceText, q), c = count(candidateText, q)
      if (c < s) f.push(finding(code, severity, `"${q}" occurs ${s} time(s) in the source but ${c} in the record.`, { word: q, source: s, record: c }))
    }
  }
  return f
}

// Repeat-dose and maximum-dose statements are the most commonly dropped dose content.
export function checkRepeatAndMaximum(sourceText, candidateText) {
  const f = []
  const cand = norm(candidateText)
  for (const sent of sentences(sourceText)) {
    const s = norm(sent)
    const hasRepeat = /\brepeat\b|\bevery \d|\bq\d+/.test(s), hasMax = /\bmax(imum)?\b|\bno more than\b|\btotal dose\b/.test(s)
    if (!hasRepeat && !hasMax) continue
    const nums = numericTokens(sent)
    const candTokens = numericTokens(candidateText)
    const kept = nums.length ? nums.every((n) => candTokens.includes(n) || candTokens.includes(n.split(' ')[0])) : true
    const word = hasMax ? /max|no more than|total/ : /repeat|every|q\d/
    if (!word.test(cand) || !kept) f.push(finding(hasMax ? 'MAXIMUM_DOSE_MISSING' : 'REPEAT_DOSE_MISSING', 'blocker', `Source states a ${hasMax ? 'maximum' : 'repeat'} ("${sent.slice(0, 100)}") that the record does not carry intact.`, { sentence: sent }))
  }
  return dedupe(f)
}

// Headings: every source heading must be a recognized section in the record, or the unrecognized heading is surfaced (never dropped).
export function checkHeadings(sourceHeadings, recordHeadings, { recognized = [] } = {}) {
  const have = new Set(recordHeadings.map(norm))
  const known = new Set(recognized.map(norm))
  const f = []
  for (const h of sourceHeadings) {
    const n = norm(h)
    if (have.has(n)) continue
    f.push(finding(known.has(n) ? 'HEADING_MISSING' : 'HEADING_UNRECOGNIZED', known.has(n) ? 'blocker' : 'review', known.has(n) ? `Recognized source heading "${h}" is missing from the record.` : `Source heading "${h}" is not recognized and not in the record; content under it may have been merged or lost.`, { heading: h }))
  }
  return f
}

// Hierarchy: ordered list of nesting depths of the source's list items vs the record's.
export function checkHierarchy(sourceDepths, recordDepths) {
  if (sourceDepths.length !== recordDepths.length) return [finding('HIERARCHY_COUNT', 'blocker', `Source has ${sourceDepths.length} list items, record has ${recordDepths.length}.`)]
  const bad = sourceDepths.map((d, i) => (d === recordDepths[i] ? null : i)).filter((i) => i !== null)
  return bad.length ? [finding('HIERARCHY_DEPTH', 'review', `Nesting depth differs at item(s) ${bad.slice(0, 10).map((i) => i + 1).join(', ')} (a sub-item may have been promoted or demoted).`, { items: bad })] : []
}

// Tables: same shape and the same cell text, row by row. A shifted cell is a blocker (misinterpreted table).
export function checkTable(sourceRows, recordRows) {
  const f = []
  if (sourceRows.length !== recordRows.length) f.push(finding('TABLE_ROWS', 'blocker', `Table has ${sourceRows.length} source rows but ${recordRows.length} in the record.`))
  const n = Math.min(sourceRows.length, recordRows.length)
  for (let r = 0; r < n; r++) {
    if (sourceRows[r].length !== recordRows[r].length) { f.push(finding('TABLE_COLUMNS', 'blocker', `Row ${r + 1} has ${sourceRows[r].length} source cells but ${recordRows[r].length} in the record.`)); continue }
    sourceRows[r].forEach((cell, c) => { if (norm(cell) !== norm(recordRows[r][c])) f.push(finding('TABLE_CELL', 'blocker', `Cell (${r + 1},${c + 1}) differs: source "${String(cell).slice(0, 40)}", record "${String(recordRows[r][c]).slice(0, 40)}".`)) })
  }
  return f
}

// Figures: every source figure on a page must be present (as an image or an explicit, disclosed omission).
export function checkFigures(sourceFigures, recordFigures) {
  const f = []
  const have = new Map()
  for (const r of recordFigures) have.set(r.page, (have.get(r.page) ?? 0) + (r.disclosedOmission ? 0 : 1))
  const need = new Map()
  for (const s of sourceFigures) need.set(s.page, (need.get(s.page) ?? 0) + 1)
  for (const [page, n] of need) if ((have.get(page) ?? 0) < n) f.push(finding('FIGURE_LOST', 'blocker', `Source page ${page} has ${n} figure(s); the record carries ${have.get(page) ?? 0}.`, { page }))
  return f
}

// Provider-level and population attribution: the ordered mapping heading -> items must match.
export function checkAttribution(sourceSections, recordSections, { kind = 'PROVIDER' } = {}) {
  const f = []
  // the same heading may occur more than once (for example a heading repeated in each column or page); its items are pooled
  const rec = new Map()
  for (const s of recordSections) rec.set(norm(s.heading), [...(rec.get(norm(s.heading)) ?? []), ...s.items.map(norm)])
  for (const s of sourceSections) {
    const items = rec.get(norm(s.heading))
    if (!items) { f.push(finding(`${kind}_SECTION_MISSING`, 'blocker', `Section "${s.heading}" is missing from the record.`)); continue }
    for (const it of s.items) {
      if (items.includes(norm(it))) continue
      const elsewhere = [...rec.entries()].find(([h, arr]) => h !== norm(s.heading) && arr.includes(norm(it)))
      f.push(finding(elsewhere ? `${kind}_ATTRIBUTION` : `${kind}_ITEM_MISSING`, 'blocker', elsewhere
        ? `Item "${it.slice(0, 60)}" is under "${s.heading}" in the source but under "${elsewhere[0]}" in the record.`
        : `Item "${it.slice(0, 60)}" under "${s.heading}" is missing from the record.`))
    }
  }
  return f
}

function dedupe(list) {
  const seen = new Set()
  return list.filter((x) => { const k = x.code + '|' + (x.word ?? x.sentence ?? x.message); if (seen.has(k)) return false; seen.add(k); return true })
}
