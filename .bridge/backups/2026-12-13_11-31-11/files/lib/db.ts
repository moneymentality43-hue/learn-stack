import Dexie, { type EntityTable } from "dexie";

export type LocalNodeStatus =
  | "locked"
  | "unlocked"
  | "in_progress"
  | "completed"
  | "skipped";

export interface LocalPath {
  id: string;
  userId: string;
  title: string;
  targetOutcome: string;
  baselineGk: string[];
  isPaused: boolean;
  lastActiveNodeId?: string | null;
  updatedAt: string;
}

export interface LocalConceptNode {
  id: string;
  nodeKey: string;
  userId: string;
  pathId: string;
  microTitle: string;
  coreConcept: string;
  intrigueQuestion: string;
  prerequisites: string[]; // Array of nodeKey strings within the same Path
  status: LocalNodeStatus;
  hasContent: boolean;
  lastParagraphIndex: number;
  updatedAt: string;
}

export interface ClosingCheck {
  question: string;
  options: string[];
  correctIndex: number;
}

export interface LocalEpisode {
  nodeId: string;
  userId: string;
  pathId: string;
  gkNotes: string[];
  bodyMarkdown: string;
  twistType?: string | null;
  twistCallout?: string | null;
  closingCheck?: ClosingCheck | null;
  wordCount: number;
  updatedAt: string;
}

export interface ReaderSettings {
  id: string; // Always "default"
  theme: "system" | "parchment" | "midnight";
  fontFamily: "literata" | "merriweather" | "inter" | "atkinson";
  enableClosingQA: boolean;
  lastTab: "plan" | "home" | "feed";
  lastSyncAt?: string | null;
}

export type SyncEntityType = "path" | "node" | "episode";

export interface SyncOutboxItem {
  id: string; // "${entityType}:${entityId}" coalesces rapid mutations
  entityType: SyncEntityType;
  entityId: string;
  action: "upsert" | "delete";
  resetStatus?: boolean;
  payload?: LocalPath | LocalConceptNode | LocalEpisode;
  updatedAt: string;
}

class ScrollLearnDB extends Dexie {
  paths!: EntityTable<LocalPath, "id">;
  conceptNodes!: EntityTable<LocalConceptNode, "id">;
  episodes!: EntityTable<LocalEpisode, "nodeId">;
  settings!: EntityTable<ReaderSettings, "id">;
  outbox!: EntityTable<SyncOutboxItem, "id">;

  constructor() {
    super("ScrollLearnDB");
    this.version(1).stores({
      paths: "id, userId, isPaused, updatedAt",
      conceptNodes:
        "id, &[pathId+nodeKey], pathId, status, hasContent, [pathId+status]",
      episodes: "nodeId, pathId, updatedAt",
      settings: "id",
    });
    this.version(2).stores({
      paths: "id, userId, isPaused, updatedAt",
      conceptNodes:
        "id, &[pathId+nodeKey], pathId, status, hasContent, [pathId+status]",
      episodes: "nodeId, pathId, updatedAt",
      settings: "id",
      outbox: "id, entityType, entityId, updatedAt",
    });
    this.version(3).stores({
      paths: "id, userId, isPaused, updatedAt",
      conceptNodes:
        "id, &[pathId+nodeKey], userId, pathId, status, hasContent, [pathId+status]",
      episodes: "nodeId, userId, pathId, updatedAt",
      settings: "id",
      outbox: "id, entityType, entityId, updatedAt",
    });
  }
}

export const db = new ScrollLearnDB();

export async function recomputePathUnlocks(
  pathId: string
): Promise<LocalConceptNode[]> {
  const nodes = await db.conceptNodes.where("pathId").equals(pathId).toArray();
  const doneKeys = new Set(
    nodes
      .filter((n) => n.status === "completed" || n.status === "skipped")
      .map((n) => n.nodeKey)
  );

  const newlyUnlocked: LocalConceptNode[] = [];
  for (const node of nodes) {
    if (node.status === "locked") {
      const allPrereqsMet = node.prerequisites.every((reqKey) =>
        doneKeys.has(reqKey)
      );
      if (allPrereqsMet) {
        newlyUnlocked.push({
          ...node,
          status: "unlocked",
          updatedAt: new Date().toISOString(),
        });
      }
    }
  }

  if (newlyUnlocked.length > 0) {
    await db.conceptNodes.bulkPut(newlyUnlocked);
  }

  return newlyUnlocked;
}