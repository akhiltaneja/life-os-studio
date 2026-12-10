# Project sharing

Projects are private until someone explicitly creates a link. The link opens a
view-only snapshot of the name, description, and non-archived task titles and
statuses. There is no email delivery, editor access, or live sync of edits to
a snapshot. The owner can generate another link after changing the project.

Studio shows the most recent 100 links for each project, including expired
links. Each link expires after 10 minutes, 1 hour, or 1 day. Revoking a link
removes it from the list and invalidates future requests immediately. Expiry
and revocation cannot retract a copy a recipient already saved.

Release in this order:

1. Verify the Studio Vercel project's configured Supabase project and apply
   `20261210123751_studio_project_shares.sql` there, not in the legacy database.
   No service key or new environment variable is required.
2. On a protected preview, create a link using a synthetic project. Verify
   that another account cannot see or revoke its history and that a recipient
   cannot edit it. Then verify the same link fails after expiry or revocation.
3. Release the Studio app. An ordinary recipient needs the public production
   Studio hostname; a Vercel-protected preview hostname still requires Vercel
   access. The public reader makes a no-store request without Studio cookies.
