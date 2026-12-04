import assert from 'node:assert/strict';
import { buildGraph, extractCitations, MAX_AFFINITY_PER_NODE } from '../src/lib/relations.ts';
import { slugifyTag } from '../src/lib/tags.ts';
import { formatDisplayDate, formatLongDate } from '../src/lib/format.ts';
import { searchPosts } from '../src/lib/search.ts';
import { rehypeCodeTabs } from '../src/plugins/code-tabs.ts';

const post = (slug, date, tags = []) => ({ slug, title: slug, date, excerpt: '', tags });

// tag normalization: same topic, different spellings, one identity
assert.equal(slugifyTag('React'), slugifyTag('react'));
assert.equal(slugifyTag('react_native'), slugifyTag('React Native'));

// citations keep their direction and only resolve to published posts
const published = ['post-a', 'post-b'];
const body = [
  'See [post b](/archives/post-b) and [again](/archives/post-b/#section).',
  'Unknown: [draft](/archives/post-c).',
  '```md',
  '[example](/archives/post-b)',
  '```',
].join('\n');
const cited = extractCitations(body, published);
assert.deepEqual(cited, ['post-b'], 'fenced code must not create citations');

const inline = extractCitations('Example: `[fake](/archives/post-a)`.', published);
assert.deepEqual(inline, [], 'inline code must not create citations');

// affinity needs at least two shared canonical tags
const graph = buildGraph(
  [post('a', '2026-01-02', ['React', 'tests']), post('b', '2026-01-01', ['react_native', 'ESM']), post('c', '2026-01-01', ['react'])],
  new Map([['a', '[b](/archives/b)'], ['b', '[itself](/archives/b)']]),
);
const affinity = graph.links.filter((link) => link.kind === 'affinity');
assert.deepEqual(affinity, [], 'one shared tag is not enough, and React/react_native do not match');

const themed = buildGraph([
  post('a', '2026-01-01', ['react', 'tests']),
  post('b', '2026-01-02', ['React', 'Tests']),
]);
assert.equal(themed.links.length, 1);
assert.equal(themed.links[0].kind, 'affinity');
assert.equal(themed.links[0].weight, 2, 'weight is the number of shared tags');
assert.equal(themed.nodes.find((node) => node.id === 'b').affinity, 1);

const citationGraph = buildGraph(
  [post('a', '2026-01-01'), post('b', '2026-02-01')],
  new Map([['a', '[b](/archives/b)'], ['b', '[a](/archives/a)']]),
);
assert.deepEqual(citationGraph.links.map((link) => `${link.source}->${link.target}`), ['a->b', 'b->a']);
assert.equal(citationGraph.nodes.find((node) => node.id === 'a').citedBy, 1);
assert.equal(citationGraph.nodes.find((node) => node.id === 'b').citedBy, 1);
assert.deepEqual(citationGraph.nodes.find((node) => node.id === 'a').cites, ['b']);

// a broad tag cannot flood one node with affinity edges
const crowded = buildGraph(
  ['a', 'b', 'c', 'd', 'e'].map((slug, index) => post(slug, `2026-01-0${index + 1}`, ['p', 'q', 'r'])),
);
assert.ok(crowded.links.length <= 7, `expected at most 7 affinity edges, got ${crowded.links.length}`);
for (const node of crowded.nodes) {
  assert.ok(node.affinity <= MAX_AFFINITY_PER_NODE, `${node.id} exceeds the affinity cap`);
}

// years come from the UTC date, not the local clock
const newYear = buildGraph([post('ny', '2026-01-01')]).nodes[0];
assert.equal(newYear.year, 2026);

// dates render in UTC, so a western build machine cannot shift them a day
assert.equal(formatLongDate(new Date('2026-09-01T00:00:00Z')), 'September 1, 2026');
assert.equal(formatDisplayDate('2026-09-01'), 'Sep 1, 2026');

// search ranks title matches first, requires every word, and sorts an empty query by date
const searchable = [post('a', '2026-01-01', ['react']), post('b', '2026-02-01')];
searchable[0].title = 'React patterns';
searchable[0].excerpt = 'A guide';
searchable[1].title = 'Other';
searchable[1].excerpt = 'Mentions react in passing';
assert.equal(searchPosts(searchable, 'react')[0].slug, 'a');
assert.equal(searchPosts(searchable, 'react patterns').length, 1);
assert.equal(searchPosts(searchable, 'react missing').length, 0);
assert.equal(searchPosts(searchable, '')[0].slug, 'b');

// the search index includes post bodies, not just title and excerpt
const bodyPost = post('c', '2026-03-01');
bodyPost.body = 'A rare terminal phrase lives only in the body.';
assert.equal(searchPosts([bodyPost], 'terminal').length, 1);

// words match by prefix, not by any substring inside another word
const falsePositive = post('d', '2026-03-02');
falsePositive.body = 'rel="noopener noreferrer"';
assert.equal(searchPosts([falsePositive], 'pene').length, 0, 'pene must not match noopener');
const prefixPost = post('e', '2026-03-03');
prefixPost.body = 'Designing maintainable systems';
assert.equal(searchPosts([prefixPost], 'maintain').length, 1, 'prefix searches still work');

// code tabs: two widgets with the same group name need separate radio groups
const frame = () => ({ type: 'element', tagName: 'div', properties: { className: ['expressive-code'] }, children: [] });
const marker = () => ({
  type: 'element',
  tagName: 'div',
  properties: { className: ['ec-tabs'], 'data-ec-group': 'run', 'data-ec-labels': '["a","b"]' },
  children: [],
});
const tabsTree = { type: 'root', children: [marker(), frame(), frame(), marker(), frame(), frame()] };
rehypeCodeTabs()(tabsTree);
const radioNames = [];
const collectRadios = (node) => {
  if (node.properties?.type === 'radio') radioNames.push(node.properties.name);
  for (const child of node.children ?? []) collectRadios(child);
};
collectRadios(tabsTree);
const radioCounts = {};
for (const name of radioNames) radioCounts[name] = (radioCounts[name] ?? 0) + 1;
assert.equal(Object.keys(radioCounts).length, 2, 'two widgets need distinct radio names');
assert.deepEqual(Object.values(radioCounts), [2, 2], 'each widget keeps two radios');

console.log('content checks passed');
