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
    const valueUsd =
      h.priceUsd === null || !Number.isFinite(h.priceUsd) ? null : h.amount * h.priceUsd;

    if (!excludedFromLiquid) {
      if (valueUsd === null) {
        unpricedCount += 1;
        priceUnavailableMints.push(h.mint);
        unpricedEstimatedUsd += h.estimatedValueUsd ?? 0;
      } else if (h.isStablecoin) {
        stableUsd += valueUsd;
      } else {
        volatileUsd += valueUsd;
      }
    }

    return {
      ...h,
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
