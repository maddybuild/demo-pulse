// Comparison operators. The failure this prevents: a source prints an UNDERLINED ">" or "<" (meaning "greater/less than or equal to")
// and extraction keeps a plain ">" (the underline is lost), or the reverse: a plain operator is silently strengthened to "or equal to".
// Source lines carry `underlined: [{start,end}]` character ranges from the PDF drawing layer; the verifier does NOT guess intent.
// A mismatch is a finding for human review; the sign convention itself ("underline means or-equal") is an agency setting.
import { norm, finding } from '../text.mjs'

const OP = /(≥|≤|>=|<=|>|<|greater than or equal to|less than or equal to|or greater|or less|or more|or above|or below|at least|no more than)\s*(\d+(?:\.\d+)?)/gi
// number-first phrasing: "94% or above", "90 mmHg or less"
const OP_AFTER = /(\d+(?:\.\d+)?)\s*(?:%|mmhg|mg|mcg|ml|kg|lbs?|bpm|minutes?|mins?|years?|yrs?)?\s*(or greater|or more|or above|or less|or below)/gi
const kind = (tok) => {
  const t = tok.toLowerCase()
  if (['≥', '>=', 'greater than or equal to', 'or greater', 'or more', 'or above', 'at least'].includes(t)) return 'ge'
  if (['≤', '<=', 'less than or equal to', 'or less', 'or below', 'no more than'].includes(t)) return 'le'
  return t === '>' ? 'gt' : 'lt'
}

// An underline counts as an OPERATOR underline only when it is isolated: the characters either side of the operator (ignoring
// spaces) are not underlined too. A whole phrase underlined (a flowchart box label, a ruled heading) says nothing about "or equal to".
export function isolatedUnderline(text, ranges, opStart, opEnd) {
  const inRange = (i) => ranges.some((r) => i >= r.start && i < r.end)
  if (!(inRange(opStart) && inRange(opEnd - 1))) return false
  let a = opStart - 1; while (a >= 0 && text[a] === ' ') a--
  let b = opEnd; while (b < text.length && text[b] === ' ') b++
  return !(a >= 0 && inRange(a)) && !(b < text.length && inRange(b))
}

// source: [{ text, underlined?: [{start,end}] }]  — operators in source text, each tagged underlined or plain.
export function sourceOperators(lines) {
  const out = []
  for (const line of lines) {
    const text = String(line.text ?? '')
    for (const m of text.matchAll(OP)) {
      const opStart = m.index
      const opEnd = m.index + m[1].length
      const underlined = isolatedUnderline(text, line.underlined ?? [], opStart, opEnd)
      out.push({ kind: kind(m[1]), number: m[2], underlined, text: m[0], page: line.page })
    }
    for (const m of text.matchAll(OP_AFTER)) out.push({ kind: kind(m[2]), number: m[1], underlined: false, text: m[0], page: line.page })
  }
  return out
}
export function candidateOperators(text) {
  const t = String(text ?? '')
  return [...[...t.matchAll(OP)].map((m) => ({ kind: kind(m[1]), number: m[2], text: m[0] })), ...[...t.matchAll(OP_AFTER)].map((m) => ({ kind: kind(m[2]), number: m[1], text: m[0] }))]
}

export function checkOperators(sourceLines, candidateText, { underlineMeansOrEqual = true } = {}) {
  const findings = []
  const cand = candidateOperators(candidateText)
  const used = new Set()
  for (const s of sourceOperators(sourceLines)) {
    // the candidate operator that applies to the same number
    const idx = cand.findIndex((c, i) => !used.has(i) && c.number === s.number && (c.kind === s.kind || c.kind[0] === s.kind[0]))
    if (idx === -1) {
      findings.push(finding('OPERATOR_MISSING', 'blocker', `Source operator "${s.text}"${s.underlined ? ' (underlined)' : ''} on ${s.page ?? '?'} has no counterpart with ${s.number} in the record.`, { source: s }))
      continue
    }
    used.add(idx)
    const c = cand[idx]
    const want = s.underlined && underlineMeansOrEqual ? (s.kind === 'gt' ? 'ge' : s.kind === 'lt' ? 'le' : s.kind) : s.kind
    if (c.kind !== want) {
      const lost = s.underlined && (c.kind === 'gt' || c.kind === 'lt')
      findings.push(finding(lost ? 'OPERATOR_UNDERLINE_LOST' : 'OPERATOR_CHANGED', 'blocker', lost
        ? `Source prints an underlined "${s.text}" (read as or-equal) but the record has plain "${c.text}".`
        : `Operator for ${s.number} differs: source "${s.text}" (${s.underlined ? 'underlined' : 'plain'}), record "${c.text}".`, { source: s, candidate: c }))
    }
  }
  // operators in the record that no source operator supports (silent strengthening or invention)
  const srcNums = sourceOperators(sourceLines)
  cand.forEach((c, i) => {
    if (used.has(i)) return
    if (!srcNums.some((s) => s.number === c.number)) findings.push(finding('OPERATOR_UNSUPPORTED', 'review', `Record has "${c.text}" but the source has no comparison with ${c.number}.`, { candidate: c }))
  })
  return findings
}
