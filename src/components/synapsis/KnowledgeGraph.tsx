import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ForceGraph2D, { type ForceGraphMethods, type NodeObject } from 'react-force-graph-2d';
import type { Graph, GraphLink, GraphNode } from '../../lib/relations';
import { withBase } from '../../lib/paths';

interface KnowledgeGraphProps {
  graph: Graph;
  years: number[];
}

interface Palette {
  background: string;
  foreground: string;
  accent: string;
  border: string;
  muted: string;
}

// used before the CSS tokens can be read (client-only island)
const FALLBACK_PALETTE: Palette = {
  background: '#0b0d12',
  foreground: '#e6e6e9',
  accent: '#8b5cf6',
  border: '#2a2b31',
  muted: '#9a9aa3',
};

function resolveColor(property: string): string {
  const probe = document.createElement('span');
  probe.style.color = `var(${property})`;
  probe.style.display = 'none';
  document.body.appendChild(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
}

function readPalette(): Palette {
  return {
    background: resolveColor('--background') || FALLBACK_PALETTE.background,
    foreground: resolveColor('--foreground') || FALLBACK_PALETTE.foreground,
    accent: resolveColor('--accent') || FALLBACK_PALETTE.accent,
    border: resolveColor('--border') || FALLBACK_PALETTE.border,
    muted: resolveColor('--muted-foreground') || FALLBACK_PALETTE.muted,
  };
}

/** force-graph replaces link source/target with node objects while it runs. */
function endpointId(endpoint: unknown): string {
  if (endpoint && typeof endpoint === 'object' && 'id' in endpoint) {
    return String((endpoint as { id: unknown }).id);
  }
  return String(endpoint);
}

const nodeValue = (node: GraphNode) => 4 + node.citedBy * 2 + node.affinity;

function pillClass(active: boolean): string {
  return `rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${
    active
      ? 'border-accent/50 bg-accent/10 text-accent'
      : 'border-border/60 bg-card/60 text-muted-foreground hover:text-foreground'
  }`;
}

export default function KnowledgeGraph({ graph, years }: KnowledgeGraphProps) {
  const [palette, setPalette] = useState<Palette>(FALLBACK_PALETTE);
  const [year, setYear] = useState<number | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [canFullscreen, setCanFullscreen] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<ForceGraphMethods<GraphNode, GraphLink> | undefined>(undefined);
  const hasFittedRef = useRef(false);

  // force-graph mutates the data it is given, so hand it a copy
  const data = useMemo(
    () => ({
      nodes: graph.nodes.map((node) => ({ ...node })),
      links: graph.links.map((link) => ({ ...link })),
    }),
    [graph],
  );

  const nodeById = useMemo(() => new Map(data.nodes.map((node) => [node.id, node])), [data]);

  useEffect(() => setPalette(readPalette()), []);

  useEffect(() => {
    const observer = new MutationObserver(() => setPalette(readPalette()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;
    setCanFullscreen(typeof element.requestFullscreen === 'function');

    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const raw = url.searchParams.get('year');
    if (!raw) return;

    const parsed = Number(raw);
    if (years.includes(parsed)) {
      setYear(parsed);
    } else {
      url.searchParams.delete('year');
      window.history.replaceState({}, '', url);
    }
  }, [years]);

  useEffect(() => {
    const onPopState = () => {
      const raw = new URLSearchParams(window.location.search).get('year');
      const parsed = raw ? Number(raw) : NaN;
      setYear(years.includes(parsed) ? parsed : null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [years]);

  useEffect(() => {
    const onFullscreenChange = () => {
      requestAnimationFrame(() => {
        const element = wrapperRef.current;
        if (element) setSize({ width: element.clientWidth, height: element.clientHeight });
        graphRef.current?.zoomToFit(400, 40);
      });
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const selectYear = (next: number | null) => {
    setYear(next);
    const url = new URL(window.location.href);
    if (next === null) url.searchParams.delete('year');
    else url.searchParams.set('year', String(next));
    window.history.pushState({}, '', url);
  };

  const neighbours = useMemo(() => {
    const ids = new Set<string>();
    if (!hovered) return ids;
    ids.add(hovered);
    for (const link of data.links) {
      const source = endpointId(link.source);
      const target = endpointId(link.target);
      if (source === hovered) ids.add(target);
      if (target === hovered) ids.add(source);
    }
    return ids;
  }, [hovered, data]);

  const hoveredNode = hovered ? nodeById.get(hovered) : undefined;

  const drawLabel = useCallback(
    (node: NodeObject<GraphNode>, ctx: CanvasRenderingContext2D, scale: number) => {
      if (data.nodes.length > 30) return; // shortcut: labels hide above 30 nodes; use zoom-based labels if the archive grows.
      if (typeof node.x !== 'number' || typeof node.y !== 'number') return;

      const radius = Math.sqrt(nodeValue(node)) * 4;
      const fontSize = 10 / scale;
      const title = node.title.length > 28 ? `${node.title.slice(0, 27)}…` : node.title;

      ctx.font = `${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = palette.muted;
      ctx.fillText(title, node.x, node.y + radius + 3 / scale);
    },
    [data.nodes.length, palette.muted],
  );

  const inYear = useCallback(
    (node: GraphNode | undefined) => year === null || node?.year === year,
    [year],
  );

  const nodeColor = useCallback(
    (node: GraphNode) => {
      if (!inYear(node)) return palette.border;
      if (hovered) return neighbours.has(node.id) ? palette.accent : palette.border;
      return palette.foreground;
    },
    [inYear, hovered, neighbours, palette],
  );

  const linkColor = useCallback(
    (link: GraphLink) => {
      const source = nodeById.get(endpointId(link.source));
      const target = nodeById.get(endpointId(link.target));
      if (!inYear(source) || !inYear(target)) return palette.border;

      if (hovered) {
        const active = endpointId(link.source) === hovered || endpointId(link.target) === hovered;
        return active ? palette.accent : palette.border;
      }
      return palette.muted;
    },
    [inYear, hovered, nodeById, palette],
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        {years.length > 1 && (
          <>
            <button type="button" className={pillClass(year === null)} onClick={() => selectYear(null)}>
              all
            </button>
            {years.map((option) => (
              <button
                key={option}
                type="button"
                className={pillClass(year === option)}
                onClick={() => selectYear(option)}
              >
                {option}
              </button>
            ))}
          </>
        )}
        <span className="ml-auto text-xs text-muted-foreground/70">
          drag to move · scroll to zoom{years.length > 1 ? ' · dimmed = other years' : ''}
        </span>
      </div>

      <div
        ref={wrapperRef}
        className="relative h-[60vh] min-h-[320px] overflow-hidden rounded-lg border border-border/60 bg-card/40 lg:h-[420px]"
      >
        {size.width > 0 && (
          <ForceGraph2D<GraphNode, GraphLink>
            ref={graphRef}
            width={size.width}
            height={size.height}
            graphData={data}
            backgroundColor={palette.background}
            nodeId="id"
            nodeVal={nodeValue}
            nodeRelSize={4}
            nodeLabel={(node) => node.title}
            nodeCanvasObject={drawLabel}
            nodeCanvasObjectMode="after"
            nodeColor={nodeColor}
            onNodeHover={(node) => setHovered(node ? node.id : null)}
            onNodeClick={(node) => {
              window.location.href = withBase(`/archives/${encodeURIComponent(node.id)}`);
            }}
            linkColor={linkColor}
            linkWidth={(link) => (link.kind === 'affinity' ? 0.5 + link.weight * 0.35 : 1)}
            linkLineDash={(link) => (link.kind === 'affinity' ? [3, 3] : null)}
            linkDirectionalArrowLength={(link) => (link.kind === 'citation' ? 4 : 0)}
            linkDirectionalArrowColor={linkColor}
            linkDirectionalArrowRelPos={1}
            d3VelocityDecay={0.3}
            warmupTicks={40}
            cooldownTicks={120}
            onEngineStop={() => {
              if (hasFittedRef.current) return;
              hasFittedRef.current = true;
              graphRef.current?.zoomToFit(400, 40);
            }}
          />
        )}

        <div className="absolute right-3 top-3 z-10 flex items-center gap-1">
          <button
            type="button"
            aria-label="Zoom in"
            title="Zoom in"
            className="h-8 w-8 rounded-md border border-border/60 bg-card/80 font-mono text-sm text-muted-foreground backdrop-blur transition-colors hover:text-accent"
            onClick={() => graphRef.current?.zoom((graphRef.current.zoom() ?? 1) * 1.4, 250)}
          >
            +
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            title="Zoom out"
            className="h-8 w-8 rounded-md border border-border/60 bg-card/80 font-mono text-sm text-muted-foreground backdrop-blur transition-colors hover:text-accent"
            onClick={() => graphRef.current?.zoom((graphRef.current.zoom() ?? 1) / 1.4, 250)}
          >
            −
          </button>
          <button
            type="button"
            aria-label="Center graph"
            title="Center graph"
            className="h-8 w-8 rounded-md border border-border/60 bg-card/80 font-mono text-sm text-muted-foreground backdrop-blur transition-colors hover:text-accent"
            onClick={() => graphRef.current?.zoomToFit(400, 40)}
          >
            ⌖
          </button>
          {canFullscreen && (
            <button
              type="button"
              aria-label="Toggle fullscreen"
              title="Toggle fullscreen"
              className="h-8 w-8 rounded-md border border-border/60 bg-card/80 font-mono text-sm text-muted-foreground backdrop-blur transition-colors hover:text-accent"
              onClick={() => {
                const element = wrapperRef.current;
                if (!element) return;
                if (document.fullscreenElement) void document.exitFullscreen();
                else void element.requestFullscreen().catch(() => undefined);
              }}
            >
              ⛶
            </button>
          )}
        </div>
      </div>

      <p className="mt-3 min-h-4 text-xs text-muted-foreground">
        {hoveredNode ? (
          <>
            <span className="text-foreground">{hoveredNode.title}</span>
            {' · '}
            {hoveredNode.year || '—'}
            {hoveredNode.tags.length > 0 && <> {' · '}{hoveredNode.tags.map((tag) => `#${tag}`).join(' ')}</>}
          </>
        ) : (
          'Click a note to open it.'
        )}
      </p>

      <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-none bg-foreground" />
          size = citations + topic links
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-px w-6 bg-muted-foreground" />
          citation
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-6 border-t border-dashed border-muted-foreground" />
          affinity (shared tags)
        </span>
      </p>
    </div>
  );
}
