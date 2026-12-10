// src/config/thresholds.js
// IMPORTANT: These thresholds are based on the GEC-2015 guidelines for the
// prototype. They must be verified against the official INGRES/GEC-2015 data
// for the final product.

export const CATEGORY_THRESHOLDS = {
  SAFE: 70,
  SEMI_CRITICAL: 90,
  CRITICAL: 100,
};

export function getCategoryFromStage(stage) {
  if (stage <= CATEGORY_THRESHOLDS.SAFE) return "Safe";
  if (stage <= CATEGORY_THRESHOLDS.SEMI_CRITICAL) return "Semi-Critical";
  if (stage <= CATEGORY_THRESHOLDS.CRITICAL) return "Critical";
  return "Over-Exploited";
}

// 1 BCM = 100,000 ham
export const HAM_TO_BCM = 100000;