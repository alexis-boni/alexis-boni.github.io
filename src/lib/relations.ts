import { slugifyTag } from './tags.ts';
import type { Post } from './search.ts';

export type GraphLinkKind = 'citation' | 'affinity';

export interface GraphNode {
  id: string;
  title: string;
  date: string;
  year: number;
  tags: string[];
  cites: string[];
  citedBy: number;
  affinity: number;
}

export interface GraphLink {
  source: string;
  target: string;
  kind: GraphLinkKind;
  weight: number;
}

export interface Graph {
  nodes: GraphNode[];
  links: GraphLink[];
}

/** Two posts need at least this many shared canonical tags to be linked by affinity. */
export const MIN_SHARED_TAGS = 2;

/** Keeps one broad tag from turning the graph into a hairball. */
export const MAX_AFFINITY_PER_NODE = 3;

// shortcut: reference-style and HTML links are not detected, upgrade to an AST walk if they matter.
const CODE = /```[\s\S]*?```|`[^`\n]*`/g;
const INTERNAL_LINK = /\]\(\s*\/archives\/([^)\s#?]+)/g;

/** Explicit references are the published post links written inside a post body. */
export function extractCitations(body: string, publishedSlugs: Iterable<string>): string[] {
  const canonical = new Map<string, string>();
  for (const slug of publishedSlugs) canonical.set(slug.toLowerCase(), slug);

  const text = String(body ?? '').replace(CODE, '');
  const found = new Set<string>();

  for (const match of text.matchAll(INTERNAL_LINK)) {
    let slug = match[1];
    try {
      slug = decodeURIComponent(slug);
    } catch {
      // malformed escape: keep the raw value and let the lookup fail
    }
    const target = canonical.get(slug.replace(/\/+$/, '').toLowerCase());
    if (target) found.add(target);
  }

  return [...found].sort();
}

export function buildGraph(posts: Post[], bodies: Map<string, string> = new Map()): Graph {
  const slugs = posts.map((post) => post.slug);
  const tagSets = new Map<string, Set<string>>();
  for (const post of posts) {
    tagSets.set(post.slug, new Set((post.tags ?? []).map(slugifyTag).filter(Boolean)));
  }

  const cites = new Map<string, string[]>();
  const citedBy = new Map<string, number>(slugs.map((slug) => [slug, 0]));

  for (const post of posts) {
    const targets = extractCitations(bodies.get(post.slug) ?? '', slugs).filter((slug) => slug !== post.slug);
    cites.set(post.slug, targets);
    for (const target of targets) citedBy.set(target, (citedBy.get(target) ?? 0) + 1);
  }

  const citations: GraphLink[] = [];
  for (const [source, targets] of cites) {
    for (const target of targets) citations.push({ source, target, kind: 'citation', weight: 1 });
  }

  const candidates: GraphLink[] = [];
  for (let i = 0; i < slugs.length; i++) {
    for (let j = i + 1; j < slugs.length; j++) {
      const shared = sharedTagCount(tagSets.get(slugs[i])!, tagSets.get(slugs[j])!);
      if (shared >= MIN_SHARED_TAGS) {
        candidates.push({ source: slugs[i], target: slugs[j], kind: 'affinity', weight: shared });
      }
    }
  }

  // strongest ties first, then at most a few per node
  candidates.sort(
    (a, b) => b.weight - a.weight || a.source.localeCompare(b.source) || a.target.localeCompare(b.target),
  );
  const affinityPerNode = new Map<string, number>();
  const affinities: GraphLink[] = [];
  for (const link of candidates) {
    const from = affinityPerNode.get(link.source) ?? 0;
    const to = affinityPerNode.get(link.target) ?? 0;
    if (from >= MAX_AFFINITY_PER_NODE || to >= MAX_AFFINITY_PER_NODE) continue;
    affinityPerNode.set(link.source, from + 1);
    affinityPerNode.set(link.target, to + 1);
    affinities.push(link);
  }

  const nodes: GraphNode[] = posts.map((post) => {
    const date = new Date(post.date);
    return {
      id: post.slug,
      title: post.title,
      date: post.date,
      year: Number.isNaN(date.getTime()) ? 0 : date.getUTCFullYear(),
      tags: post.tags ?? [],
      cites: cites.get(post.slug) ?? [],
      citedBy: citedBy.get(post.slug) ?? 0,
      affinity: affinityPerNode.get(post.slug) ?? 0,
    };
  });

  return { nodes, links: [...citations, ...affinities] };
}

function sharedTagCount(a: Set<string>, b: Set<string>): number {
  let shared = 0;
  for (const tag of a) if (b.has(tag)) shared++;
  return shared;
}
