import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { validateDishAnalysis } from './dishAnalyzer.ts';

/**
 * Feature: dinner-ai-showcase, Property 5: Voice summary length constraint
 *
 * For any valid DishAnalysis object, the summary field shall contain no more
 * than 50 words, ensuring the voice readout stays within the 20-second limit
 * at conversational speaking pace.
 *
 * Validates: Requirements 6.2
 */

const WORD_LIMIT = 50;

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

// --- Generators ---

const VALID_CATEGORIES = [
  'protein',
  'vegetable',
  'grain',
  'dairy',
  'spice',
  'sauce',
  'other',
] as const;

const arbIngredient = fc.record({
  name: fc.string({ minLength: 1 }).filter((s) => s.trim().length > 0),
  category: fc.constantFrom(...VALID_CATEGORIES),
  isAllergen: fc.boolean(),
});

const arbNutrition = fc.record({
  calories: fc.float({ min: 0, max: 10000, noNaN: true }),
  protein: fc.float({ min: 0, max: 1000, noNaN: true }),
  carbs: fc.float({ min: 0, max: 1000, noNaN: true }),
  fat: fc.float({ min: 0, max: 1000, noNaN: true }),
  fiber: fc.float({ min: 0, max: 1000, noNaN: true }),
  highlights: fc.array(fc.string(), { minLength: 0, maxLength: 5 }),
});

const arbNonEmptyString = fc
  .string({ minLength: 1 })
  .filter((s) => s.trim().length > 0);

/** Summary that is already within the 50-word limit */
const arbShortSummary = fc
  .array(fc.stringMatching(/^[a-zA-Z]+$/), { minLength: 1, maxLength: 40 })
  .map((words) => words.join(' '));

/** Summary that deliberately exceeds the 50-word limit */
const arbLongSummary = fc
  .array(fc.stringMatching(/^[a-zA-Z]+$/), { minLength: 51, maxLength: 120 })
  .map((words) => words.join(' '));

/** Any arbitrary string summary — could be short, long, or oddly formatted */
const arbArbitrarySummary = fc.oneof(
  arbShortSummary,
  arbLongSummary,
  fc.string(),
);

const arbWellFormedPayload = (summaryArb: fc.Arbitrary<string>) =>
  fc.record({
    dishName: arbNonEmptyString,
    matchedFromMenu: fc.boolean(),
    confidence: fc.float({ min: 0, max: 1, noNaN: true }),
    ingredients: fc.array(arbIngredient, { minLength: 1, maxLength: 10 }),
    nutrition: arbNutrition,
    healthInsights: fc.array(arbNonEmptyString, { minLength: 1, maxLength: 5 }),
    summary: summaryArb,
  });

describe('Property 5: Voice summary length constraint', () => {
  it('summary from well-formed payloads with short summaries never exceeds 50 words', () => {
    fc.assert(
      fc.property(arbWellFormedPayload(arbShortSummary), (payload) => {
        const result = validateDishAnalysis(payload);
        expect(wordCount(result.summary)).toBeLessThanOrEqual(WORD_LIMIT);
      }),
      { numRuns: 100 },
    );
  });

  it('summary from payloads with long summaries (>50 words) is truncated to at most 50 words', () => {
    fc.assert(
      fc.property(arbWellFormedPayload(arbLongSummary), (payload) => {
        const result = validateDishAnalysis(payload);
        expect(wordCount(result.summary)).toBeLessThanOrEqual(WORD_LIMIT);
      }),
      { numRuns: 100 },
    );
  });

  it('summary from payloads with arbitrary string content never exceeds 50 words', () => {
    fc.assert(
      fc.property(arbWellFormedPayload(arbArbitrarySummary), (payload) => {
        const result = validateDishAnalysis(payload);
        expect(wordCount(result.summary)).toBeLessThanOrEqual(WORD_LIMIT);
      }),
      { numRuns: 100 },
    );
  });
});
