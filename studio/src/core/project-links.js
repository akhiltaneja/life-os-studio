const providers = [
  ['github', 'GitHub', ['github.com', 'gist.github.com']],
  ['twitter', 'X / Twitter', ['x.com', 'twitter.com', 'mobile.twitter.com']],
  ['gitlab', 'GitLab', ['gitlab.com']],
  ['linkedin', 'LinkedIn', ['linkedin.com']],
  ['figma', 'Figma', ['figma.com']],
  ['youtube', 'YouTube', ['youtube.com', 'youtu.be']],
  ['instagram', 'Instagram', ['instagram.com']],
  ['message-circle', 'Discord', ['discord.com', 'discord.gg']],
  ['book-open', 'Notion', ['notion.so', 'notion.site']],
  ['file-text', 'Google Drive', ['drive.google.com', 'docs.google.com']],
];

export const PROJECT_LINK_FIELDS = [
  { icon: 'github', name: 'GitHub', placeholder: 'github.com/owner/repo' },
  { icon: 'globe', name: 'Website', placeholder: 'example.com' },
  { icon: 'twitter', name: 'X / Twitter', placeholder: 'x.com/handle' },
];

function parseLink(value, allowBare) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw || raw.length > 2048 || /[\s\\]/u.test(raw)) return null;
  const bare = allowBare && /^[\p{L}\d-]+(?:\.[\p{L}\d-]+)+(?::\d+)?(?:[/?#]|$)/u.test(raw);
  const address = bare ? 'https://' + raw : raw;
  if (!/^https:\/\//i.test(address)) return null;
  try {
    const url = new URL(address);
    if (url.username || url.password) return null;
    const host = url.hostname.replace(/^www\./, '').replace(/\.$/, '');
    if ((host === 'chatgpt.com' && /^\/codex(?:\/|$)/i.test(url.pathname)) || host === 'codex.openai.com') return null;
    return url;
  } catch {
    return null;
  }
}

function identify(url) {
  const host = url.hostname.replace(/^www\./, '').replace(/\.$/, '');
  const provider = providers.find(([, , hosts]) => hosts.includes(host) || (hosts.includes('notion.site') && host.endsWith('.notion.site')));
  return provider ? { icon: provider[0], name: provider[1] } : { icon: 'globe', name: host };
}

const cleanLabel = value => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, 120) : '');

export function projectLinks(project) {
  // An explicit empty list stays empty. Imported references are read only until the user saves.
  const source = Object.hasOwn(project, 'links') ? project.links : project.legacy?.references;
  const seen = new Set();
  const result = [];
  for (const ref of Array.isArray(source) ? source : []) {
    const url = parseLink(ref?.url, false);
    if (!url || seen.has(url.href)) continue;
    seen.add(url.href);
    const { icon, name } = identify(url);
    result.push({ url: url.href, label: cleanLabel(ref.label), icon, name });
  }
  return result;
}

export function projectLinkDrafts(project) {
  const remaining = projectLinks(project);
  const primary = PROJECT_LINK_FIELDS.map(field => {
    const index = remaining.findIndex(link => link.icon === field.icon);
    if (index === -1) return { url: '', label: '' };
    const [{ url, label }] = remaining.splice(index, 1);
    return { url, label };
  });
  return [...primary, ...remaining.map(({ url, label }) => ({ url, label }))];
}

export function validateProjectLinks(drafts) {
  const links = [];
  const seen = new Set();
  for (const [index, draft] of drafts.entries()) {
    const raw = draft.url.trim();
    if (!raw) continue;
    const url = parseLink(raw, true);
    if (!url) return { index, error: 'Enter a valid HTTPS web address.' };
    const { icon } = identify(url);
    const expected = PROJECT_LINK_FIELDS[index];
    if (expected && expected.icon !== 'globe' && expected.icon !== icon) return { index, error: `Enter a ${expected.name} URL here, or use Add another link.` };
    if (seen.has(url.href)) return { index, error: 'This link is already listed.' };
    seen.add(url.href);
    links.push({ url: url.href, label: cleanLabel(draft.label) });
  }
  return { links };
}
