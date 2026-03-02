import type { DishAnalysis } from '../types/index';

const INGREDIENT_CATEGORIES = new Set([
  'protein',
  'vegetable',
  'grain',
  'dairy',
  'spice',
  'sauce',
  'other',
]);

function validateIngredient(ing: unknown, index: number): string[] {
  const errors: string[] = [];
  if (typeof ing !== 'object' || ing === null) {
    return [`ingredients[${index}] must be an object`];
  }
  const obj = ing as Record<string, unknown>;
  if (typeof obj.name !== 'string' || obj.name.trim() === '') {
    errors.push(`ingredients[${index}].name must be a non-empty string`);
  }
  if (typeof obj.category !== 'string' || !INGREDIENT_CATEGORIES.has(obj.category)) {
    errors.push(`ingredients[${index}].category must be one of: ${[...INGREDIENT_CATEGORIES].join(', ')}`);
  }
  if (typeof obj.isAllergen !== 'boolean') {
    errors.push(`ingredients[${index}].isAllergen must be a boolean`);
  }
  return errors;
}

function validateNutrition(nutrition: unknown): string[] {
  const errors: string[] = [];
  if (typeof nutrition !== 'object' || nutrition === null) {
    return ['nutrition must be an object'];
  }
  const obj = nutrition as Record<string, unknown>;
  for (const field of ['calories', 'protein', 'carbs', 'fat', 'fiber']) {
    if (typeof obj[field] !== 'number' || obj[field] < 0) {
      errors.push(`nutrition.${field} must be a non-negative number`);
    }
  }
  if (!Array.isArray(obj.highlights)) {
    errors.push('nutrition.highlights must be an array');
  }
  return errors;
}

export function serializeDishAnalysis(analysis: DishAnalysis): string {
  return JSON.stringify(analysis);
}

export function deserializeDishAnalysis(json: string): DishAnalysis {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid JSON string');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Deserialized value must be an object');
  }

  const obj = parsed as Record<string, unknown>;
  const errors: string[] = [];

  if (typeof obj.dishName !== 'string' || obj.dishName.trim() === '') {
    errors.push('dishName must be a non-empty string');
  }
  if (typeof obj.matchedFromMenu !== 'boolean') {
    errors.push('matchedFromMenu must be a boolean');
  }
  if (typeof obj.confidence !== 'number' || obj.confidence < 0 || obj.confidence > 1) {
    errors.push('confidence must be a number between 0 and 1');
  }
  if (!Array.isArray(obj.ingredients) || obj.ingredients.length === 0) {
    errors.push('ingredients must be a non-empty array');
  } else {
    for (let i = 0; i < obj.ingredients.length; i++) {
      errors.push(...validateIngredient(obj.ingredients[i], i));
    }
  }

  errors.push(...validateNutrition(obj.nutrition));

  if (!Array.isArray(obj.healthInsights) || obj.healthInsights.length === 0) {
    errors.push('healthInsights must be a non-empty array');
  }
  if (typeof obj.summary !== 'string' || obj.summary.trim() === '') {
    errors.push('summary must be a non-empty string');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid DishAnalysis: ${errors.join('; ')}`);
  }

  return parsed as DishAnalysis;
}
