import { FREQUENCY_TO_MONTHLY, MS_PER_DAY } from './constants.ts';
import { addDaysUtc, formatUtcDate, parseUtcDate } from './date.ts';
import type {
  ConfidenceLevel,
  DetectedFrequency,
  DetectedObligation,
  DetectedRevenue,
  DetectionResult,
  TransferRecord,
} from './types.ts';

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1]! + sorted[mid]!) / 2;
  }
  return sorted[mid]!;
}

function sampleStdDev(values: number[], meanVal: number): number {
  if (values.length <= 1) return 0;
  const variance =
    values.reduce((sum, v) => sum + (v - meanVal) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function inferFrequency(medianGapDays: number): DetectedFrequency {
  if (Math.abs(medianGapDays - 7) <= 1.5) return 'WEEKLY';
  if (Math.abs(medianGapDays - 14) <= 2.5) return 'BIWEEKLY';
  if (Math.abs(medianGapDays - 30.4) <= 4) return 'MONTHLY';
  if (Math.abs(medianGapDays - 91) <= 8) return 'QUARTERLY';
  return 'IRREGULAR';
}

interface QualifyingGroup {
  counterparty: string;
  mint: string;
  symbol: string;
  sorted: TransferRecord[];
  medianAmount: number;
  medianUsd: number;
  medianGapDays: number;
  gapCv: number;
  frequency: DetectedFrequency;
  confidence: ConfidenceLevel;
  nextDueDate: string;
}

function evaluateGroup(items: TransferRecord[]): QualifyingGroup | null {
  if (items.length < 3) return null;

  const sorted = [...items].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );

  const amounts = sorted.map((t) => t.amount);
  const medAmount = median(amounts);
  if (medAmount <= 0) return null;

  // Amount consistency: every transfer within ±15% of median
  const amountConsistent = amounts.every(
    (a) => Math.abs(a - medAmount) / medAmount <= 0.15,
  );
  if (!amountConsistent) return null;

  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const dtMs =
      new Date(sorted[i]!.timestamp).getTime() -
      new Date(sorted[i - 1]!.timestamp).getTime();
    gaps.push(dtMs / MS_PER_DAY);
  }

  const meanGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (meanGap <= 0) return null;

  const cv = sampleStdDev(gaps, meanGap) / meanGap;
  if (cv > 0.25) return null;

  const medGap = median(gaps);
  const frequency = inferFrequency(medGap);

  let confidence: ConfidenceLevel;
  if (frequency === 'IRREGULAR') {
    confidence = 'LOW';
  } else if (sorted.length >= 4 && cv <= 0.1) {
    confidence = 'HIGH';
  } else {
    confidence = 'MEDIUM';
  }

  const usdValues = sorted
    .map((t) => t.usdValue)
    .filter((v): v is number => v !== null);
  const medianUsd = usdValues.length > 0 ? median(usdValues) : medAmount;

  const lastDate = parseUtcDate(sorted[sorted.length - 1]!.timestamp);
  const nextDueDate = formatUtcDate(addDaysUtc(lastDate, Math.round(medGap)));

  return {
    counterparty: sorted[0]!.counterparty,
    mint: sorted[0]!.mint,
    symbol: sorted[0]!.symbol,
    sorted,
    medianAmount: medAmount,
    medianUsd,
    medianGapDays: medGap,
    gapCv: cv,
    frequency,
    confidence,
    nextDueDate,
  };
}

/**
 * Tag groups of >=3 distinct payees paid on the same day (±1 day) on a repeating schedule as PAYROLL (§5.2.7).
 */
function findPayrollGroupKeys(groups: QualifyingGroup[]): Set<string> {
  const payrollKeys = new Set<string>();
  const regular = groups.filter((g) => g.frequency !== 'IRREGULAR');

  for (const candidate of regular) {
    const candidateDates = candidate.sorted.map((t) =>
      parseUtcDate(t.timestamp).getTime(),
    );

    const matchingPayees = new Set<string>([candidate.counterparty]);
    const matchingKeys = new Set<string>([
      `${candidate.counterparty}::${candidate.mint}`,
    ]);

    for (const other of regular) {
      if (other.counterparty === candidate.counterparty) continue;
      if (other.frequency !== candidate.frequency) continue;

      const otherDates = other.sorted.map((t) =>
        parseUtcDate(t.timestamp).getTime(),
      );

      let alignedCount = 0;
      for (const cd of candidateDates) {
        if (otherDates.some((od) => Math.abs(cd - od) <= MS_PER_DAY)) {
          alignedCount += 1;
        }
      }

      if (alignedCount >= 2) {
        matchingPayees.add(other.counterparty);
        matchingKeys.add(`${other.counterparty}::${other.mint}`);
      }
    }

    if (matchingPayees.size >= 3) {
      for (const key of matchingKeys) {
        payrollKeys.add(key);
      }
    }
  }

  return payrollKeys;
}

/**
 * Detect recurring obligations and revenue from 120-day transfer history (§5).
 */
export function detectRecurringFlows(input: {
  walletAddress: string;
  asOfDate: string;
  transfers: TransferRecord[];
  lookbackDays?: number;
  /** Optional mint -> USD spot price map used when transfer records omit usdValue. */
  priceByMint?: Record<string, number>;
}): DetectionResult {
  const lookbackDays = input.lookbackDays ?? 120;
  const priceByMint = input.priceByMint ?? {};
  const asOfMs = parseUtcDate(input.asOfDate).getTime() + MS_PER_DAY;
  const lookbackStartMs = asOfMs - lookbackDays * MS_PER_DAY;
  const trailing90StartMs = asOfMs - 90 * MS_PER_DAY;

  const outgoingGroups = new Map<string, TransferRecord[]>();
  const incomingGroups = new Map<string, TransferRecord[]>();
  const seenTransfers = new Set<string>();
  let trailing90dInflowUsd = 0;

  for (const rawTx of input.transfers) {
    const dedupKey = `${rawTx.signature}::${rawTx.direction}::${rawTx.mint}::${rawTx.counterparty}`;
    if (seenTransfers.has(dedupKey)) continue;
    seenTransfers.add(dedupKey);

    const txMs = new Date(rawTx.timestamp).getTime();
    if (!Number.isFinite(txMs) || txMs < lookbackStartMs || txMs > asOfMs) continue;
    if (rawTx.counterparty === input.walletAddress) continue;
    if (!Number.isFinite(rawTx.amount) || rawTx.amount <= 0) continue;

    let resolvedUsd = rawTx.usdValue;
    if (resolvedUsd === null) {
      const spot = priceByMint[rawTx.mint];
      if (spot !== undefined && Number.isFinite(spot) && spot > 0) {
        resolvedUsd = rawTx.amount * spot;
      }
    }
    if (resolvedUsd !== null && resolvedUsd < 5) continue;

    const tx: TransferRecord = resolvedUsd === rawTx.usdValue ? rawTx : { ...rawTx, usdValue: resolvedUsd };
    const key = `${tx.counterparty}::${tx.mint}`;
    if (tx.direction === 'OUT') {
      const list = outgoingGroups.get(key) ?? [];
      list.push(tx);
      outgoingGroups.set(key, list);
    } else {
      const list = incomingGroups.get(key) ?? [];
      list.push(tx);
      incomingGroups.set(key, list);
      if (txMs >= trailing90StartMs && tx.usdValue !== null) {
        trailing90dInflowUsd += tx.usdValue;
      }
    }
  }

  const qualifyingOut: QualifyingGroup[] = [];
  for (const group of outgoingGroups.values()) {
    const evaluated = evaluateGroup(group);
    if (evaluated) qualifyingOut.push(evaluated);
  }

  const payrollKeys = findPayrollGroupKeys(qualifyingOut);

  const obligations: DetectedObligation[] = qualifyingOut.map((g) => ({
    counterparty: g.counterparty,
    mint: g.mint,
    symbol: g.symbol,
    amount: g.medianAmount,
    medianUsdValue: g.medianUsd,
    frequency: g.frequency,
    suggestedCategory: payrollKeys.has(`${g.counterparty}::${g.mint}`)
      ? 'PAYROLL'
      : 'OTHER',
    confidence: g.confidence,
    nextDueDate: g.nextDueDate,
    medianGapDays: g.medianGapDays,
    gapCv: g.gapCv,
    evidenceSignatures: g.sorted.map((s) => s.signature),
    status: 'SUGGESTED',
  }));

  const revenues: DetectedRevenue[] = [];
  for (const group of incomingGroups.values()) {
    const g = evaluateGroup(group);
    if (!g) continue;
    const trailing90Total = g.sorted
      .filter((s) => new Date(s.timestamp).getTime() >= trailing90StartMs)
      .reduce((sum, s) => sum + (s.usdValue ?? s.amount), 0);
    const monthlyEquivalent =
      g.frequency === 'IRREGULAR'
        ? trailing90Total / 3
        : g.medianUsd * FREQUENCY_TO_MONTHLY[g.frequency];

    revenues.push({
      counterparty: g.counterparty,
      mint: g.mint,
      symbol: g.symbol,
      amount: g.medianAmount,
      medianUsdValue: g.medianUsd,
      frequency: g.frequency,
      confidence: g.confidence,
      nextExpectedDate: g.nextDueDate,
      trailing90dTotalUsd: trailing90Total,
      suggestedMonthlyUsd: 0.7 * monthlyEquivalent,
      evidenceSignatures: g.sorted.map((s) => s.signature),
      status: 'SUGGESTED',
    });
  }

  return {
    obligations,
    revenues,
    trailing90dInflowUsd,
    suggestedExpectedMonthlyRevenueUsd: 0.7 * (trailing90dInflowUsd / 3),
  };
}
