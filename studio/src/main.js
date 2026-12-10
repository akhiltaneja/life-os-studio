/* =====================================================================
   ENTRY: styles, then every module in dependency order (several register
   global listeners or add handlers to the action table when they load), then boot.
   ===================================================================== */
import './styles/index.css';
import './core/utils.js';
import './core/icons.js';
import './core/constants.js';
import './data/seed.js';
import './core/store.js';
import './ui/helpers.js';
import './core/theme.js';
import './ui/toast.js';
import './ui/select.js';
import './shell/render.js';
import './shell/layout.js';
import './shell/skeletons.js';
import './shell/view-engine.js';
import './components/task-list.js';
import './pages/home.js';
import './pages/overview.js';
import './pages/my-tasks.js';
import './pages/tasks.js';
import './pages/inbox.js';
import './pages/notifications.js';
import './pages/favorites.js';
import './pages/projects.js';
import './pages/members.js';
import './pages/activity.js';
import './pages/search.js';
import './pages/errors.js';
import './pages/project.js';
import './views/project-overview.js';
import './views/board.js';
import './views/table.js';
import './views/calendar.js';
import './views/timeline.js';
import './views/files.js';
import './overlays/drawer.js';
import './overlays/modals.js';
import './overlays/popovers.js';
import './overlays/context-menu.js';
import './overlays/palette.js';
import './pages/settings.js';
import './pages/auth.js';
import './pages/design-system.js';
import './actions/actions.js';
import './actions/events.js';
import './actions/keyboard.js';
import './actions/drag-drop.js';
import './features/teams.js';
import './features/subtasks.js';
import './features/archive.js';
import './actions/teams.js';
import './actions/subtasks.js';
import './actions/archive.js';
import { openStoredWorkspace } from './features/private-workspace.js';
import { showLanding } from './pages/landing.js';
import { openSharedProject } from './features/project-share.js';
import { S, D, task, proj, canSee } from './core/store.js';
import { A } from './actions/actions.js';
import { initialRoute, render, go } from './shell/render.js';
import { isToolRoute } from './shell/tool-frame.js';

window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});

(async function init() {
  if (await openSharedProject(location.hash)) return;
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#shared-project?')) {
      location.reload();
      return;
    }
    if (S.ui.landing || S.ui.auth) return;
    const { route, params } = initialRoute(location.hash);
    if ((isToolRoute(route) || isToolRoute(S.ui.route)) && route !== S.ui.route) go(route, params, { back: true });
  });
  const session = await openStoredWorkspace();
  if (!session.signedIn) {
    showLanding(session.message);
    return;
  }
  document.documentElement.lang = 'en';
  if (!document.getElementById('sr-live')) {
    const l = document.createElement('div');
    l.id = 'sr-live';
    l.className = 'sr';
    l.setAttribute('aria-live', 'polite');
    document.body.appendChild(l);
  }
  const { route, params } = initialRoute(location.hash);
  S.ui.route = route;
  S.ui.params = params;
  render();
  if (route === 'project' && canSee(proj(params.id))) {
    const linked = new URLSearchParams(location.hash.split('?')[1]);
    const t = task(linked.get('task'));
    if (t?.project === params.id && !t.archived) A.openTask({ dataset: { id: t.id } });
    const f = D().files.find(item => item.id === linked.get('file') && item.project === params.id);
    if (f) A.previewFile({ dataset: { id: f.id } });
  }
})();

// Dev-only handle for debugging and screenshot tooling; stripped from production builds.
if (import.meta.env.DEV) window.__gr8r = { S, D, A, go, render };
