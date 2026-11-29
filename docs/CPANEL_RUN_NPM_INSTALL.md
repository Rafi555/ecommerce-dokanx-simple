# Zymerce Simple v1.0.13.5 — cPanel Build/Install Deployment

This patch changes only GitHub Actions packaging and the cPanel deployment guide. It leaves all Next.js routes, server code, commerce rules and credentials untouched.

## Deployment mode

1. GitHub Actions on Ubuntu runs `npm ci --include=dev`, `npm test` with JSON/test settings, `npm run typecheck`, `npm run build`.
2. Package `server.js`, root `package.json`, `package-lock.json`, `.next/` server+static, and safe `public/` assets. No dependencies, source, backups or private files are sent through FTP.
3. FTPS uploads the artifact only when repository variable `ZYM_DEPLOY_TARGET_VERIFIED=true`.
4. After files are fully present, use cPanel **Run NPM Install** for the application root. This installs Linux dependencies from package metadata; run it with production-mode Node.js 22 and verify install success.
5. Set startup file `server.js` and restart via cPanel. Verify app startup and routes before permitting any live activity.

## WARNING — old partial upload

The previous FTPS run uploaded an incomplete mix of development and runtime files. The new FTPS state name intentionally does NOT delete those remnants. Disable deployment guard until manually identified old artifacts have been cleaned (without touching `.htaccess`, `.well-known`, environment variables, uploads or other cPanel-managed files). Check File Manager; never perform a bulk clean-slate FTP deletion.

A prior upload of `node_modules` may have placed a real folder in the app root. Follow cPanel's Node.js selector guidance for its managed `node_modules` path; do not blindly delete a selector-managed symlink or folder.

## Limitations

- cPanel Run NPM Install may not be a fully reproducible `npm ci` and may install optional/dev dependencies. Confirm version compatibility and startup.
- The generated standalone server expects Next.js runtime dependencies on disk. This approach requires cPanel to install from the root package.json and lockfile; it is unverified on this particular Passenger host.
- FTP sync does not restart Node.js, run schema migrations, provide atomic releases or ensure zero downtime.
- MySQL schema/import, backup/restore and disabled live integrations must be verified separately. A green workflow means deploy artifact uploaded, NOT production readiness.
- If hosting cannot install/launch the app this way, fall back to a compact standalone archive extracted through File Manager; do not weaken secrets protection.
