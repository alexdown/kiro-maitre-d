import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { loadMenu, getMenu } from './services/menuService.ts';
import { analyzeDish } from './services/dishAnalyzer.ts';
import { analyzePerson } from './services/peopleAnalyzer.ts';
import type { DishPhoto } from '../src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load menu at cold start — resolve path relative to this file
const menuPath = resolve(__dirname, '..', 'data', 'menu.json');
let menuLoaded = false;
try {
  loadMenu(menuPath);
  menuLoaded = true;
  console.log('Menu loaded successfully');
} catch (err) {
  console.error('Failed to load menu:', err);
}

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  };

  // Handle CORS preflight
  if (event.requestContext.http.method === 'OPTIONS') {
    return { statusCode: 200, headers: corsHeaders, body: '' };
  }

  const path = event.rawPath;
  const method = event.requestContext.http.method;

  // GET /api/menu
  if (method === 'GET' && path === '/api/menu') {
    try {
      if (!menuLoaded) {
        return { statusCode: 500, headers: corsHeaders, body: JSON.stringify({ error: 'Menu not available' }) };
      }
      return { statusCode: 200, headers: corsHeaders, body: JSON.stringify(getMenu()) };
    } catch (err) {
      console.error('Menu fetch failed:', err);
      return { statusCode: 500, headers: corsHeaders, body: JSON.stringify({ error: 'Menu not available' }) };
    }
  }

  // POST /api/analyze
  if (method === 'POST' && path === '/api/analyze') {
    try {
      const body = event.body ? JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body) : {};
      const { imageData } = body as { imageData?: string };

      if (!imageData || typeof imageData !== 'string') {
        return { statusCode: 400, headers: corsHeaders, body: JSON.stringify({ error: 'Missing or invalid imageData.' }) };
      }

      const photo: DishPhoto = {
        imageData,
        capturedAt: new Date().toISOString(),
        dimensions: { width: 0, height: 0 },
      };

      const analysis = await analyzeDish(photo, getMenu());
      return { statusCode: 200, headers: corsHeaders, body: JSON.stringify(analysis) };
    } catch (err) {
      console.error('Analysis failed:', err);
      return { statusCode: 500, headers: corsHeaders, body: JSON.stringify({ error: "Couldn't analyze that photo. Please try again." }) };
    }
  }

  // POST /api/analyze-person
  if (method === 'POST' && path === '/api/analyze-person') {
    try {
      const body = event.body ? JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body) : {};
      const { imageData } = body as { imageData?: string };

      if (!imageData || typeof imageData !== 'string') {
        return { statusCode: 400, headers: corsHeaders, body: JSON.stringify({ error: 'Missing or invalid imageData.' }) };
      }

      const photo: DishPhoto = {
        imageData,
        capturedAt: new Date().toISOString(),
        dimensions: { width: 0, height: 0 },
      };

      const analysis = await analyzePerson(photo);
      return { statusCode: 200, headers: corsHeaders, body: JSON.stringify(analysis) };
    } catch (err) {
      console.error('Person analysis failed:', err);
      return { statusCode: 500, headers: corsHeaders, body: JSON.stringify({ error: "Couldn't analyze that photo. Please try again." }) };
    }
  }

  return { statusCode: 404, headers: corsHeaders, body: JSON.stringify({ error: 'Not found' }) };
}
