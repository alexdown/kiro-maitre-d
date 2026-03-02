import { describe, it, expect } from 'vitest';
import { serializeDishAnalysis, deserializeDishAnalysis } from './analysisSerializer';
import type { DishAnalysis } from '../types/index';

const validAnalysis: DishAnalysis = {
  dishName: 'Phở Bò',
  matchedFromMenu: true,
  confidence: 0.95,
  ingredients: [
    { name: 'Rice noodles', category: 'grain', isAllergen: false },
    { name: 'Beef brisket', category: 'protein', isAllergen: false },
    { name: 'Fish sauce', category: 'sauce', isAllergen: true },
  ],
  nutrition: {
    calories: 420,
    protein: 28,
    carbs: 52,
    fat: 9,
    fiber: 2,
    highlights: ['High in protein', 'Low in fat'],
  },
  healthInsights: [
    'Bone broth provides collagen and minerals',
    'Fresh herbs add antioxidants with minimal calories',
  ],
  summary: 'A classic Vietnamese beef noodle soup, rich in protein and light on fat.',
};

describe('serializeDishAnalysis / deserializeDishAnalysis', () => {
  it('round-trips a valid DishAnalysis', () => {
    const json = serializeDishAnalysis(validAnalysis);
    const result = deserializeDishAnalysis(json);
    expect(result).toEqual(validAnalysis);
  });

  it('serializes to a valid JSON string', () => {
    const json = serializeDishAnalysis(validAnalysis);
    expect(() => JSON.parse(json)).not.toThrow();
  });

  it('throws on invalid JSON string', () => {
    expect(() => deserializeDishAnalysis('not json')).toThrow('Invalid JSON string');
  });

  it('throws on JSON that is not an object', () => {
    expect(() => deserializeDishAnalysis('"just a string"')).toThrow('must be an object');
  });

  it('throws on null JSON', () => {
    expect(() => deserializeDishAnalysis('null')).toThrow('must be an object');
  });

  it('throws when dishName is missing', () => {
    const obj = { ...validAnalysis };
    delete (obj as Record<string, unknown>).dishName;
    expect(() => deserializeDishAnalysis(JSON.stringify(obj))).toThrow('dishName');
  });

  it('throws when matchedFromMenu is missing', () => {
    const obj = { ...validAnalysis };
    delete (obj as Record<string, unknown>).matchedFromMenu;
    expect(() => deserializeDishAnalysis(JSON.stringify(obj))).toThrow('matchedFromMenu');
  });

  it('throws when confidence is out of range', () => {
    const json = JSON.stringify({ ...validAnalysis, confidence: 1.5 });
    expect(() => deserializeDishAnalysis(json)).toThrow('confidence');
  });

  it('throws when ingredients is empty', () => {
    const json = JSON.stringify({ ...validAnalysis, ingredients: [] });
    expect(() => deserializeDishAnalysis(json)).toThrow('ingredients');
  });

  it('throws when ingredient has invalid category', () => {
    const json = JSON.stringify({
      ...validAnalysis,
      ingredients: [{ name: 'Tofu', category: 'invalid', isAllergen: false }],
    });
    expect(() => deserializeDishAnalysis(json)).toThrow('category');
  });

  it('throws when nutrition is missing', () => {
    const obj = { ...validAnalysis };
    delete (obj as Record<string, unknown>).nutrition;
    expect(() => deserializeDishAnalysis(JSON.stringify(obj))).toThrow('nutrition');
  });

  it('throws when nutrition has negative values', () => {
    const json = JSON.stringify({
      ...validAnalysis,
      nutrition: { ...validAnalysis.nutrition, calories: -10 },
    });
    expect(() => deserializeDishAnalysis(json)).toThrow('calories');
  });

  it('throws when healthInsights is empty', () => {
    const json = JSON.stringify({ ...validAnalysis, healthInsights: [] });
    expect(() => deserializeDishAnalysis(json)).toThrow('healthInsights');
  });

  it('throws when summary is missing', () => {
    const obj = { ...validAnalysis };
    delete (obj as Record<string, unknown>).summary;
    expect(() => deserializeDishAnalysis(JSON.stringify(obj))).toThrow('summary');
  });

  it('collects multiple errors when several fields are invalid', () => {
    const json = JSON.stringify({});
    expect(() => deserializeDishAnalysis(json)).toThrow('Invalid DishAnalysis');
  });
});
