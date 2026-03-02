import { describe, it, expect } from 'vitest';
import {
  validateDishAnalysis,
  buildMenuContext,
  buildSystemPrompt,
  loadAgentPrompt,
} from './dishAnalyzer.ts';
import type { MenuItem } from '../../src/types/index.ts';

describe('dishAnalyzer', () => {
  describe('loadAgentPrompt', () => {
    it('loads the agent prompt config from config/agent-prompt.json', () => {
      const config = loadAgentPrompt();
      expect(config.instructions.systemPrompt).toBeTruthy();
      expect(config.instructions.summaryGuidelines).toBeInstanceOf(Array);
      expect(config.instructions.summaryGuidelines.length).toBeGreaterThan(0);
    });
  });

  describe('buildSystemPrompt', () => {
    it('includes the system prompt and summary guidelines', () => {
      const config = loadAgentPrompt();
      const prompt = buildSystemPrompt(config);
      expect(prompt).toContain(config.instructions.systemPrompt);
      expect(prompt).toContain('Summary guidelines:');
      expect(prompt).toContain('Style modifiers:');
    });
  });

  describe('buildMenuContext', () => {
    it('formats menu items into a readable context string', () => {
      const menu: MenuItem[] = [
        {
          id: 'dish-001',
          dishName: 'Phở Bò',
          description: 'Beef pho',
          ingredients: ['noodles', 'beef'],
          cookingMethods: ['simmered'],
          nutrition: {
            calories: 420,
            protein: 28,
            carbs: 52,
            fat: 9,
            fiber: 2,
            highlights: ['High in protein'],
          },
          courseOrder: 1,
          imageHint: 'Bowl of soup',
        },
      ];

      const context = buildMenuContext(menu);
      expect(context).toContain("Tonight's dinner menu:");
      expect(context).toContain('Phở Bò');
      expect(context).toContain('Beef pho');
      expect(context).toContain('noodles, beef');
      expect(context).toContain('Bowl of soup');
    });

    it('handles missing imageHint gracefully', () => {
      const menu: MenuItem[] = [
        {
          id: 'dish-001',
          dishName: 'Test Dish',
          description: 'A test',
          ingredients: ['a'],
          cookingMethods: ['b'],
          nutrition: {
            calories: 100,
            protein: 10,
            carbs: 10,
            fat: 5,
            fiber: 1,
            highlights: [],
          },
          courseOrder: 1,
        },
      ];

      const context = buildMenuContext(menu);
      expect(context).toContain('N/A');
    });
  });

  describe('validateDishAnalysis', () => {
    it('parses a fully valid AI response', () => {
      const raw = {
        dishName: 'Phở Bò',
        matchedFromMenu: true,
        confidence: 0.95,
        ingredients: [
          { name: 'Rice noodles', category: 'grain', isAllergen: false },
          { name: 'Beef', category: 'protein', isAllergen: false },
        ],
        nutrition: {
          calories: 420,
          protein: 28,
          carbs: 52,
          fat: 9,
          fiber: 2,
          highlights: ['High in protein'],
        },
        healthInsights: ['Bone broth provides collagen'],
        summary: 'A classic Vietnamese soup.',
      };

      const result = validateDishAnalysis(raw);
      expect(result.dishName).toBe('Phở Bò');
      expect(result.matchedFromMenu).toBe(true);
      expect(result.confidence).toBe(0.95);
      expect(result.ingredients).toHaveLength(2);
      expect(result.nutrition.calories).toBe(420);
      expect(result.healthInsights).toEqual(['Bone broth provides collagen']);
      expect(result.summary).toBe('A classic Vietnamese soup.');
    });

    it('defaults missing fields gracefully', () => {
      const result = validateDishAnalysis({});
      expect(result.dishName).toBe('Unknown Dish');
      expect(result.matchedFromMenu).toBe(false);
      expect(result.confidence).toBe(0);
      expect(result.ingredients).toEqual([]);
      expect(result.nutrition.calories).toBe(0);
      expect(result.healthInsights).toEqual([]);
      expect(result.summary).toBe('');
    });

    it('clamps confidence to 0-1 range', () => {
      const overResult = validateDishAnalysis({ confidence: 1.5 });
      expect(overResult.confidence).toBe(1);

      const underResult = validateDishAnalysis({ confidence: -0.5 });
      expect(underResult.confidence).toBe(0);
    });

    it('maps invalid ingredient categories to other', () => {
      const result = validateDishAnalysis({
        ingredients: [
          { name: 'Mystery', category: 'invalid_category', isAllergen: false },
        ],
      });
      expect(result.ingredients[0].category).toBe('other');
    });

    it('truncates summary to 50 words', () => {
      const longSummary = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
      const result = validateDishAnalysis({ summary: longSummary });
      const wordCount = result.summary.split(/\s+/).filter(Boolean).length;
      expect(wordCount).toBeLessThanOrEqual(50);
    });

    it('filters non-string health insights', () => {
      const result = validateDishAnalysis({
        healthInsights: ['valid', 42, null, 'also valid'],
      });
      expect(result.healthInsights).toEqual(['valid', 'also valid']);
    });

    it('throws on null input', () => {
      expect(() => validateDishAnalysis(null)).toThrow(
        'AI response is not a valid object',
      );
    });

    it('ensures non-negative nutrition values', () => {
      const result = validateDishAnalysis({
        nutrition: {
          calories: -100,
          protein: -5,
          carbs: -10,
          fat: -3,
          fiber: -1,
          highlights: [],
        },
      });
      expect(result.nutrition.calories).toBe(0);
      expect(result.nutrition.protein).toBe(0);
      expect(result.nutrition.carbs).toBe(0);
      expect(result.nutrition.fat).toBe(0);
      expect(result.nutrition.fiber).toBe(0);
    });
  });
});
