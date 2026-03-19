import express from 'express';
import cors from 'cors';
import { loadMenu, getMenu } from './services/menuService.ts';
import { analyzeDish } from './services/dishAnalyzer.ts';
import { analyzePerson } from './services/peopleAnalyzer.ts';
import type { DishPhoto } from '../src/types/index.ts';

const REQUIRED_ENV_VARS = [
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  'AWS_REGION',
] as const;

function validateEnvVars(): void {
  const missing = REQUIRED_ENV_VARS.filter((v) => !process.env[v]);
  if (missing.length > 0) {
    console.warn(
      `⚠ Missing AWS environment variables: ${missing.join(', ')}. ` +
        'Dish analysis will fail until these are set.',
    );
  }
}

validateEnvVars();

const menu = loadMenu();
console.log(`Menu loaded: ${menu.length} dishes`);

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/menu', (_req, res) => {
  try {
    res.json(getMenu());
  } catch (err) {
    console.error('Menu fetch failed:', err);
    res.status(500).json({ error: 'Menu not available' });
  }
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { imageData } = req.body as { imageData?: string };

    if (!imageData || typeof imageData !== 'string') {
      res.status(400).json({
        error: 'Missing or invalid imageData. Provide a base64-encoded image string.',
      });
      return;
    }

    const photo: DishPhoto = {
      imageData,
      capturedAt: new Date().toISOString(),
      dimensions: { width: 0, height: 0 },
    };

    const analysis = await analyzeDish(photo, getMenu());
    res.json(analysis);
  } catch (err) {
    console.error('Analysis failed:', err);
    res.status(500).json({
      error: "We couldn't analyze that photo. Please try again.",
    });
  }
});

app.post('/api/analyze-person', async (req, res) => {
  try {
    const { imageData } = req.body as { imageData?: string };

    if (!imageData || typeof imageData !== 'string') {
      res.status(400).json({
        error: 'Missing or invalid imageData. Provide a base64-encoded image string.',
      });
      return;
    }

    const photo: DishPhoto = {
      imageData,
      capturedAt: new Date().toISOString(),
      dimensions: { width: 0, height: 0 },
    };

    const analysis = await analyzePerson(photo);
    res.json(analysis);
  } catch (err) {
    console.error('Person analysis failed:', err);
    res.status(500).json({
      error: "We couldn't analyze that photo. Please try again.",
    });
  }
});

const PORT = Number(process.env.PORT) || 3001;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

export { app };
