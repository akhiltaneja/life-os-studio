# Unified Studio release

Studio owns the only application repository and deployment. The existing Studio
workspace UI lives in `studio/`; the Next.js build serves that UI at `/` and
the existing Finance and Coffee screens at `/finance` and `/coffee`. Both
build together. The sidebar opens `/#finance` and `/#coffee` inside the
signed-in Studio workspace, keeping its project list, preferences and account
navigation. Finance's own section tabs remain in the main panel. The direct
tool paths still work for existing bookmarks and public Coffee visitors.

## Data and access

- Keep the current Studio `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. The
  Finance and Coffee tables are already in the same Supabase project.
- Apply the `studio_tool_owners` migration to that verified project. In the
  SQL editor, register the one confirmed Studio workspace owner in
  `public.lifeos_studio_tool_owners(owner_id)` using their existing Auth UUID.
  Do not register the separate test account. No new environment variables,
  service key, or Coffee passphrase are required.
- The migration adds authenticated owner access for loans, payments, Coffee
  entries, and photo uploads. It does not copy data, change existing row
  ownership, or remove legacy grants. Coffee remains publicly readable.
- Keep Studio configuration server-side. No local database file or loan seed
  data is included.

## Verification and cutover

1. Install with `npm ci`, which also installs the Studio UI. Run `npm test` and
   `npm run build`. Use a protected preview with fixture records for exercising edits.
2. Confirm Studio projects and Pages are unchanged, Finance denies signed-out
   and other-account requests, and the owner can see the full transaction list.
   Check account/card detail, transfers and FX, recurring items, and loan history.
3. Exercise one Finance edit and one Coffee edit/photo upload against the
   fixture database. Verify browser-only Finance tag settings separately;
   existing transaction tags come from Supabase, while old local preferences
   don't automatically move to a new browser origin.
4. Verify production deployment URL, owner session, data parity and public
   Coffee before making Studio the only app in day-to-day use. Keep the old
   deployment and backups available until verified. Audit any pre-existing
   public Finance database grants before retiring the old site; changing the
   frontend alone does not revoke access to its Supabase API.
