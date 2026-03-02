import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { serializeDishAnalysis, deserializeDishAnalysis } from './analysisSerializer';
import type { DishAnalysis, Ingredient, NutritionInfo } from '../types/index';

/**
 * Feature: dinner-ai-showcase, Property 7: Dish analysis serialization round-trip
 *
 * For any valid DishAnalysis object, serializing it to JSON and then deserializing
 * the resulting JSON string shall produce a DishAnalysis object that is deeply equal
 * to the original.
 *
 * Validates: Requirements 7.1, 7.2, 7.3
 */

// --- Generators ---

const arbNonEmptyString = fc
  .string({ minLength: 1 })
  .filter((s) => s.trim().length > 0);

const arbIngredientCategory = fc.constantFrom(
  'protein' as const,
  'vegetable' as const,
  'grain' as const,
  'dairy' as const,
  'spice' as const,
  'sauce' as const,
  'other' as const,
);

const arbIngredient: fc.Arbitrary<Ingredient> = fc.record({
  name: arbNonEmptyString,
  category: arbIngredientCategory,
  isAllergen: fc.boolean(),
});

const arbNutritionInfo: fc.Arbitrary<NutritionInfo> = fc.record({
  calories: fc.float({ min: 0, max: 10000, noNaN: true }),
  protein: fc.float({ min: 0, max: 1000, noNaN: true }),
  carbs: fc.float({ min: 0, max: 1000, noNaN: true }),
  fat: fc.float({ min: 0, max: 1000, noNaN: true }),
  fiber: fc.float({ min: 0, max: 1000, noNaN: true }),
  highlights: fc.array(fc.string(), { minLength: 0, maxLength: 5 }),
});

const arbDishAnalysis: fc.Arbitrary<DishAnalysis> = fc.record({
  dishName: arbNonEmptyString,
  matchedFromMenu: fc.boolean(),
  confidence: fc.float({ min: 0, max: 1, noNaN: true }),
  ingredients: fc.array(arbIngredient, { minLength: 1, maxLength: 10 }),
  nutrition: arbNutritionInfo,
  healthInsights: fc.array(arbNonEmptyString, { minLength: 1, maxLength: 5 }),
  summary: arbNonEmptyString,
});

describe('Property 7: Dish analysis serialization round-trip', () => {
  it('deserialize(serialize(obj)) deeply equals the original for any valid DishAnalysis', () => {
    fc.assert(
      fc.property(arbDishAnalysis, (analysis) => {
        const serialized = serializeDishAnalysis(analysis);
        const deserialized = deserializeDishAnalysis(serialized);
        expect(deserialized).toEqual(analysis);
      }),
      { numRuns: 100 },
    );
  });

  it('serialization always produces a valid JSON string', () => {
    fc.assert(
      fc.property(arbDishAnalysis, (analysis) => {
        const serialized = serializeDishAnalysis(analysis);
        expect(() => JSON.parse(serialized)).not.toThrow();
      }),
      { numRuns: 100 },
    );
  });

  it('round-trip preserves all ingredient details', () => {
    fc.assert(
      fc.property(arbDishAnalysis, (analysis) => {
        const result = deserializeDishAnalysis(serializeDishAnalysis(analysis));
        expect(result.ingredients).toHaveLength(analysis.ingredients.length);
        for (let i = 0; i < analysis.ingredients.length; i++) {
          expect(result.ingredients[i].name).toBe(analysis.ingredients[i].name);
          expect(result.ingredients[i].category).toBe(analysis.ingredients[i].category);
          expect(result.ingredients[i].isAllergen).toBe(analysis.ingredients[i].isAllergen);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('round-trip preserves all nutrition values', () => {
    fc.assert(
      fc.property(arbDishAnalysis, (analysis) => {
        const result = deserializeDishAnalysis(serializeDishAnalysis(analysis));
        expect(result.nutrition.calories).toBe(analysis.nutrition.calories);
        expect(result.nutrition.protein).toBe(analysis.nutrition.protein);
        expect(result.nutrition.carbs).toBe(analysis.nutrition.carbs);
        expect(result.nutrition.fat).toBe(analysis.nutrition.fat);
        expect(result.nutrition.fiber).toBe(analysis.nutrition.fiber);
        expect(result.nutrition.highlights).toEqual(analysis.nutrition.highlights);
      }),
      { numRuns: 100 },
    );
  });
});
