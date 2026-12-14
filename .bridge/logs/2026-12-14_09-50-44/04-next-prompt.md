<execution_report run_id="2026-12-14_09-50-44" repo_name="scroll-novel-learn" repo_id="ec7cfdd4">
  <applied_files>
    (none)
  </applied_files>

  <requested_files>
    <file path="components/TranceReader.tsx" lines="153">
import React from "react";

export interface InlineToken {
  kind: "text" | "bold" | "code" | "math";
  value: string;
}

const LATEX_SYMBOL_MAP: Record<string, string> = {
  "\\alpha": "α",
  "\\beta": "β",
  "\\gamma": "γ",
  "\\delta": "δ",
  "\\Delta": "Δ",
  "\\epsilon": "ε",
  "\\eta": "η",
  "\\theta": "θ",
  "\\Theta": "Θ",
  "\\lambda": "λ",
  "\\Lambda": "Λ",
  "\\mu": "μ",
  "\\pi": "π",
  "\\rho": "ρ",
  "\\sigma": "σ",
  "\\Sigma": "Σ",
  "\\tau": "τ",
  "\\omega": "ω",
  "\\Omega": "Ω",
  "\\nabla": "∇",
  "\\partial": "∂",
  "\\infty": "∞",
  "\\approx": "≈",
  "\\neq": "≠",
  "\\le": "≤",
  "\\leq": "≤",
  "\\ge": "≥",
  "\\geq": "≥",
  "\\times": "×",
  "\\cdot": "·",
  "\\pm": "±",
  "\\rightarrow": "→",
  "\\to": "→",
  "\\leftarrow": "←",
  "\\Rightarrow": "⇒",
  "\\sum": "∑",
  "\\prod": "∏",
  "\\in": "∈",
  "\\log": "log",
  "\\ln": "ln",
  "\\exp": "exp",
  "\\max": "max",
  "\\min": "min",
  "\\softmax": "softmax",
};

/**
 * Converts clean LaTeX math/chemical expressions (e.g. `\text{CO}_2`, `O(N \log N)`, `Q K^T / \sqrt{d_k}`)
 * into crisp readable Unicode + React `<sub>`/`<sup>` elements with zero external dependencies.
 */
export function humanizeLatexString(rawLatex: string): string {
  let out = rawLatex.trim();
  out = out.replace(/\\(?:text|mathrm|mathbf|mathcal)\{([^}]*)\}/g, "$1");
  out = out.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)");
  out = out.replace(/\\sqrt\{([^}]*)\}/g, "√($1)");

  for (const [cmd, sym] of Object.entries(LATEX_SYMBOL_MAP)) {
    out = out.split(cmd).join(sym);
  }

  return out.replace(/\\([a-zA-Z]+)/g, "$1");
}

function renderMathNodes(rawLatex: string): React.ReactNode {
  const cleaned = humanizeLatexString(rawLatex);
  const parts = cleaned.split(/(_\{[^}]+\}|_[a-zA-Z0-9]|\^\{[^}]+\}|\^[a-zA-Z0-9+-])/g);

  return parts.map((seg, i) => {
    if (!seg) return null;
    if (seg.startsWith("_")) {
      const sub = seg.startsWith("_{") ? seg.slice(2, -1) : seg.slice(1);
      return <sub key={i}>{sub}</sub>;
    }
    if (seg.startsWith("^")) {
      const sup = seg.startsWith("^{") ? seg.slice(2, -1) : seg.slice(1);
      return <sup key={i}>{sup}</sup>;
    }
    return <React.Fragment key={i}>{seg}</React.Fragment>;
  });
}

export function tokenizeInlineFormatting(text: string): InlineToken[] {
  const parts = text.split(
    /(\*\*[^*]+\*\*|`[^`]+`|\$\$[^$]+\$\$|\$[^$\n]+\$)/g
  );
  const tokens: InlineToken[] = [];

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      tokens.push({ kind: "bold", value: part.slice(2, -2) });
    } else if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      tokens.push({ kind: "code", value: part.slice(1, -1) });
    } else if (
      part.startsWith("$$") &&
      part.endsWith("$$") &&
      part.length > 4
    ) {
      tokens.push({ kind: "math", value: part.slice(2, -2) });
    } else if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
      tokens.push({ kind: "math", value: part.slice(1, -1) });
    } else {
      tokens.push({ kind: "text", value: part });
    }
  }

  return tokens;
}

export function renderInlineBold(text: string): React.ReactNode {
  return tokenizeInlineFormatting(text).map((tok, idx) => {
    if (tok.kind === "bold") {
      return (
        <strong key={idx} className="font-bold">
          {tok.value}
        </strong>
      );
    }
    if (tok.kind === "code") {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md border text-[0.88em] font-mono"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {tok.value}
        </code>
      );
    }
    if (tok.kind === "math") {
      return (
        <span
          key={idx}
          className="px-1 rounded font-serif italic tracking-wide"
        >
          {renderMathNodes(tok.value)}
        </span>
      );
    }
    return <React.Fragment key={idx}>{tok.value}</React.Fragment>;
  });
}
    </file>

    <file path="components/CardDeckReader.tsx" lines="1508" range="1-120">
1| "use client";
2| 
3| import React, {
4|   useCallback,
5|   useEffect,
6|   useMemo,
7|   useRef,
8|   useState,
9| } from "react";
10| import { useLiveQuery } from "dexie-react-hooks";
11| import {
12|   ArrowLeft,
13|   ArrowRight,
14|   Menu,
15|   X,
16|   ChevronDown,
17|   Sparkles,
18|   CheckCircle2,
19|   CircleDot,
20|   Lock,
21|   RotateCcw,
22|   Zap,
23|   BookOpen,
24| } from "lucide-react";
25| import {
26|   db,
27|   getNodeQuestionIndex,
28|   getNodeStage,
29|   normalizeEpisodeQuestions,
30|   recomputePathUnlocks,
31|   type CardStage,
32|   type LocalConceptNode,
33|   type LocalEpisode,
34|   type LocalLikedItem,
35|   type LocalPath,
36|   type LocalQuestionResponse,
37| } from "@/lib/db";
38| import {
39|   canAdvanceFromCardStage,
40|   classifyGestureAxis,
41|   computeNextStageTransition,
42|   evaluateHorizontalSwipeCommit,
43|   evaluatePullToRevealChrome,
44|   type GestureAxis,
45| } from "@/lib/card-deck-engine";
46| import {
47|   buildStage2RenderItems,
48|   toggleLikedBlock,
49| } from "@/lib/likes-engine";
50| import {
51|   computeThreeSegmentProgress,
52|   parseVisualStoryBlocks,
53| } from "@/lib/reader-engine";
54| import { summarizeVisualSpecForLike } from "@/lib/visual-schema";
55| import { computeNextNavVisibility } from "@/lib/preferences";
56| import {
57|   createScrollProgressSyncer,
58|   enqueueSyncMutations,
59| } from "@/lib/sync-client";
60| import { EmeraldCheckStamp } from "@/components/EmeraldCheckStamp";
61| import { GkSlideCard } from "@/components/GkSlideCard";
62| import { LikeableBlock } from "@/components/LikeableBlock";
63| import { Stage3QuestionCard } from "@/components/Stage3QuestionCard";
64| import { renderInlineBold } from "@/components/TranceReader";
65| import { VisualRenderer } from "@/components/visuals/VisualRenderer";
66| import { MiniDagContextStrip } from "@/components/visuals/MiniDagContextStrip";
67| 
68| interface CardDeckReaderProps {
69|   userId: string;
70|   path: LocalPath;
71|   node: LocalConceptNode;
72|   episode: LocalEpisode;
73|   allPathNodes: LocalConceptNode[];
74|   unlockedReadySiblings: LocalConceptNode[];
75|   onSelectNode: (nodeId: string) => void;
76|   onBackToHome: () => void;
77|   onGoToPlanForRefuel: () => void;
78|   onChromeVisibilityChange: (visible: boolean) => void;
79| }
80| 
81| const STAGE_ORDER: Record<CardStage, number> = {
82|   hook: 0,
83|   content: 1,
84|   questions: 2,
85| };
86| 
87| export function CardDeckReader({
88|   userId,
89|   path,
90|   node,
91|   episode,
92|   allPathNodes,
93|   unlockedReadySiblings,
94|   onSelectNode,
95|   onBackToHome,
96|   onGoToPlanForRefuel,
97|   onChromeVisibilityChange,
98| }: CardDeckReaderProps) {
99|   const questions = useMemo(
100|     () => normalizeEpisodeQuestions(episode),
101|     [episode]
102|   );
103| 
104|   const initialStage = useMemo<CardStage>(() => {
105|     const saved = getNodeStage(node);
106|     if (saved === "questions" && questions.length === 0) {
107|       return "content";
108|     }
109|     return saved;
110|   }, [node, questions.length]);
111| 
112|   const [stage, setStage] = useState<CardStage>(() => initialStage);
113|   const [maxUnlockedStage, setMaxUnlockedStage] = useState<CardStage>(
114|     () => initialStage
115|   );
116|   const [questionIndex, setQuestionIndex] = useState<number>(() =>
117|     Math.min(getNodeQuestionIndex(node), Math.max(0, questions.length - 1))
118|   );
119|   const [chromeVisible, setChromeVisible] = useState(false);
120|   const [gkOpen, setGkOpen] = useState(false);
    </file>

    <file path="components/CardDeckReader.tsx" lines="1508" range="450-650">
450|     setGateHint(msg);
451|     setTimeout(() => setGateHint(null), 2200);
452|   }, []);
453| 
454|   const handleAdvanceForward = useCallback(() => {
455|     if (moduleMastered) return;
456| 
457|     if (!stageGate.allowed) {
458|       if (stageGate.reason) flashGateHint(stageGate.reason);
459|       return;
460|     }
461| 
462|     setGateHint(null);
463|     setChromeVisible(false);
464|     setBranchMenuOpen(false);
465| 
466|     const transition = computeNextStageTransition({
467|       currentStage: stage,
468|       currentQuestionIndex: questionIndex,
469|       totalQuestions: questions.length,
470|     });
471| 
472|     if (transition.completesNode) {
473|       setModuleMastered(true);
474|       void persistNodeStageState({
475|         nextStatus: "completed",
476|         nextStage: transition.nextStage,
477|         nextQuestionIndex: transition.nextQuestionIndex,
478|         resetParagraph: true,
479|       });
480|       return;
481|     }
482| 
483|     setStage(transition.nextStage);
484|     setQuestionIndex(transition.nextQuestionIndex);
485|     setMaxUnlockedStage((prev) =>
486|       STAGE_ORDER[transition.nextStage] > STAGE_ORDER[prev]
487|         ? transition.nextStage
488|         : prev
489|     );
490| 
491|     void persistNodeStageState({
492|       nextStatus: "in_progress",
493|       nextStage: transition.nextStage,
494|       nextQuestionIndex: transition.nextQuestionIndex,
495|       resetParagraph: transition.nextStage === "questions",
496|     });
497|   }, [
498|     moduleMastered,
499|     stageGate,
500|     flashGateHint,
501|     stage,
502|     questionIndex,
503|     questions.length,
504|     persistNodeStageState,
505|   ]);
506| 
507|   useEffect(() => {
508|     function handleKeyDown(e: KeyboardEvent) {
509|       if (gkOpen || checklistOpen) return;
510|       const target = e.target as HTMLElement | null;
511|       if (
512|         target &&
513|         (target.tagName === "TEXTAREA" ||
514|           target.tagName === "INPUT" ||
515|           target.isContentEditable)
516|       ) {
517|         return;
518|       }
519| 
520|       if (e.key === "ArrowRight") {
521|         handleAdvanceForward();
522|       } else if (
523|         e.key === "ArrowLeft" &&
524|         (stage === "hook" || stage === "content")
525|       ) {
526|         setGkOpen(true);
527|       }
528|     }
529| 
530|     window.addEventListener("keydown", handleKeyDown);
531|     return () => window.removeEventListener("keydown", handleKeyDown);
532|   }, [gkOpen, checklistOpen, stage, handleAdvanceForward]);
533| 
534|   function handleTouchStart(e: React.TouchEvent) {
535|     if (gkOpen || checklistOpen) return;
536|     // UC-3: Isolate touches inside interactive visual diagrams / sliders / focus modals
537|     const target = e.target as HTMLElement | null;
538|     if (target?.closest('[data-no-card-swipe="true"]')) {
539|       return;
540|     }
541|     const t = e.touches.item(0);
542|     if (!t) return;
543|     touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
544|     gestureAxisRef.current = "undecided";
545|   }
546| 
547|   function handleTouchMove(e: React.TouchEvent) {
548|     const start = touchStartRef.current;
549|     const t = e.touches.item(0);
550|     if (!start || !t) return;
551| 
552|     const dx = t.clientX - start.x;
553|     const dy = t.clientY - start.y;
554|     const nextAxis = classifyGestureAxis({
555|       dx,
556|       dy,
557|       currentAxis: gestureAxisRef.current,
558|     });
559|     gestureAxisRef.current = nextAxis;
560| 
561|     if (nextAxis === "horizontal") {
562|       const dampened =
563|         dx < 0 && !stageGate.allowed ? Math.max(-34, dx * 0.22) : dx * 0.65;
564|       setDragX(Math.max(-140, Math.min(140, dampened)));
565|     }
566|   }
567| 
568|   function handleTouchEnd(e: React.TouchEvent) {
569|     const start = touchStartRef.current;
570|     const t = e.changedTouches.item(0);
571|     const axis = gestureAxisRef.current;
572|     touchStartRef.current = null;
573|     gestureAxisRef.current = "undecided";
574|     setDragX(0);
575| 
576|     if (!start || !t) return;
577|     const dx = t.clientX - start.x;
578|     const dy = t.clientY - start.y;
579| 
580|     if (axis === "horizontal") {
581|       const commit = evaluateHorizontalSwipeCommit({
582|         dx,
583|         elapsedMs: Date.now() - start.time,
584|         canSwipeRight: stageGate.allowed,
585|         canSwipeLeftForGk: stage === "hook" || stage === "content",
586|       });
587| 
588|       if (commit === "advance") {
589|         handleAdvanceForward();
590|       } else if (commit === "open_gk") {
591|         setGkOpen(true);
592|       } else if (commit === "blocked_right" && stageGate.reason) {
593|         flashGateHint(stageGate.reason);
594|       }
595|       return;
596|     }
597| 
598|     const y = Math.max(0, window.scrollY);
599|     setChromeVisible((prevVisible) =>
600|       evaluatePullToRevealChrome({
601|         scrollTop: y,
602|         pullDeltaY: dy,
603|         currentlyVisible: prevVisible,
604|       })
605|     );
606|   }
607| 
608|   async function saveQuestionResponse(params: {
609|     questionId: string;
610|     questionType: "ab_misconception" | "complex_application";
611|     selectedOption?: "A" | "B" | null;
612|     answerText?: string | null;
613|   }) {
614|     const now = new Date().toISOString();
615|     const existing = await db.questionResponses
616|       .where("[userId+nodeId+questionId]")
617|       .equals([userId, node.id, params.questionId])
618|       .first();
619| 
620|     const record: LocalQuestionResponse = {
621|       id: existing?.id ?? crypto.randomUUID(),
622|       userId,
623|       pathId: path.id,
624|       nodeId: node.id,
625|       questionId: params.questionId,
626|       questionType: params.questionType,
627|       selectedOption: params.selectedOption ?? null,
628|       answerText: params.answerText ?? null,
629|       isCompleted: true,
630|       updatedAt: now,
631|     };
632| 
633|     await db.questionResponses.put(record);
634|     await enqueueSyncMutations([
635|       {
636|         entityType: "response",
637|         entityId: record.id,
638|         action: "upsert",
639|         payload: record,
640|         updatedAt: now,
641|       },
642|     ]);
643|   }
644| 
645|   async function handleClearCurrentModule() {
646|     const now = new Date().toISOString();
647|     const resetNode: LocalConceptNode = {
648|       ...node,
649|       hasContent: false,
650|       currentStage: "hook",
    </file>

    <file path="components/FeedStream.tsx" lines="995" range="450-650">
450| 
451|       {stampBanner && (
452|         <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-xs px-4">
453|           <EmeraldCheckStamp
454|             size="lg"
455|             label={stampBanner.label}
456|             sublabel={stampBanner.sublabel}
457|           />
458|         </div>
459|       )}
460| 
461|       <div
462|         style={{
463|           transform:
464|             dragX !== 0
465|               ? `translate3d(${dragX}px, 0, 0) rotate(${dragX * 0.015}deg)`
466|               : "none",
467|           transition:
468|             dragX === 0
469|               ? "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)"
470|               : "none",
471|         }}
472|       >
473|         {stage === "hook" ? (
474|           <div className="min-h-dvh flex flex-col justify-center px-4 py-5 max-w-2xl mx-auto">
475|             <LikeableBlock
476|               isLiked={likedBlockKeys.has("hook")}
477|               onToggleLike={() =>
478|                 toggleLikedBlock({
479|                   userId,
480|                   pathId: path.id,
481|                   nodeId: node.id,
482|                   blockKey: "hook",
483|                   targetType: "hook_question",
484|                   pathTitle: path.title,
485|                   nodeTitle: node.microTitle,
486|                   contentText: node.intrigueQuestion,
487|                 })
488|               }
489|             >
490|               <div
491|                 className="animate-card-deal min-h-[84dvh] rounded-3xl border p-6 sm:p-10 flex flex-col justify-between shadow-xs"
492|                 style={{
493|                   backgroundColor: "var(--bg-card)",
494|                   borderColor: "var(--border-subtle)",
495|                 }}
496|               >
497|                 <div className="space-y-2">
498|                   <div className="flex items-center justify-between gap-2">
499|                     <span
500|                       className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border"
501|                       style={{
502|                         backgroundColor: "var(--bg-canvas)",
503|                         borderColor: "var(--border-subtle)",
504|                         color: "var(--accent-curiosity)",
505|                         fontFamily: "var(--font-heading), sans-serif",
506|                       }}
507|                     >
508|                       <Zap className="w-3.5 h-3.5" />
509|                       {path.title}
510|                     </span>
511|                     <span
512|                       className="text-xs font-bold"
513|                       style={{
514|                         color: "var(--text-muted)",
515|                         fontFamily: "var(--font-heading), sans-serif",
516|                       }}
517|                     >
518|                       {node.nodeKey}
519|                     </span>
520|                   </div>
521| 
522|                   <MiniDagContextStrip
523|                     currentNode={node}
524|                     allPathNodes={pathNodes}
525|                   />
526|                 </div>
527| 
528|                 <div className="my-8 space-y-4">
529|                   <h1
530|                     className="text-2xl sm:text-3xl font-extrabold leading-snug tracking-tight"
531|                     style={{ fontFamily: "var(--font-heading), sans-serif" }}
532|                   >
533|                     {node.intrigueQuestion}
534|                   </h1>
535|                   <p
536|                     className="text-sm sm:text-base font-semibold mb-0"
537|                     style={{ color: "var(--text-muted)" }}
538|                   >
539|                     {node.microTitle}
540|                   </p>
541|                 </div>
542| 
543|                 <div
544|                   className="pt-4 border-t flex items-center justify-between gap-3"
545|                   style={{ borderColor: "var(--border-subtle)" }}
546|                 >
547|                   <button
548|                     type="button"
549|                     onClick={() => setGkOpen(true)}
550|                     className="text-xs font-bold cursor-pointer"
551|                     style={{
552|                       color: "var(--text-muted)",
553|                       fontFamily: "var(--font-heading), sans-serif",
554|                     }}
555|                   >
556|                     GK Points
557|                   </button>
558| 
559|                   <button
560|                     type="button"
561|                     onClick={handleAdvanceForward}
562|                     className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-extrabold text-xs text-white cursor-pointer"
563|                     style={{
564|                       backgroundColor: "var(--accent-curiosity)",
565|                       fontFamily: "var(--font-heading), sans-serif",
566|                     }}
567|                   >
568|                     Read Concept
569|                     <ArrowRight className="w-3.5 h-3.5" />
570|                   </button>
571|                 </div>
572|               </div>
573|             </LikeableBlock>
574|           </div>
575|         ) : (
576|           <div className="px-3 sm:px-5 pt-6 pb-20 max-w-2xl mx-auto">
577|             <article
578|               className="animate-card-deal rounded-3xl border py-7 sm:py-9 shadow-xs"
579|               style={{
580|                 backgroundColor: "var(--bg-card)",
581|                 borderColor: "var(--border-subtle)",
582|               }}
583|             >
584|               <div className="story-reader">
585|                 <div className="flex items-center justify-between gap-2 mb-4">
586|                   <span
587|                     className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider"
588|                     style={{
589|                       color: "var(--accent-curiosity)",
590|                       fontFamily: "var(--font-heading), sans-serif",
591|                     }}
592|                   >
593|                     <BookOpen className="w-3.5 h-3.5" />
594|                     {path.title} · Deep Dive
595|                   </span>
596| 
597|                   <button
598|                     type="button"
599|                     onClick={() => setGkOpen(true)}
600|                     className="text-[11px] font-bold px-2.5 py-1 rounded-lg border cursor-pointer"
601|                     style={{
602|                       backgroundColor: "var(--bg-canvas)",
603|                       borderColor: "var(--border-subtle)",
604|                       color: "var(--text-muted)",
605|                       fontFamily: "var(--font-heading), sans-serif",
606|                     }}
607|                   >
608|                     GK Points
609|                   </button>
610|                 </div>
611| 
612|                 <h1
613|                   className="text-2xl sm:text-3xl font-extrabold leading-tight mb-6"
614|                   style={{ fontFamily: "var(--font-heading), sans-serif" }}
615|                 >
616|                   {node.microTitle}
617|                 </h1>
618| 
619|                 {renderItems.map((item, itemIdx) => {
620|                   const showInsightAfter =
621|                     Boolean(episode.twistCallout) &&
622|                     itemIdx === insightAfterItemIndex;
623| 
624|                   return (
625|                     <React.Fragment key={`fitem-${itemIdx}`}>
626|                       {item.kind === "visual" ? (
627|                         <LikeableBlock
628|                           isLiked={likedBlockKeys.has(
629|                             `visual:${item.visualIndex}`
630|                           )}
631|                           onToggleLike={() =>
632|                             toggleLikedBlock({
633|                               userId,
634|                               pathId: path.id,
635|                               nodeId: node.id,
636|                               blockKey: `visual:${item.visualIndex}`,
637|                               targetType: "visual_diagram",
638|                               pathTitle: path.title,
639|                               nodeTitle: node.microTitle,
640|                               sectionHeading: item.spec.title,
641|                               contentText: summarizeVisualSpecForLike(
642|                                 item.spec
643|                               ),
644|                             })
645|                           }
646|                         >
647|                           <VisualRenderer spec={item.spec} />
648|                         </LikeableBlock>
649|                       ) : (
650|                         <LikeableBlock
    </file>
  </requested_files>
</execution_report>
