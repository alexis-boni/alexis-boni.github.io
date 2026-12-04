import assert from 'node:assert/strict';
import { buildGraph, extractCitations, MAX_AFFINITY_PER_NODE } from '../src/lib/relations.ts';
import { slugifyTag } from '../src/lib/tags.ts';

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

console.log('relations checks passed');
