// Synthetic fixture agency: neutral wording only; no policy text.
export const CLOCK_WARNING = 'The clock on this device is behind the date this app was built, so any status shown may be out of date.'
export const DEFAULT_INTERIM_TEXT = ''
export function statusBadge(status) {
  return status.badge
}
export function updatesExplanation() {
  return ''
}
export function pendingNotice(status) {
  return { title: `Not yet in effect — effective ${status.dateText}.`, body: '' }
}
export function interimLabel(rule, status) {
  return `${rule.label} — through ${status.dayBeforeText}`
}
