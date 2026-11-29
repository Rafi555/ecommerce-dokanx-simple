# Patch delivery policy — Milestone 2 onward

Current version: `1.0.0-m2`; required base for this patch: `1.0.0-m1`.

- A patch must include only new and changed source/configuration files plus a manifest of its compatible base.
- Never overwrite `.env.local`, `data/`, customer uploads, SSL certificates or API credentials.
- Before applying, make a backup of the project and of any local JSON data.
- Execute the patch in the *project root*, not its parent directory.
- Run `npm install`, `npm test`, `npm run typecheck`, and `npm run build` after patch application.
- A patch application should refuse an incompatible version unless the developer has reviewed the changes manually.
- JSON data belongs to the local environment; schema migrations and MySQL deployments are separate tasks for Milestone 3.
