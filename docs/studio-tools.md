# Studio Finance and Coffee

The Studio routes `#finance` and `#coffee` read the original Supabase
database in place. No schema changes, credential forwarding, or data copy are
needed. These views are read-only; editing and specialist views still use the
existing application. The original public Coffee page stays public.

Set the server-only variables on the Studio Vercel project (not Vite client
variables):

- `LEGACY_TOOLS_OWNER_ID`: UUID of the existing Studio account authorized to see the original records.
- `LEGACY_TOOLS_SUPABASE_URL`: URL of the verified project serving the original Finance and Coffee.
- `LEGACY_TOOLS_SUPABASE_ANON_KEY`: that project's existing publishable or anon key. Never use a secret or service-role key.

The existing Studio `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` verify the
Studio cookie with its own Auth project. The authenticated user's UUID must
match the configured owner before any legacy data is requested. Do not enable
new anonymous grants to make this integration work. Existing legacy permissions
are separate and are not changed by this release.

Before turning this on in production, verify an owner and a separate Studio
account on a protected preview, compare overview counts and coffee months to
the original, and confirm that signed-out API requests return 401 and the
second account gets 403. If needed, remove the three legacy connection
variables and redeploy to disable reads without altering data.
