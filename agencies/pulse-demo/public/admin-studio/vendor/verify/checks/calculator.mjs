// Executable calculator logic must be backed by source evidence. A calculator row is SUPPORTED only when it cites a source quote that
// contains every number the calculation uses, agrees on route and population, and the row enforces any maximum the quote states.
// Anything else is UNSUPPORTED and the row must be restricted (reference text only). The platform enforces restriction at both the
// compute layer and the display layer; this check decides which rows need it.
import { norm, numericTokens, words, finding } from '../text.mjs'

const calcNumbers = (calc = {}) => {
  const n = []
  for (const k of ['dose', 'doseMin', 'doseMax', 'perKg', 'perKgMin', 'perKgMax', 'rate', 'rateMin', 'rateMax']) if (typeof calc[k] === 'number') n.push(calc[k])
  if (calc.maxDose?.value != null) n.push(calc.maxDose.value)
  return n
}
const hasNumber = (text, n) => new RegExp(`(^|[^\\d.])${String(n).replace('.', '\\.')}(?![\\d])`).test(text)

export function assessCalculatorRow(row, sourceText) {
  const f = []
  const id = row.id ?? '?'
  if (row.restriction) return { status: 'RESTRICTED', findings: [] }
  const quote = row.sourceSupport?.quote
  if (!quote) return { status: 'UNSUPPORTED', findings: [finding('CALC_NO_SUPPORT', 'blocker', `Calculator row "${id}" computes a dose but cites no source quote; it must be restricted or given support.`, { row: id })] }
  if (sourceText != null && !norm(sourceText).includes(norm(quote))) f.push(finding('CALC_QUOTE_NOT_IN_SOURCE', 'blocker', `The quote cited for "${id}" does not occur in the source text.`, { row: id }))
  const q = norm(quote)
  for (const n of calcNumbers(row.calc)) if (!hasNumber(q, n)) f.push(finding('CALC_NUMBER_UNSUPPORTED', 'blocker', `Row "${id}" uses ${n}, which the cited quote does not contain.`, { row: id, number: n }))
  const qWords = new Set(words(quote))
  for (const r of String(row.route ?? '').toLowerCase().split('/').filter(Boolean)) if (!qWords.has(r)) f.push(finding('CALC_ROUTE_UNSUPPORTED', 'blocker', `Row "${id}" route "${r}" is not in the cited quote.`, { row: id }))
  if (row.population && !['both', 'all'].includes(row.population) && !qWords.has(row.population) && !(row.population === 'pediatric' && (qWords.has('peds') || qWords.has('child') || qWords.has('pedi')))) f.push(finding('CALC_POPULATION_UNSUPPORTED', 'review', `Row "${id}" population "${row.population}" is not named in the cited quote.`, { row: id }))
  const quoteMax = /\bmax(imum)?\b|\bno more than\b/.test(q) ? numericTokens(quote) : []
  if (quoteMax.length && row.calc?.maxDose == null) f.push(finding('CALC_MAXIMUM_NOT_ENFORCED', 'blocker', `The cited quote states a maximum but row "${id}" does not enforce one.`, { row: id }))
  return { status: f.some((x) => x.severity === 'blocker') ? 'UNSUPPORTED' : 'SUPPORTED', findings: f }
}

export function assessCalculators(drugs, sourceTextFor = () => null) {
  const rows = []
  for (const d of drugs) for (const ind of d.indications ?? []) {
    const r = assessCalculatorRow({ ...ind, id: `${d.id}/${ind.id}` }, sourceTextFor(d, ind))
    rows.push({ drug: d.id, row: ind.id, ...r })
  }
  const by = { SUPPORTED: 0, RESTRICTED: 0, UNSUPPORTED: 0 }
  rows.forEach((r) => { by[r.status]++ })
  return { rows, counts: by }
}
