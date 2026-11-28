// Source conflicts: two places in the authoritative source give different values for the same fact. The verifier never picks one;
// it surfaces the conflict (and, downstream, the affected calculator rows stay restricted until a decision is recorded).
import { norm, finding } from '../text.mjs'

// facts: [{ drug, indication?, population?, route?, field: 'dose'|'repeat'|'maximum'|'duration'|..., value, page }]
export function detectConflicts(facts) {
  const groups = new Map()
  for (const f of facts) {
    const key = [f.drug, f.indication ?? '', f.population ?? '', f.route ?? '', f.field].map(norm).join('|')
    const g = groups.get(key) ?? new Map()
    const v = norm(f.value)
    g.set(v, [...(g.get(v) ?? []), f.page])
    groups.set(key, g)
  }
  const out = []
  for (const [key, vals] of groups) {
    if (vals.size < 2) continue
    const [drug, indication, population, route, field] = key.split('|')
    out.push(finding('SOURCE_CONFLICT', 'blocker', `Source gives different ${field} values for ${drug}${indication ? ' / ' + indication : ''}${population ? ' / ' + population : ''}${route ? ' / ' + route : ''}: ${[...vals].map(([v, pages]) => `"${v}" (${pages.join(', ')})`).join(' vs ')}. Not resolved.`, { key, values: [...vals.keys()] }))
  }
  return out
}
