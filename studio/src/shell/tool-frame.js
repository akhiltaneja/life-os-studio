const tools = new Map([
  ['finance', ['/finance/overview', 'Finance']],
  ['coffee', ['/coffee', 'Coffee tracker']],
]);

export const isToolRoute = route => tools.has(route);

export function toolFrameMarkup(route) {
  const tool = tools.get(route);
  return tool ? `<iframe class="studio-tool" data-studio-tool="${route}" src="${tool[0]}" title="${tool[1]}"></iframe>` : '';
}

// Updating the sidebar or opening a menu must not reload the tool, including
// an open edit form or a nested Finance route.
export function updateStudioToolShell(app, markup, route, theme) {
  const frame = app.querySelector('iframe[data-studio-tool]');
  if (!frame || frame.dataset.studioTool !== route) {
    app.innerHTML = markup;
  } else {
    const template = app.ownerDocument.createElement('template');
    template.innerHTML = markup;
    const current = app.querySelector('.shell');
    const next = template.content.querySelector('.shell');
    current.className = next.className;
    current.querySelector('.side').replaceWith(next.querySelector('.side'));
    current.querySelector('.bottomnav').replaceWith(next.querySelector('.bottomnav'));
    current.querySelector('.side-scrim')?.remove();
    const scrim = next.querySelector('.side-scrim');
    const main = current.querySelector('#main');
    if (scrim) main.before(scrim);
    const panel = frame.parentElement;
    for (const child of Array.from(main.children)) if (child !== panel) child.remove();
    const nextMain = next.querySelector('#main');
    panel.before(...Array.from(nextMain.children).filter(el => el.id !== panel.id));
    panel.className = next.querySelector('#main-content').className;
  }
  const tool = app.querySelector('iframe[data-studio-tool]');
  if (!tool) return;
  const sendTheme = () => tool.contentWindow?.postMessage({ type: 'lifeos:tool-theme', theme }, app.ownerDocument.location.origin);
  tool.onload = sendTheme;
  sendTheme();
}
