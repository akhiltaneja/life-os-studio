import test from 'node:test';
import assert from 'node:assert/strict';
import { projectLinkDrafts, projectLinks, validateProjectLinks } from '../src/core/project-links.js';

const project = {
  legacy: {
    references: [
      { url: 'https://example.com', label: 'Live site' },
      { url: 'https://github.com/a/b' },
      { url: 'https://www.twitter.com/u' },
      { url: 'https://figma.com/file/abc' },
      { url: 'https://github.com/a/b', label: 'Duplicate' },
      { url: 'codex://threads/00000000-0000-4000-8000-000000000001' },
      { url: 'https://chatgpt.com/codex/tasks/example' },
      { url: 'https://a:b@example.com' },
      { url: 'https://github.com.example.com/' },
    ],
  },
};

test('existing web links get icons, duplicates and Codex links are omitted', () => {
  const links = projectLinks(project);
  assert.deepEqual(
    links.map(l => l.icon),
    ['globe', 'github', 'twitter', 'figma', 'globe'],
  );
  assert.equal(links[0].label, 'Live site');
  assert.equal(links[1].name, 'GitHub');
  assert.deepEqual(projectLinks({ ...project, links: [] }), []);
});

test('link fields load current links and support normalized URLs and optional labels', () => {
  const drafts = projectLinkDrafts(project);
  assert.deepEqual(
    drafts.slice(0, 3).map(d => d.url),
    ['https://github.com/a/b', 'https://example.com/', 'https://www.twitter.com/u'],
  );
  drafts[2].url = 'x.com/u';
  drafts.push({ url: 'youtu.be/video', label: ' A   demo ' });
  const { links } = validateProjectLinks(drafts);
  assert.equal(links.length, 6);
  assert.deepEqual(links[2], { url: 'https://x.com/u', label: '' });
  assert.deepEqual(links[5], { url: 'https://youtu.be/video', label: 'A demo' });
});

test('project links reject non-web protocols, mismatched slots, and duplicates', () => {
  const drafts = projectLinkDrafts({});
  drafts[0].url = 'https://github.com.example.com/repo';
  assert.match(validateProjectLinks(drafts).error, /GitHub/);
  drafts[0].url = 'github.com/a/b';
  drafts[1].url = 'javascript:alert(1)';
  assert.equal(validateProjectLinks(drafts).index, 1);
  drafts[1].url = 'https://github.com/a/b';
  assert.match(validateProjectLinks(drafts).error, /already listed/);
});
