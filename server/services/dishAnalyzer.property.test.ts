import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { validateDishAnalysis } from './dishAnalyzer.ts';

/**
 * Feature: dinner-ai-showcase, Property 2: Dish analysis structural completeness
 *
 * For any valid response from the AI vision model, the resulting DishAnalysis object
 * shall contain a non-empty dish name, a boolean matchedFromMenu flag, a confidence
 * score between 0.0 and 1.0, a non-empty ingredients array where each ingredient has
 * a name and category, a NutritionInfo object with non-negative numeric values, a
 * non-empty healthInsights array, and a non-empty summary string.
 *
 * Validates: Requirements 3.2
 */

// --- Generators for AI model response payloads ---

const VALID_CATEGORIES = [
  'protein',
  'vegetable',
  'grain',
  'dairy',
  'spice',
  'sauce',
  'other',
];

const arbIngredientCategory = fc.constantFrom(...VALID_CATEGORIES);

const arbIngredientPayload = fc.record({
  name: fc.string({ minLength: 1 }).filter((s) => s.trim().length > 0),
  category: arbIngredientCategory,
  isAllergen: fc.boolean(),
});

const arbNutritionPayload = fc.record({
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

// Generates a summary that is at most 50 words (to stay within the enforced limit)
const arbSummary = fc
  .array(fc.stringMatching(/^[a-zA-Z]+$/), { minLength: 1, maxLength: 40 })
  .map((words) => words.join(' '));

/**
 * A well-formed AI model response payload — the kind of JSON the AI model
 * would return when it follows the prompt instructions correctly.
 */
const arbWellFormedPayload = fc.record({
  dishName: arbNonEmptyString,
  matchedFromMenu: fc.boolean(),
  confidence: fc.float({ min: 0, max: 1, noNaN: true }),
  ingredients: fc.array(arbIngredientPayload, { minLength: 1, maxLength: 10 }),
  nutrition: arbNutritionPayload,
  healthInsights: fc.array(arbNonEmptyString, { minLength: 1, maxLength: 5 }),
  summary: arbSummary,
});

/**
 * A partially malformed payload — simulates AI responses with missing or
 * wrong-typed fields. validateDishAnalysis should still produce a valid
 * DishAnalysis with defaults applied.
 */
const arbPartialPayload = fc.record(
  {
    dishName: fc.oneof(arbNonEmptyString, fc.constant(undefined)),
    matchedFromMenu: fc.oneof(fc.boolean(), fc.constant(undefined)),
    confidence: fc.oneof(
      fc.float({ min: -10, max: 10, noNaN: true }),
      fc.constant(undefined),
    ),
    ingredients: fc.oneof(
      fc.array(arbIngredientPayload, { minLength: 0, maxLength: 5 }),
      fc.constant(undefined),
    ),
    nutrition: fc.oneof(arbNutritionPayload, fc.constant(undefined)),
    healthInsights: fc.oneof(
      fc.array(arbNonEmptyString, { minLength: 0, maxLength: 3 }),
      fc.constant(undefined),
    ),
    summary: fc.oneof(arbSummary, fc.constant(undefined)),
  },
  { requiredKeys: [] },
);

// --- Structural assertion helpers ---

function assertStructuralCompleteness(result: ReturnType<typeof validateDishAnalysis>) {
  // dishName: must be a non-empty string
  expect(typeof result.dishName).toBe('string');
  expect(result.dishName.length).toBeGreaterThan(0);

  // matchedFromMenu: must be a boolean
  expect(typeof result.matchedFromMenu).toBe('boolean');

  // confidence: must be a number in [0, 1]
  expect(typeof result.confidence).toBe('number');
  expect(result.confidence).toBeGreaterThanOrEqual(0);
  expect(result.confidence).toBeLessThanOrEqual(1);

  // ingredients: must be an array, each with name (string) and category (valid enum)
  expect(Array.isArray(result.ingredients)).toBe(true);
  for (const ingredient of result.ingredients) {
    expect(typeof ingredient.name).toBe('string');
    expect(ingredient.name.length).toBeGreaterThan(0);
    expect(VALID_CATEGORIES).toContain(ingredient.category);
    expect(typeof ingredient.isAllergen).toBe('boolean');
  }

  // nutrition: must be a NutritionInfo with non-negative numbers
  expect(typeof result.nutrition).toBe('object');
  expect(result.nutrition).not.toBeNull();
  expect(typeof result.nutrition.calories).toBe('number');
  expect(result.nutrition.calories).toBeGreaterThanOrEqual(0);
  expect(typeof result.nutrition.protein).toBe('number');
  expect(result.nutrition.protein).toBeGreaterThanOrEqual(0);
  expect(typeof result.nutrition.carbs).toBe('number');
  expect(result.nutrition.carbs).toBeGreaterThanOrEqual(0);
  expect(typeof result.nutrition.fat).toBe('number');
  expect(result.nutrition.fat).toBeGreaterThanOrEqual(0);
  expect(typeof result.nutrition.fiber).toBe('number');
  expect(result.nutrition.fiber).toBeGreaterThanOrEqual(0);
  expect(Array.isArray(result.nutrition.highlights)).toBe(true);

  // healthInsights: must be an array of strings
  expect(Array.isArray(result.healthInsights)).toBe(true);
  for (const insight of result.healthInsights) {
    expect(typeof insight).toBe('string');
  }

  // summary: must be a string
  expect(typeof result.summary).toBe('string');
}

describe('Property 2: Dish analysis structural completeness', () => {
  it('well-formed AI payloads always produce structurally complete DishAnalysis with correct types and ranges', () => {
    fc.assert(
      fc.property(arbWellFormedPayload, (payload) => {
        const result = validateDishAnalysis(payload);

        assertStructuralCompleteness(result);

        // For well-formed payloads, ingredients and healthInsights should be non-empty
        expect(result.ingredients.length).toBeGreaterThan(0);
        expect(result.healthInsights.length).toBeGreaterThan(0);
        expect(result.summary.length).toBeGreaterThan(0);
      }),
      { numRuns: 100 },
    );
  });

  it('partially malformed AI payloads still produce structurally valid DishAnalysis', () => {
    fc.assert(
      fc.property(arbPartialPayload, (payload) => {
        // Filter out completely empty objects — we need at least an object
        const result = validateDishAnalysis(payload);
        assertStructuralCompleteness(result);
      }),
      { numRuns: 100 },
    );
  });

  it('confidence is always clamped to [0, 1] regardless of input value', () => {
    fc.assert(
      fc.property(
        fc.float({ min: -1000, max: 1000, noNaN: true }),
        (rawConfidence) => {
          const result = validateDishAnalysis({ confidence: rawConfidence });
          expect(result.confidence).toBeGreaterThanOrEqual(0);
          expect(result.confidence).toBeLessThanOrEqual(1);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('nutrition values are always non-negative regardless of input', () => {
    fc.assert(
      fc.property(
        fc.record({
          calories: fc.float({ min: -10000, max: 10000, noNaN: true }),
          protein: fc.float({ min: -1000, max: 1000, noNaN: true }),
          carbs: fc.float({ min: -1000, max: 1000, noNaN: true }),
          fat: fc.float({ min: -1000, max: 1000, noNaN: true }),
          fiber: fc.float({ min: -1000, max: 1000, noNaN: true }),
          highlights: fc.array(fc.string(), { maxLength: 3 }),
        }),
        (rawNutrition) => {
          const result = validateDishAnalysis({ nutrition: rawNutrition });
          expect(result.nutrition.calories).toBeGreaterThanOrEqual(0);
          expect(result.nutrition.protein).toBeGreaterThanOrEqual(0);
          expect(result.nutrition.carbs).toBeGreaterThanOrEqual(0);
          expect(result.nutrition.fat).toBeGreaterThanOrEqual(0);
          expect(result.nutrition.fiber).toBeGreaterThanOrEqual(0);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('ingredient categories are always valid enum values', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            name: fc.string({ minLength: 1 }),
            category: fc.string(),
            isAllergen: fc.oneof(fc.boolean(), fc.constant(undefined)),
          }),
          { minLength: 1, maxLength: 8 },
        ),
        (rawIngredients) => {
          const result = validateDishAnalysis({ ingredients: rawIngredients });
          for (const ingredient of result.ingredients) {
            expect(VALID_CATEGORIES).toContain(ingredient.category);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
