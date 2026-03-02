import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { validateMenuItem } from './menuService';
import type { MenuItem, NutritionInfo } from '../types/index';

/**
 * Feature: dinner-ai-showcase, Property 3: Menu item validation correctness
 *
 * For any MenuItem object, the validation function shall return valid: true
 * if and only if the object contains a non-empty dishName, a non-empty description,
 * a non-empty ingredients array, a non-empty cookingMethods array, and a valid
 * NutritionInfo object. For any MenuItem missing one or more of these fields,
 * validation shall return valid: false with errors identifying the missing fields.
 *
 * Validates: Requirements 4.1, 4.4
 */

// --- Generators ---

const arbNonEmptyString = fc.string({ minLength: 1 }).filter((s) => s.trim().length > 0);

const arbNonEmptyStringArray = fc.array(arbNonEmptyString, { minLength: 1 });

const arbNutritionInfo: fc.Arbitrary<NutritionInfo> = fc.record({
  calories: fc.float({ min: 0, max: 10000, noNaN: true }),
  protein: fc.float({ min: 0, max: 1000, noNaN: true }),
  carbs: fc.float({ min: 0, max: 1000, noNaN: true }),
  fat: fc.float({ min: 0, max: 1000, noNaN: true }),
  fiber: fc.float({ min: 0, max: 1000, noNaN: true }),
  highlights: fc.array(fc.string(), { minLength: 0, maxLength: 5 }),
});

const arbValidMenuItem: fc.Arbitrary<MenuItem> = fc.record({
  id: fc.string({ minLength: 1 }),
  dishName: arbNonEmptyString,
  description: arbNonEmptyString,
  ingredients: arbNonEmptyStringArray,
  cookingMethods: arbNonEmptyStringArray,
  nutrition: arbNutritionInfo,
  courseOrder: fc.integer({ min: 1, max: 10 }),
  imageHint: fc.option(fc.string(), { nil: undefined }),
});

// Generator that produces a MenuItem with at least one required field invalidated
const requiredFieldKeys = ['dishName', 'description', 'ingredients', 'cookingMethods', 'nutrition'] as const;
type RequiredField = (typeof requiredFieldKeys)[number];

const invalidators: Record<RequiredField, fc.Arbitrary<unknown>> = {
  dishName: fc.constantFrom(undefined, null, '', '   ', 42),
  description: fc.constantFrom(undefined, null, '', '  ', 123),
  ingredients: fc.constantFrom(undefined, null, [], 'not-array'),
  cookingMethods: fc.constantFrom(undefined, null, [], 99),
  nutrition: fc.constantFrom(undefined, null, 'string', 42),
};

function arbInvalidMenuItem(): fc.Arbitrary<{ item: Record<string, unknown>; corruptedFields: RequiredField[] }> {
  return arbValidMenuItem.chain((validItem) =>
    // Pick a non-empty subset of required fields to corrupt
    fc
      .subarray([...requiredFieldKeys], { minLength: 1 })
      .chain((fieldsToCorrupt) => {
        const invalidArbs = fieldsToCorrupt.map((field) =>
          invalidators[field].map((val) => [field, val] as const),
        );
        return fc.tuple(...(invalidArbs as [typeof invalidArbs[0], ...typeof invalidArbs])).map((pairs) => {
          const item: Record<string, unknown> = { ...validItem };
          for (const [field, val] of pairs) {
            item[field] = val;
          }
          return { item, corruptedFields: fieldsToCorrupt as RequiredField[] };
        });
      }),
  );
}

describe('Property 3: Menu item validation correctness', () => {
  it('valid MenuItems always pass validation', () => {
    fc.assert(
      fc.property(arbValidMenuItem, (menuItem) => {
        const result = validateMenuItem(menuItem);
        expect(result.valid).toBe(true);
        expect(result.errors).toHaveLength(0);
      }),
      { numRuns: 100 },
    );
  });

  it('MenuItems with corrupted required fields always fail validation', () => {
    fc.assert(
      fc.property(arbInvalidMenuItem(), ({ item }) => {
        const result = validateMenuItem(item);
        expect(result.valid).toBe(false);
        expect(result.errors.length).toBeGreaterThan(0);
      }),
      { numRuns: 100 },
    );
  });

  it('errors reference the specific corrupted fields', () => {
    fc.assert(
      fc.property(arbInvalidMenuItem(), ({ item, corruptedFields }) => {
        const result = validateMenuItem(item);
        expect(result.valid).toBe(false);

        // Each corrupted field should produce at least one error mentioning it
        // (nutrition errors mention sub-fields like nutrition.calories)
        for (const field of corruptedFields) {
          const hasRelatedError = result.errors.some((e) =>
            e.toLowerCase().includes(field.toLowerCase()),
          );
          expect(hasRelatedError).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('validation is a pure function: same input always produces same result', () => {
    fc.assert(
      fc.property(arbValidMenuItem, (menuItem) => {
        const r1 = validateMenuItem(menuItem);
        const r2 = validateMenuItem(menuItem);
        expect(r1).toEqual(r2);
      }),
      { numRuns: 100 },
    );
  });
});
