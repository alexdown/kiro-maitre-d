import type { NutritionInfo, ValidationResult } from '../types/index';

function validateNutrition(nutrition: unknown): string[] {
  const errors: string[] = [];

  if (nutrition === null || nutrition === undefined || typeof nutrition !== 'object') {
    errors.push('nutrition is required and must be an object');
    return errors;
  }

  const n = nutrition as Record<string, unknown>;

  const numericFields: (keyof NutritionInfo)[] = ['calories', 'protein', 'carbs', 'fat', 'fiber'];
  for (const field of numericFields) {
    if (typeof n[field] !== 'number' || n[field] < 0) {
      errors.push(`nutrition.${field} must be a non-negative number`);
    }
  }

  if (!Array.isArray(n.highlights)) {
    errors.push('nutrition.highlights must be an array');
  }

  return errors;
}

export function validateMenuItem(item: unknown): ValidationResult {
  const errors: string[] = [];

  if (item === null || item === undefined || typeof item !== 'object') {
    return { valid: false, errors: ['item must be a non-null object'] };
  }

  const m = item as Record<string, unknown>;

  if (typeof m.dishName !== 'string' || m.dishName.trim() === '') {
    errors.push('dishName is required and must be a non-empty string');
  }

  if (typeof m.description !== 'string' || m.description.trim() === '') {
    errors.push('description is required and must be a non-empty string');
  }

  if (!Array.isArray(m.ingredients) || m.ingredients.length === 0) {
    errors.push('ingredients is required and must be a non-empty array');
  }

  if (!Array.isArray(m.cookingMethods) || m.cookingMethods.length === 0) {
    errors.push('cookingMethods is required and must be a non-empty array');
  }

  const nutritionErrors = validateNutrition(m.nutrition);
  errors.push(...nutritionErrors);

  return { valid: errors.length === 0, errors };
}
