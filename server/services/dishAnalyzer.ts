import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ContentBlock,
  type Message,
} from '@aws-sdk/client-bedrock-runtime';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import type {
  DishAnalysis,
  DishPhoto,
  Ingredient,
  MenuItem,
  NutritionInfo,
} from '../../src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const AGENT_PROMPT_PATH = process.env.AGENT_PROMPT_PATH || resolve(
  __dirname,
  '..',
  '..',
  'config',
  'agent-prompt.json',
);

const MODEL_ID = 'us.anthropic.claude-sonnet-4-20250514-v1:0';

interface AgentPromptConfig {
  instructions: {
    systemPrompt: string;
    summaryGuidelines: string[];
  };
  styleModifiers: Record<string, { value: number; description: string }>;
}

function loadAgentPrompt(): AgentPromptConfig {
  const raw = readFileSync(AGENT_PROMPT_PATH, 'utf-8');
  return JSON.parse(raw) as AgentPromptConfig;
}

function buildSystemPrompt(config: AgentPromptConfig): string {
  const guidelines = config.instructions.summaryGuidelines
    .map((g) => `- ${g}`)
    .join('\n');

  return `${config.instructions.systemPrompt}

Summary guidelines:
${guidelines}

Style modifiers:
- Sarcasm: ${config.styleModifiers.sarcasm.value}/10
- Enthusiasm: ${config.styleModifiers.enthusiasm.value}/10
- Technical depth: ${config.styleModifiers.technicalDepth.value}/10
- Cultural context: ${config.styleModifiers.culturalContext.value}/10`;
}

function buildMenuContext(menu: MenuItem[]): string {
  const menuEntries = menu
    .map(
      (item) =>
        `- ${item.dishName}: ${item.description} (Ingredients: ${item.ingredients.join(', ')}; Cooking: ${item.cookingMethods.join(', ')}; Visual: ${item.imageHint ?? 'N/A'})`,
    )
    .join('\n');

  return `Tonight's dinner menu:\n${menuEntries}`;
}

const VALID_CATEGORIES = new Set<Ingredient['category']>([
  'protein',
  'vegetable',
  'grain',
  'dairy',
  'spice',
  'sauce',
  'other',
]);

function validateDishAnalysis(data: unknown): DishAnalysis {
  if (!data || typeof data !== 'object') {
    throw new Error('AI response is not a valid object');
  }

  const d = data as Record<string, unknown>;

  const dishName =
    typeof d.dishName === 'string' && d.dishName.trim() !== ''
      ? d.dishName
      : 'Unknown Dish';

  const matchedFromMenu =
    typeof d.matchedFromMenu === 'boolean' ? d.matchedFromMenu : false;

  let confidence = typeof d.confidence === 'number' ? d.confidence : 0;
  confidence = Math.max(0, Math.min(1, confidence));

  const ingredients = Array.isArray(d.ingredients)
    ? d.ingredients.map((ing: unknown) => {
        const i = (ing ?? {}) as Record<string, unknown>;
        return {
          name: typeof i.name === 'string' ? i.name : 'Unknown',
          category: VALID_CATEGORIES.has(i.category as Ingredient['category'])
            ? (i.category as Ingredient['category'])
            : 'other',
          isAllergen: typeof i.isAllergen === 'boolean' ? i.isAllergen : false,
        } satisfies Ingredient;
      })
    : [];

  const rawNutrition = (d.nutrition ?? {}) as Record<string, unknown>;
  const nutrition: NutritionInfo = {
    calories: Math.max(0, Number(rawNutrition.calories) || 0),
    protein: Math.max(0, Number(rawNutrition.protein) || 0),
    carbs: Math.max(0, Number(rawNutrition.carbs) || 0),
    fat: Math.max(0, Number(rawNutrition.fat) || 0),
    fiber: Math.max(0, Number(rawNutrition.fiber) || 0),
    highlights: Array.isArray(rawNutrition.highlights)
      ? rawNutrition.highlights.filter(
          (h: unknown): h is string => typeof h === 'string',
        )
      : [],
  };

  const healthInsights = Array.isArray(d.healthInsights)
    ? d.healthInsights.filter(
        (h: unknown): h is string => typeof h === 'string',
      )
    : [];

  let summary = typeof d.summary === 'string' ? d.summary : '';
  // Enforce 50-word limit
  const words = summary.split(/\s+/).filter(Boolean);
  if (words.length > 50) {
    summary = words.slice(0, 50).join(' ');
  }

  return {
    dishName,
    matchedFromMenu,
    confidence,
    ingredients,
    nutrition,
    healthInsights,
    summary,
  };
}

let bedrockClient: BedrockRuntimeClient | null = null;

function getBedrockClient(): BedrockRuntimeClient {
  if (!bedrockClient) {
    bedrockClient = new BedrockRuntimeClient({});
  }
  return bedrockClient;
}

export async function analyzeDish(
  photo: DishPhoto,
  menu: MenuItem[],
): Promise<DishAnalysis> {
  const agentConfig = loadAgentPrompt();
  const systemPrompt = buildSystemPrompt(agentConfig);
  const menuContext = buildMenuContext(menu);

  const userContent: ContentBlock[] = [
    {
      text: `${menuContext}

Analyze this dish photo. Match it against the menu above if possible. If you cannot confidently match it to a menu item, set matchedFromMenu to false but still provide a full analysis with the same personality, tone, and sarcasm level as you would for a menu item. Every dish deserves your signature commentary — menu or not.

Respond with ONLY valid JSON matching this schema:
{
  "dishName": "string",
  "matchedFromMenu": boolean,
  "confidence": number (0.0-1.0),
  "ingredients": [{ "name": "string", "category": "protein|vegetable|grain|dairy|spice|sauce|other", "isAllergen": boolean }],
  "nutrition": { "calories": number, "protein": number, "carbs": number, "fat": number, "fiber": number, "highlights": ["string"] },
  "healthInsights": ["string"],
  "summary": "string (under 50 words, for voice readout)"
}`,
    },
    {
      image: {
        format: 'jpeg',
        source: {
          bytes: Buffer.from(photo.imageData, 'base64'),
        },
      },
    },
  ];

  const messages: Message[] = [
    {
      role: 'user',
      content: userContent,
    },
  ];

  const client = getBedrockClient();
  const command = new ConverseCommand({
    modelId: MODEL_ID,
    system: [{ text: systemPrompt }],
    messages,
    inferenceConfig: {
      maxTokens: 1024,
      temperature: 0.3,
    },
  });

  const response = await client.send(command);

  const assistantContent = response.output?.message?.content;
  if (!assistantContent || assistantContent.length === 0) {
    throw new Error('Empty response from Bedrock');
  }

  const textBlock = assistantContent.find((block) => 'text' in block);
  if (!textBlock || !('text' in textBlock) || !textBlock.text) {
    throw new Error('No text content in Bedrock response');
  }

  let parsed: unknown;
  try {
    // Extract JSON from the response — handle cases where the model wraps it in markdown
    const jsonMatch = textBlock.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON object found in response');
    }
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error(
      `Failed to parse AI response as JSON: ${textBlock.text.slice(0, 200)}`,
    );
  }

  return validateDishAnalysis(parsed);
}

// Exported for testing
export { validateDishAnalysis, buildMenuContext, buildSystemPrompt, loadAgentPrompt };
export type { AgentPromptConfig };
