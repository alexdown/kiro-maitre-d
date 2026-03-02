import { describe, it, expect } from 'vitest';
import { validateMenuItem } from './menuService';
import type { MenuItem } from '../types/index';

const validItem: MenuItem = {
  id: 'dish-001',
  dishName: 'Phở Bò',
  description: 'Traditional Vietnamese beef pho',
  ingredients: ['rice noodles', 'beef brisket', 'bone broth'],
  cookingMethods: ['slow-simmered broth', 'blanched noodles'],
  nutrition: {
    calories: 420,
    protein: 28,
    carbs: 52,
    fat: 9,
    fiber: 2,
    highlights: ['High in protein'],
  },
  courseOrder: 2,
};

describe('validateMenuItem', () => {
  it('returns valid for a complete MenuItem', () => {
    const result = validateMenuItem(validItem);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('returns invalid for null input', () => {
    const result = validateMenuItem(null);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('returns invalid for undefined input', () => {
    const result = validateMenuItem(undefined);
    expect(result.valid).toBe(false);
  });

  it('returns error when dishName is missing', () => {
    const item = { ...validItem, dishName: undefined };
    const result = validateMenuItem(item);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('dishName'))).toBe(true);
  });

  it('returns error when dishName is empty string', () => {
    const result = validateMenuItem({ ...validItem, dishName: '  ' });
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('dishName'))).toBe(true);
  });

  it('returns error when description is missing', () => {
    const item = { ...validItem, description: undefined };
    const result = validateMenuItem(item);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('description'))).toBe(true);
  });

  it('returns error when ingredients is empty array', () => {
    const result = validateMenuItem({ ...validItem, ingredients: [] });
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('ingredients'))).toBe(true);
  });

  it('returns error when cookingMethods is missing', () => {
    const item = { ...validItem, cookingMethods: undefined };
    const result = validateMenuItem(item);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('cookingMethods'))).toBe(true);
  });

  it('returns error when nutrition is missing', () => {
    const item = { ...validItem, nutrition: undefined };
    const result = validateMenuItem(item);
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('nutrition'))).toBe(true);
  });

  it('returns error when nutrition has negative calories', () => {
    const result = validateMenuItem({
      ...validItem,
      nutrition: { ...validItem.nutrition, calories: -1 },
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('calories'))).toBe(true);
  });

  it('returns error when nutrition.highlights is not an array', () => {
    const result = validateMenuItem({
      ...validItem,
      nutrition: { ...validItem.nutrition, highlights: 'not an array' },
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('highlights'))).toBe(true);
  });

  it('collects multiple errors when several fields are invalid', () => {
    const result = validateMenuItem({});
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(5);
  });

  it('accepts nutrition with zero values', () => {
    const result = validateMenuItem({
      ...validItem,
      nutrition: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, highlights: [] },
    });
    expect(result.valid).toBe(true);
  });
});
