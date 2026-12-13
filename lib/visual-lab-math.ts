import type { LabModelId, LabSliderSpec } from "@/lib/visual-schema";

export interface LabMetricBar {
  label: string;
  valueText: string;
  percent: number; // 0..100
  status: "healthy" | "warning" | "danger";
}

export interface LabEvaluationResult {
  metrics: LabMetricBar[];
  insight: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function firstVal(
  sliders: LabSliderSpec[],
  values: Record<string, number>,
  index: number,
  fallback: number
): number {
  const sl = sliders.at(index);
  if (!sl) return fallback;
  const raw = values[sl.id];
  return typeof raw === "number" && Number.isFinite(raw) ? raw : sl.defaultValue;
}

/**
 * Pure, zero-eval, asymptote-safe parametric evaluators for InteractiveLabCard.
 */
export function evaluateLabModel(
  model: LabModelId,
  sliders: LabSliderSpec[],
  values: Record<string, number>
): LabEvaluationResult {
  if (model === "queue_latency") {
    const rawUtil = firstVal(sliders, values, 0, 70);
    const rho = clamp(rawUtil > 1 ? rawUtil / 100 : rawUtil, 0.05, 0.985);
    const waitMultiplier = 1 / (1 - rho);
    const p99Multiplier = waitMultiplier * 2.3;
    const status =
      rho >= 0.85 ? "danger" : rho >= 0.7 ? "warning" : "healthy";

    return {
      metrics: [
        {
          label: "Server Utilization (ρ)",
          valueText: `${Math.round(rho * 100)}%`,
          percent: Math.round(rho * 100),
          status,
        },
        {
          label: "Avg Latency Multiplier (1 / (1 - ρ))",
          valueText: `${waitMultiplier.toFixed(1)}×`,
          percent: clamp(Math.round((waitMultiplier / 20) * 100), 6, 100),
          status,
        },
        {
          label: "Estimated p99 Tail Latency",
          valueText: `${p99Multiplier.toFixed(1)}× base`,
          percent: clamp(Math.round((p99Multiplier / 35) * 100), 8, 100),
          status,
        },
      ],
      insight:
        rho >= 0.85
          ? "Latency cliff triggered: above 85% utilization, small traffic bursts cause unbounded queue build-up."
          : rho >= 0.7
            ? "Approaching the knee of the M/M/1 curve — tail latency begins climbing non-linearly."
            : "Healthy headroom: queue depth stays near zero with predictable p99 latency.",
    };
  }

  if (model === "quorum") {
    const n = Math.max(1, Math.round(firstVal(sliders, values, 0, 3)));
    const quorum = Math.floor(n / 2) + 1;
    const faultTolerance = Math.floor((n - 1) / 2);
    const isEven = n % 2 === 0;

    return {
      metrics: [
        {
          label: "Cluster Size (N)",
          valueText: `${n} nodes`,
          percent: clamp(Math.round((n / 9) * 100), 10, 100),
          status: isEven ? "warning" : "healthy",
        },
        {
          label: "Write Quorum Needed (⌊N/2⌋ + 1)",
          valueText: `${quorum} votes`,
          percent: clamp(Math.round((quorum / n) * 100), 15, 100),
          status: "healthy",
        },
        {
          label: "Simultaneous Failures Tolerated",
          valueText: `${faultTolerance} node${faultTolerance === 1 ? "" : "s"}`,
          percent: clamp(Math.round((faultTolerance / 4) * 100), 5, 100),
          status: faultTolerance === 0 ? "danger" : isEven ? "warning" : "healthy",
        },
      ],
      insight: isEven
        ? `Even-sized ${n}-node cluster wastes a server: it tolerates only ${faultTolerance} failure(s) — identical to a ${n - 1}-node cluster, while adding hardware failure surface.`
        : `Optimal odd-sized cluster: ${n} nodes tolerate ${faultTolerance} failure(s) while guaranteeing any two ${quorum}-node quorums overlap.`,
    };
  }

  if (model === "roofline") {
    const intensity = Math.max(0.5, firstVal(sliders, values, 0, 16));
    const memBw = Math.max(50, firstVal(sliders, values, 1, 1000)); // GB/s
    const peakTflops = 300;
    const memBoundTflops = (intensity * memBw) / 1000;
    const achieved = Math.min(peakTflops, memBoundTflops);
    const isMemoryBound = memBoundTflops < peakTflops;

    return {
      metrics: [
        {
          label: "Achieved Compute",
          valueText: `${achieved.toFixed(1)} TFLOP/s`,
          percent: clamp(Math.round((achieved / peakTflops) * 100), 4, 100),
          status: isMemoryBound ? "warning" : "healthy",
        },
        {
          label: "Compute Utilization",
          valueText: `${Math.round((achieved / peakTflops) * 100)}% of peak`,
          percent: clamp(Math.round((achieved / peakTflops) * 100), 4, 100),
          status: isMemoryBound ? "danger" : "healthy",
        },
      ],
      insight: isMemoryBound
        ? "Memory-Bound regime: GPU ALUs are stalling on HBM bandwidth. Tiling into SRAM / increasing arithmetic intensity speeds up execution far more than faster ALUs."
        : "Compute-Bound regime: kernel saturates peak tensor compute efficiently!",
    };
  }

  if (model === "amdahl") {
    const parallelPct = clamp(firstVal(sliders, values, 0, 80), 5, 99);
    const cores = Math.max(1, Math.round(firstVal(sliders, values, 1, 8)));
    const p = parallelPct / 100;
    const speedup = 1 / (1 - p + p / cores);
    const maxTheoretical = 1 / (1 - p);

    return {
      metrics: [
        {
          label: `Speedup (${cores} cores)`,
          valueText: `${speedup.toFixed(2)}×`,
          percent: clamp(Math.round((speedup / maxTheoretical) * 100), 8, 100),
          status: speedup >= maxTheoretical * 0.7 ? "warning" : "healthy",
        },
        {
          label: "Serial Ceiling (∞ cores)",
          valueText: `${maxTheoretical.toFixed(2)}× max`,
          percent: clamp(Math.round((maxTheoretical / 20) * 100), 10, 100),
          status: "healthy",
        },
      ],
      insight: `Because ${100 - parallelPct}% of work remains strictly serial, even infinite cores can never exceed ${maxTheoretical.toFixed(1)}× speedup.`,
    };
  }

  // Fallback linear_ratio
  const sl0 = sliders.at(0);
  const v0 = firstVal(sliders, values, 0, 50);
  const pct0 = sl0
    ? clamp(Math.round(((v0 - sl0.min) / (sl0.max - sl0.min)) * 100), 0, 100)
    : 50;

  return {
    metrics: [
      {
        label: sl0?.label ?? "Primary Parameter",
        valueText: `${v0}${sl0?.unit ? ` ${sl0.unit}` : ""}`,
        percent: pct0,
        status: pct0 > 80 ? "warning" : "healthy",
      },
      {
        label: "Headroom Remaining",
        valueText: `${100 - pct0}%`,
        percent: 100 - pct0,
        status: 100 - pct0 < 20 ? "danger" : "healthy",
      },
    ],
    insight: "Adjust the slider to observe how resource headroom shifts across the operating range.",
  };
}