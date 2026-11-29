> **M4 integration candidate:** See [docs/M4_CONSOLIDATED_STATUS.md](docs/M4_CONSOLIDATED_STATUS.md). Not yet approved for live deployment.

# Zymerce Simple — Milestone 4 Integration Development Patch

Continues M3. Local JSON commerce data retained; MySQL not needed on localhost.

## Install

Apply the M3→M4 patch from a separate directory with `node apply-patch.cjs "<path-to-M3-project>" --dry-run`, then remove `--dry-run`.

```powershell
npm install
npm test
npm run typecheck
npm run build
npm run dev
```

See [docs/MILESTONE_4.md](docs/MILESTONE_4.md) for exact supported operations and safety restrictions. This phase delivers integration adapters, protected local test endpoints and diagnostic UI, **not all live M4 connections**.

### Credentials

Use local `.env.local` and NEVER commit keys. The FastSMSBD key previously shared publicly must be rotated before use. Defaults disable outbound calls. No public production mutation API is enabled.
