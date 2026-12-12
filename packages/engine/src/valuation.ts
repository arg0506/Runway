import type { HoldingInput, ValuationResult, ValuatedHolding } from './types.ts';

/**
 * Value holdings at observed prices (§6.1, §6.3).
 * Unpriced assets produce valueUsd=null and are excluded from USD totals.
 * Staked/locked assets are marked excludedFromLiquid and omitted from STABLE/VOLATILE.
 */
export function valuateHoldings(holdings: HoldingInput[]): ValuationResult {
  let stableUsd = 0;
  let volatileUsd = 0;
  let unpricedCount = 0;
  let unpricedEstimatedUsd = 0;
  const priceUnavailableMints: string[] = [];

  const items: ValuatedHolding[] = holdings.map((h) => {
    const excludedFromLiquid = Boolean(h.isStakedOrLocked);
    const safeAmount = Number.isFinite(h.amount) && h.amount >= 0 ? h.amount : 0;
    const safePrice =
      h.priceUsd === null || !Number.isFinite(h.priceUsd) || h.priceUsd < 0
        ? null
        : h.priceUsd;
    const valueUsd = safePrice === null ? null : safeAmount * safePrice;
    const safeEstimatedUsd =
      h.estimatedValueUsd !== undefined &&
      Number.isFinite(h.estimatedValueUsd) &&
      h.estimatedValueUsd > 0
        ? h.estimatedValueUsd
        : 0;

    if (!excludedFromLiquid) {
      if (valueUsd === null) {
        unpricedCount += 1;
        priceUnavailableMints.push(h.mint);
        unpricedEstimatedUsd += safeEstimatedUsd;
      } else if (h.isStablecoin) {
        stableUsd += valueUsd;
      } else {
        volatileUsd += valueUsd;
      }
    }

    return {
      ...h,
      amount: safeAmount,
      priceUsd: safePrice,
      valueUsd,
      excludedFromLiquid,
    };
  });

  const totalUsd = stableUsd + volatileUsd;
  const volatileExposurePct = totalUsd > 0 ? (volatileUsd / totalUsd) * 100 : 0;

  let unpricedRatio = 0;
  if (unpricedCount > 0) {
    if (totalUsd === 0) {
      unpricedRatio = 1;
    } else if (unpricedEstimatedUsd > 0) {
      unpricedRatio = unpricedEstimatedUsd / (totalUsd + unpricedEstimatedUsd);
    }
  }

  return {
    stableUsd,
    volatileUsd,
    totalUsd,
    volatileExposurePct,
    unpricedCount,
    unpricedRatio,
    priceUnavailableMints,
    items,
  };
}
