<execution_report run_id="2026-12-19_23-41-11" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
  <applied_files>
    (none)
  </applied_files>

  <requested_files>
    <file path="components/PlanStudio.tsx" lines="1685" range="1-500">
1| "use client";
2| 
3| import React, { useMemo, useState } from "react";
4| import dynamic from "next/dynamic";
5| import { useLiveQuery } from "dexie-react-hooks";
6| import {
7|   Plus,
8|   Copy,
9|   Check,
10|   ArrowLeft,
11|   Sparkles,
12|   FilePlus2,
13|   RotateCcw,
14|   FastForward,
15|   Trash2,
16|   X,
17|   Star,
18|   ListTree,
19|   Network,
20|   MoreHorizontal,
21|   BookMarked,
22| } from "lucide-react";
23| import type { PublicUser } from "@/lib/auth-service";
24| import {
25|   db,
26|   getNodeStage,
27|   recomputePathUnlocks,
28|   type LocalConceptNode,
29|   type LocalEpisode,
30|   type LocalLikedItem,
31|   type LocalPath,
32| } from "@/lib/db";
33| import {
34|   buildStage1BlueprintPrompt,
35|   buildStage2BatchPrompt,
36|   parseStage1Blueprint,
37|   parseStage2Episodes,
38|   pickNextNodesForBatchPrompt,
39| } from "@/lib/llm-pipeline";
40| import {
41|   buildLikedTastePrompt,
42|   filterLikesByTimeRange,
43| } from "@/lib/likes-engine";
44| import {
45|   buildEpisodeBatchOutbox,
46|   buildPathUpsertOutbox,
47|   enqueueSyncMutations,
48| } from "@/lib/sync-client";
49| 
50| const DagGraphCanvas = dynamic(() => import("@/components/DagGraphCanvas"), {
51|   ssr: false,
52|   loading: () => (
53|     <div
54|       className="w-full h-[420px] rounded-2xl border flex items-center justify-center text-sm font-bold"
55|       style={{
56|         backgroundColor: "var(--bg-canvas)",
57|         borderColor: "var(--border-subtle)",
58|         color: "var(--text-muted)",
59|       }}
60|     >
61|       Loading Prerequisite DAG...
62|     </div>
63|   ),
64| });
65| 
66| type IndexFilter = "all" | "ready" | "needs_prompt" | "done" | "locked";
67| 
68| interface PlanStudioProps {
69|   user: PublicUser;
70| }
71| 
72| function getNodeCategory(
73|   node: LocalConceptNode
74| ): Exclude<IndexFilter, "all"> {
75|   if (node.status === "completed" || node.status === "skipped") return "done";
76|   if (!node.hasContent) return "needs_prompt";
77|   if (node.status === "locked") return "locked";
78|   return "ready";
79| }
80| 
81| function getNodeBadge(node: LocalConceptNode): {
82|   label: string;
83|   color: string;
84|   dashed?: boolean;
85| } {
86|   if (node.status === "completed") {
87|     return { label: "Completed", color: "var(--accent-mastery)" };
88|   }
89|   if (node.status === "skipped") {
90|     return { label: "Skipped", color: "var(--accent-mastery)" };
91|   }
92|   if (node.status === "locked" && node.hasContent) {
93|     return { label: "Hydrated · Locked", color: "var(--text-muted)" };
94|   }
95|   if (node.status === "locked" && !node.hasContent) {
96|     return {
97|       label: "Locked · Needs Prompt",
98|       color: "var(--text-muted)",
99|       dashed: true,
100|     };
101|   }
102|   if (node.hasContent) {
103|     if (getNodeStage(node) === "questions") {
104|       return { label: "Practice Queued", color: "#F59E0B" };
105|     }
106|     return { label: "Ready to Read", color: "var(--accent-mastery)" };
107|   }
108|   return {
109|     label: "Needs Prompt",
110|     color: "var(--accent-curiosity)",
111|     dashed: true,
112|   };
113| }
114| 
115| export function PlanStudio({ user }: PlanStudioProps) {
116|   const [activePathId, setActivePathId] = useState<string | null>(null);
117|   const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
118|   const [viewMode, setViewMode] = useState<"index" | "dag">("index");
119|   const [indexFilter, setIndexFilter] = useState<IndexFilter>("all");
120|   const [openMenuNodeId, setOpenMenuNodeId] = useState<string | null>(null);
121|   const [expandedNodeId, setExpandedNodeId] = useState<string | null>(null);
122|   const [includeLikedTaste, setIncludeLikedTaste] = useState(true);
123|   const [actionToast, setActionToast] = useState<string | null>(null);
124| 
125|   const [addModalOpen, setAddModalOpen] = useState(false);
126|   const [targetOutcome, setTargetOutcome] = useState("");
127|   const [baselineGkInput, setBaselineGkInput] = useState("");
128|   const [blueprintJsonInput, setBlueprintJsonInput] = useState("");
129|   const [stage1Copied, setStage1Copied] = useState(false);
130|   const [stage1Error, setStage1Error] = useState<string | null>(null);
131| 
132|   const [pasteDrawerOpen, setPasteDrawerOpen] = useState(false);
133|   const [stage2RawInput, setStage2RawInput] = useState("");
134|   const [stage2Copied, setStage2Copied] = useState(false);
135|   const [singleNodeCopied, setSingleNodeCopied] = useState(false);
136|   const [stage2Message, setStage2Message] = useState<{
137|     type: "error" | "success";
138|     text: string;
139|   } | null>(null);
140| 
141|   const paths = useLiveQuery(
142|     () =>
143|       db.paths
144|         .where("userId")
145|         .equals(user.id)
146|         .reverse()
147|         .sortBy("updatedAt"),
148|     [user.id],
149|     [] as LocalPath[]
150|   );
151| 
152|   const allUserNodes = useLiveQuery(
153|     () => db.conceptNodes.where("userId").equals(user.id).toArray(),
154|     [user.id],
155|     [] as LocalConceptNode[]
156|   );
157| 
158|   const allUserEpisodes = useLiveQuery(
159|     () => db.episodes.where("userId").equals(user.id).toArray(),
160|     [user.id],
161|     [] as LocalEpisode[]
162|   );
163| 
164|   const allUserLikes = useLiveQuery(
165|     () => db.likedItems.where("userId").equals(user.id).toArray(),
166|     [user.id],
167|     [] as LocalLikedItem[]
168|   );
169| 
170|   const episodeByNodeId = useMemo(
171|     () => new Map(allUserEpisodes.map((ep) => [ep.nodeId, ep])),
172|     [allUserEpisodes]
173|   );
174| 
175|   const recentLikes = useMemo(
176|     () => filterLikesByTimeRange(allUserLikes, { preset: "7d" }).slice(0, 6),
177|     [allUserLikes]
178|   );
179| 
180|   const activePath = useMemo(
181|     () => paths.find((p) => p.id === activePathId) ?? null,
182|     [paths, activePathId]
183|   );
184| 
185|   const activePathNodes = useMemo(
186|     () =>
187|       allUserNodes
188|         .filter((n) => n.pathId === activePathId)
189|         .sort((a, b) =>
190|           a.nodeKey.localeCompare(b.nodeKey, undefined, { numeric: true })
191|         ),
192|     [allUserNodes, activePathId]
193|   );
194| 
195|   const selectedNode = useMemo(
196|     () =>
197|       activePathNodes.find((n) => n.id === selectedNodeId) ??
198|       activePathNodes.at(0) ??
199|       null,
200|     [activePathNodes, selectedNodeId]
201|   );
202| 
203|   const selectedEpisode = selectedNode
204|     ? (episodeByNodeId.get(selectedNode.id) ?? null)
205|     : null;
206| 
207|   const nextBatchNodes = useMemo(
208|     () => pickNextNodesForBatchPrompt(activePathNodes, 2),
209|     [activePathNodes]
210|   );
211| 
212|   const indexCounts = useMemo(() => {
213|     const c = {
214|       all: activePathNodes.length,
215|       ready: 0,
216|       needs_prompt: 0,
217|       done: 0,
218|       locked: 0,
219|     };
220|     for (const n of activePathNodes) {
221|       c[getNodeCategory(n)]++;
222|     }
223|     return c;
224|   }, [activePathNodes]);
225| 
226|   const filteredIndexNodes = useMemo(() => {
227|     if (indexFilter === "all") return activePathNodes;
228|     return activePathNodes.filter((n) => getNodeCategory(n) === indexFilter);
229|   }, [activePathNodes, indexFilter]);
230| 
231|   function showToast(msg: string) {
232|     setActionToast(msg);
233|     setTimeout(() => setActionToast(null), 2200);
234|   }
235| 
236|   function parseGkListInput(raw: string): string[] {
237|     return raw
238|       .split(/[,\n]/)
239|       .map((s) => s.trim())
240|       .filter(Boolean);
241|   }
242| 
243|   function getOptionalTasteBlock(): string | undefined {
244|     if (!includeLikedTaste || recentLikes.length === 0) return undefined;
245|     return buildLikedTastePrompt(recentLikes, "last 7 days");
246|   }
247| 
248|   function buildPriorCoveredTitles(targetKeys: Set<string>): string[] {
249|     return activePathNodes
250|       .filter(
251|         (n) =>
252|           !targetKeys.has(n.nodeKey) &&
253|           (n.status === "completed" || n.status === "skipped" || n.hasContent)
254|       )
255|       .map((n) => n.microTitle);
256|   }
257| 
258|   async function handleCopyStage1Prompt() {
259|     if (!targetOutcome.trim()) {
260|       setStage1Error(
261|         "Enter what you want to learn first so the prompt includes it."
262|       );
263|       return;
264|     }
265|     setStage1Error(null);
266|     const prompt = buildStage1BlueprintPrompt({
267|       targetOutcome,
268|       baselineGk: parseGkListInput(baselineGkInput),
269|     });
270|     await navigator.clipboard.writeText(prompt);
271|     setStage1Copied(true);
272|     setTimeout(() => setStage1Copied(false), 2500);
273|   }
274| 
275|   async function handleCreatePathFromBlueprint(e: React.FormEvent) {
276|     e.preventDefault();
277|     setStage1Error(null);
278| 
279|     const parsed = parseStage1Blueprint(blueprintJsonInput);
280|     if (!parsed.ok) {
281|       setStage1Error(parsed.error);
282|       return;
283|     }
284| 
285|     const now = new Date().toISOString();
286|     const pathId = crypto.randomUUID();
287|     const newPath: LocalPath = {
288|       id: pathId,
289|       userId: user.id,
290|       title: parsed.data.pathTitle,
291|       targetOutcome: targetOutcome.trim() || parsed.data.pathTitle,
292|       calibratedPersona: parsed.data.calibratedPersona,
293|       baselineGk: parseGkListInput(baselineGkInput),
294|       isPaused: false,
295|       lastActiveNodeId: null,
296|       updatedAt: now,
297|     };
298| 
299|     const createdNodes: LocalConceptNode[] = parsed.data.nodes.map((spec) => ({
300|       id: crypto.randomUUID(),
301|       nodeKey: spec.nodeKey,
302|       userId: user.id,
303|       pathId,
304|       microTitle: spec.microTitle,
305|       coreConcept: spec.coreConcept,
306|       intrigueQuestion: spec.intrigueQuestion,
307|       prerequisites: spec.prerequisites,
308|       status: spec.prerequisites.length === 0 ? "unlocked" : "locked",
309|       hasContent: false,
310|       currentStage: "hook",
311|       currentQuestionIndex: 0,
312|       lastParagraphIndex: 0,
313|       updatedAt: now,
314|     }));
315| 
316|     await db.transaction("rw", db.paths, db.conceptNodes, async () => {
317|       await db.paths.add(newPath);
318|       await db.conceptNodes.bulkAdd(createdNodes);
319|     });
320| 
321|     await enqueueSyncMutations(buildPathUpsertOutbox(newPath, createdNodes));
322| 
323|     setTargetOutcome("");
324|     setBaselineGkInput("");
325|     setBlueprintJsonInput("");
326|     setAddModalOpen(false);
327|     setActivePathId(pathId);
328|     setSelectedNodeId(createdNodes.at(0)?.id ?? null);
329|   }
330| 
331|   async function handleCopyNextBatchPrompt() {
332|     if (!activePath || nextBatchNodes.length === 0) return;
333| 
334|     const targetKeys = new Set(nextBatchNodes.map((n) => n.nodeKey));
335|     const prompt = buildStage2BatchPrompt({
336|       pathTitle: activePath.title,
337|       targetOutcome: activePath.targetOutcome,
338|       calibratedPersona: activePath.calibratedPersona,
339|       completedTitles: buildPriorCoveredTitles(targetKeys),
340|       targetNodes: nextBatchNodes,
341|       likedExamplesPromptBlock: getOptionalTasteBlock(),
342|     });
343| 
344|     await navigator.clipboard.writeText(prompt);
345|     setStage2Copied(true);
346|     showToast(
347|       `Copied prompt for ${nextBatchNodes.map((n) => n.nodeKey).join(", ")}`
348|     );
349|     setTimeout(() => setStage2Copied(false), 2500);
350|   }
351| 
352|   async function handleCopySingleNodePrompt(node: LocalConceptNode) {
353|     if (!activePath) return;
354|     const prompt = buildStage2BatchPrompt({
355|       pathTitle: activePath.title,
356|       targetOutcome: activePath.targetOutcome,
357|       calibratedPersona: activePath.calibratedPersona,
358|       completedTitles: buildPriorCoveredTitles(new Set([node.nodeKey])),
359|       targetNodes: [node],
360|       likedExamplesPromptBlock: getOptionalTasteBlock(),
361|     });
362| 
363|     await navigator.clipboard.writeText(prompt);
364|     setSingleNodeCopied(true);
365|     setOpenMenuNodeId(null);
366|     showToast(`Copied prompt for ${node.nodeKey}`);
367|     setTimeout(() => setSingleNodeCopied(false), 2200);
368|   }
369| 
370|   async function handlePasteStage2Batch(e: React.FormEvent) {
371|     e.preventDefault();
372|     if (!activePath) return;
373|     setStage2Message(null);
374| 
375|     const validKeys = new Set(activePathNodes.map((n) => n.nodeKey));
376|     const parsed = parseStage2Episodes(stage2RawInput, validKeys);
377|     if (!parsed.ok) {
378|       setStage2Message({ type: "error", text: parsed.error });
379|       return;
380|     }
381| 
382|     const now = new Date().toISOString();
383|     const nodeByKey = new Map(activePathNodes.map((n) => [n.nodeKey, n]));
384|     const episodesToSave: LocalEpisode[] = [];
385|     const nodesToUpdate: LocalConceptNode[] = [];
386|     let totalWords = 0;
387| 
388|     for (const item of parsed.episodes) {
389|       const targetNode = nodeByKey.get(item.nodeKey);
390|       if (!targetNode) continue;
391| 
392|       totalWords += item.wordCount;
393|       episodesToSave.push({
394|         nodeId: targetNode.id,
395|         userId: user.id,
396|         pathId: activePath.id,
397|         gkNotes: item.gkNotes,
398|         bodyMarkdown: item.bodyMarkdown,
399|         twistType: item.twistType,
400|         twistCallout: item.twistCallout,
401|         closingCheck: item.closingCheck,
402|         questions: item.questions,
403|         wordCount: item.wordCount,
404|         updatedAt: now,
405|       });
406| 
407|       nodesToUpdate.push({
408|         ...targetNode,
409|         hasContent: true,
410|         currentStage: targetNode.currentStage ?? "hook",
411|         currentQuestionIndex: targetNode.currentQuestionIndex ?? 0,
412|         updatedAt: now,
413|       });
414|     }
415| 
416|     const updatedPath: LocalPath = { ...activePath, updatedAt: now };
417| 
418|     await db.transaction(
419|       "rw",
420|       db.episodes,
421|       db.conceptNodes,
422|       db.paths,
423|       async () => {
424|         await db.episodes.bulkPut(episodesToSave);
425|         await db.conceptNodes.bulkPut(nodesToUpdate);
426|         await db.paths.put(updatedPath);
427|       }
428|     );
429| 
430|     await enqueueSyncMutations(
431|       buildEpisodeBatchOutbox(updatedPath, nodesToUpdate, episodesToSave)
432|     );
433| 
434|     setStage2RawInput("");
435|     setStage2Message({
436|       type: "success",
437|       text: `Hydrated ${episodesToSave.length} module(s) (${totalWords.toLocaleString()} words total)!`,
438|     });
439|     setTimeout(() => {
440|       setPasteDrawerOpen(false);
441|       setStage2Message(null);
442|     }, 1200);
443|   }
444| 
445|   async function handleMarkKnownOrSkip(node: LocalConceptNode) {
446|     if (!activePath) return;
447|     const now = new Date().toISOString();
448|     const skippedNode: LocalConceptNode = {
449|       ...node,
450|       status: "skipped",
451|       updatedAt: now,
452|     };
453|     await db.conceptNodes.put(skippedNode);
454|     const unlockedChildren = await recomputePathUnlocks(activePath.id);
455|     const updatedPath: LocalPath = { ...activePath, updatedAt: now };
456|     await db.paths.put(updatedPath);
457| 
458|     await enqueueSyncMutations([
459|       {
460|         entityType: "path",
461|         entityId: updatedPath.id,
462|         action: "upsert",
463|         payload: updatedPath,
464|         updatedAt: now,
465|       },
466|       {
467|         entityType: "node",
468|         entityId: skippedNode.id,
469|         action: "upsert",
470|         payload: skippedNode,
471|         updatedAt: now,
472|       },
473|       ...unlockedChildren.map((child) => ({
474|         entityType: "node" as const,
475|         entityId: child.id,
476|         action: "upsert" as const,
477|         payload: child,
478|         updatedAt: child.updatedAt,
479|       })),
480|     ]);
481| 
482|     setOpenMenuNodeId(null);
483|     showToast(`Marked ${node.nodeKey} known & unlocked children`);
484|   }
485| 
486|   async function handleMarkUnread(node: LocalConceptNode) {
487|     if (!activePath) return;
488|     const now = new Date().toISOString();
489|     const unreadNode: LocalConceptNode = {
490|       ...node,
491|       status: "unlocked",
492|       currentStage: "hook",
493|       currentQuestionIndex: 0,
494|       lastParagraphIndex: 0,
495|       updatedAt: now,
496|     };
497|     const updatedPath: LocalPath = {
498|       ...activePath,
499|       lastActiveNodeId: node.id,
500|       updatedAt: now,
    </file>

    <file path="components/PlanStudio.tsx" lines="1685" range="501-1000">
501|     };
502| 
503|     const existingResponses = await db.questionResponses
504|       .where("nodeId")
505|       .equals(node.id)
506|       .toArray();
507| 
508|     await db.transaction(
509|       "rw",
510|       db.conceptNodes,
511|       db.paths,
512|       db.questionResponses,
513|       async () => {
514|         await db.questionResponses.where("nodeId").equals(node.id).delete();
515|         await db.conceptNodes.put(unreadNode);
516|         await db.paths.put(updatedPath);
517|       }
518|     );
519| 
520|     const mutatedChildren = await recomputePathUnlocks(activePath.id);
521| 
522|     await enqueueSyncMutations([
523|       {
524|         entityType: "path",
525|         entityId: updatedPath.id,
526|         action: "upsert",
527|         payload: updatedPath,
528|         updatedAt: now,
529|       },
530|       {
531|         entityType: "node",
532|         entityId: unreadNode.id,
533|         action: "upsert",
534|         resetStatus: true,
535|         payload: unreadNode,
536|         updatedAt: now,
537|       },
538|       ...mutatedChildren.map((child) => ({
539|         entityType: "node" as const,
540|         entityId: child.id,
541|         action: "upsert" as const,
542|         resetStatus: true,
543|         payload: child,
544|         updatedAt: child.updatedAt,
545|       })),
546|       ...existingResponses.map((r) => ({
547|         entityType: "response" as const,
548|         entityId: r.id,
549|         action: "delete" as const,
550|         updatedAt: now,
551|       })),
552|     ]);
553| 
554|     setOpenMenuNodeId(null);
555|     showToast(`${node.nodeKey} marked Unread — now live in Home & Feed`);
556|   }
557| 
558|   async function handleClearAndRepaste(node: LocalConceptNode) {
559|     if (!activePath) return;
560|     const now = new Date().toISOString();
561|     const resetNode: LocalConceptNode = {
562|       ...node,
563|       hasContent: false,
564|       currentStage: "hook",
565|       currentQuestionIndex: 0,
566|       lastParagraphIndex: 0,
567|       status: "unlocked",
568|       updatedAt: now,
569|     };
570| 
571|     const existingResponses = await db.questionResponses
572|       .where("nodeId")
573|       .equals(node.id)
574|       .toArray();
575| 
576|     await db.transaction(
577|       "rw",
578|       db.episodes,
579|       db.conceptNodes,
580|       db.questionResponses,
581|       async () => {
582|         await db.episodes.delete(node.id);
583|         await db.questionResponses.where("nodeId").equals(node.id).delete();
584|         await db.conceptNodes.put(resetNode);
585|       }
586|     );
587|     const unlockedChildren = await recomputePathUnlocks(activePath.id);
588| 
589|     await enqueueSyncMutations([
590|       {
591|         entityType: "episode",
592|         entityId: node.id,
593|         action: "delete",
594|         updatedAt: now,
595|       },
596|       {
597|         entityType: "node",
598|         entityId: resetNode.id,
599|         action: "upsert",
600|         resetStatus: true,
601|         payload: resetNode,
602|         updatedAt: now,
603|       },
604|       ...existingResponses.map((r) => ({
605|         entityType: "response" as const,
606|         entityId: r.id,
607|         action: "delete" as const,
608|         updatedAt: now,
609|       })),
610|       ...unlockedChildren.map((child) => ({
611|         entityType: "node" as const,
612|         entityId: child.id,
613|         action: "upsert" as const,
614|         payload: child,
615|         updatedAt: child.updatedAt,
616|       })),
617|     ]);
618| 
619|     setOpenMenuNodeId(null);
620|     showToast(`Cleared content for ${node.nodeKey}`);
621|   }
622| 
623|   async function handleDeletePath(pathId: string) {
624|     const now = new Date().toISOString();
625|     await db.transaction(
626|       "rw",
627|       [
628|         db.paths,
629|         db.conceptNodes,
630|         db.episodes,
631|         db.questionResponses,
632|         db.likedItems,
633|       ],
634|       async () => {
635|         await db.likedItems.where("pathId").equals(pathId).delete();
636|         await db.questionResponses.where("pathId").equals(pathId).delete();
637|         await db.episodes.where("pathId").equals(pathId).delete();
638|         await db.conceptNodes.where("pathId").equals(pathId).delete();
639|         await db.paths.delete(pathId);
640|       }
641|     );
642| 
643|     await enqueueSyncMutations([
644|       {
645|         entityType: "path",
646|         entityId: pathId,
647|         action: "delete",
648|         updatedAt: now,
649|       },
650|     ]);
651| 
652|     if (activePathId === pathId) {
653|       setActivePathId(null);
654|       setSelectedNodeId(null);
655|     }
656|   }
657| 
658|   if (!activePath) {
659|     return (
660|       <div className="space-y-6">
661|         <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
662|           <div>
663|             <h1
664|               className="text-2xl font-extrabold tracking-tight"
665|               style={{ fontFamily: "var(--font-heading), sans-serif" }}
666|             >
667|               Plan Studio
668|             </h1>
669|             <p className="text-sm" style={{ color: "var(--text-muted)" }}>
670|               Auto-calibrated prerequisite DAGs and visual + prose guides for
671|               any domain.
672|             </p>
673|           </div>
674| 
675|           <button
676|             type="button"
677|             onClick={() => {
678|               setStage1Error(null);
679|               setAddModalOpen(true);
680|             }}
681|             className="w-full sm:w-auto px-4 py-2.5 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 shrink-0 cursor-pointer"
682|             style={{
683|               backgroundColor: "var(--accent-curiosity)",
684|               fontFamily: "var(--font-heading), sans-serif",
685|             }}
686|           >
687|             <Plus className="w-4 h-4" />
688|             Add New Path
689|           </button>
690|         </div>
691| 
692|         {paths.length === 0 ? (
693|           <div
694|             className="rounded-2xl border p-8 text-center space-y-4"
695|             style={{
696|               backgroundColor: "var(--bg-card)",
697|               borderColor: "var(--border-subtle)",
698|             }}
699|           >
700|             <Sparkles
701|               className="w-8 h-8 mx-auto"
702|               style={{ color: "var(--accent-curiosity)" }}
703|             />
704|             <div className="max-w-md mx-auto space-y-1.5">
705|               <h2
706|                 className="text-lg font-extrabold"
707|                 style={{ fontFamily: "var(--font-heading), sans-serif" }}
708|               >
709|                 Create Your First Learning Path
710|               </h2>
711|               <p className="text-sm" style={{ color: "var(--text-muted)" }}>
712|                 Describe your target outcome—prompts automatically calibrate
713|                 depth from broad conceptual intuition to applied career prep or
714|                 deep specialized rigor.
715|               </p>
716|             </div>
717|             <button
718|               type="button"
719|               onClick={() => setAddModalOpen(true)}
720|               className="px-5 py-2.5 rounded-xl font-bold text-sm text-white inline-flex items-center gap-2 cursor-pointer"
721|               style={{
722|                 backgroundColor: "var(--accent-curiosity)",
723|                 fontFamily: "var(--font-heading), sans-serif",
724|               }}
725|             >
726|               <Plus className="w-4 h-4" />
727|               Start Stage 1 Blueprint
728|             </button>
729|           </div>
730|         ) : (
731|           <div className="grid gap-3.5 sm:grid-cols-2">
732|             {paths.map((p) => {
733|               const pNodes = allUserNodes.filter((n) => n.pathId === p.id);
734|               const doneCount = pNodes.filter(
735|                 (n) => n.status === "completed" || n.status === "skipped"
736|               ).length;
737|               const readyCount = pNodes.filter(
738|                 (n) =>
739|                   (n.status === "unlocked" || n.status === "in_progress") &&
740|                   n.hasContent
741|               ).length;
742|               const needsTextCount = pNodes.filter(
743|                 (n) =>
744|                   n.status !== "completed" &&
745|                   n.status !== "skipped" &&
746|                   !n.hasContent
747|               ).length;
748| 
749|               return (
750|                 <div
751|                   key={p.id}
752|                   onClick={() => {
753|                     setActivePathId(p.id);
754|                     setSelectedNodeId(pNodes.at(0)?.id ?? null);
755|                     setIndexFilter("all");
756|                   }}
757|                   role="button"
758|                   tabIndex={0}
759|                   onKeyDown={(e) => {
760|                     if (e.key === "Enter") {
761|                       setActivePathId(p.id);
762|                       setSelectedNodeId(pNodes.at(0)?.id ?? null);
763|                       setIndexFilter("all");
764|                     }
765|                   }}
766|                   className="rounded-2xl border p-5 text-left cursor-pointer transition-all hover:shadow-xs flex flex-col justify-between gap-4"
767|                   style={{
768|                     backgroundColor: "var(--bg-card)",
769|                     borderColor: "var(--border-subtle)",
770|                   }}
771|                 >
772|                   <div className="space-y-1.5">
773|                     <div className="flex items-start justify-between gap-2">
774|                       <h3
775|                         className="text-base font-extrabold leading-snug"
776|                         style={{ fontFamily: "var(--font-heading), sans-serif" }}
777|                       >
778|                         {p.title}
779|                       </h3>
780|                       <button
781|                         type="button"
782|                         aria-label={`Delete ${p.title}`}
783|                         onClick={(e) => {
784|                           e.stopPropagation();
785|                           void handleDeletePath(p.id);
786|                         }}
787|                         className="p-1.5 rounded-lg opacity-60 hover:opacity-100 cursor-pointer shrink-0"
788|                         style={{ color: "var(--text-muted)" }}
789|                       >
790|                         <Trash2 className="w-4 h-4" />
791|                       </button>
792|                     </div>
793| 
794|                     <p
795|                       className="text-xs line-clamp-2"
796|                       style={{ color: "var(--text-muted)" }}
797|                     >
798|                       {p.targetOutcome}
799|                     </p>
800| 
801|                     {p.calibratedPersona && (
802|                       <p
803|                         className="text-[11px] font-semibold line-clamp-1 mb-0"
804|                         style={{ color: "var(--accent-curiosity)" }}
805|                       >
806|                         {p.calibratedPersona}
807|                       </p>
808|                     )}
809|                   </div>
810| 
811|                   <div
812|                     className="flex flex-wrap items-center gap-2 text-xs font-bold"
813|                     style={{ fontFamily: "var(--font-heading), sans-serif" }}
814|                   >
815|                     <span
816|                       className="px-2.5 py-1 rounded-lg border"
817|                       style={{
818|                         backgroundColor: "var(--bg-canvas)",
819|                         borderColor: "var(--border-subtle)",
820|                         color: "var(--accent-mastery)",
821|                       }}
822|                     >
823|                       {doneCount}/{pNodes.length} Done
824|                     </span>
825|                     <span
826|                       className="px-2.5 py-1 rounded-lg border"
827|                       style={{
828|                         backgroundColor: "var(--bg-canvas)",
829|                         borderColor: "var(--border-subtle)",
830|                         color: "var(--accent-curiosity)",
831|                       }}
832|                     >
833|                       {readyCount} Ready
834|                     </span>
835|                     {needsTextCount > 0 && (
836|                       <span
837|                         className="px-2.5 py-1 rounded-lg border"
838|                         style={{
839|                           backgroundColor: "var(--bg-canvas)",
840|                           borderColor: "var(--border-subtle)",
841|                           color: "var(--text-muted)",
842|                         }}
843|                       >
844|                         {needsTextCount} Need Prompt
845|                       </span>
846|                     )}
847|                   </div>
848|                 </div>
849|               );
850|             })}
851|           </div>
852|         )}
853| 
854|         {addModalOpen && (
855|           <div
856|             onClick={() => setAddModalOpen(false)}
857|             role="presentation"
858|             className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 cursor-pointer"
859|           >
860|             <div
861|               role="dialog"
862|               aria-modal="true"
863|               aria-label="Add New Learning Path"
864|               onClick={(e) => e.stopPropagation()}
865|               className="w-full max-w-xl rounded-t-3xl sm:rounded-3xl border p-6 shadow-xl max-h-[90dvh] overflow-y-auto cursor-default space-y-4"
866|               style={{
867|                 backgroundColor: "var(--bg-canvas)",
868|                 borderColor: "var(--border-subtle)",
869|               }}
870|             >
871|               <div className="flex items-center justify-between">
872|                 <h2
873|                   className="text-lg font-extrabold"
874|                   style={{ fontFamily: "var(--font-heading), sans-serif" }}
875|                 >
876|                   New Learning Path (Stage 1 DAG Blueprint)
877|                 </h2>
878|                 <button
879|                   type="button"
880|                   onClick={() => setAddModalOpen(false)}
881|                   className="p-2 rounded-full border cursor-pointer"
882|                   style={{
883|                     backgroundColor: "var(--bg-card)",
884|                     borderColor: "var(--border-subtle)",
885|                   }}
886|                 >
887|                   <X className="w-4 h-4" />
888|                 </button>
889|               </div>
890| 
891|               <form
892|                 onSubmit={handleCreatePathFromBlueprint}
893|                 className="space-y-4"
894|               >
895|                 <div>
896|                   <label
897|                     className="block text-xs font-bold uppercase tracking-wider mb-1.5"
898|                     style={{
899|                       color: "var(--text-muted)",
900|                       fontFamily: "var(--font-heading), sans-serif",
901|                     }}
902|                   >
903|                     1. Target Learning Outcome (Auto-Calibrates Depth)
904|                   </label>
905|                   <input
906|                     type="text"
907|                     required
908|                     value={targetOutcome}
909|                     onChange={(e) => setTargetOutcome(e.target.value)}
910|                     placeholder='e.g. "Understanding Biotechnology", "AI Engineer Interview", or "CUDA Kernel Optimization"'
911|                     className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
912|                     style={{
913|                       backgroundColor: "var(--bg-card)",
914|                       borderColor: "var(--border-subtle)",
915|                     }}
916|                   />
917|                 </div>
918| 
919|                 <div>
920|                   <label
921|                     className="block text-xs font-bold uppercase tracking-wider mb-1.5"
922|                     style={{
923|                       color: "var(--text-muted)",
924|                       fontFamily: "var(--font-heading), sans-serif",
925|                     }}
926|                   >
927|                     Baseline Concepts You Already Know{" "}
928|                     <span className="font-normal lowercase">(optional)</span>
929|                   </label>
930|                   <input
931|                     type="text"
932|                     value={baselineGkInput}
933|                     onChange={(e) => setBaselineGkInput(e.target.value)}
934|                     placeholder="e.g. High-school biology, basic Python, HTTP"
935|                     className="w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none"
936|                     style={{
937|                       backgroundColor: "var(--bg-card)",
938|                       borderColor: "var(--border-subtle)",
939|                     }}
940|                   />
941|                 </div>
942| 
943|                 <button
944|                   type="button"
945|                   onClick={() => void handleCopyStage1Prompt()}
946|                   className="w-full py-2.5 px-4 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
947|                   style={{
948|                     backgroundColor: "var(--bg-card)",
949|                     borderColor: "var(--accent-curiosity)",
950|                     color: "var(--accent-curiosity)",
951|                     fontFamily: "var(--font-heading), sans-serif",
952|                   }}
953|                 >
954|                   {stage1Copied ? (
955|                     <>
956|                       <Check className="w-4 h-4" />
957|                       Copied! Paste into ChatGPT / Gemini Web
958|                     </>
959|                   ) : (
960|                     <>
961|                       <Copy className="w-4 h-4" />
962|                       2. Copy Stage 1 Blueprint Prompt
963|                     </>
964|                   )}
965|                 </button>
966| 
967|                 <div>
968|                   <label
969|                     className="block text-xs font-bold uppercase tracking-wider mb-1.5"
970|                     style={{
971|                       color: "var(--text-muted)",
972|                       fontFamily: "var(--font-heading), sans-serif",
973|                     }}
974|                   >
975|                     3. Paste LLM Blueprint JSON Output Here
976|                   </label>
977|                   <textarea
978|                     rows={6}
979|                     required
980|                     value={blueprintJsonInput}
981|                     onChange={(e) => setBlueprintJsonInput(e.target.value)}
982|                     placeholder='Paste the {"calibratedPersona": "...", "pathTitle": "...", "nodes": [...]} reply here...'
983|                     className="w-full p-3.5 rounded-xl border text-xs font-mono outline-none"
984|                     style={{
985|                       backgroundColor: "var(--bg-card)",
986|                       borderColor: "var(--border-subtle)",
987|                     }}
988|                   />
989|                 </div>
990| 
991|                 {stage1Error && (
992|                   <div
993|                     role="alert"
994|                     className="p-3 rounded-xl border text-xs font-semibold"
995|                     style={{
996|                       borderColor: "var(--accent-curiosity)",
997|                       color: "var(--accent-curiosity)",
998|                     }}
999|                   >
1000|                     {stage1Error}
    </file>

    <file path="components/GkSlideCard.tsx" lines="208">
"use client";

import React, { useEffect, useRef } from "react";
import { ArrowLeft, Sparkles, BookOpenCheck } from "lucide-react";
import { renderInlineBold } from "@/components/TranceReader";

interface GkSlideCardProps {
  open: boolean;
  nodeTitle: string;
  gkNotes: string[];
  baselineGk: string[];
  onClose: () => void;
}

export function GkSlideCard({
  open,
  nodeTitle,
  gkNotes,
  baselineGk,
  onClose,
}: GkSlideCardProps) {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" || e.key === "ArrowLeft") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function handleTouchStart(e: React.TouchEvent) {
    const t = e.touches.item(0);
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const start = touchStartRef.current;
    const t = e.changedTouches.item(0);
    touchStartRef.current = null;
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (dx < -65 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      onClose();
    }
  }

  return (
    <div
      onClick={onClose}
      role="presentation"
      className="fixed inset-0 z-50 flex justify-start bg-black/55 backdrop-blur-xs cursor-pointer"
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="GK Prerequisite Points"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="w-full max-w-md h-full border-r p-6 overflow-y-auto flex flex-col justify-between gap-6 cursor-default"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles
                className="w-4 h-4"
                style={{ color: "var(--accent-curiosity)" }}
              />
              <span
                className="text-xs font-extrabold uppercase tracking-wider"
                style={{
                  color: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Prerequisite GK Points
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return
            </button>
          </div>

          <div>
            <h2
              className="text-lg font-extrabold leading-snug"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              {nodeTitle}
            </h2>
            <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
              Quick foundational definitions so you never hit an unexplained
              term.
            </p>
          </div>

          {gkNotes.length > 0 ? (
            <ul className="space-y-3">
              {gkNotes.map((note, idx) => (
                <li
                  key={idx}
                  className="rounded-2xl border p-4 text-sm leading-relaxed"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  {renderInlineBold(note)}
                </li>
              ))}
            </ul>
          ) : (
            <div
              className="rounded-2xl border p-5 space-y-2.5"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex items-center gap-2">
                <BookOpenCheck
                  className="w-4 h-4"
                  style={{ color: "var(--accent-mastery)" }}
                />
                <span
                  className="text-sm font-extrabold"
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  Self-Contained Module
                </span>
              </div>
              <p
                className="text-xs leading-relaxed mb-0"
                style={{ color: "var(--text-muted)" }}
              >
                No special obscure prerequisite terms are required for this
                concept—everything is built from first principles inside the
                card.
              </p>
            </div>
          )}

          {baselineGk.length > 0 && (
            <div className="space-y-2 pt-2">
              <div
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Assumed Path Baseline
              </div>
              <div className="flex flex-wrap gap-1.5">
                {baselineGk.map((term, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-full border text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    {term}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div
          className="text-center text-xs font-bold pt-4 border-t"
          style={{
            borderColor: "var(--border-subtle)",
            color: "var(--text-muted)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          &larr; Swipe Left to return to your exact reading spot
        </div>
      </aside>
    </div>
  );
}
    </file>

    <file path="components/Stage3QuestionCard.tsx" lines="430">
"use client";

import React, { useState } from "react";
import { Check, Copy, Lightbulb, Lock, ArrowRight } from "lucide-react";
import type { LocalQuestionResponse, Stage3Question } from "@/lib/db";
import { EmeraldCheckStamp } from "@/components/EmeraldCheckStamp";
import { LikeableBlock } from "@/components/LikeableBlock";
import { renderInlineBold } from "@/components/TranceReader";

interface Stage3QuestionCardProps {
  question: Stage3Question;
  questionIndex: number;
  totalQuestions: number;
  pathTitle: string;
  nodeTitle: string;
  existingResponse: LocalQuestionResponse | null;
  isLiked: boolean;
  onToggleLike: () => Promise<{ liked: boolean }>;
  onSaveAbResponse: (option: "A" | "B") => Promise<void>;
  onSaveApplicationResponse: (answerText: string) => Promise<void>;
  onAdvanceNext: () => void;
  isFinalQuestion: boolean;
}

export function Stage3QuestionCard({
  question,
  questionIndex,
  totalQuestions,
  pathTitle,
  nodeTitle,
  existingResponse,
  isLiked,
  onToggleLike,
  onSaveAbResponse,
  onSaveApplicationResponse,
  onAdvanceNext,
  isFinalQuestion,
}: Stage3QuestionCardProps) {
  const [draftAnswer, setDraftAnswer] = useState(
    () => existingResponse?.answerText ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [copiedForCritique, setCopiedForCritique] = useState(false);

  const isAnswered = Boolean(existingResponse?.isCompleted);
  const nextLabel = isFinalQuestion
    ? "Finish Module →"
    : `Next Question (${questionIndex + 2}/${totalQuestions}) →`;

  async function handleCopyForLlmCritique() {
    if (question.type !== "complex_application") return;
    const text = [
      `Act as an Experienced Domain Practitioner and Mentor reviewing my response for "${nodeTitle}" (${pathTitle}).`,
      "",
      `QUESTION: ${question.prompt}`,
      "",
      `MY RECORDED ANSWER:\n${draftAnswer.trim()}`,
      "",
      "Give me clear, constructive feedback calibrated to this subject: what I got right, any key mechanisms or edge cases I missed, and how to state the answer even more clearly.",
    ].join("\n");

    await navigator.clipboard.writeText(text);
    setCopiedForCritique(true);
    setTimeout(() => setCopiedForCritique(false), 2400);
  }

  if (question.type === "ab_misconception") {
    const picked = existingResponse?.selectedOption ?? null;

    return (
      <div className="min-h-dvh flex flex-col justify-center px-4 py-6 max-w-2xl mx-auto">
        <LikeableBlock isLiked={isLiked} onToggleLike={onToggleLike}>
          <div
            className="animate-card-deal rounded-3xl border p-6 sm:p-8 space-y-5 shadow-xs"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: isAnswered
                ? "var(--accent-mastery)"
                : "var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-wider">
              <span
                style={{
                  color: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                Diagnostic A/B · {questionIndex + 1} of {totalQuestions}
              </span>
              <span
                style={{
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                {nodeTitle}
              </span>
            </div>

            <h2
              className="text-xl sm:text-2xl font-extrabold leading-snug"
              style={{ fontFamily: "var(--font-heading), sans-serif" }}
            >
              {renderInlineBold(question.prompt)}
            </h2>

            <div className="space-y-3">
              {(
                [
                  {
                    key: "A" as const,
                    text: question.optionA,
                    rationale: question.rationaleA,
                  },
                  {
                    key: "B" as const,
                    text: question.optionB,
                    rationale: question.rationaleB,
                  },
                ] as const
              ).map((opt) => {
                const isSelected = picked === opt.key;
                const isCorrect = question.correctOption === opt.key;

                let borderColor = "var(--border-subtle)";
                if (picked) {
                  if (isCorrect) {
                    borderColor = "var(--accent-mastery)";
                  } else if (isSelected) {
                    borderColor = "var(--accent-curiosity)";
                  }
                }

                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => void onSaveAbResponse(opt.key)}
                    className="w-full text-left rounded-2xl border p-4 transition-all cursor-pointer space-y-2.5"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      borderColor,
                      borderWidth:
                        picked && (isSelected || isCorrect) ? "2px" : "1px",
                    }}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className="w-7 h-7 rounded-full border flex items-center justify-center text-xs font-extrabold shrink-0"
                        style={{
                          borderColor,
                          backgroundColor:
                            picked && isCorrect
                              ? "var(--accent-mastery)"
                              : isSelected
                                ? "var(--accent-curiosity)"
                                : "var(--bg-card)",
                          color:
                            picked && (isCorrect || isSelected)
                              ? "#FFFFFF"
                              : "var(--text-body)",
                          fontFamily: "var(--font-heading), sans-serif",
                        }}
                      >
                        {opt.key}
                      </span>
                      <span className="text-sm sm:text-base font-bold leading-snug pt-0.5">
                        {renderInlineBold(opt.text)}
                      </span>
                    </div>

                    {picked && (
                      <div
                        className="ml-10 pt-2 border-t text-xs sm:text-sm leading-relaxed"
                        style={{
                          borderColor: "var(--border-subtle)",
                          color: isCorrect
                            ? "var(--accent-mastery)"
                            : "var(--text-body)",
                        }}
                      >
                        <span
                          className="font-extrabold uppercase tracking-wider text-[10px] mr-1.5"
                          style={{
                            fontFamily: "var(--font-heading), sans-serif",
                          }}
                        >
                          {isCorrect
                            ? "Verified Mechanism:"
                            : isSelected
                              ? "Why This Trap Happens:"
                              : "Common Misconception:"}
                        </span>
                        {renderInlineBold(opt.rationale)}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div
              className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              {isAnswered ? (
                <>
                  <EmeraldCheckStamp
                    label="Diagnostic Complete"
                    sublabel="Swipe Left ← for next card"
                  />
                  <button
                    type="button"
                    onClick={onAdvanceNext}
                    className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: "var(--accent-mastery)",
                      fontFamily: "var(--font-heading), sans-serif",
                    }}
                  >
                    {nextLabel}
                  </button>
                </>
              ) : (
                <div
                  className="inline-flex items-center gap-1.5 text-xs font-bold"
                  style={{
                    color: "var(--text-muted)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  <Lock className="w-3.5 h-3.5" />
                  Pick Option A or B to unlock Swipe Left &larr;
                </div>
              )}
            </div>
          </div>
        </LikeableBlock>
      </div>
    );
  }

  return (
    <div className="min-h-dvh px-4 py-8 pb-28 max-w-2xl mx-auto">
      <LikeableBlock isLiked={isLiked} onToggleLike={onToggleLike}>
        <div
          className="animate-card-deal rounded-3xl border p-6 sm:p-8 space-y-5 shadow-xs"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: isAnswered
              ? "var(--accent-mastery)"
              : "var(--border-subtle)",
          }}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-wider">
            <span
              style={{
                color: "var(--accent-curiosity)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              Application Synthesis · {questionIndex + 1} of {totalQuestions}
            </span>
            <span
              style={{
                color: "var(--text-muted)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              Open Response
            </span>
          </div>

          <h2
            className="text-xl sm:text-2xl font-extrabold leading-snug"
            style={{ fontFamily: "var(--font-heading), sans-serif" }}
          >
            {nodeTitle}
          </h2>

          <div className="text-base leading-relaxed whitespace-pre-line">
            {renderInlineBold(question.prompt)}
          </div>

          <div className="space-y-3 pt-2">
            <label
              htmlFor={`app-answer-${question.id}`}
              className="block text-xs font-extrabold uppercase tracking-wider"
              style={{
                color: "var(--text-muted)",
                fontFamily: "var(--font-heading), sans-serif",
              }}
            >
              Record Your Reasoning / Solution
            </label>
            <textarea
              id={`app-answer-${question.id}`}
              rows={5}
              value={draftAnswer}
              onChange={(e) => setDraftAnswer(e.target.value)}
              placeholder="Write out your reasoning, trade-offs, or approach..."
              className="w-full p-4 rounded-2xl border text-sm leading-relaxed outline-none focus:ring-2"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-body)",
              }}
            />

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={saving || draftAnswer.trim().length === 0}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onSaveApplicationResponse(draftAnswer.trim());
                  } finally {
                    setSaving(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl font-extrabold text-xs text-white disabled:opacity-45 cursor-pointer"
                style={{
                  backgroundColor: "var(--accent-mastery)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                {saving
                  ? "Saving..."
                  : isAnswered
                    ? "Update Answer"
                    : "Record Answer"}
              </button>

              {isAnswered && (
                <button
                  type="button"
                  onClick={() => void handleCopyForLlmCritique()}
                  className="px-3.5 py-2.5 rounded-xl border font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    borderColor: "var(--border-subtle)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {copiedForCritique ? (
                    <>
                      <Check
                        className="w-3.5 h-3.5"
                        style={{ color: "var(--accent-mastery)" }}
                      />
                      Copied for Feedback!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy for LLM Feedback
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {isAnswered && question.keyConsiderations && (
            <div
              className="rounded-2xl border p-4 space-y-1.5"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div
                className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider"
                style={{
                  color: "var(--accent-curiosity)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                <Lightbulb className="w-3.5 h-3.5" />
                Key Considerations to Compare Against
              </div>
              <p className="text-xs sm:text-sm leading-relaxed mb-0">
                {renderInlineBold(question.keyConsiderations)}
              </p>
            </div>
          )}

          <div
            className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            {isAnswered ? (
              <>
                <EmeraldCheckStamp
                  label="Answer Recorded"
                  sublabel="Swipe Left ← to continue"
                />
                <button
                  type="button"
                  onClick={onAdvanceNext}
                  className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: "var(--accent-mastery)",
                    fontFamily: "var(--font-heading), sans-serif",
                  }}
                >
                  {nextLabel}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <div
                className="inline-flex items-center gap-1.5 text-xs font-bold"
                style={{
                  color: "var(--text-muted)",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                <Lock className="w-3.5 h-3.5" />
                Record your answer to unlock Swipe Left &larr;
              </div>
            )}
          </div>
        </div>
      </LikeableBlock>
    </div>
  );
}
    </file>
  </requested_files>
</execution_report>
