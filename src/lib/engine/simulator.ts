// Simulator target (PRD 7.7). Fungsi murni. Seluruh perbandingan, ceil, dan
// floor memakai BigInt karena T × G(c) dapat melampaui 2^53. Rumus 7.7
// dipakai apa adanya, termasuk need = max(0, P - max(0, S_now)) (10.4 butir 12).

import {
  MAX_AMOUNT,
  MAX_CUT_PERCENT,
  MAX_TARGET_DAYS,
} from "@/lib/config/constants";

import type {
  Fraction,
  SimulationEngineInput,
  SimulationPattern,
  SimulationResult,
} from "./types";

const PERCENT = 100n;

const big = (value: number) => BigInt(value);
const max = (a: bigint, b: bigint) => (a > b ? a : b);

/** ceil(a / b) untuk b > 0, a bertanda. */
function ceilDiv(a: bigint, b: bigint): bigint {
  const q = a / b;
  return a % b !== 0n && a > 0n ? q + 1n : q;
}

/** floor(a / b) untuk b > 0, a bertanda. */
function floorDiv(a: bigint, b: bigint): bigint {
  const q = a / b;
  return a % b !== 0n && a < 0n ? q - 1n : q;
}

function assertInteger(
  value: number,
  name: string,
  min: number,
  maxValue?: number,
) {
  if (
    !Number.isSafeInteger(value) ||
    value < min ||
    (maxValue !== undefined && value > maxValue)
  ) {
    throw new RangeError(`${name} tidak valid: ${value}`);
  }
}

export function simulate(input: SimulationEngineInput): SimulationResult {
  const {
    totalIncome,
    totalExpense,
    expenseTersier,
    currentBalance,
    dayCount,
    healthStatus,
    targetAmount,
    targetDays,
  } = input;
  assertInteger(targetAmount, "Nominal target", 1, MAX_AMOUNT);
  assertInteger(targetDays, "Target hari", 1, MAX_TARGET_DAYS);
  assertInteger(dayCount, "N_hari", 1);
  assertInteger(totalIncome, "I_total", 0);
  assertInteger(totalExpense, "E", 0);
  assertInteger(expenseTersier, "E_tersier", 0, totalExpense);
  if (!Number.isSafeInteger(currentBalance)) {
    throw new RangeError(`S_now tidak valid: ${currentBalance}`);
  }

  const caution = healthStatus === "CAUTION" || healthStatus === "CRITICAL";
  const P = big(targetAmount);
  const T = big(targetDays);
  const S = big(currentBalance);
  const net = big(totalIncome) - big(totalExpense);
  const tersier = big(expenseTersier);
  const scale = PERCENT * big(dayCount); // 100 × N_hari
  const need = max(0n, P - max(0n, S));

  if (need === 0n) {
    return {
      verdict: "REALISTIS",
      need: 0,
      caution,
      estimatedDays: 0,
      remainingAfterPurchase: currentBalance - targetAmount,
      dailyNeed: null,
      cut: null,
      current: null,
      maxCut: null,
    };
  }

  const G = (c: bigint) => PERCENT * net + c * tersier;
  const M = big(MAX_CUT_PERCENT);
  const required = need * scale; // need × 100 × N_hari

  const pattern = (c: bigint): SimulationPattern => {
    const g = G(c);
    const reduced = max(0n, S) + floorDiv(T * max(0n, g), scale);
    return {
      dailySaving: { numerator: Number(g), denominator: Number(scale) },
      estimatedDays: g > 0n ? Number(ceilDiv(required, g)) : null,
      reducedTarget: reduced > 0n ? Number(reduced) : null,
      // ceil(need / T - g) = ceil((need × scale - G × T) / (T × scale))
      extraIncomePerDay: Number(
        max(0n, ceilDiv(need * scale - g * T, T * scale)),
      ),
    };
  };

  const verdict =
    G(0n) * T >= required
      ? "REALISTIS"
      : G(M) * T >= required
        ? "PERLU_HEMAT"
        : "TIDAK_REALISTIS";

  let cut: SimulationResult["cut"] = null;
  if (verdict === "PERLU_HEMAT") {
    // ceil(100 × (need × N_hari - (I - E) × T) / (E_tersier × T))
    const percent = ceilDiv(
      PERCENT * (need * big(dayCount) - net * T),
      tersier * T,
    );
    const perDay: Fraction = {
      numerator: Number(percent * tersier),
      denominator: Number(scale),
    };
    cut = { percent: Number(percent), perDay };
  }

  const current = pattern(0n);
  return {
    verdict,
    need: Number(need),
    caution,
    estimatedDays: current.estimatedDays,
    remainingAfterPurchase: null,
    dailyNeed: Number(ceilDiv(need, T)),
    cut,
    current,
    maxCut: pattern(M),
  };
}
