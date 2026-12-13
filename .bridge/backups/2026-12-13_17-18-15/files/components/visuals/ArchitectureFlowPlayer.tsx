"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import {
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Monitor,
  Server,
  Database,
  Cpu,
  HardDrive,
  Lock,
  Network,
  Cloud,
  Layers,
  Zap,
} from "lucide-react";
import type {
  ArchitectureFlowSpec,
  VisualIconKind,
  VisualNodeState,
} from "@/lib/visual-schema";
import { computeFlowVisualLayout } from "@/lib/visual-layout";

interface ArchitectureFlowPlayerProps {
  spec: Omit<ArchitectureFlowSpec, "type">;
  compact?: boolean;
}

function getIconComponent(icon?: VisualIconKind) {
  switch (icon) {
    case "client":
      return Monitor;
    case "server":
      return Server;
    case "db":
      return Database;
    case "cache":
      return Zap;
    case "queue":
      return Layers;
    case "cpu":
    case "gpu":
      return Cpu;
    case "disk":
      return HardDrive;
    case "lock":
      return Lock;
    case "network":
      return Network;
    case "cloud":
      return Cloud;
    default:
      return Server;
  }
}

function getNodeColors(state: VisualNodeState, isActive: boolean): {
  stroke: string;
  fill: string;
  badgeBg: string;
} {
  if (state === "failed") {
    return {
      stroke: "#EF4444",
      fill: "color-mix(in srgb, #EF4444 14%, var(--bg-canvas))",
      badgeBg: "#EF4444",
    };
  }
  if (state === "bottleneck") {
    return {
      stroke: "#F59E0B",
      fill: "color-mix(in srgb, #F59E0B 14%, var(--bg-canvas))",
      badgeBg: "#F59E0B",
    };
  }
  if (state === "healthy") {
    return {
      stroke: "var(--accent-mastery)",
      fill: "color-mix(in srgb, var(--accent-mastery) 13%, var(--bg-canvas))",
      badgeBg: "var(--accent-mastery)",
    };
  }
  if (state === "active" || isActive) {
    return {
      stroke: "var(--accent-curiosity)",
      fill: "color-mix(in srgb, var(--accent-curiosity) 12%, var(--bg-canvas))",
      badgeBg: "var(--accent-curiosity)",
    };
  }
  return {
    stroke: "var(--border-subtle)",
    fill: "var(--bg-canvas)",
    badgeBg: "var(--text-muted)",
  };
}

function getPacketHex(color?: "curiosity" | "mastery" | "danger"): string {
  if (color === "danger") return "#EF4444";
  if (color === "mastery") return "#10B981";
  return "#F59E0B";
}

export function ArchitectureFlowPlayer({
  spec,
  compact = false,
}: ArchitectureFlowPlayerProps) {
  const rawId = useId();
  const markerScope = useMemo(
    () => rawId.replace(/[^a-zA-Z0-9_-]/g, ""),
    [rawId]
  );
  const mutedMarkerId = `kk-arrow-muted-${markerScope}`;
  const activeMarkerId = `kk-arrow-active-${markerScope}`;

  const [frameIndex, setFrameIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    function updateWidth() {
      setIsNarrow(window.innerWidth < 640);
    }
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  const totalFrames = spec.frames.length;
  const safeIndex = Math.min(frameIndex, Math.max(0, totalFrames - 1));
  const currentFrame = spec.frames.at(safeIndex) ?? spec.frames.at(0)!;

  useEffect(() => {
    if (!playing || totalFrames <= 1) return;
    const timer = setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % totalFrames);
    }, 3200);
    return () => clearInterval(timer);
  }, [playing, totalFrames]);

  const layout = useMemo(
    () =>
      computeFlowVisualLayout({
        nodes: spec.nodes,
        edges: spec.edges,
        zones: spec.zones,
        direction: isNarrow ? "TB" : "LR",
      }),
    [spec.nodes, spec.edges, spec.zones, isNarrow]
  );

  const edgePathMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const pe of layout.edges) {
      map.set(`${pe.edge.from}->${pe.edge.to}`, pe.pathD);
    }
    return map;
  }, [layout.edges]);

  const activeSet = useMemo(
    () => new Set(currentFrame.activeNodes),
    [currentFrame.activeNodes]
  );

  const activePacketKeys = useMemo(
    () =>
      new Set(
        (currentFrame.packets ?? []).map((p) => `${p.from}->${p.to}`)
      ),
    [currentFrame.packets]
  );

  return (
    <div className="space-y-3" data-no-card-swipe="true">
      <div
        className="w-full overflow-x-auto rounded-2xl border p-2"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="w-full h-auto block mx-auto"
          style={{
            maxHeight: compact ? "340px" : "480px",
            minHeight: "175px",
          }}
          role="img"
          aria-label={spec.title}
        >
          <defs>
            <marker
              id={mutedMarkerId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--text-muted)" />
            </marker>
            <marker
              id={activeMarkerId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent-curiosity)" />
            </marker>
          </defs>

          {/* 1. Spatial Zones */}
          {layout.zones.map((pz) => (
            <g key={pz.zone.id}>
              <rect
                x={pz.x}
                y={pz.y}
                width={pz.width}
                height={pz.height}
                rx="14"
                fill="color-mix(in srgb, var(--bg-card) 55%, transparent)"
                stroke="var(--border-subtle)"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <text
                x={pz.x + 12}
                y={pz.y + 16}
                fontSize="10"
                fontWeight="800"
                fill="var(--text-muted)"
                style={{
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  fontFamily: "var(--font-heading), sans-serif",
                }}
              >
                {pz.zone.label}
              </text>
            </g>
          ))}

          {/* 2. Routed Edge Curves (drawn first so nodes & label pills sit cleanly above) */}
          {layout.edges.map((pe, idx) => {
            const key = `${pe.edge.from}->${pe.edge.to}`;
            const hasPacket = activePacketKeys.has(key);
            return (
              <path
                key={`edge-stroke-${key}-${idx}`}
                d={pe.pathD}
                fill="none"
                stroke={
                  hasPacket
                    ? "var(--accent-curiosity)"
                    : "var(--border-subtle)"
                }
                strokeWidth={hasPacket ? 2.6 : 1.8}
                markerEnd={`url(#${hasPacket ? activeMarkerId : mutedMarkerId})`}
              />
            );
          })}

          {/* 3. Animated Signal Packet Orbs */}
          {(currentFrame.packets ?? []).map((pkt, idx) => {
            const pathD = edgePathMap.get(`${pkt.from}->${pkt.to}`);
            if (!pathD) return null;
            const orbColor = getPacketHex(pkt.color);

            return (
              <g key={`pkt-${safeIndex}-${idx}`}>
                <circle r="6.5" fill={orbColor} opacity="0.28">
                  <animateMotion
                    dur="1.45s"
                    repeatCount="indefinite"
                    path={pathD}
                  />
                </circle>
                <circle r="4" fill={orbColor}>
                  <animateMotion
                    dur="1.45s"
                    repeatCount="indefinite"
                    path={pathD}
                  />
                </circle>
              </g>
            );
          })}

          {/* 4. Pill-Backed Edge Labels (never collide with strokes or arrowheads) */}
          {layout.edges.map((pe, idx) => {
            if (!pe.edge.label) return null;
            const key = `${pe.edge.from}->${pe.edge.to}`;
            const hasPacket = activePacketKeys.has(key);
            const labelText = pe.edge.label.slice(0, 22);
            const pillWidth = Math.max(38, labelText.length * 5.7 + 14);
            const pillY = pe.labelY - 19;

            return (
              <g key={`edge-lbl-${key}-${idx}`}>
                <rect
                  x={pe.labelX - pillWidth / 2}
                  y={pillY}
                  width={pillWidth}
                  height="16"
                  rx="8"
                  fill="var(--bg-canvas)"
                  stroke={
                    hasPacket
                      ? "var(--accent-curiosity)"
                      : "var(--border-subtle)"
                  }
                  strokeWidth="1"
                  opacity="0.95"
                />
                <text
                  x={pe.labelX}
                  y={pillY + 11}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill={
                    hasPacket
                      ? "var(--accent-curiosity)"
                      : "var(--text-muted)"
                  }
                  style={{ fontFamily: "var(--font-heading), sans-serif" }}
                >
                  {labelText}
                </text>
              </g>
            );
          })}

          {/* 5. System Component Nodes + Live Badges */}
          {layout.nodes.map((pn) => {
            const isActive = activeSet.has(pn.node.id);
            const nodeState: VisualNodeState =
              currentFrame.nodeStates?.[pn.node.id] ??
              (isActive ? "active" : "idle");
            const colors = getNodeColors(nodeState, isActive);
            const badgeText = currentFrame.nodeBadges?.[pn.node.id];
            const Icon = getIconComponent(pn.node.icon);

            return (
              <g key={pn.node.id}>
                <rect
                  x={pn.x}
                  y={pn.y}
                  width={pn.width}
                  height={pn.height}
                  rx="13"
                  fill={colors.fill}
                  stroke={colors.stroke}
                  strokeWidth={isActive || nodeState !== "idle" ? 2.2 : 1.3}
                />
                <foreignObject
                  x={pn.x + 8}
                  y={pn.y + 6}
                  width={pn.width - 16}
                  height={pn.height - 12}
                >
                  <div className="h-full flex items-center gap-2 text-left overflow-hidden">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: "var(--bg-card)",
                        color: colors.stroke,
                      }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span
                      className="text-[11px] font-extrabold leading-tight line-clamp-2"
                      style={{
                        color: "var(--text-body)",
                        fontFamily: "var(--font-heading), sans-serif",
                      }}
                    >
                      {pn.node.label}
                    </span>
                  </div>
                </foreignObject>

                {badgeText && (
                  <g>
                    <rect
                      x={pn.x + pn.width - 72}
                      y={pn.y - 11}
                      width="70"
                      height="18"
                      rx="9"
                      fill={colors.badgeBg}
                    />
                    <text
                      x={pn.x + pn.width - 37}
                      y={pn.y + 1}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="800"
                      fill="#FFFFFF"
                      style={{ fontFamily: "var(--font-heading), sans-serif" }}
                    >
                      {badgeText.slice(0, 12)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div
        className="rounded-2xl border px-4 py-3 space-y-1"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div
          className="text-[11px] font-extrabold uppercase tracking-wider"
          style={{
            color: "var(--accent-curiosity)",
            fontFamily: "var(--font-heading), sans-serif",
          }}
        >
          Step {safeIndex + 1} of {totalFrames} · {currentFrame.title}
        </div>
        <p className="text-xs sm:text-sm font-medium leading-relaxed mb-0">
          {currentFrame.caption}
        </p>
      </div>

      {totalFrames > 1 && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold cursor-pointer"
            style={{
              backgroundColor: playing
                ? "var(--accent-curiosity)"
                : "var(--bg-canvas)",
              borderColor: playing
                ? "var(--accent-curiosity)"
                : "var(--border-subtle)",
              color: playing ? "#FFFFFF" : "var(--text-body)",
              fontFamily: "var(--font-heading), sans-serif",
            }}
          >
            {playing ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Auto-Play
              </>
            )}
          </button>

          <div className="flex items-center gap-1.5">
            {spec.frames.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Jump to step ${idx + 1}`}
                onClick={() => {
                  setPlaying(false);
                  setFrameIndex(idx);
                }}
                className="h-2 rounded-full transition-all cursor-pointer"
                style={{
                  width: idx === safeIndex ? "18px" : "8px",
                  backgroundColor:
                    idx === safeIndex
                      ? "var(--accent-curiosity)"
                      : "var(--border-subtle)",
                }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous step"
              onClick={() => {
                setPlaying(false);
                setFrameIndex((prev) =>
                  prev === 0 ? totalFrames - 1 : prev - 1
                );
              }}
              className="p-1.5 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next step"
              onClick={() => {
                setPlaying(false);
                setFrameIndex((prev) => (prev + 1) % totalFrames);
              }}
              className="p-1.5 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}