import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import type { Express } from 'express';
import type { DishAnalysis } from '../src/types/index.ts';

// Set env vars before importing the server module
process.env.AWS_ACCESS_KEY_ID = 'test-key';
process.env.AWS_SECRET_ACCESS_KEY = 'test-secret';
process.env.AWS_REGION = 'us-east-1';

const mockAnalysis: DishAnalysis = {
  dishName: 'Phở Bò',
  matchedFromMenu: true,
  confidence: 0.95,
  ingredients: [
    { name: 'Rice noodles', category: 'grain', isAllergen: false },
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
  summary: 'A classic Vietnamese beef noodle soup.',
};

// Mock the dish analyzer to avoid real Bedrock calls
vi.mock('./services/dishAnalyzer.ts', () => ({
  analyzeDish: vi.fn().mockResolvedValue(mockAnalysis),
}));

let app: Express;
let server: http.Server;
let baseUrl: string;

beforeAll(async () => {
  const mod = await import('./index.ts');
  app = mod.app;

  await new Promise<void>((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      baseUrl = `http://localhost:${port}`;
      resolve();
    });
  });
});

afterAll(() => {
  server?.close();
});

async function postAnalyze(body: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch(`${baseUrl}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json() as Record<string, unknown>;
  return { status: res.status, data };
}

describe('POST /api/analyze', () => {
  it('returns DishAnalysis JSON for a valid base64 image', async () => {
    const { status, data } = await postAnalyze({
      imageData: 'dGVzdC1pbWFnZS1kYXRh',
    });

    expect(status).toBe(200);
    expect(data.dishName).toBe('Phở Bò');
    expect(data.matchedFromMenu).toBe(true);
    expect(data.confidence).toBe(0.95);
    expect(data.ingredients).toHaveLength(1);
    const nutrition = data.nutrition as Record<string, unknown>;
    expect(nutrition.calories).toBe(420);
    expect(data.healthInsights).toContain('Bone broth provides collagen');
    expect(data.summary).toBeDefined();
  });

  it('returns 400 when imageData is missing', async () => {
    const { status, data } = await postAnalyze({});

    expect(status).toBe(400);
    expect(data.error).toMatch(/imageData/i);
  });

  it('returns 400 when imageData is not a string', async () => {
    const { status, data } = await postAnalyze({ imageData: 12345 });

    expect(status).toBe(400);
    expect(data.error).toMatch(/imageData/i);
  });

  it('returns 500 when analyzer throws', async () => {
    const { analyzeDish } = await import('./services/dishAnalyzer.ts');
    vi.mocked(analyzeDish).mockRejectedValueOnce(new Error('Bedrock timeout'));

    const { status, data } = await postAnalyze({
      imageData: 'dGVzdC1pbWFnZS1kYXRh',
    });

    expect(status).toBe(500);
    expect(data.error).toMatch(/couldn't analyze/i);
  });
});
