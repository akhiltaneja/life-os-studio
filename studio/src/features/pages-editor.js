import { Editor, Node } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { TaskItem } from '@tiptap/extension-task-item';
import { TaskList } from '@tiptap/extension-task-list';
import { button, element, pagesDialog } from './pages-ui.js';
import { FILE_TYPES, validDoc, webUrl } from './pages-model.js';
import { blankTable, tableView } from './pages-table.js';
import { createBlockControls } from './pages-block-controls.js';

export function buildEditor(options) {
  const { surface, toolbar, row, onChange, onError } = options;
  const references = new Set();
  let editor;
  let disposed = false;
  const extension = Node.create({
    name: 'studioBlock',
    group: 'block',
    atom: true,
    addAttributes: () => ({ kind: { default: null }, data: { default: null } }),
    parseHTML: () => [
      {
        tag: 'div[data-studio-block]',
        getAttrs: el => {
          try {
            const attrs = JSON.parse(el.dataset.studioBlock);
            return validDoc({ type: 'doc', content: [{ type: 'studioBlock', attrs }] }) ? attrs : false;
          } catch {
            return false;
          }
        },
      },
    ],
    renderHTML: ({ node }) => ['div', { 'data-studio-block': JSON.stringify(node.attrs) }, node.attrs.data?.label || node.attrs.kind || 'Block'],
    addNodeView:
      () =>
      ({ node, editor, getPos }) => {
        const dom = element('section', { className: 'studio-pages-block', contentEditable: 'false' });
        let current = node;
        let localEdit = false;
        let refButton;
        let paintId = 0;
        const currentData = () => current.attrs.data || {};
        function setData(data, repaint = true) {
          const position = getPos();
          if (typeof position !== 'number' || editor.isDestroyed) return;
          localEdit = !repaint;
          editor.view.dispatch(editor.state.tr.setNodeMarkup(position, undefined, { ...current.attrs, data }));
          localEdit = false;
        }
        function remove() {
          const position = getPos();
          if (typeof position !== 'number') return;
          if (current.attrs.kind === 'table' && !window.confirm('Remove this table from the page?')) return;
          editor
            .chain()
            .focus()
            .deleteRange({ from: position, to: position + current.nodeSize })
            .run();
        }
        function refresh() {
          if (!refButton) return;
          const { id } = currentData();
          const project = current.attrs.kind === 'project';
          const target = project ? options.project(id) : options.page(id);
          refButton.textContent = target ? (project ? '▣  ' + target.name : '↳  ' + target.title) : project ? 'Project unavailable' : 'Subpage unavailable';
          refButton.disabled = !target;
        }
        function paint() {
          const paintRevision = ++paintId;
          references.delete(refresh);
          refButton = null;
          dom.replaceChildren();
          const { kind } = current.attrs;
          const data = currentData();
          dom.classList.toggle('studio-pages-table-block', kind === 'table');
          if (kind === 'project' || kind === 'page') {
            refButton = button('', () => (kind === 'project' ? options.openProject(data.id) : options.openPage(data.id)), 'studio-pages-choice');
            dom.append(refButton);
            references.add(refresh);
            refresh();
          } else if (kind === 'bookmark') {
            const href = webUrl(data.url);
            if (href)
              dom.append(
                element(
                  'a',
                  { className: 'studio-pages-choice', href, target: '_blank', rel: 'noopener noreferrer' },
                  element('strong', { textContent: data.label || new URL(href).hostname }),
                  element('small', { textContent: new URL(href).hostname }),
                ),
              );
          } else if (kind === 'table') {
            tableView(dom, data, setData, !row.archived, onError, {
              remove,
              duplicate: () => {
                const position = getPos();
                if (typeof position === 'number')
                  editor
                    .chain()
                    .focus()
                    .insertContentAt(position + current.nodeSize, current.toJSON())
                    .run();
              },
            });
          } else if (kind === 'image' || kind === 'file') {
            if (kind === 'file') {
              dom.append(
                button(
                  '↓  ' + (data.label || 'Attachment'),
                  async event => {
                    const control = event.currentTarget;
                    control.disabled = true;
                    try {
                      const url = new URL(await options.assetUrl(data.id));
                      url.searchParams.set('download', data.label || 'Attachment');
                      const link = element('a', { href: url.href, rel: 'noopener noreferrer' });
                      document.body.append(link);
                      link.click();
                      link.remove();
                    } catch (error) {
                      onError(error);
                    } finally {
                      control.disabled = false;
                    }
                  },
                  'studio-pages-choice',
                ),
              );
            } else {
              const image = element('img', { alt: data.label || 'Page image', decoding: 'async' });
              const clampWidth = value => Math.max(20, Math.min(100, Math.round(value)));
              let width = clampWidth(Number(data.width) || 70);
              const preview = element('div', { className: 'studio-pages-image-preview' }, image);
              preview.style.width = width + '%';
              const caption = element('span', { textContent: 'Loading image…' });
              const figure = element('figure', {}, preview, caption);
              image.hidden = true;
              const load = () => {
                caption.replaceChildren('Loading image…');
                options
                  .assetUrl(data.id)
                  .then(src => {
                    if (paintRevision !== paintId || editor.isDestroyed) return;
                    image.onload = () => {
                      image.hidden = false;
                      caption.hidden = true;
                    };
                    image.onerror = () => {
                      image.hidden = true;
                      caption.hidden = false;
                      caption.replaceChildren(button('Retry image', load));
                    };
                    image.src = src;
                  })
                  .catch(() => {
                    caption.replaceChildren(button('Retry image', load));
                  });
              };
              load();
              dom.append(figure);
              if (!row.archived) {
                const resize = button('↔', null, 'studio-pages-image-handle');
                resize.setAttribute('aria-label', 'Resize image with left and right arrow keys, or drag');
                const previewWidth = value => {
                  width = clampWidth(value);
                  preview.style.width = width + '%';
                  resize.title = 'Image width: ' + width + '%';
                };
                const commit = () => setData({ ...currentData(), width }, false);
                let drag;
                resize.onpointerdown = event => {
                  if (event.button !== 0) return;
                  event.preventDefault();
                  drag = { x: event.clientX, width, full: Math.max(1, figure.clientWidth) };
                  resize.setPointerCapture(event.pointerId);
                };
                resize.onpointermove = event => {
                  if (drag) previewWidth(drag.width + ((event.clientX - drag.x) / drag.full) * 100);
                };
                resize.onpointerup = () => {
                  if (drag) {
                    drag = null;
                    commit();
                  }
                };
                resize.onpointercancel = () => {
                  if (drag) {
                    previewWidth(drag.width);
                    drag = null;
                  }
                };
                resize.onkeydown = event => {
                  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
                  event.preventDefault();
                  previewWidth(width + (event.key === 'ArrowLeft' ? -5 : 5));
                  commit();
                };
                previewWidth(width);
                preview.append(resize);
              }
            }
          }
          if (!row.archived && kind !== 'table') {
            const removeButton = button('×', remove, 'btn btn-ghost studio-pages-block-remove');
            removeButton.setAttribute('aria-label', 'Remove ' + kind + ' block');
            dom.append(removeButton);
          }
        }
        paint();
        return {
          dom,
          stopEvent: event => !['dragstart', 'drop'].includes(event.type),
          ignoreMutation: () => true,
          update: next => {
            if (next.type !== current.type || next.attrs.kind !== current.attrs.kind) return false;
            const changed = JSON.stringify(next.attrs.data) !== JSON.stringify(current.attrs.data);
            current = next;
            if (changed && !localEdit) paint();
            return true;
          },
          destroy: () => {
            ++paintId;
            references.delete(refresh);
          },
        };
      },
  });

  function addBlock(kind, data, at) {
    if (disposed || !editor.isEditable) return;
    const state = editor.state;
    const pos = Number.isInteger(at) ? Math.min(at, state.doc.content.size) : state.selection.from;
    const $pos = state.doc.resolve(pos);
    const range =
      $pos.parent.type.name === 'paragraph' && !$pos.parent.content.size
        ? { from: $pos.before(), to: $pos.after() }
        : state.selection.from === pos && !Number.isInteger(at)
          ? { from: state.selection.from, to: state.selection.to }
          : pos;
    editor
      .chain()
      .focus()
      .insertContentAt(range, [{ type: 'studioBlock', attrs: { kind, data } }, { type: 'paragraph' }])
      .run();
  }
  function addBookmark() {
    const { modal, content } = pagesDialog('Add web bookmark');
    const form = element('form');
    const href = element('input', { type: 'url', className: 'input', placeholder: 'https://example.com', maxLength: 2048, required: true });
    const label = element('input', { className: 'input', placeholder: 'Optional', maxLength: 250 });
    const error = element('p', { className: 'studio-pages-message' });
    error.setAttribute('role', 'alert');
    form.append(
      element('label', {}, 'URL', href),
      element('label', {}, 'Label', label),
      error,
      element('button', { type: 'submit', className: 'btn btn-primary', textContent: 'Add bookmark' }),
    );
    form.onsubmit = event => {
      event.preventDefault();
      const url = webUrl(href.value);
      if (!url) {
        error.textContent = 'Enter a valid HTTP or HTTPS link.';
        return;
      }
      modal.close();
      addBlock('bookmark', { label: label.value.trim(), url });
    };
    content.append(form);
    href.focus();
  }
  async function uploadFile(file, pos) {
    if (!file || !editor.isEditable) return;
    const status = element('span', { textContent: 'Uploading ' + file.name + '…' });
    toolbar.append(status);
    const mapPosition = ({ transaction }) => {
      pos = transaction.mapping.map(pos);
    };
    editor.on('transaction', mapPosition);
    try {
      const data = await options.upload(file);
      addBlock(options.IMAGE_TYPES.includes(file.type) ? 'image' : 'file', data, pos);
    } catch (error) {
      if (!disposed) onError(error);
    } finally {
      editor.off('transaction', mapPosition);
      status.remove();
    }
  }
  function chooseFile(image) {
    const picker = element('input', { type: 'file', accept: (image ? options.IMAGE_TYPES : FILE_TYPES).join(',') });
    const pos = editor.state.selection.from;
    picker.onchange = () => uploadFile(picker.files[0], pos);
    picker.click();
  }
  const commands = [
    ['Text', () => editor.chain().focus().setParagraph().run()],
    ...[1, 2, 3].map(level => ['Heading ' + level, () => editor.chain().focus().setHeading({ level }).run()]),
    ['Bullet list', () => editor.chain().focus().toggleBulletList().run()],
    ['Numbered list', () => editor.chain().focus().toggleOrderedList().run()],
    ['To-do list', () => editor.chain().focus().toggleTaskList().run(), 'checkbox check todo'],
    ['Quote', () => editor.chain().focus().toggleBlockquote().run()],
    ['Divider', () => editor.chain().focus().setHorizontalRule().run()],
    ['Image', () => chooseFile(true)],
    ['File attachment', () => chooseFile(false)],
    ['Web bookmark', addBookmark],
    ['Table', () => addBlock('table', blankTable())],
    ['Project', () => options.onProject(data => addBlock('project', data))],
    ['Subpage', () => options.onSubpage(data => addBlock('page', data)), 'page new child'],
  ];
  const controls = row.archived ? null : createBlockControls(surface, commands);

  editor = new Editor({
    element: surface,
    editable: !row.archived,
    content: row.doc,
    enableContentCheck: true,
    onContentError: ({ error }) => {
      throw error;
    },
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false, isAllowedUri: url => !!webUrl(url) } }),
      TaskList,
      TaskItem.configure({ nested: true }),
      extension,
    ],
    editorProps: {
      attributes: { 'aria-label': 'Page content', class: 'studio-pages-prose', spellcheck: 'true' },
      handleKeyDown: (_view, event) => controls?.keydown(event) || false,
      handlePaste: (view, event) => {
        if (!controls) return false;
        const { from, empty, $from } = view.state.selection;
        const file = event.clipboardData?.files[0];
        if (file) {
          uploadFile(file, from);
          return true;
        }
        const raw = event.clipboardData?.getData('text/plain').trim();
        const url = raw && !/\s/.test(raw) && webUrl(raw);
        if (!url || !empty || $from.parent.type.name !== 'paragraph' || $from.parent.content.size) return false;
        editor.commands.insertContent({ type: 'text', text: raw, marks: [{ type: 'link', attrs: { href: url } }] });
        const end = editor.state.selection.from;
        controls.bookmark(view.coordsAtPos(end), () => {
          const $start = editor.state.doc.resolve(from);
          if (editor.state.doc.textBetween(from, end) !== raw || $start.parent.textContent !== raw) return;
          editor.commands.deleteRange({ from, to: end });
          addBlock('bookmark', { url }, from);
        });
        return true;
      },
      handleDrop: (view, event) => {
        const file = event.dataTransfer?.files[0];
        if (!controls || !file) return false;
        const target = view.posAtCoords({ left: event.clientX, top: event.clientY });
        uploadFile(file, target?.pos ?? view.state.selection.from);
        return true;
      },
    },
    onTransaction: event => controls?.update(event),
    onUpdate: ({ editor }) => onChange(editor.getJSON()),
  });
  controls?.connect(editor);
  return {
    focus: () => editor.commands.focus('start'),
    startWith(command) {
      if (!editor.isEditable || disposed) return;
      if (command === 'more') {
        editor.chain().setTextSelection(1).focus().run();
        controls?.openInsert();
        return;
      }
      const item = commands.find(([label]) => label === command);
      if (item) {
        editor.chain().setTextSelection(1).focus().run();
        item[1]();
      }
    },
    getJSON: () => editor.getJSON(),
    refreshReferences: () => references.forEach(refresh => refresh()),
    destroy: () => {
      disposed = true;
      controls?.destroy();
      editor.destroy();
    },
  };
}
