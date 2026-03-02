import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ContentBlock,
  type Message,
} from '@aws-sdk/client-bedrock-runtime';

// --- Types ---
interface Ingredient {
  name: string;
  category: 'protein' | 'vegetable' | 'grain' | 'dairy' | 'spice' | 'sauce' | 'other';
  isAllergen: boolean;
}
interface NutritionInfo {
  calories: number; protein: number; carbs: number; fat: number; fiber: number; highlights: string[];
}
interface MenuItem {
  id: string; dishName: string; description: string; ingredients: string[];
  cookingMethods: string[]; nutrition: NutritionInfo; courseOrder: number; imageHint?: string;
}
interface DishAnalysis {
  dishName: string; matchedFromMenu: boolean; confidence: number;
  ingredients: Ingredient[]; nutrition: NutritionInfo; healthInsights: string[]; summary: string;
}
interface DishPhoto { imageData: string; capturedAt: string; dimensions: { width: number; height: number }; }
interface AgentPromptConfig {
  instructions: { systemPrompt: string; summaryGuidelines: string[] };
  styleModifiers: Record<string, { value: number; description: string }>;
}

// --- Data loading ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function loadMenu(): MenuItem[] {
  const raw = readFileSync(resolve(__dirname, 'data', 'menu.json'), 'utf-8');
  return JSON.parse(raw) as MenuItem[];
}

function loadAgentPrompt(): AgentPromptConfig {
  const raw = readFileSync(resolve(__dirname, 'data', 'agent-prompt.json'), 'utf-8');
  return JSON.parse(raw) as AgentPromptConfig;
}

const menu = loadMenu();
const agentConfig = loadAgentPrompt();

// --- Bedrock ---
const VALID_CATEGORIES = new Set(['protein','vegetable','grain','dairy','spice','sauce','other']);
const MODEL_ID = 'anthropic.claude-sonnet-4-20250514';
const client = new BedrockRuntimeClient({});

function buildSystemPrompt(config: AgentPromptConfig): string {
  const guidelines = config.instructions.summaryGuidelines.map(g => `- ${g}`).join('\n');
  return `${config.instructions.systemPrompt}\n\nSummary guidelines:\n${guidelines}\n\nStyle modifiers:\n- Sarcasm: ${config.styleModifiers.sarcasm.value}/10\n- Enthusiasm: ${config.styleModifiers.enthusiasm.value}/10\n- Technical depth: ${config.styleModifiers.technicalDepth.value}/10\n- Cultural context: ${config.styleModifiers.culturalContext.value}/10`;
}

function buildMenuContext(m: MenuItem[]): string {
  return 'Tonight\'s dinner menu:\n' + m.map(item =>
    `- ${item.dishName}: ${item.description} (Ingredients: ${item.ingredients.join(', ')}; Cooking: ${item.cookingMethods.join(', ')}; Visual: ${item.imageHint ?? 'N/A'})`
  ).join('\n');
}

function validateDishAnalysis(data: unknown): DishAnalysis {
  const d = (data ?? {}) as Record<string, unknown>;
  const dishName = typeof d.dishName === 'string' && d.dishName.trim() !== '' ? d.dishName : 'Unknown Dish';
  const matchedFromMenu = typeof d.matchedFromMenu === 'boolean' ? d.matchedFromMenu : false;
  let confidence = typeof d.confidence === 'number' ? d.confidence : 0;
  confidence = Math.max(0, Math.min(1, confidence));
  const ingredients = Array.isArray(d.ingredients) ? d.ingredients.map((ing: unknown) => {
    const i = (ing ?? {}) as Record<string, unknown>;
    return {
      name: typeof i.name === 'string' ? i.name : 'Unknown',
      category: VALID_CATEGORIES.has(i.category as string) ? (i.category as Ingredient['category']) : 'other',
      isAllergen: typeof i.isAllergen === 'boolean' ? i.isAllergen : false,
    };
  }) : [];
  const rawN = (d.nutrition ?? {}) as Record<string, unknown>;
  const nutrition: NutritionInfo = {
    calories: Math.max(0, Number(rawN.calories) || 0), protein: Math.max(0, Number(rawN.protein) || 0),
    carbs: Math.max(0, Number(rawN.carbs) || 0), fat: Math.max(0, Number(rawN.fat) || 0),
    fiber: Math.max(0, Number(rawN.fiber) || 0),
    highlights: Array.isArray(rawN.highlights) ? rawN.highlights.filter((h: unknown): h is string => typeof h === 'string') : [],
  };
  const healthInsights = Array.isArray(d.healthInsights) ? d.healthInsights.filter((h: unknown): h is string => typeof h === 'string') : [];
  let summary = typeof d.summary === 'string' ? d.summary : '';
  const words = summary.split(/\s+/).filter(Boolean);
  if (words.length > 50) summary = words.slice(0, 50).join(' ');
  return { dishName, matchedFromMenu, confidence, ingredients, nutrition, healthInsights, summary };
}

async function analyzeDish(photo: DishPhoto): Promise<DishAnalysis> {
  const systemPrompt = buildSystemPrompt(agentConfig);
  const menuContext = buildMenuContext(menu);
  const userContent: ContentBlock[] = [
    { text: `${menuContext}\n\nAnalyze this dish photo. Match it against the menu above if possible. If you cannot confidently match it to a menu item, set matchedFromMenu to false and provide a best-effort general analysis.\n\nRespond with ONLY valid JSON matching this schema:\n{"dishName":"string","matchedFromMenu":boolean,"confidence":number,"ingredients":[{"name":"string","category":"protein|vegetable|grain|dairy|spice|sauce|other","isAllergen":boolean}],"nutrition":{"calories":number,"protein":number,"carbs":number,"fat":number,"fiber":number,"highlights":["string"]},"healthInsights":["string"],"summary":"string (under 50 words)"}` },
    { image: { format: 'jpeg', source: { bytes: Buffer.from(photo.imageData, 'base64') } } },
  ];
  const messages: Message[] = [{ role: 'user', content: userContent }];
  const response = await client.send(new ConverseCommand({
    modelId: MODEL_ID, system: [{ text: systemPrompt }], messages, inferenceConfig: { maxTokens: 1024, temperature: 0.3 },
  }));
  const textBlock = response.output?.message?.content?.find(b => 'text' in b);
  if (!textBlock || !('text' in textBlock) || !textBlock.text) throw new Error('No text in Bedrock response');
  const jsonMatch = textBlock.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON in response');
  return validateDishAnalysis(JSON.parse(jsonMatch[0]));
}

// --- Lambda Handler ---
const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function respond(statusCode: number, body: unknown): APIGatewayProxyResult {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}

export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const method = event.httpMethod;
  const path = event.path;

  // CORS preflight
  if (method === 'OPTIONS') return respond(200, {});

  // GET /api/menu
  if (method === 'GET' && path === '/api/menu') {
    return respond(200, menu);
  }

  // POST /api/analyze
  if (method === 'POST' && path === '/api/analyze') {
    try {
      const body = JSON.parse(event.body || '{}');
      const { imageData } = body as { imageData?: string };
      if (!imageData || typeof imageData !== 'string') {
        return respond(400, { error: 'Missing or invalid imageData' });
      }
      const photo: DishPhoto = { imageData, capturedAt: new Date().toISOString(), dimensions: { width: 0, height: 0 } };
      const analysis = await analyzeDish(photo);
      return respond(200, analysis);
    } catch (err) {
      console.error('Analysis failed:', err);
      return respond(500, { error: "We couldn't analyze that photo. Please try again." });
    }
  }

  return respond(404, { error: 'Not found' });
}
