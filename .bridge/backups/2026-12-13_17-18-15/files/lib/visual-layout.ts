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

interface Point2D {
  x: number;
  y: number;
}

/**
 * Clips a line from node center `(cx, cy)` toward `target` onto the border of the node's rectangle.
 */
function clipPointToNodeRect(
  node: PositionedVisualNode,
  target: Point2D,
  padPx = 0
): Point2D {
  const dx = target.x - node.cx;
  const dy = target.y - node.cy;
  if (dx === 0 && dy === 0) {
    return { x: node.cx, y: node.cy };
  }

  const halfW = node.width / 2 + padPx;
  const halfH = node.height / 2 + padPx;
  const scaleX = Math.abs(dx) > 0.0001 ? halfW / Math.abs(dx) : Infinity;
  const scaleY = Math.abs(dy) > 0.0001 ? halfH / Math.abs(dy) : Infinity;
  const scale = Math.min(scaleX, scaleY);

  return {
    x: Math.round((node.cx + dx * scale) * 10) / 10,
    y: Math.round((node.cy + dy * scale) * 10) / 10,
  };
}

/**
 * Builds a smooth SVG spline (`M ... Q ... T ...` / midpoint quadratic chain)
 * through Dagre's routed waypoints so multi-hop/skip-rank edges curve cleanly
 * AROUND intermediate nodes instead of cutting straight through them.
 */
function buildSmoothSplineFromWaypoints(points: Point2D[]): {
  pathD: string;
  labelX: number;
  labelY: number;
} {
  if (points.length === 0) {
    return { pathD: "M 0 0", labelX: 0, labelY: 0 };
  }
  if (points.length === 1) {
    const p0 = points[0]!;
    return {
      pathD: `M ${p0.x} ${p0.y}`,
      labelX: Math.round(p0.x),
      labelY: Math.round(p0.y),
    };
  }
  if (points.length === 2) {
    const p0 = points[0]!;
    const p1 = points[1]!;
    const midX = (p0.x + p1.x) / 2;
    const midY = (p0.y + p1.y) / 2;
    const len = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
    const curveOffset = Math.min(14, len * 0.09);
    const cx = Math.round((midX - ((p1.y - p0.y) / len) * curveOffset) * 10) / 10;
    const cy = Math.round((midY + ((p1.x - p0.x) / len) * curveOffset) * 10) / 10;

    return {
      pathD: `M ${p0.x} ${p0.y} Q ${cx} ${cy} ${p1.x} ${p1.y}`,
      labelX: Math.round((p0.x + 2 * cx + p1.x) / 4),
      labelY: Math.round((p0.y + 2 * cy + p1.y) / 4),
    };
  }

  const first = points[0]!;
  const last = points[points.length - 1]!;
  const segments: string[] = [`M ${first.x} ${first.y}`];

  for (let i = 1; i < points.length - 1; i++) {
    const curr = points[i]!;
    const next = points[i + 1]!;
    if (i === points.length - 2) {
      segments.push(`Q ${curr.x} ${curr.y} ${last.x} ${last.y}`);
    } else {
      const midX = Math.round(((curr.x + next.x) / 2) * 10) / 10;
      const midY = Math.round(((curr.y + next.y) / 2) * 10) / 10;
      segments.push(`Q ${curr.x} ${curr.y} ${midX} ${midY}`);
    }
  }

  // Place label at the middle waypoint (where Dagre bows the curve farthest from sibling nodes)
  const midIdx = Math.floor(points.length / 2);
  const anchor =
    points.length % 2 === 1
      ? points[midIdx]!
      : {
          x: (points[midIdx - 1]!.x + points[midIdx]!.x) / 2,
          y: (points[midIdx - 1]!.y + points[midIdx]!.y) / 2,
        };

  return {
    pathD: segments.join(" "),
    labelX: Math.round(anchor.x),
    labelY: Math.round(anchor.y),
  };
}

/**
 * Computes responsive Dagre layout (`TB` for mobile portrait, `LR` for desktop)
 * using Dagre's multi-rank obstacle-avoiding edge waypoints, generous label spacing,
 * and spatial zone bounding boxes.
 */
export function computeFlowVisualLayout(params: {
  nodes: VisualFlowNode[];
  edges: VisualFlowEdge[];
  zones?: VisualZone[];
  direction: "TB" | "LR";
}): ComputedFlowLayout {
  const { nodes, edges, zones = [], direction } = params;
  const nodeWidth = direction === "TB" ? 176 : 162;
  const nodeHeight = direction === "TB" ? 60 : 66;
  const pad = 34;

  // multigraph: true ensures parallel/duplicate edges between the same pair stay distinct
  const g = new dagre.graphlib.Graph({ multigraph: true });
  g.setGraph({
    rankdir: direction,
    nodesep: direction === "TB" ? 48 : 56,
    edgesep: 28,
    ranksep: direction === "TB" ? 78 : 104,
    marginx: pad,
    marginy: pad,
  });

  for (const n of nodes) {
    g.setNode(n.id, { width: nodeWidth, height: nodeHeight });
  }

  edges.forEach((e, idx) => {
    const labelLen = e.label ? e.label.length : 0;
    g.setEdge(e.from, e.to, {
      weight: 1,
      minlen: 1,
      width: labelLen > 0 ? Math.min(110, labelLen * 6 + 16) : 0,
      height: labelLen > 0 ? 22 : 0,
      labelpos: "c",
    }, `e${idx}`);
  });

  dagre.layout(g);

  const positionedNodes: PositionedVisualNode[] = [];
  const nodeMap = new Map<string, PositionedVisualNode>();

  let maxX = 320;
  let maxY = 180;

  for (const n of nodes) {
    const pos = g.node(n.id) ?? {
      x: pad + nodeWidth / 2,
      y: pad + nodeHeight / 2,
    };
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
    maxX = Math.max(maxX, maxZx + 14);
    maxY = Math.max(maxY, maxZy + 14);
  }

  // Route edges through Dagre's computed obstacle-free waypoints
  const positionedEdges: PositionedVisualEdge[] = [];
  edges.forEach((e, idx) => {
    const src = nodeMap.get(e.from);
    const dst = nodeMap.get(e.to);
    if (!src || !dst) return;

    const dagreEdge = g.edge(e.from, e.to, `e${idx}`) as
      | { points?: Point2D[]; x?: number; y?: number }
      | undefined;

    const rawPoints = dagreEdge?.points ?? [];
    let waypoints: Point2D[];

    if (rawPoints.length >= 2) {
      const interior = rawPoints.slice(1, -1).map((pt) => ({
        x: Math.round(pt.x * 10) / 10,
        y: Math.round(pt.y * 10) / 10,
      }));
      const firstAim = interior[0] ?? { x: dst.cx, y: dst.cy };
      const lastAim = interior[interior.length - 1] ?? { x: src.cx, y: src.cy };
      const startPt = clipPointToNodeRect(src, firstAim, 0);
      const endPt = clipPointToNodeRect(dst, lastAim, 2);
      waypoints = [startPt, ...interior, endPt];
    } else {
      const startPt = clipPointToNodeRect(src, { x: dst.cx, y: dst.cy }, 0);
      const endPt = clipPointToNodeRect(dst, { x: src.cx, y: src.cy }, 2);
      waypoints = [startPt, endPt];
    }

    // Track canvas bounds in case bowed skip-rank curves extend above/below nodes
    for (const wp of waypoints) {
      maxX = Math.max(maxX, wp.x + pad);
      maxY = Math.max(maxY, wp.y + pad);
    }

    const { pathD, labelX, labelY } = buildSmoothSplineFromWaypoints(waypoints);
    positionedEdges.push({
      edge: e,
      pathD,
      labelX,
      labelY,
    });
  });

  return {
    width: Math.ceil(maxX),
    height: Math.ceil(maxY),
    nodes: positionedNodes,
    edges: positionedEdges,
    zones: positionedZones,
  };
}