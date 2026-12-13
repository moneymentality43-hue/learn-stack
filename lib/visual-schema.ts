export type VisualIconKind =
  | "client"
  | "server"
  | "db"
  | "cache"
  | "queue"
  | "cpu"
  | "gpu"
  | "disk"
  | "lock"
  | "network"
  | "cloud";

export type VisualNodeState =
  | "idle"
  | "active"
  | "healthy"
  | "bottleneck"
  | "failed";

export interface VisualZone {
  id: string;
  label: string;
}

export interface VisualFlowNode {
  id: string;
  label: string;
  icon?: VisualIconKind;
  zoneId?: string;
}

export interface VisualFlowEdge {
  from: string;
  to: string;
  label?: string;
}

export interface VisualPacket {
  from: string;
  to: string;
  label?: string;
  color?: "curiosity" | "mastery" | "danger";
}

export interface VisualFlowFrame {
  title: string;
  caption: string;
  activeNodes: string[];
  nodeStates?: Record<string, VisualNodeState>;
  nodeBadges?: Record<string, string>;
  packets?: VisualPacket[];
}

export interface ArchitectureFlowSpec {
  type: "architecture_flow";
  title: string;
  zones?: VisualZone[];
  nodes: VisualFlowNode[];
  edges: VisualFlowEdge[];
  frames: VisualFlowFrame[];
}

export interface BeforeAfterSpec {
  type: "before_after";
  title: string;
  naiveLabel?: string;
  engineeredLabel?: string;
  naive: Omit<ArchitectureFlowSpec, "type">;
  engineered: Omit<ArchitectureFlowSpec, "type">;
}

export interface SequenceActor {
  id: string;
  label: string;
}

export interface SequenceStep {
  from: string;
  to: string;
  label: string;
  kind: "request" | "response" | "error" | "timeout";
  note: string;
}

export interface SequenceTimelineSpec {
  type: "sequence_timeline";
  title: string;
  actors: SequenceActor[];
  steps: SequenceStep[];
}

export type CellVisualState =
  | "idle"
  | "active"
  | "dirty"
  | "evicted"
  | "mastery";

export interface StateCellItem {
  label: string;
  value: string;
  state: CellVisualState;
  pointer?: string;
}

export interface StateCellsFrame {
  title: string;
  caption: string;
  cells: StateCellItem[];
}

export interface StateCellsSpec {
  type: "state_cells";
  title: string;
  frames: StateCellsFrame[];
}

export type LabModelId =
  | "roofline"
  | "amdahl"
  | "quorum"
  | "queue_latency"
  | "linear_ratio";

export interface LabSliderSpec {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
}

export interface InteractiveLabSpec {
  type: "interactive_lab";
  title: string;
  caption: string;
  model: LabModelId;
  sliders: LabSliderSpec[];
}

export interface DecisionMatrixRow {
  criterion: string;
  values: string[];
  winnerIndex?: number;
}

export interface DecisionMatrixSpec {
  type: "decision_matrix";
  title: string;
  columns: string[];
  rows: DecisionMatrixRow[];
  takeaway: string;
}

export type VisualSpec =
  | ArchitectureFlowSpec
  | BeforeAfterSpec
  | SequenceTimelineSpec
  | StateCellsSpec
  | InteractiveLabSpec
  | DecisionMatrixSpec;

const VALID_ICONS = new Set<VisualIconKind>([
  "client",
  "server",
  "db",
  "cache",
  "queue",
  "cpu",
  "gpu",
  "disk",
  "lock",
  "network",
  "cloud",
]);

const VALID_NODE_STATES = new Set<VisualNodeState>([
  "idle",
  "active",
  "healthy",
  "bottleneck",
  "failed",
]);

const VALID_CELL_STATES = new Set<CellVisualState>([
  "idle",
  "active",
  "dirty",
  "evicted",
  "mastery",
]);

const VALID_LAB_MODELS = new Set<LabModelId>([
  "roofline",
  "amdahl",
  "quorum",
  "queue_latency",
  "linear_ratio",
]);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asNonEmptyString(v: unknown): string | null {
  return typeof v === "string" && v.trim().length > 0 ? v.trim() : null;
}

function parseFlowGraphCore(
  raw: unknown
): Omit<ArchitectureFlowSpec, "type"> | null {
  if (!isRecord(raw)) return null;
  const title = asNonEmptyString(raw.title) ?? "System Flow";

  if (!Array.isArray(raw.nodes) || raw.nodes.length === 0) return null;
  const nodes: VisualFlowNode[] = [];
  const nodeIds = new Set<string>();

  for (const item of raw.nodes) {
    if (!isRecord(item)) continue;
    const id = asNonEmptyString(item.id);
    const label = asNonEmptyString(item.label);
    if (!id || !label || nodeIds.has(id)) continue;
    nodeIds.add(id);

    const rawIcon = asNonEmptyString(item.icon)?.toLowerCase() as
      | VisualIconKind
      | undefined;
    const icon = rawIcon && VALID_ICONS.has(rawIcon) ? rawIcon : undefined;
    const zoneId = asNonEmptyString(item.zoneId) ?? undefined;
    nodes.push({ id, label, icon, zoneId });
  }

  if (nodes.length === 0) return null;

  const zones: VisualZone[] = [];
  if (Array.isArray(raw.zones)) {
    for (const z of raw.zones) {
      if (!isRecord(z)) continue;
      const id = asNonEmptyString(z.id);
      const label = asNonEmptyString(z.label);
      if (id && label) zones.push({ id, label });
    }
  }

  const edges: VisualFlowEdge[] = [];
  if (Array.isArray(raw.edges)) {
    for (const e of raw.edges) {
      if (!isRecord(e)) continue;
      const from = asNonEmptyString(e.from);
      const to = asNonEmptyString(e.to);
      if (!from || !to || !nodeIds.has(from) || !nodeIds.has(to)) continue;
      edges.push({
        from,
        to,
        label: asNonEmptyString(e.label) ?? undefined,
      });
    }
  }

  const frames: VisualFlowFrame[] = [];
  if (Array.isArray(raw.frames)) {
    for (let i = 0; i < raw.frames.length; i++) {
      const f = raw.frames[i];
      if (!isRecord(f)) continue;
      const fTitle = asNonEmptyString(f.title) ?? `Step ${i + 1}`;
      const caption = asNonEmptyString(f.caption) ?? "";
      const activeNodes = Array.isArray(f.activeNodes)
        ? f.activeNodes
            .map((n) => asNonEmptyString(n))
            .filter((n): n is string => Boolean(n && nodeIds.has(n)))
        : [];

      let nodeStates: Record<string, VisualNodeState> | undefined;
      if (isRecord(f.nodeStates)) {
        nodeStates = {};
        for (const [k, st] of Object.entries(f.nodeStates)) {
          const s = asNonEmptyString(st)?.toLowerCase() as
            | VisualNodeState
            | undefined;
          if (nodeIds.has(k) && s && VALID_NODE_STATES.has(s)) {
            nodeStates[k] = s;
          }
        }
      }

      let nodeBadges: Record<string, string> | undefined;
      if (isRecord(f.nodeBadges)) {
        nodeBadges = {};
        for (const [k, b] of Object.entries(f.nodeBadges)) {
          const badge = asNonEmptyString(b);
          if (nodeIds.has(k) && badge) {
            nodeBadges[k] = badge;
          }
        }
      }

      let packets: VisualPacket[] | undefined;
      if (Array.isArray(f.packets)) {
        packets = [];
        for (const p of f.packets) {
          if (!isRecord(p)) continue;
          const from = asNonEmptyString(p.from);
          const to = asNonEmptyString(p.to);
          if (!from || !to || !nodeIds.has(from) || !nodeIds.has(to)) continue;
          const rawColor = asNonEmptyString(p.color);
          const color =
            rawColor === "mastery" || rawColor === "danger"
              ? rawColor
              : "curiosity";
          packets.push({
            from,
            to,
            label: asNonEmptyString(p.label) ?? undefined,
            color,
          });
        }
      }

      frames.push({
        title: fTitle,
        caption,
        activeNodes,
        nodeStates,
        nodeBadges,
        packets,
      });
    }
  }

  if (frames.length === 0) {
    frames.push({
      title: "Architecture Overview",
      caption: title,
      activeNodes: nodes.map((n) => n.id),
    });
  }

  return {
    title,
    zones: zones.length > 0 ? zones : undefined,
    nodes,
    edges,
    frames: frames.slice(0, 8),
  };
}

export function parseAndValidateVisualSpec(rawInput: string): VisualSpec | null {
  if (!rawInput || typeof rawInput !== "string") return null;

  const trimmed = rawInput.trim();
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  const jsonCandidate = trimmed
    .slice(firstBrace, lastBrace + 1)
    .replace(/,\s*([}\]])/g, "$1");

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonCandidate);
  } catch {
    return null;
  }

  if (!isRecord(parsed)) return null;
  const specType = asNonEmptyString(parsed.type)?.toLowerCase();
  if (!specType) return null;

  if (specType === "architecture_flow") {
    const core = parseFlowGraphCore(parsed);
    if (!core) return null;
    return { type: "architecture_flow", ...core };
  }

  if (specType === "before_after") {
    const title = asNonEmptyString(parsed.title);
    const naive = parseFlowGraphCore(parsed.naive);
    const engineered = parseFlowGraphCore(parsed.engineered);
    if (!title || !naive || !engineered) return null;

    return {
      type: "before_after",
      title,
      naiveLabel: asNonEmptyString(parsed.naiveLabel) ?? undefined,
      engineeredLabel: asNonEmptyString(parsed.engineeredLabel) ?? undefined,
      naive,
      engineered,
    };
  }

  if (specType === "sequence_timeline") {
    const title = asNonEmptyString(parsed.title);
    if (!title || !Array.isArray(parsed.actors) || !Array.isArray(parsed.steps)) {
      return null;
    }

    const actors: SequenceActor[] = [];
    const actorIds = new Set<string>();
    for (const a of parsed.actors) {
      if (!isRecord(a)) continue;
      const id = asNonEmptyString(a.id);
      const label = asNonEmptyString(a.label);
      if (id && label && !actorIds.has(id)) {
        actorIds.add(id);
        actors.push({ id, label });
      }
    }
    if (actors.length < 2) return null;

    const steps: SequenceStep[] = [];
    for (const s of parsed.steps) {
      if (!isRecord(s)) continue;
      const from = asNonEmptyString(s.from);
      const to = asNonEmptyString(s.to);
      const label = asNonEmptyString(s.label);
      const note = asNonEmptyString(s.note) ?? "";
      if (!from || !to || !label || !actorIds.has(from) || !actorIds.has(to)) {
        continue;
      }
      const rawKind = asNonEmptyString(s.kind)?.toLowerCase();
      const kind: SequenceStep["kind"] =
        rawKind === "response" || rawKind === "error" || rawKind === "timeout"
          ? rawKind
          : "request";
      steps.push({ from, to, label, kind, note });
    }
    if (steps.length === 0) return null;

    return {
      type: "sequence_timeline",
      title,
      actors: actors.slice(0, 6),
      steps: steps.slice(0, 10),
    };
  }

  if (specType === "state_cells") {
    const title = asNonEmptyString(parsed.title);
    if (!title || !Array.isArray(parsed.frames) || parsed.frames.length === 0) {
      return null;
    }

    const frames: StateCellsFrame[] = [];
    for (let i = 0; i < parsed.frames.length; i++) {
      const f = parsed.frames[i];
      if (!isRecord(f) || !Array.isArray(f.cells) || f.cells.length === 0) {
        continue;
      }
      const cells: StateCellItem[] = [];
      for (const c of f.cells) {
        if (!isRecord(c)) continue;
        const label = asNonEmptyString(c.label);
        const value =
          typeof c.value === "number"
            ? String(c.value)
            : (asNonEmptyString(c.value) ?? "");
        if (!label) continue;
        const rawState = asNonEmptyString(c.state)?.toLowerCase() as
          | CellVisualState
          | undefined;
        const state: CellVisualState =
          rawState && VALID_CELL_STATES.has(rawState) ? rawState : "idle";
        cells.push({
          label,
          value,
          state,
          pointer: asNonEmptyString(c.pointer) ?? undefined,
        });
      }
      if (cells.length > 0) {
        frames.push({
          title: asNonEmptyString(f.title) ?? `State ${i + 1}`,
          caption: asNonEmptyString(f.caption) ?? "",
          cells: cells.slice(0, 12),
        });
      }
    }
    if (frames.length === 0) return null;

    return {
      type: "state_cells",
      title,
      frames: frames.slice(0, 8),
    };
  }

  if (specType === "interactive_lab") {
    const title = asNonEmptyString(parsed.title);
    const caption = asNonEmptyString(parsed.caption) ?? "";
    const rawModel = asNonEmptyString(parsed.model)?.toLowerCase() as
      | LabModelId
      | undefined;

    if (
      !title ||
      !rawModel ||
      !VALID_LAB_MODELS.has(rawModel) ||
      !Array.isArray(parsed.sliders) ||
      parsed.sliders.length === 0
    ) {
      return null;
    }

    const sliders: LabSliderSpec[] = [];
    for (const sl of parsed.sliders) {
      if (!isRecord(sl)) continue;
      const id = asNonEmptyString(sl.id);
      const label = asNonEmptyString(sl.label);
      const min = typeof sl.min === "number" ? sl.min : NaN;
      const max = typeof sl.max === "number" ? sl.max : NaN;
      const step = typeof sl.step === "number" && sl.step > 0 ? sl.step : 1;
      const def =
        typeof sl.defaultValue === "number" ? sl.defaultValue : min;
      if (!id || !label || Number.isNaN(min) || Number.isNaN(max) || max <= min) {
        continue;
      }
      sliders.push({
        id,
        label,
        min,
        max,
        step,
        defaultValue: Math.min(max, Math.max(min, def)),
        unit: asNonEmptyString(sl.unit) ?? undefined,
      });
    }
    if (sliders.length === 0) return null;

    return {
      type: "interactive_lab",
      title,
      caption,
      model: rawModel,
      sliders: sliders.slice(0, 3),
    };
  }

  if (specType === "decision_matrix") {
    const title = asNonEmptyString(parsed.title);
    const takeaway = asNonEmptyString(parsed.takeaway) ?? "";
    if (
      !title ||
      !Array.isArray(parsed.columns) ||
      parsed.columns.length < 2 ||
      !Array.isArray(parsed.rows) ||
      parsed.rows.length === 0
    ) {
      return null;
    }

    const columns = parsed.columns
      .map((c) => asNonEmptyString(c))
      .filter((c): c is string => Boolean(c));
    if (columns.length < 2) return null;

    const rows: DecisionMatrixRow[] = [];
    for (const r of parsed.rows) {
      if (!isRecord(r) || !Array.isArray(r.values)) continue;
      const criterion = asNonEmptyString(r.criterion);
      const values = r.values.map((v) => String(v ?? "").trim());
      if (!criterion || values.length === 0) continue;
      const winnerIndex =
        typeof r.winnerIndex === "number" &&
        r.winnerIndex >= 0 &&
        r.winnerIndex < columns.length
          ? r.winnerIndex
          : undefined;
      rows.push({ criterion, values, winnerIndex });
    }
    if (rows.length === 0) return null;

    return {
      type: "decision_matrix",
      title,
      columns,
      rows,
      takeaway,
    };
  }

  return null;
}

export function summarizeVisualSpecForLike(spec: VisualSpec): string {
  switch (spec.type) {
    case "architecture_flow":
      return `[Animated Architecture Flow: "${spec.title}"] Nodes: ${spec.nodes.map((n) => n.label).join(" -> ")}. Steps: ${spec.frames.map((f) => f.caption || f.title).join(" | ")}`;
    case "before_after":
      return `[Naive vs. Engineered Visual: "${spec.title}"] Naive Failure (${spec.naive.frames.at(0)?.caption ?? spec.naive.title}) vs. Engineered Fix (${spec.engineered.frames.at(0)?.caption ?? spec.engineered.title})`;
    case "sequence_timeline":
      return `[Sequence Waterfall: "${spec.title}"] Actors: ${spec.actors.map((a) => a.label).join(", ")}. Flow: ${spec.steps.map((s) => `${s.from}->${s.to}: ${s.label}`).join(" | ")}`;
    case "state_cells":
      return `[Memory/State Inspector: "${spec.title}"] ${spec.frames.map((f) => `${f.title}: ${f.caption}`).join(" | ")}`;
    case "interactive_lab":
      return `[Interactive Simulator (${spec.model}): "${spec.title}"] ${spec.caption}`;
    case "decision_matrix":
      return `[Trade-Off Matrix: "${spec.title}"] Comparing ${spec.columns.join(" vs. ")}. Takeaway: ${spec.takeaway}`;
  }
}