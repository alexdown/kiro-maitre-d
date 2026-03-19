import { describe, it, expect } from 'vitest';
import {
  validatePersonAnalysis,
  buildSystemPrompt,
  loadAgentPrompt,
} from './peopleAnalyzer.ts';

describe('peopleAnalyzer', () => {
  describe('loadAgentPrompt', () => {
    it('loads the agent prompt config from config/agent-prompt-people.json', () => {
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

    it('includes hairstyle-specific style modifiers', () => {
      const config = loadAgentPrompt();
      const prompt = buildSystemPrompt(config);
      expect(prompt).toContain('Hairstyle knowledge:');
      expect(prompt).toContain('Fashion context:');
    });
  });

  describe('validatePersonAnalysis', () => {
    it('parses a fully valid AI response', () => {
      const raw = {
        personDescription: 'A confident individual with striking hair',
        hairstyleVerdict: 'Bold and unapologetic',
        hairstyleRating: 8,
        hairstyleDetails: {
          style: 'undercut',
          color: 'dark brown',
          length: 'medium',
          texture: 'wavy',
          notableFeatures: ['fade', 'highlights'],
        },
        styleCommentary: [
          'The undercut is well-maintained',
          'Highlights add dimension',
        ],
        summary: 'A bold undercut with great texture.',
      };

      const result = validatePersonAnalysis(raw);
      expect(result.personDescription).toBe('A confident individual with striking hair');
      expect(result.hairstyleVerdict).toBe('Bold and unapologetic');
      expect(result.hairstyleRating).toBe(8);
      expect(result.hairstyleDetails.style).toBe('undercut');
      expect(result.hairstyleDetails.color).toBe('dark brown');
      expect(result.hairstyleDetails.length).toBe('medium');
      expect(result.hairstyleDetails.texture).toBe('wavy');
      expect(result.hairstyleDetails.notableFeatures).toEqual(['fade', 'highlights']);
      expect(result.styleCommentary).toEqual([
        'The undercut is well-maintained',
        'Highlights add dimension',
      ]);
      expect(result.summary).toBe('A bold undercut with great texture.');
    });

    it('defaults missing fields gracefully', () => {
      const result = validatePersonAnalysis({});
      expect(result.personDescription).toBe('Unknown Person');
      expect(result.hairstyleVerdict).toBe('No verdict');
      expect(result.hairstyleRating).toBe(5);
      expect(result.hairstyleDetails.style).toBe('Unknown');
      expect(result.hairstyleDetails.color).toBe('Unknown');
      expect(result.hairstyleDetails.length).toBe('Unknown');
      expect(result.hairstyleDetails.texture).toBe('Unknown');
      expect(result.hairstyleDetails.notableFeatures).toEqual([]);
      expect(result.styleCommentary).toEqual([]);
      expect(result.summary).toBe('');
    });

    it('clamps hairstyleRating to 0-10 range', () => {
      const overResult = validatePersonAnalysis({ hairstyleRating: 15 });
      expect(overResult.hairstyleRating).toBe(10);

      const underResult = validatePersonAnalysis({ hairstyleRating: -3 });
      expect(underResult.hairstyleRating).toBe(0);
    });

    it('truncates summary to 50 words', () => {
      const longSummary = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
      const result = validatePersonAnalysis({ summary: longSummary });
      const wordCount = result.summary.split(/\s+/).filter(Boolean).length;
      expect(wordCount).toBeLessThanOrEqual(50);
    });

    it('filters non-string style commentary', () => {
      const result = validatePersonAnalysis({
        styleCommentary: ['valid', 42, null, 'also valid'],
      });
      expect(result.styleCommentary).toEqual(['valid', 'also valid']);
    });

    it('filters non-string notable features', () => {
      const result = validatePersonAnalysis({
        hairstyleDetails: {
          style: 'bob',
          color: 'blonde',
          length: 'short',
          texture: 'straight',
          notableFeatures: ['bangs', 123, null, 'layers'],
        },
      });
      expect(result.hairstyleDetails.notableFeatures).toEqual(['bangs', 'layers']);
    });

    it('throws on null input', () => {
      expect(() => validatePersonAnalysis(null)).toThrow(
        'AI response is not a valid object',
      );
    });

    it('handles missing hairstyleDetails gracefully', () => {
      const result = validatePersonAnalysis({
        personDescription: 'Someone',
      });
      expect(result.hairstyleDetails.style).toBe('Unknown');
      expect(result.hairstyleDetails.notableFeatures).toEqual([]);
    });
  });
});
