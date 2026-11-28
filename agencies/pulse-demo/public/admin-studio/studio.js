// Admin Studio DEMONSTRATION. What is real: the layout facts (extracted at build time by the PULSE layout extractor from the synthetic sample PDF) and the
// verification (the PULSE verification engine, run here in the browser on whatever text you edit). What is simulated: reviewer identity, approval,
// publishing and the audit trail — kept in this browser's localStorage only. There is no server, no authentication and nothing is ever deployed.
import { verifyRecord } from './vendor/verify/index.mjs'

const KEY = 'pulse-demo.admin-studio.v1'
const OPTIONS = { underlineMeansOrEqual: true }       // demo setting: the agency declares that an underlined comparison sign means "or equal to"
const SPLIT = [{ id: 'A', title: 'Pathway A: Synthetic Breathing Difficulty', from: 1, to: 4 }, { id: 'B', title: 'Pathway B: Synthetic Rhythm', from: 5, to: 7 }]
let facts, state
const $ = (s, r = document) => r.querySelector(s)
const el = (t, a = {}, ...kids) => { const e = Object.assign(document.createElement(t), a); kids.flat().forEach((k) => e.append(k)); return e }
const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC'

function sourceLines(rec) { return facts.lines.slice(rec.from, rec.to + 1).filter((l) => l.text && l.page) }
function fresh() {
  // "Ingestion" in this demo: build a draft from the extracted lines exactly as they read in the text layer (underlines are NOT in the text layer).
  return { records: SPLIT.map((s) => ({ id: s.id, title: s.title, from: s.from + 0, to: s.to, stage: 'ingested', text: facts.lines.slice(s.from + 1, s.to + 1).map((l) => l.text).join('\n') })), log: [] }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* private mode: state just will not persist */ } }
function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null } }
function logit(msg) { state.log.unshift(`${now()} — ${msg} (SIMULATED)`); save() }
function check(rec) { return verifyRecord({ lines: facts.lines.slice(rec.from + 1, rec.to + 1) }, { text: rec.text }, OPTIONS) }

let tab = 'review', open = 'A'
function render() {
  const app = $('#app'); app.replaceChildren()
  const tabs = [['ingest', '1 Ingest'], ['review', '2 Review queue'], ['edit', '3 Edit & verify'], ['approve', '4 Approve'], ['publish', '5 Publish'], ['log', 'Audit log']]
  app.append(el('nav', { 'aria-label': 'Workflow' }, tabs.map(([id, label]) => { const b = el('button', { textContent: label, type: 'button' }); if (id === tab) b.setAttribute('aria-current', 'true'); b.onclick = () => { tab = id; render() }; return b })))
  ;({ ingest, review, edit, approve, publish, log }[tab])(app)
}
function ingest(app) {
  const under = facts.lines.filter((l) => l.underlined?.length)
  app.append(el('div', { className: 'card' }, el('h2', { textContent: 'Ingestion' }),
    el('p', { textContent: `The synthetic sample PDF was read at build time by the PULSE layout extractor: ${facts.lines.length} lines, ${under.length} line(s) with an underlined run.` }),
    el('p', {}, el('a', { href: 'data/sample.pdf', textContent: 'Open the synthetic sample PDF' }), ' · ', el('a', { href: 'data/facts.json', textContent: 'Open the extracted facts (JSON)' })),
    ...under.map((l) => el('p', { className: 'src' }, `Underlined in the drawing layer: “${l.text.slice(l.underlined[0].start, l.underlined[0].end)}” in “${l.text}” — the text layer alone shows a plain sign, which is why the engine checks it.`)),
    el('p', { className: 'sim', textContent: 'PDF extraction is part of the build pipeline (a Python tool), not something this browser page does. Uploading your own PDF here is not wired; this demonstration ingests the synthetic sample only.' }),
    el('button', { type: 'button', textContent: 'Reset demonstration (re-ingest drafts)', onclick: () => { state = fresh(); logit('Drafts re-ingested from the sample'); render() } })))
}
function review(app) {
  app.append(el('h2', { textContent: 'Review queue' }))
  state.records.forEach((r) => { const v = check(r)
    app.append(el('div', { className: 'card' }, el('h3', { textContent: r.title }),
      el('p', {}, el('span', { className: `pill ${v.verdict}`, textContent: v.verdict }), ' ', el('span', { className: `pill ${r.stage}`, textContent: r.stage })),
      el('ul', { className: 'f' }, ...v.findings.map((f) => el('li', { textContent: `${f.code}: ${f.message}` }))),
      el('button', { type: 'button', textContent: 'Open in editor', onclick: () => { open = r.id; tab = 'edit'; render() } }))) })
}
function edit(app) {
  const r = state.records.find((x) => x.id === open) ?? state.records[0]
  const ta = el('textarea', { value: r.text, 'aria-label': `Draft text of ${r.title}` })
  const out = el('div'); const run = () => { out.replaceChildren(); const v = check({ ...r, text: ta.value }); out.append(el('p', {}, el('span', { className: `pill ${v.verdict}`, textContent: v.verdict })), el('ul', { className: 'f' }, ...v.findings.map((f) => el('li', { textContent: `${f.code} (${f.severity}): ${f.message}` })))); return v }
  app.append(el('div', { className: 'card' }, el('h2', { textContent: r.title }),
    el('p', {}, 'Source lines (what the document prints):'), el('div', { className: 'src' }, ...sourceLines({ from: r.from + 1, to: r.to }).flatMap((l) => [l.underlined?.length ? `${l.text}   [underlined run at ${l.underlined[0].start}–${l.underlined[0].end}]` : l.text, el('br')])),
    el('label', {}, 'Draft (edit the text, then verify):'), ta,
    el('p', {}, el('button', { type: 'button', textContent: 'Verify with the PULSE engine', onclick: run }), ' ', el('button', { type: 'button', textContent: 'Save draft', onclick: () => { r.text = ta.value; if (r.stage === 'ingested') r.stage = 'edited'; logit(`Draft ${r.id} saved`); render() } })), out))
  run()
}
function approve(app) {
  app.append(el('h2', { textContent: 'Approval (simulated)' }), el('p', { className: 'sim', textContent: 'A real approval needs an authenticated reviewer, a clinical authority and a signed decision record. Here you only type a name; nothing is verified or binding.' }))
  state.records.forEach((r) => { const v = check(r); const ok = v.verdict === 'PASS' || (v.verdict === 'REVIEW' && !v.findings.some((f) => f.severity === 'blocker'))
    const name = el('input', { type: 'text', 'aria-label': `Reviewer name for ${r.id}`, placeholder: 'Reviewer name (any text)' }); const ack = el('input', { type: 'checkbox' })
    const btn = el('button', { type: 'button', textContent: 'Approve (simulated)', disabled: !ok || r.stage === 'approved' || r.stage === 'published', onclick: () => { if (!name.value.trim() || !ack.checked) return alert('Enter a name and tick the box (simulated requirement).'); r.stage = 'approved'; r.approvedBy = name.value.trim(); logit(`${r.id} approved by "${r.approvedBy}"`); render() } })
    app.append(el('div', { className: 'card' }, el('h3', { textContent: r.title }), el('p', {}, el('span', { className: `pill ${v.verdict}`, textContent: v.verdict }), ' ', el('span', { className: `pill ${r.stage}`, textContent: r.stage })),
      ok ? el('div', {}, el('label', {}, 'Reviewer', name), el('label', {}, ack, ' I have compared this text with the source (simulated)'), btn) : el('p', { textContent: 'Blocked: the verification has blocking findings. Fix the draft first.' }))) })
}
function publish(app) {
  const ready = state.records.filter((r) => r.stage === 'approved' || r.stage === 'published')
  app.append(el('h2', { textContent: 'Publish (simulated)' }), el('p', { className: 'sim', textContent: 'Publishing here creates a JSON file you can download. It is not sent anywhere, not built into the app and not a release process.' }),
    el('p', { textContent: `${ready.length} approved record(s) ready.` }),
    el('button', { type: 'button', textContent: 'Create demonstration bundle', disabled: !ready.length, onclick: () => { const bundle = { demonstration: true, simulated: true, createdAt: now(), records: ready.map((r) => ({ id: r.id, title: r.title, text: r.text, approvedBy: r.approvedBy })) }
      ready.forEach((r) => { r.stage = 'published' }); logit(`Bundle created with ${ready.length} record(s) (downloaded, not deployed)`)
      const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })), download: 'pulse-demo-bundle.json' }); document.body.append(a); a.click(); a.remove(); render() } }))
}
function log(app) {
  app.append(el('h2', { textContent: 'Audit log (simulated, this browser only)' }), state.log.length ? el('table', {}, ...state.log.map((m) => el('tr', {}, el('td', { textContent: m })))) : el('p', { textContent: 'Nothing yet.' }))
}
facts = await (await fetch('data/facts.json')).json()
state = load() ?? fresh(); render()
