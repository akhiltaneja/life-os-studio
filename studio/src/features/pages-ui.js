export function element(tag, options = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, options);
  node.append(...children);
  return node;
}

export const button = (label, action, className = 'btn btn-secondary') => element('button', { type: 'button', className, textContent: label, onclick: action });

export function pagesDialog(label) {
  const modal = element('dialog', { className: 'studio-pages-dialog' });
  modal.setAttribute('aria-label', label);
  const content = element('div', { className: 'studio-pages-dialog-body' });
  modal.append(
    element(
      'header',
      {},
      element('h2', { textContent: label }),
      button('Close', () => modal.close(), 'btn btn-ghost'),
    ),
    content,
  );
  document.body.append(modal);
  modal.addEventListener('close', () => modal.remove());
  modal.showModal();
  return { modal, content };
}
