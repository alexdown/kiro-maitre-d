import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { render, within, cleanup } from '@testing-library/react';
import { ResultsDisplay } from './ResultsDisplay';
import type { DishAnalysis, Ingredient, NutritionInfo } from '../types/index';

/**
 * Feature: dinner-ai-showcase, Property 4: Results display contains all analysis sections
 *
 * For any valid DishAnalysis object, the rendered results display shall include
 * the dish name text, all ingredient names from the ingredients array, all
 * nutritional values from the nutrition object, and all health insight strings.
 *
 * Validates: Requirements 5.1
 */

// --- Generators ---

const arbNonEmptyString = fc
  .stringMatching(/^[A-Za-z0-9][A-Za-z0-9 ]{0,29}$/)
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
  calories: fc.integer({ min: 0, max: 2000 }),
  protein: fc.integer({ min: 0, max: 200 }),
  carbs: fc.integer({ min: 0, max: 500 }),
  fat: fc.integer({ min: 0, max: 200 }),
  fiber: fc.integer({ min: 0, max: 100 }),
  highlights: fc.array(arbNonEmptyString, { minLength: 0, maxLength: 5 }),
});

const arbDishAnalysis: fc.Arbitrary<DishAnalysis> = fc.record({
  dishName: arbNonEmptyString,
  matchedFromMenu: fc.boolean(),
  confidence: fc.double({ min: 0, max: 1, noNaN: true }),
  ingredients: fc.array(arbIngredient, { minLength: 1, maxLength: 8 }),
  nutrition: arbNutritionInfo,
  healthInsights: fc.array(arbNonEmptyString, { minLength: 1, maxLength: 5 }),
  summary: arbNonEmptyString,
});

describe('Property 4: Results display contains all analysis sections', () => {
  it('rendered output contains dish name, all ingredient names, all nutrition values, and all health insights', { timeout: 30_000 }, () => {
    fc.assert(
      fc.property(arbDishAnalysis, (analysis) => {
        cleanup();
        const { container } = render(
          <ResultsDisplay analysis={analysis} isLoading={false} />,
        );
        const view = within(container);

        // Dish name is displayed
        const dishNameEl = view.getByTestId('dish-name');
        expect(dishNameEl.textContent).toContain(analysis.dishName);

        // All ingredient names appear
        const ingredientEls = view.getAllByTestId('ingredient-name');
        const renderedIngredientNames = ingredientEls.map(
          (el) => el.textContent,
        );
        for (const ingredient of analysis.ingredients) {
          expect(renderedIngredientNames).toContain(ingredient.name);
        }

        // All nutrition values appear
        const nutritionValueEls = view.getAllByTestId('nutrition-value');
        const renderedNutritionTexts = nutritionValueEls.map(
          (el) => el.textContent,
        );
        expect(renderedNutritionTexts).toContain(
          `${analysis.nutrition.calories}kcal`,
        );
        expect(renderedNutritionTexts).toContain(
          `${analysis.nutrition.protein}g`,
        );
        expect(renderedNutritionTexts).toContain(
          `${analysis.nutrition.carbs}g`,
        );
        expect(renderedNutritionTexts).toContain(
          `${analysis.nutrition.fat}g`,
        );
        expect(renderedNutritionTexts).toContain(
          `${analysis.nutrition.fiber}g`,
        );

        // All health insight strings appear
        const insightEls = view.getAllByTestId('health-insight');
        const renderedInsights = insightEls.map((el) => el.textContent);
        for (const insight of analysis.healthInsights) {
          expect(
            renderedInsights.some((text) => text?.includes(insight)),
          ).toBe(true);
        }

        cleanup();
      }),
      { numRuns: 100 },
    );
  });
});
