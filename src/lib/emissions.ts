import { Activity } from '../types';
import { EMISSION_FACTORS } from '../types';

/**
 * Calculate CO2e emissions for a given activity value and sub-type.
 * Returns kg CO2e, rounded to 2 decimal places.
 * Invalid measurements and unknown factors are rejected instead of becoming zero.
 */
export function calculateEmissions(
  value: number,
  subType: Activity['subType']
): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError('Activity value must be a finite, non-negative number.');
  }

  const factorEntry = EMISSION_FACTORS[subType];
  if (!factorEntry || !Number.isFinite(factorEntry.factor) || factorEntry.factor <= 0) {
    throw new RangeError(`No valid emission factor is configured for subtype "${String(subType)}".`);
  }

  return Math.round(value * factorEntry.factor * 100) / 100;
}

/**
 * Get the emission factor for a sub-type.
 */
export function getEmissionFactor(
  subType: Activity['subType']
): number {
  const factorEntry = EMISSION_FACTORS[subType];
  if (!factorEntry || !Number.isFinite(factorEntry.factor) || factorEntry.factor <= 0) {
    throw new RangeError(`No valid emission factor is configured for subtype "${String(subType)}".`);
  }
  return factorEntry.factor;
}