import { Selection } from '@tiptap/pm/state';

export function slashMatch(text) {
  const match = /(?:^|[^\S\n])\/([\p{L}\p{N} -]{0,42})$/u.exec(text);
  return match ? { query: match[1], size: match[1].length + 1 } : null;
}

export function moveTopBlock(tr, from, to) {
  const source = tr.doc.resolve(from);
  const destination = tr.doc.resolve(to);
  if (source.depth || destination.depth || source.textOffset || destination.textOffset) return false;
  const node = source.nodeAfter;
  if (!node || to === from || to === from + node.nodeSize) return false;
  tr.delete(from, from + node.nodeSize);
  const at = tr.mapping.map(to, -1);
  tr.insert(at, node);
  tr.setSelection(Selection.near(tr.doc.resolve(Math.min(at + 1, tr.doc.content.size))));
  return true;
}

export function createBlockControls(surface, commands) {
  const make = (tag, cls, label = '') => {
    const n = document.createElement(tag);
    n.className = cls;
    n.textContent = label;
    if (tag === 'button') n.type = 'button';
    return n;
  };
  const menu = make('div', 'studio-block-menu');
  const gutter = make('div', 'studio-block-gutter');
  const add = make('button', 'ibtn', '+');
  const grip = make('button', 'ibtn studio-block-grip', '⠿');
  add.setAttribute('aria-label', 'Add block below');
  grip.setAttribute('aria-label', 'Block actions');
  grip.draggable = true;
  menu.hidden = gutter.hidden = true;
  gutter.append(add, grip);
  surface.append(menu, gutter);
  let editor;
  let mode;
  let active;
  let dismissed;
  let current;
  let drag;
  let target;
  let shown = [];
  let selected = 0;
  let entriesKey = '';

  const menuPosition = (x, top, bottom) => {
    menu.style.left = Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = (bottom + menu.offsetHeight + 8 <= innerHeight ? bottom : Math.max(8, top - menu.offsetHeight - 4)) + 'px';
  };
  const activeButton = () => {
    [...menu.querySelectorAll('button')].forEach((item, i) => item.setAttribute('aria-selected', String(i === selected)));
    menu.querySelectorAll('button')[selected]?.scrollIntoView?.({ block: 'nearest' });
  };
  function paint(label, items, x, top, bottom, key) {
    if (entriesKey !== key) {
      entriesKey = key;
      selected = 0;
      shown = items;
      menu.replaceChildren(make('div', 'studio-block-menu-label', label));
      items.forEach(([name], i) => {
        const item = make('button', 'studio-block-menu-item', name);
        item.setAttribute('role', 'option');
        item.onmouseenter = () => {
          selected = i;
          activeButton();
        };
        item.onclick = () => choose(i);
        menu.append(item);
      });
      if (!items.length) menu.append(make('div', 'studio-block-menu-label', 'No matching blocks'));
    }
    menu.hidden = false;
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', label);
    activeButton();
    menuPosition(x, top, bottom);
  }
  function hide() {
    mode = null;
    active = null;
    entriesKey = '';
    menu.hidden = true;
  }
  function choose(i) {
    const item = shown[i];
    if (!item) return;
    const slash = mode === 'slash' ? active : null;
    hide();
    if (slash) editor.chain().deleteRange({ from: slash.from, to: slash.to }).run();
    item[1]();
  }
  function update() {
    if (!editor || editor.isDestroyed || editor.view.composing || !editor.isEditable || ['block', 'link', 'format', 'insert'].includes(mode)) return;
    const { selection } = editor.state;
    const { $from, empty, from } = selection;
    if (!empty) {
      if (!selection.node && editor.isFocused) {
        const rect = editor.view.coordsAtPos(from);
        mode = 'format';
        const format = [
          ['Bold', 'toggleBold'],
          ['Italic', 'toggleItalic'],
          ['Strikethrough', 'toggleStrike'],
          ['Inline code', 'toggleCode'],
        ];
        paint(
          'Format selection',
          format.map(([name, action]) => [name, () => editor.chain().focus()[action]().run()]),
          rect.left,
          rect.top,
          rect.bottom + 4,
          'format:' + from,
        );
        return;
      }
      if (mode === 'slash') hide();
      return;
    }
    const found = $from.parent.isTextblock && !$from.parent.type.spec.code && slashMatch($from.parent.textBetween(0, $from.parentOffset, '\n', '\n'));
    if (!found) {
      dismissed = null;
      if (mode === 'slash') hide();
      return;
    }
    const start = from - found.size;
    if (dismissed === start) return;
    const rect = editor.view.coordsAtPos(start);
    const q = found.query.trim().toLowerCase();
    const items = commands.filter(([name, , keywords = '']) => (name + ' ' + keywords).toLowerCase().includes(q));
    mode = 'slash';
    active = { from: start, to: from };
    paint('Insert a block', items, rect.left, rect.top, rect.bottom + 4, 'slash:' + found.query);
  }
  function keydown(event) {
    if (menu.hidden || event.isComposing) return false;
    if (event.key === 'Escape') {
      if (mode === 'slash') dismissed = active.from;
      const focusGrip = mode === 'block';
      hide();
      if (focusGrip) grip.focus({ preventScroll: true });
      return true;
    }
    if (mode === 'format' || event.altKey || event.metaKey || event.ctrlKey) return false;
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && shown.length) {
      selected = (shown.length + selected + (event.key === 'ArrowDown' ? 1 : -1)) % shown.length;
      activeButton();
      return true;
    }
    if (event.key === 'Enter' && shown.length) {
      choose(selected);
      return true;
    }
    return false;
  }
  const blockAt = el => [...editor.view.dom.children].find(child => child.contains(el));
  const boundary = el => {
    let pos = 0;
    const doc = editor.state.doc;
    for (let i = 0; i < doc.childCount; i++) {
      const node = doc.child(i);
      if (editor.view.nodeDOM(pos) === el) return { start: pos, end: pos + node.nodeSize, node };
      pos += node.nodeSize;
    }
    return null;
  };
  function showGutter() {
    if (!current?.isConnected || !editor.isEditable) return void (gutter.hidden = true);
    const rect = current.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) return void (gutter.hidden = true);
    gutter.hidden = false;
    gutter.style.left = Math.max(2, rect.left - gutter.offsetWidth - 4) + 'px';
    gutter.style.top = rect.top + 'px';
  }
  const pointer = event => {
    if (!editor?.isEditable || event.target.closest('.studio-block-gutter, .studio-block-menu')) return;
    if (mode === 'block' || drag) return;
    current = blockAt(event.target);
    showGutter();
  };
  function selectionGutter() {
    if (!editor?.isEditable || mode === 'block' || drag) return;
    const pos = editor.state.selection.$from;
    current = editor.view.nodeDOM(pos.depth ? pos.before(1) : pos.pos);
    showGutter();
  }
  function move(a, b) {
    const tr = editor.state.tr;
    if (moveTopBlock(tr, a, b)) editor.view.dispatch(tr.scrollIntoView());
    editor.commands.focus();
  }
  function clearDrag() {
    target?.classList.remove('studio-drop-before', 'studio-drop-after');
    target = drag = null;
  }
  surface.addEventListener('pointermove', pointer);
  menu.addEventListener('mousedown', event => event.preventDefault());
  gutter.addEventListener('mousedown', event => {
    if (event.target !== grip) event.preventDefault();
  });
  gutter.addEventListener('keydown', event => {
    if (mode === 'block' && keydown(event)) event.preventDefault();
  });
  add.onclick = () => {
    const b = current && boundary(current);
    if (!b) return;
    hide();
    if (b.node.type.name === 'paragraph' && !b.node.content.size)
      editor
        .chain()
        .focus()
        .setTextSelection(b.start + 1)
        .insertContent('/')
        .run();
    else
      editor
        .chain()
        .focus()
        .insertContentAt(b.end, { type: 'paragraph', content: [{ type: 'text', text: '/' }] })
        .run();
  };
  grip.onclick = () => {
    if (mode === 'block') return hide();
    const b = current && boundary(current);
    if (!b) return;
    const { nodeBefore, nodeAfter } = editor.state.doc.resolve(b.start);
    const after = editor.state.doc.resolve(b.end).nodeAfter;
    const items = [
      ...(nodeBefore ? [['Move up', () => move(b.start, b.start - nodeBefore.nodeSize)]] : []),
      ...(after ? [['Move down', () => move(b.start, b.end + after.nodeSize)]] : []),
      ['Duplicate', () => editor.chain().focus().insertContentAt(b.end, nodeAfter.toJSON()).run()],
      ...(b.node.isTextblock && !b.node.type.spec.code
        ? ['Text', 'Heading 1', 'Heading 2', 'Heading 3', 'Bullet list', 'Numbered list', 'To-do list'].map(name => [
            `Turn into ${name}`,
            () => {
              editor.commands.setTextSelection(b.start + 1);
              commands.find(([label]) => label === name)?.[1]();
            },
          ])
        : []),
      [
        'Remove block',
        () => {
          if (b.node.attrs.kind === 'table' && !window.confirm('Remove this table from the page?')) return;
          editor.chain().focus().deleteRange({ from: b.start, to: b.end }).run();
        },
      ],
    ];
    mode = 'block';
    const rect = grip.getBoundingClientRect();
    paint('Block actions', items, rect.left, rect.top, rect.bottom + 4, 'block:' + b.start);
  };
  grip.ondragstart = event => {
    drag = current && boundary(current);
    if (!drag) return event.preventDefault();
    hide();
    event.dataTransfer.setData('application/x-lifeos-block', 'move');
    event.dataTransfer.effectAllowed = 'move';
  };
  grip.ondragend = clearDrag;
  const onDragOver = event => {
    if (!drag) return;
    event.preventDefault();
    target?.classList.remove('studio-drop-before', 'studio-drop-after');
    target = blockAt(event.target);
    if (!target) return;
    const r = target.getBoundingClientRect();
    target.classList.add(event.clientY < r.top + r.height / 2 ? 'studio-drop-before' : 'studio-drop-after');
  };
  const onDrop = event => {
    if (!drag) return;
    event.preventDefault();
    event.stopPropagation();
    const b = target && boundary(target);
    const to = b && (target.classList.contains('studio-drop-before') ? b.start : b.end);
    const from = drag.start;
    clearDrag();
    if (b) move(from, to);
  };
  const outside = event => {
    if (!menu.hidden && !event.target.closest('.studio-block-menu, .studio-block-gutter')) hide();
  };
  const scroll = event => {
    if (menu.contains(event.target)) return;
    hide();
    showGutter();
  };
  surface.addEventListener('dragover', onDragOver);
  surface.addEventListener('drop', onDrop, true);
  document.addEventListener('pointerdown', outside);
  window.addEventListener('scroll', scroll, true);
  window.addEventListener('resize', scroll);
  return {
    connect(value) {
      editor = value;
    },
    update(event) {
      if (mode === 'format' && event?.transaction?.selectionSet) hide();
      if (['block', 'link', 'insert'].includes(mode) && event?.transaction?.docChanged) hide();
      update();
      selectionGutter();
    },
    keydown,
    openInsert() {
      if (!editor?.isEditable) return;
      const rect = editor.view.coordsAtPos(editor.state.selection.from);
      mode = 'insert';
      paint('Insert a block', commands, rect.left, rect.top, rect.bottom + 4, 'starter-insert');
    },
    bookmark(rect, convert) {
      mode = 'link';
      paint(
        'Pasted link',
        [
          ['Keep as link', () => editor.commands.focus()],
          ['Create bookmark', convert],
        ],
        rect.left,
        rect.top,
        rect.bottom + 4,
        'pasted-link',
      );
    },
    destroy() {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', scroll);
      surface.removeEventListener('pointermove', pointer);
      surface.removeEventListener('dragover', onDragOver);
      surface.removeEventListener('drop', onDrop, true);
      clearDrag();
      menu.remove();
      gutter.remove();
    },
  };
}
