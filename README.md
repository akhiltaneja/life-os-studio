# Coffee journal

Standalone Next.js application. No Studio build, iframe, Finance routes, or project workspace required.

Use Node 22, npm ci, npm run build and npm start. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in the server environment using the same project as Studio. Never use a service key. No migration or seeding is needed.

The root serves the public collection. /coffee redirects to it and /coffee/photos/... remains compatible with journal images. /login uses the existing owner's email and password, with a separate HTTP-only session. The lifeos_studio_tool_owners RLS policy and existing coffee_beans and coffee_photos policies are required. Sign-out is scoped to this session.

Before moving traffic, check anonymous reading, owner sign-in and a test upload against a fixture database. Keep Studio main separate; this is a standalone source branch, not a merge into Studio.
