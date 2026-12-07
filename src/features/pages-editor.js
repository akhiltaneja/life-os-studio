import { Editor, Node } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { TaskItem } from '@tiptap/extension-task-item';
import { TaskList } from '@tiptap/extension-task-list';
import { button, element, pagesDialog } from './pages.js';
import { FILE_TYPES, validDoc, webUrl } from './pages-model.js';
import { blankTable, tableView } from './pages-table.js';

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
            tableView(dom, data, setData, !row.archived, onError);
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
              image.style.width = Math.max(20, Math.min(100, Number(data.width) || 70)) + '%';
              const caption = element('span', { textContent: 'Loading image…' });
              const figure = element('figure', {}, image, caption);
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
                const resize = element('input', { type: 'range', min: '20', max: '100', value: Number(data.width) || 70 });
                resize.oninput = () => {
                  image.style.width = resize.value + '%';
                };
                resize.onchange = () => setData({ ...data, width: Number(resize.value) }, false);
                dom.append(element('label', { className: 'studio-pages-image-size' }, 'Image width', resize));
              }
            }
          }
          if (!row.archived) {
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

  function addBlock(kind, data) {
    if (disposed || !editor.isEditable) return;
    editor
      .chain()
      .focus()
      .insertContent([{ type: 'studioBlock', attrs: { kind, data } }, { type: 'paragraph' }])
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
  function chooseFile(image) {
    const picker = element('input', { type: 'file', accept: (image ? options.IMAGE_TYPES : FILE_TYPES).join(',') });
    picker.onchange = async () => {
      const file = picker.files[0];
      if (!file) return;
      const status = element('span', { textContent: 'Uploading ' + file.name + '…' });
      status.setAttribute('role', 'status');
      toolbar.append(status);
      try {
        const data = await options.upload(file);
        addBlock(image ? 'image' : 'file', data);
      } catch (error) {
        onError(error);
      } finally {
        status.remove();
      }
    };
    picker.click();
  }
  const commands = [
    ['Text', () => editor.chain().focus().setParagraph().run()],
    ...[1, 2, 3].map(level => ['Heading ' + level, () => editor.chain().focus().setHeading({ level }).run()]),
    ['Bullet list', () => editor.chain().focus().toggleBulletList().run()],
    ['Numbered list', () => editor.chain().focus().toggleOrderedList().run()],
    ['To-do list', () => editor.chain().focus().toggleTaskList().run()],
    ['Image', () => chooseFile(true)],
    ['File attachment', () => chooseFile(false)],
    ['Web bookmark', addBookmark],
    ['Table', () => addBlock('table', blankTable())],
    ['Project', () => options.onProject(data => addBlock('project', data))],
    ['Subpage', () => options.onSubpage(data => addBlock('page', data))],
  ];
  function insertMenu() {
    const { modal, content } = pagesDialog('Add a block');
    const search = element('input', { className: 'input', placeholder: 'Search blocks…', ariaLabel: 'Search blocks' });
    const results = element('div', { className: 'studio-pages-picker' });
    const run = action => {
      modal.close();
      action();
    };
    const filter = () => commands.filter(([label]) => label.toLowerCase().includes(search.value.trim().toLowerCase()));
    const draw = () => {
      results.replaceChildren(...filter().map(([label, action]) => button(label, () => run(action), 'studio-pages-choice')));
      if (!results.childElementCount) results.append(element('p', { textContent: 'No matching blocks.' }));
    };
    search.oninput = draw;
    search.onkeydown = event => {
      if (event.key === 'Enter' && filter().length) {
        event.preventDefault();
        run(filter()[0][1]);
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        results.querySelector('button')?.focus();
      }
    };
    results.onkeydown = event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        (event.key === 'ArrowDown' ? event.target.nextElementSibling : event.target.previousElementSibling || search)?.focus();
      }
    };
    content.append(search, results);
    draw();
    search.focus();
  }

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
      handleKeyDown: (view, event) => {
        if (row.archived || event.isComposing || event.key !== '/' || event.ctrlKey || event.metaKey) return false;
        const { $from } = view.state.selection;
        if ($from.parent.type.name !== 'paragraph' || $from.parent.textContent.length) return false;
        event.preventDefault();
        insertMenu();
        return true;
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getJSON()),
  });
  if (!row.archived)
    toolbar.append(button('+ Add block', insertMenu), element('span', { className: 'studio-pages-hint', textContent: 'Type / on a blank line' }));
  return {
    getJSON: () => editor.getJSON(),
    refreshReferences: () => references.forEach(refresh => refresh()),
    destroy: () => {
      disposed = true;
      editor.destroy();
    },
  };
}
