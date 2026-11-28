// Shared text helpers. Everything here is deterministic and never rewrites clinical text: it only normalizes for comparison.
export const norm = (s) =>
  String(s ?? '')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, '-').replace(/ /g, ' ')
    .replace(/\s+/g, ' ').trim().toLowerCase()

export const words = (s) => norm(s).replace(/[^a-z0-9.%/<>=≤≥-]+/g, ' ').trim().split(' ').map((w) => w.replace(/^[.-]+|[.-]+$/g, '')).filter(Boolean)

// number + optional unit, e.g. "0.5 mg", "10-15 minutes", "40 mg/kg", "94%"
const NUM = /(\d+(?:\.\d+)?(?:\s*-\s*\d+(?:\.\d+)?)?)\s*(mcg\/kg\/min|mg\/kg\/min|mcg\/kg|mg\/kg|ml\/kg|mcg\/min|mg\/min|mg|mcg|ml|cc|l|g|kg|lbs?|%|mmhg|bpm|minutes?|mins?|min|hours?|hrs?|seconds?|secs?|joules?|j|units?|years?|yrs?|months?|mo|days?)?\b/gi
export function numericTokens(s) {
  const out = []
  const t = norm(s)
  for (const m of t.matchAll(NUM)) out.push(`${m[1].replace(/\s+/g, '')}${m[2] ? ' ' + m[2].toLowerCase().replace(/^mins?$/, 'min').replace(/^minutes$/, 'minute') : ''}`.trim())
  return out
}

export function multiset(items) {
  const m = new Map()
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1)
  return m
}
export function diffMultiset(a, b) { // items in a not covered by b
  const out = []
  const bm = multiset(b)
  for (const [k, n] of multiset(a)) { const d = n - (bm.get(k) ?? 0); for (let i = 0; i < d; i++) out.push(k) }
  return out
}

export const finding = (code, severity, message, extra = {}) => ({ code, severity, message, ...extra })
