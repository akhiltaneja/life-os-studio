# Life OS Studio

Personal fork of [Gr8r Studio](https://github.com/gr8rstudio/gr8r-studio). The public homepage includes an illustrative preview only. The workspace itself opens after sign-in and keeps Studio’s Geist typography, navigation and task views. The homepage does not publish saved workspace data.

**Sign in:** use **Log in** with an existing Supabase Auth account. Each authenticated account opens its own workspace, empty until its first edit if no snapshot exists. Previously imported projects and attachment bytes remain with the account; there is no file step in this flow. Self-serve signup is not offered from the homepage. The existing Finance and Coffee pages are separate legacy tools, not account-scoped Studio modules.

The deployment requires server-only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` and the owner-scoped table in [workspace-schema.sql](docs/workspace-schema.sql). No service-role key is needed. Writes use a revision check; if another device saves first, download your local changes before reloading. Private sessions expire after one hour. Prototype billing and team invitations are not real integrations.

A calm, structured project management workspace: home dashboard, inbox, my tasks, projects with
board / list / table / calendar / timeline / files views, members, teams, activity and settings.

Built with plain JavaScript ES modules and CSS, bundled by [Vite](https://vite.dev). There is no
UI framework; the optional Pages editor uses Tiptap.

![Gr8r Studio home dashboard](docs/preview.png)

## Getting started

Requires Node.js 18 or newer (`.nvmrc` pins 22).

```bash
npm install
npm run dev       # http://localhost:5173 with hot reload
npm run build     # production build in dist/
npm run preview   # serve the production build locally
npm run lint      # ESLint
npm run format    # Prettier
```

## Project structure

```
index.html              HTML entry; loads src/main.js
public/favicon.svg      brand mark
vite.config.js          Vite config, including the Lucide icon-subset plugin
eslint.config.js        lint rules (ESLint flat config); formatting by Prettier (.prettierrc.json)
.github/workflows/      CI: lint, format check, build
docs/preview.png        README screenshot
src/
  main.js               entry: imports styles and modules, then boots the app
  styles/
    index.css           imports every stylesheet in cascade order
    tokens.css          colours, spacing, type, radius, the shared --gutter
    base.css  components.css  shell.css  panels.css  overlays.css  states.css  motion.css  responsive.css
    views/              list, board, table, calendar, timeline, projects & files
    pages/              settings, auth & onboarding
  core/                 utilities, constants, icons, store (state + lookups), theme
  data/seed.js          demo workspace data
  ui/                   shared render helpers, toasts, the select dropdown
  shell/                render loop and router, sidebar/topbar layout, skeletons, view engine
  components/           task list renderer
  pages/                one module per route
  views/                project views: board, table, calendar, timeline, files, overview
  overlays/             task drawer, modals, popovers, context menu, command palette
  features/             teams, subtasks, archive (rendering)
  actions/              user actions, event wiring, keyboard shortcuts, drag and drop
```

### Layers

Dependencies point downward:

1. `core/` and `data/` depend on nothing else in the app.
2. `ui/`, `shell/`, `components/`, `pages/`, `views/`, `overlays/` and `features/` render HTML from state.
3. `actions/` change state and re-render. Each action module registers its handlers on the
   shared action table (`A`) when it loads, so `main.js` imports them after `actions/actions.js`.

## Conventions

- **Rendering:** each page or view is a function that returns an HTML string from the store
  (`S`). `render()` rebuilds the shell and keeps focus and scroll positions.
- **Interactions:** elements declare `data-a="actionName"`. `actions/events.js` delegates the
  click to `A.actionName`. Inputs use `data-in`, blur handlers use `data-blur`.
- **Layout:** every page edge uses `var(--gutter)`, so the breadcrumb, page header, toolbar,
  list, table and board start on the same line.
- **Dropdowns:** write a normal `<select class="select">`. `ui/select.js` renders it as the
  design-system menu and keeps the native element as the source of truth.
- **Icons:** call `ic('name')` with any [Lucide](https://lucide.dev) icon name. The
  `virtual:icons` plugin bundles only the icons the source uses.

## Continuous integration

Every push and pull request runs lint, the format check and a production build
(`.github/workflows/ci.yml`).

## Deploy

`vercel.json` builds with Vite and serves `dist/`.

## Studio Pages (opt-in)

Set `VITE_STUDIO_PAGES=true` for the Studio build to add Pages to the authenticated sidebar. Unset the variable and rebuild to hide Pages; the existing workspace, page rows and private uploads are not deleted.

Before enabling Pages on a deployment, apply the additive `supabase/migrations/*_studio_pages.sql` migration to its Studio Supabase project. Pages uses the existing Studio session and project configuration (`SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`); no service-role key is needed. Files go directly to a private Pages bucket. Removing a file block does not erase the stored file. Pages does not move any existing project or create any starter content.

Apply the additive `supabase/migrations/*_studio_page_shares.sql` migration before releasing page sharing. Pages are private unless their owner explicitly publishes a read-only snapshot. Published snapshots exclude private references and files; later edits require publishing an update. Unpublishing or archiving revokes the link without deleting the draft. Share URLs are not listed, but anyone who has one can read the shared snapshot.
