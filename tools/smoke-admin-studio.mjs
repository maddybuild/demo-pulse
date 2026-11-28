// Browser smoke test of the Admin Studio demonstration against a built demo edition:
//   node tools/smoke-admin-studio.mjs http://localhost:4191      (needs Playwright; serve dist-agency/pulse-demo first)
// Checks the real verification engine blocks the underlined ">" in Pathway A, passes after the edit, and the simulated approval/publish/audit flow runs.
import { chromium } from 'playwright'
const base = process.argv[2] ?? 'http://localhost:4191'
const b = await chromium.launch(); const p = await b.newPage(); const errs = []
p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()) })
const must = (c, m) => { if (!c) { console.error('FAIL:', m); process.exit(1) } console.log('ok  ', m) }
await p.goto(`${base}/admin-studio/index.html`); await p.waitForSelector('nav')
must((await p.locator('.card').first().innerText()).includes('OPERATOR_UNDERLINE_LOST'), 'untouched ingested draft is blocked: the underlined comparison sign was lost in the text layer')
await p.getByRole('button', { name: 'Open in editor' }).first().click()
const ta = p.locator('textarea'); await ta.fill((await ta.inputValue()).replace('SpO2 >', 'SpO2 ≥')); await p.getByRole('button', { name: 'Verify with the PULSE engine' }).click()
must((await p.locator('.card .pill').first().innerText()) === 'PASS', 'after the reviewer states the sign, verification passes')
await p.getByRole('button', { name: 'Save draft' }).click(); await p.getByRole('button', { name: '4 Approve' }).click()
await p.getByPlaceholder('Reviewer name (any text)').first().fill('Demo Reviewer'); await p.locator('input[type=checkbox]').first().check(); await p.getByRole('button', { name: 'Approve (simulated)' }).first().click()
await p.getByRole('button', { name: '5 Publish' }).click()
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Create demonstration bundle' }).click()])
must(dl.suggestedFilename() === 'pulse-demo-bundle.json', 'a demonstration bundle file is produced (downloaded, not deployed)')
await p.getByRole('button', { name: 'Audit log' }).click()
must((await p.locator('td').allInnerTexts()).every((t) => /SIMULATED/.test(t)), 'every audit entry is labelled SIMULATED')
must(errs.length === 0, `no page errors (${errs.join('; ')})`)
await b.close()
