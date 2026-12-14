# Database backup and restore

The site's data lives in the Supabase project `embuxlxugjkjgsusrmlx`. Two kinds of copy exist outside Supabase:

1. **Weekly encrypted backup** (`.github/workflows/db-backup.yml`): every Sunday a `pg_dump` of the `public`, `reports` and `supabase_migrations` schemas is encrypted with `BACKUP_PASSPHRASE` and kept as an Actions artifact for 90 days. The repo is public, so only the encrypted file is ever uploaded.
2. **Manual snapshot, 2026-12-14**: a full JSON + SQL export in the owner's private Google Drive folder "Backups - allergy friendly travel DB" (credentials redacted, restore tested).

## Setup (owner, once)
Repo Settings -> Secrets and variables -> Actions -> New repository secret:
- `SUPABASE_DB_URL`: Supabase dashboard -> Connect -> Session pooler -> copy the URI and put the database password in it. If you don't know the password, reset it under Project Settings -> Database (then update anything else that uses it).
- `BACKUP_PASSPHRASE`: a long passphrase (16+ characters). Store it in your password manager; without it the backups can't be opened.

Then Actions -> "Weekly database backup" -> Run workflow, and check the run's summary.

## Restore from a weekly backup
1. Actions -> "Weekly database backup" -> pick a run -> download the `db-backup-<date>` artifact and unzip it.
2. Decrypt: `gpg --decrypt db-<date>.dump.gpg > db.dump` (asks for the passphrase).
3. Create a new Supabase project, then restore into it with PostgreSQL 17 tools:
   `pg_restore --no-owner --dbname "<new project's session pooler URI>" db.dump`
   Errors about objects that already exist in a fresh Supabase project (for example the `public` schema) are expected.
4. Recreate what isn't in the dump: Vault secrets (`github_site_agent_token`, `badge_outreach_key`), Edge Function secrets, the Edge Functions themselves (`supabase/functions`), the `pg_cron` jobs (from the migrations), and point the site's environment variables at the new project.
