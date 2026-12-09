import { button, element, pagesDialog } from './pages.js';
import { studioSessionRequest } from './private-workspace.js';
import { publicSnapshot } from './pages-public-model.js';
import { sharedArticle, shareUrl } from './pages-public.js';

async function request(id, method = 'GET', body, token) {
  const query = new URLSearchParams({ id, ...(token && { token }) });
  const response = await studioSessionRequest(() =>
    fetch('/api/page-share?' + query, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      cache: 'no-store',
    }),
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(result.error || 'Sharing is temporarily unavailable.');
  return result.share;
}

export async function openPageShare(id, prepare) {
  const { modal, content } = pagesDialog('Share page');
  modal.classList.add('studio-page-share-dialog');
  content.append(element('p', { textContent: 'Loading sharing settings…', role: 'status' }));
  try {
    let share = await request(id);
    const page = await prepare();
    if (!modal.open) return;
    const snapshot = publicSnapshot(page.title, page.doc);
    if (!snapshot) throw Error('Save a valid page before publishing.');
    const state = element('p', { role: 'status', className: 'studio-share-status' });
    const info = element('p', {
      textContent: 'Anyone with the link can read the published copy without signing in. Later edits stay private until you publish an update.',
    });
    const excluded = element('p', {
      className: 'studio-pages-message',
      textContent:
        'Private project links, subpages, images, and attachments aren’t included. Text, tables, and web bookmarks shown in this preview are included.',
    });
    const preview = element(
      'details',
      { className: 'studio-share-preview', open: !share },
      element('summary', { textContent: 'Preview what visitors will see' }),
      sharedArticle(snapshot),
    );
    const actions = element('div', { className: 'studio-pages-tools' });
    const linkArea = element('div', { className: 'studio-share-link' });
    const message = element('p', { role: 'status', className: 'studio-pages-message' });
    content.replaceChildren(state, info, excluded, linkArea, preview, message, actions);
    let busy = false;
    const work = async action => {
      if (busy) return;
      busy = true;
      message.textContent = '';
      actions.querySelectorAll('button').forEach(el => (el.disabled = true));
      try {
        share = await action();
      } catch (err) {
        message.textContent = err.message;
      } finally {
        busy = false;
        if (modal.open) draw();
      }
    };
    function draw() {
      state.textContent = share ? 'Published · anyone with the link' : 'Private · only you';
      actions.replaceChildren();
      linkArea.replaceChildren();
      if (share) {
        const url = shareUrl(share.token);
        const input = element('input', { className: 'input', value: url, readOnly: true, ariaLabel: 'Published link' });
        const visit = element('a', { className: 'btn btn-secondary', href: url, target: '_blank', rel: 'noopener noreferrer', textContent: 'Open link' });
        linkArea.append(
          input,
          button('Copy link', async () => {
            try {
              await navigator.clipboard.writeText(url);
              message.textContent = 'Link copied.';
            } catch {
              input.select();
              message.textContent = 'Link selected. Use your browser’s copy shortcut.';
            }
          }),
          visit,
        );
        actions.append(button('Unpublish', () => work(() => request(id, 'DELETE', null, share.token))));
      }
      const publish = button(
        share ? 'Publish update' : 'Publish to web',
        () =>
          work(() =>
            request(id, 'POST', {
              revision: page.revision,
              token: share?.token ?? null,
            }),
          ),
        'btn btn-primary',
      );
      publish.disabled = share?.source_revision === page.revision;
      actions.append(publish);
    }
    draw();
  } catch (err) {
    if (modal.open) content.replaceChildren(element('p', { textContent: err.message, role: 'alert' }));
  }
}
