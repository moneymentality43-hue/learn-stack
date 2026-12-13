import dagre from "@dagrejs/dagre";
import type {
  VisualFlowEdge,
  VisualFlowNode,
  VisualZone,
} from "@/lib/visual-schema";

export interface PositionedVisualNode {
  node: VisualFlowNode;
  x: number; // Top-left x
  y: number; // Top-left y
  cx: number; // Center x
  cy: number; // Center y
  width: number;
  height: number;
}

export interface PositionedVisualEdge {
  edge: VisualFlowEdge;
  pathD: string;
  labelX: number;
  labelY: number;
}

export interface PositionedVisualZone {
  zone: VisualZone;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ComputedFlowLayout {
  width: number;
  height: number;
  nodes: PositionedVisualNode[];
  edges: PositionedVisualEdge[];
  zones: PositionedVisualZone[];
}

/**
 * Computes responsive Dagre layout (`TB` for mobile portrait, `LR` for desktop)
 * with curved quadratic SVG edge paths and spatial zone bounding boxes.
 */
export function computeFlowVisualLayout(params: {
  nodes: VisualFlowNode[];
  edges: VisualFlowEdge[];
  zones?: VisualZone[];
  direction: "TB" | "LR";
}): ComputedFlowLayout {
  const { nodes, edges, zones = [], direction } = params;
  const nodeWidth = direction === "TB" ? 168 : 154;
  const nodeHeight = direction === "TB" ? 58 : 64;
  const pad = 28;

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: direction,
    nodesep: direction === "TB" ? 36 : 38,
    ranksep: direction === "TB" ? 58 : 74,
    marginx: pad,
    marginy: pad,
  });

  for (const n of nodes) {
    g.setNode(n.id, { width: nodeWidth, height: nodeHeight });
  }
  for (const e of edges) {
    g.setEdge(e.from, e.to);
  }

  dagre.layout(g);

  const positionedNodes: PositionedVisualNode[] = [];
  const nodeMap = new Map<string, PositionedVisualNode>();

  let maxX = 320;
  let maxY = 180;

  for (const n of nodes) {
    const pos = g.node(n.id) ?? { x: pad + nodeWidth / 2, y: pad + nodeHeight / 2 };
    const x = Math.round(pos.x - nodeWidth / 2);
    const y = Math.round(pos.y - nodeHeight / 2);
    const item: PositionedVisualNode = {
      node: n,
      x,
      y,
      cx: Math.round(pos.x),
      cy: Math.round(pos.y),
      width: nodeWidth,
      height: nodeHeight,
    };
    positionedNodes.push(item);
    nodeMap.set(n.id, item);
    maxX = Math.max(maxX, x + nodeWidth + pad);
    maxY = Math.max(maxY, y + nodeHeight + pad);
  }

  // Compute spatial zone bounding boxes around member nodes
  const positionedZones: PositionedVisualZone[] = [];
  for (const z of zones) {
    const members = positionedNodes.filter((pn) => pn.node.zoneId === z.id);
    if (members.length === 0) continue;
    const minZx = Math.min(...members.map((m) => m.x)) - 14;
    const minZy = Math.min(...members.map((m) => m.y)) - 26;
    const maxZx = Math.max(...members.map((m) => m.x + m.width)) + 14;
    const maxZy = Math.max(...members.map((m) => m.y + m.height)) + 14;
    positionedZones.push({
      zone: z,
      x: Math.max(6, minZx),
      y: Math.max(6, minZy),
      width: maxZx - Math.max(6, minZx),
      height: maxZy - Math.max(6, minZy),
    });
    maxX = Math.max(maxX, maxZx + 12);
    maxY = Math.max(maxY, maxZy + 12);
  }

  // Compute smooth quadratic Bezier edge paths connecting source border -> target border
  const positionedEdges: PositionedVisualEdge[] = [];
  for (const e of edges) {
    const src = nodeMap.get(e.from);
    const dst = nodeMap.get(e.to);
    if (!src || !dst) continue;

    let x1 = src.cx;
    let y1 = src.cy;
    let x2 = dst.cx;
    let y2 = dst.cy;

    const dx = dst.cx - src.cx;
    const dy = dst.cy - src.cy;

    if (Math.abs(dy) >= Math.abs(dx)) {
      y1 = dy >= 0 ? src.y + src.height : src.y;
      y2 = dy >= 0 ? dst.y : dst.y + dst.height;
    } else {
      x1 = dx >= 0 ? src.x + src.width : src.x;
      x2 = dx >= 0 ? dst.x : dst.x + dst.width;
    }

    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2;
    // Slight perpendicular curve offset so bidirectional edges never overlap
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const curveOffset = Math.min(18, len * 0.12);
    const cx = Math.round(midX - ((y2 - y1) / len) * curveOffset);
    const cy = Math.round(midY + ((x2 - x1) / len) * curveOffset);

    positionedEdges.push({
      edge: e,
      pathD: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`,
      labelX: Math.round((x1 + 2 * cx + x2) / 4),
      labelY: Math.round((y1 + 2 * cy + y2) / 4),
    });
  }

  return {
    width: Math.ceil(maxX),
    height: Math.ceil(maxY),
    nodes: positionedNodes,
    edges: positionedEdges,
    zones: positionedZones,
  };
}