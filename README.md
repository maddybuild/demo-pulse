# PULSE Demo — commercial demonstration edition (synthetic content)

This repository is an **agency package** for the shared PULSE platform (`maddybuild/pulse-platform`). It holds only synthetic content written for demonstration; nothing is derived from any agency. It builds with the platform exactly as a real agency edition does.

## What is here
| Path | What |
|---|---|
| `agencies/pulse-demo/` | agency package: `agency.config.json`, synthetic `data/` (nine fictional protocols, one fictional medication with a working weight calculator), branding-neutral `public/` |
| `agencies/pulse-demo/public/admin-studio/` | **Admin Studio demonstration** (static page, served at `/admin-studio/index.html`) |
| `tools/make-sample.py` | regenerates the synthetic sample PDF and runs the real platform layout extractor on it |
| `tools/smoke-admin-studio.mjs` | browser smoke test of the Admin Studio flow |

## Build
```
PULSE_AGENCIES_DIR=$PWD/agencies  npm run agency:build -- pulse-demo     # run inside a pulse-platform checkout (>=0.1.0 <0.2.0)
```

## Admin Studio: what is real and what is simulated
**Real**
- The layout facts: the synthetic sample PDF is read at build time by the platform's layout extractor, including detection of an *underlined* comparison sign that the text layer shows as a plain `>`.
- The verification: the platform's verification engine runs in your browser on whatever text you edit (omitted or invented numbers/words, repeat and maximum statements, qualifiers, populations, lost comparison signs, subscripts, split words).

**Simulated (not a production workflow)**
- Reviewer identity, approval, publishing and the audit trail. There is no server, no sign-in, no signature, no release process. State is kept only in this browser's localStorage. "Publish" downloads a JSON file and deploys nothing.
- Ingestion of your own PDFs is **not** wired into the page; PDF extraction is a build-pipeline tool.

A production Admin Studio would need: authenticated users and roles, durable storage with an audit log that cannot be edited, server-side PDF ingestion, clinical-authority sign-off records, content signing and a controlled release path to each agency's own site, and tenant isolation. None of those exist in this repository.

## Boundaries
No production deployment is made from here. The demonstration must not be presented as clinical guidance.
