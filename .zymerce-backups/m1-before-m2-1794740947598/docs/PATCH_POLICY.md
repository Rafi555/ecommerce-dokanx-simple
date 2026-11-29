# Patch policy for milestones 2–5

Base: `1.0.0-m1`. Prefer small, cumulative, compatible patches, each containing a `PATCH_NOTES.md` and touched source paths only. Do not remove work from earlier milestones. Never ship `.env.local`, real credentials, `data/` or customer uploads in patches. Every patch must identify the compatible base, steps to apply, tests to run, rollback instructions and whether any schema/data migration is necessary.

For production migration: back up MySQL and media before schema changes. For local JSON: back up the JSON data directory and use atomic write+locking service semantics; `localStorage` is only a UI-demo mechanism.
