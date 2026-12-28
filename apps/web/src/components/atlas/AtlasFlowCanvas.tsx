'use client';

import '@xyflow/react/dist/style.css';
import * as React from 'react';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
  type Viewport,
} from '@xyflow/react';
import type { ConceptGraphEdge, ConceptGraphNode } from '@orbyze/contracts';

interface ConceptNodeData extends Record<string, unknown> {
  slug: string;
  title: string;
  topic: string | null;
  prerequisiteCount: number;
  isActive: boolean;
  isNeighbor: boolean;
  isMatched: boolean;
  hasFilter: boolean;
}

function ConceptFlowNode({ data }: NodeProps<Node<ConceptNodeData>>) {
  const borderClass = data.isActive
    ? 'border-2 border-[#000000] bg-[#000000] text-[#FFFFFF] shadow-md'
    : data.isNeighbor
      ? 'border-2 border-[#000000] bg-[#FFFFFF] text-[#000000]'
      : data.hasFilter && !data.isMatched
        ? 'border border-[#D9D9D9] bg-[#F2F2F2] text-[#737373] opacity-60'
        : 'border border-[#595959] bg-[#FFFFFF] text-[#000000]';

  return (
    <div
      className={`min-w-[180px] max-w-[220px] rounded-xl px-3.5 py-2.5 transition-colors ${borderClass}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-[#FFFFFF] !bg-[#000000]"
      />
      <div className="flex items-center justify-between gap-2">
        <span
          className={`font-mono-label text-[10px] uppercase tracking-wider ${
            data.isActive ? 'text-[#D9D9D9]' : 'text-[#595959]'
          }`}
        >
          {data.topic ?? 'conceito'}
        </span>
        <span
          className={`font-mono-label text-[10px] ${
            data.isActive ? 'text-[#D9D9D9]' : 'text-[#595959]'
          }`}
        >
          {data.prerequisiteCount > 0 ? `${data.prerequisiteCount} pré-req` : 'base'}
        </span>
      </div>
      <p className="mt-1 text-sm font-bold leading-snug">{data.title}</p>
      <p
        className={`font-mono-label mt-1 text-[10px] underline ${
          data.isActive ? 'text-[#FFFFFF]' : 'text-[#595959]'
        }`}
      >
        Abrir conceito →
      </p>
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-[#FFFFFF] !bg-[#000000]"
      />
    </div>
  );
}

const NODE_TYPES = {
  concept: ConceptFlowNode,
};

export interface AtlasFlowCanvasProps {
  graphVersion: string;
  nodes: readonly ConceptGraphNode[];
  edges: readonly ConceptGraphEdge[];
  activeSlug: string | null;
  matchedSlugs: readonly string[];
  hasSearchQuery: boolean;
  onSelectConcept: (slug: string) => void;
}

export default function AtlasFlowCanvas({
  graphVersion,
  nodes: rawNodes,
  edges: rawEdges,
  activeSlug,
  matchedSlugs,
  hasSearchQuery,
  onSelectConcept,
}: AtlasFlowCanvasProps) {
  const instanceRef = React.useRef<ReactFlowInstance<Node<ConceptNodeData>, Edge> | null>(null);
  const [zoomPercent, setZoomPercent] = React.useState<number>(100);
  const storageKey = `orbyze:atlas:viewport:${graphVersion}`;

  const neighborSlugs = React.useMemo(() => {
    const neighbors = new Set<string>();
    if (!activeSlug) {
      return neighbors;
    }
    for (const edge of rawEdges) {
      if (edge.fromSlug === activeSlug) {
        neighbors.add(edge.toSlug);
      } else if (edge.toSlug === activeSlug) {
        neighbors.add(edge.fromSlug);
      }
    }
    return neighbors;
  }, [rawEdges, activeSlug]);

  const matchedSet = React.useMemo(() => new Set(matchedSlugs), [matchedSlugs]);

  const flowNodes = React.useMemo<Node<ConceptNodeData>[]>(
    () =>
      rawNodes.map((node) => ({
        id: node.slug,
        type: 'concept',
        position: node.position,
        data: {
          slug: node.slug,
          title: node.title,
          topic: node.topic,
          prerequisiteCount: node.prerequisiteCount,
          isActive: node.slug === activeSlug,
          isNeighbor: neighborSlugs.has(node.slug),
          isMatched: matchedSet.has(node.slug),
          hasFilter: hasSearchQuery,
        },
      })),
    [rawNodes, activeSlug, neighborSlugs, matchedSet, hasSearchQuery],
  );

  const flowEdges = React.useMemo<Edge[]>(
    () =>
      rawEdges.map((edge) => {
        const isConnectedToActive =
          activeSlug !== null && (edge.fromSlug === activeSlug || edge.toSlug === activeSlug);
        const isPrerequisite = edge.kind === 'PREREQUISITE';
        const shortLabel = isPrerequisite ? 'Pré-requisito' : 'Relacionado';

        return {
          id: edge.id,
          source: edge.fromSlug,
          target: edge.toSlug,
          label: shortLabel,
          animated: false,
          markerEnd: isPrerequisite
            ? {
                type: MarkerType.ArrowClosed,
                color: isConnectedToActive ? '#000000' : '#595959',
                width: 18,
                height: 18,
              }
            : undefined,
          style: {
            stroke: isConnectedToActive ? '#000000' : '#595959',
            strokeWidth: isConnectedToActive ? 2.4 : 1.5,
            strokeDasharray: isPrerequisite ? undefined : '6 4',
          },
          labelStyle: {
            fill: '#000000',
            fontSize: 11,
            fontFamily: 'var(--font-mono)',
            fontWeight: isConnectedToActive ? 700 : 500,
          },
          labelBgStyle: {
            fill: '#FFFFFF',
            fillOpacity: 0.92,
          },
        };
      }),
    [rawEdges, activeSlug],
  );

  const handleInit = React.useCallback(
    (instance: ReactFlowInstance<Node<ConceptNodeData>, Edge>) => {
      instanceRef.current = instance;
      try {
        const saved = window.sessionStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved) as Viewport;
          if (
            typeof parsed.x === 'number' &&
            typeof parsed.y === 'number' &&
            typeof parsed.zoom === 'number'
          ) {
            void instance.setViewport(parsed, { duration: 0 });
            setZoomPercent(Math.round(parsed.zoom * 100));
            return;
          }
        }
      } catch {
        // Ignora erro de sessionStorage indisponível
      }
      void instance.fitView({ padding: 0.18, duration: 0 });
      setZoomPercent(Math.round(instance.getZoom() * 100));
    },
    [storageKey],
  );

  const persistViewport = React.useCallback(
    (viewport: Viewport) => {
      setZoomPercent(Math.round(viewport.zoom * 100));
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify(viewport));
      } catch {
        // Ignora erro de sessionStorage
      }
    },
    [storageKey],
  );

  const handleRecenter = React.useCallback(() => {
    const instance = instanceRef.current;
    if (!instance) {
      return;
    }
    void instance.fitView({ padding: 0.18, duration: 150 });
  }, []);

  return (
    <div
      data-testid="atlas-reactflow-canvas"
      className="relative flex h-[480px] w-full flex-col overflow-hidden rounded-xl border border-[#000000] bg-[#FFFFFF]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D9D9D9] bg-[#F2F2F2] px-3 py-2">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#242424]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-5 bg-[#000000]" aria-hidden="true" />
            <span>Pré-requisito (seta)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-5 border-b-2 border-dashed border-[#595959]"
              aria-hidden="true"
            />
            <span>Relacionado (bidirecional)</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void instanceRef.current?.zoomOut({ duration: 120 })}
            aria-label="Diminuir zoom do mapa"
            className="font-mono-label min-h-[32px] min-w-[32px] rounded border border-[#000000] bg-[#FFFFFF] px-2 text-xs font-bold text-[#000000] hover:bg-[#F2F2F2]"
          >
            −
          </button>
          <span className="font-mono-label min-w-[46px] text-center text-xs text-[#595959]">
            {zoomPercent}%
          </span>
          <button
            type="button"
            onClick={() => void instanceRef.current?.zoomIn({ duration: 120 })}
            aria-label="Aumentar zoom do mapa"
            className="font-mono-label min-h-[32px] min-w-[32px] rounded border border-[#000000] bg-[#FFFFFF] px-2 text-xs font-bold text-[#000000] hover:bg-[#F2F2F2]"
          >
            +
          </button>
          <button
            type="button"
            onClick={handleRecenter}
            className="font-mono-label min-h-[32px] rounded border border-[#000000] bg-[#FFFFFF] px-2.5 text-xs font-medium text-[#000000] hover:bg-[#F2F2F2]"
          >
            Recentralizar
          </button>
        </div>
      </div>

      <div className="flex-1">
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={NODE_TYPES}
          onInit={handleInit}
          onMoveEnd={(_event, viewport) => persistViewport(viewport)}
          onNodeClick={(_event, node) => onSelectConcept(node.id)}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable
          minZoom={0.45}
          maxZoom={1.75}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#D9D9D9" gap={20} size={1} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </div>
  );
}
