# Knowledge-base maintenance

The knowledge base lives in `src/data.js` and is versioned (`DATA_VERSION`, currently `2026.12.14`).

## Schema

Each sector: `id, name, tags, modes, tagline, what, why, unsolved[], enablers[], companies[], startups[], investors[], careers[], barrier (1–5), accessibility (1–5), education, geo, transferable[], labs[], communities[], conferences[], customers[], papers[], product, research, oss[], capabilities[]`.

Each capability: `name, layer (1–5), prereq, mastery, circumstance` — the mastery test and the circumstance that makes it necessary are mandatory; a capability without both is a course list, which SelfPath exists to replace.

Each OSS entry: `handle, url, purpose, difficulty, start, contributing, verified`.

## Verification rules

1. **Repositories** — verify identity and activity against the GitHub API before adding or updating:
   `gh api repos/<owner>/<repo> --jq '{full_name, pushed_at, archived}'`
   Record the date in `verified`. Watch for renames (2026-12-14 check caught `NREL/OpenStudio` → `NatLabRockies/OpenStudio`; all 37 catalog repositories were live and unarchived).
2. **Companies / startups / investors** — representative ecosystem examples only. Never state funding amounts, valuations, headcounts, or job openings without a dated primary source.
3. **Market signals** — Y Combinator batches and investor activity are read from official pages (see `SOURCES` in `src/data.js`), each with a verification date. Refresh quarterly.
4. **Facts vs recommendations vs predictions** — label them. Barrier/accessibility scores are subjective assessments; say so.
5. **Never fabricate** statistics, researchers, repository activity, or contribution opportunities. If it cannot be verified, it does not ship.
6. **Privacy** — personal profiles, answers, and credentials never enter this repository. User data is local-storage only, exportable by the user.

## Update cadence

- Quarterly: re-verify OSS catalog + investor/company examples; bump `DATA_VERSION`.
- On sector shifts (new category forming, category dying): add/retire a sector with the full schema; the engine and tests pick it up automatically — update the sector-count test deliberately.
