import { ic } from '../core/icons.js';
import { esc } from '../core/utils.js';
import { PAGE_COVERS, PAGE_EMOJIS, PAGE_ICONS, suggestedCover } from './page-appearance.js';
import { button, element, pagesDialog } from './pages-ui.js';

export function pageIconMarkup(icon, size = 15) {
  if (icon?.type === 'emoji') return `<span class="studio-page-emoji" aria-hidden="true">${esc(icon.value)}</span>`;
  return ic(icon?.type === 'symbol' ? icon.value : 'file-text', size);
}

const shapes = {
  circuit:
    '<path d="M0 280H230l82-82h170l110-110h350M1500 260h-240l-90-90H990l-78 78H760M370 0v105l76 75M1100 0v87l-60 60" stroke-width="4" fill="none"/><circle cx="592" cy="88" r="9"/><circle cx="760" cy="248" r="9"/><circle cx="446" cy="180" r="9"/>',
  market:
    '<path d="M0 243l155-24 107 13 119-80 117 39 123-84 125 32 139-63 127 24 131-51 134 11 223-51" stroke-width="6" fill="none"/><path d="M0 280h1500M0 190h1500M0 100h1500" opacity=".25" fill="none"/>',
  orbit:
    '<circle cx="930" cy="165" r="84" opacity=".36"/><ellipse cx="930" cy="165" rx="278" ry="68" fill="none" transform="rotate(-15 930 165)" stroke-width="4"/><circle cx="690" cy="207" r="13"/><circle cx="1200" cy="100" r="8"/><circle cx="510" cy="108" r="4"/>',
  dawn: '<circle cx="1010" cy="130" r="78" opacity=".8"/><path d="M0 287q260-164 520-39t490-11q225-123 490 7v90H0z" opacity=".52"/><path d="M0 284q340-48 570 40H0z" opacity=".55"/>',
  hills:
    '<path d="M0 305l270-144 194 115 238-207 263 225 141-133 394 144v25H0z" opacity=".64"/><path d="M0 321l195-75 229 70 215-101 204 105 397-106 260 106v10H0z" opacity=".42"/><circle cx="1114" cy="88" r="41" opacity=".76"/>',
  roast:
    '<g fill="none" stroke-width="5" opacity=".65"><ellipse cx="872" cy="200" rx="114" ry="71" transform="rotate(-26 872 200)"/><path d="M780 244c30-78 111-33 181-89"/><ellipse cx="1120" cy="98" rx="85" ry="48" transform="rotate(24 1120 98)"/><path d="M1042 65c60 7 70 82 156 69"/></g>',
};

export function galleryCover(key) {
  const [label, from, to, ink] = PAGE_COVERS[key] || PAGE_COVERS.dawn;
  const cover = element('div', { className: 'studio-cover-art', role: 'img', ariaLabel: label });
  cover.style.background = `linear-gradient(125deg,${from},${to})`;
  cover.innerHTML = `<svg viewBox="0 0 1500 330" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" fill="${ink}" stroke="${ink}">${shapes[key] || shapes.dawn}</svg>`;
  return cover;
}

function imageUpload(content, upload, choose, label) {
  const status = element('p', { role: 'status', className: 'studio-pages-message' });
  const picker = element('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', ariaLabel: label });
  picker.onchange = async () => {
    const [file] = picker.files;
    if (!file) return;
    picker.disabled = true;
    status.textContent = 'Uploading…';
    try {
      choose({ type: 'upload', value: (await upload(file)).id });
    } catch (error) {
      status.textContent = error.message;
      picker.disabled = false;
    }
  };
  content.append(element('label', {}, label, picker), status);
}

export function showPageIconPicker(upload, apply, current) {
  const { modal, content } = pagesDialog('Page icon');
  const pick = value => {
    if (!modal.open) return;
    apply(value);
    modal.close();
  };
  const tabs = element('div', { className: 'studio-page-picker-tabs' });
  const panel = element('div');
  let mode = current?.type === 'symbol' ? 'Icons' : 'Emoji';
  const modes = ['Emoji', 'Icons', 'Upload'];
  function draw() {
    tabs.replaceChildren(
      ...modes.map(name =>
        button(
          name,
          () => {
            mode = name;
            draw();
          },
          mode === name ? 'btn btn-secondary' : 'btn btn-ghost',
        ),
      ),
      ...(current ? [button('Remove', () => pick(null), 'btn btn-ghost')] : []),
    );
    panel.replaceChildren();
    if (mode === 'Upload') return imageUpload(panel, upload, pick, 'Upload icon image');
    const input = element('input', { className: 'input', type: 'search', placeholder: 'Filter…', ariaLabel: 'Filter page icons' });
    const grid = element('div', { className: 'studio-page-icon-grid' });
    const source = mode === 'Emoji' ? PAGE_EMOJIS : PAGE_ICONS.map(name => [name, name.replaceAll('-', ' ')]);
    const type = mode === 'Emoji' ? 'emoji' : 'symbol';
    const render = () => {
      const q = input.value.trim().toLowerCase();
      grid.replaceChildren(
        ...source
          .filter(([symbol, name]) => !q || symbol.includes(q) || name.toLowerCase().includes(q))
          .map(([value, name]) => {
            const option = button('', () => pick({ type, value }), 'ibtn studio-page-icon-option');
            option.innerHTML = pageIconMarkup({ type, value }, 20);
            option.title = name;
            option.setAttribute('aria-label', name);
            return option;
          }),
      );
    };
    input.oninput = render;
    panel.append(input, grid);
    render();
    input.focus();
  }
  content.append(tabs, panel);
  draw();
}

export function showPageCoverPicker(title, upload, apply, current) {
  const { modal, content } = pagesDialog('Page cover');
  const pick = value => {
    if (!modal.open) return;
    apply(value);
    modal.close();
  };
  const controls = element(
    'div',
    { className: 'studio-page-picker-tabs' },
    button('Suggest a cover', () => pick({ type: 'gallery', value: suggestedCover(title, current?.value) })),
    ...(current ? [button('Remove cover', () => pick(null), 'btn btn-ghost')] : []),
  );
  const grid = element('div', { className: 'studio-page-cover-grid' });
  for (const [key, [label]] of Object.entries(PAGE_COVERS)) {
    const item = button('', () => pick({ type: 'gallery', value: key }), 'studio-page-cover-option');
    item.append(galleryCover(key), element('span', { textContent: label }));
    grid.append(item);
  }
  content.append(controls, grid);
  imageUpload(content, upload, pick, 'Upload cover image');
}

let closeMenu;
export function showPageMenu(anchor, point, groups, edited) {
  closeMenu?.();
  const menu = element('div', { className: 'studio-page-context', role: 'menu', ariaLabel: 'Page' });
  menu.append(element('div', { className: 'studio-page-context-label', textContent: 'Page' }));
  const items = [];
  const outside = event => {
    if (!menu.contains(event.target)) close(false);
  };
  function close(restore = true) {
    menu.remove();
    document.removeEventListener('pointerdown', outside, true);
    window.removeEventListener('resize', resize);
    if (restore && anchor?.isConnected) anchor.focus({ preventScroll: true });
    if (closeMenu === close) closeMenu = null;
  }
  const resize = () => close(false);
  closeMenu = close;
  for (const [index, group] of groups.entries()) {
    if (index) menu.append(element('div', { className: 'msep', role: 'separator' }));
    for (const [label, icon, action] of group) {
      const item = button(
        '',
        () => {
          close();
          action();
        },
        'mi',
      );
      item.setAttribute('role', 'menuitem');
      item.innerHTML = ic(icon, 15);
      item.append(element('span', { textContent: label }));
      menu.append(item);
      items.push(item);
    }
  }
  if (edited) menu.append(element('div', { className: 'studio-page-context-label', textContent: 'Last edited · ' + edited }));
  menu.onkeydown = event => {
    if (['Escape', 'Tab'].includes(event.key)) {
      event.preventDefault();
      close();
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      const i = items.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (items.length + i + (event.key === 'ArrowDown' ? 1 : -1)) % items.length;
      items[next]?.focus();
    }
  };
  document.body.append(menu);
  const rect = anchor.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(point?.x ?? rect.left, innerWidth - menu.offsetWidth - 8)) + 'px';
  menu.style.top = Math.max(8, Math.min(point?.y ?? rect.bottom, innerHeight - menu.offsetHeight - 8)) + 'px';
  document.addEventListener('pointerdown', outside, true);
  window.addEventListener('resize', resize);
  items[0]?.focus({ preventScroll: true });
}
