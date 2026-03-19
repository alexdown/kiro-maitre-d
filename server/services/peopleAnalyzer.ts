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
  PersonAnalysis,
  DishPhoto,
  HairstyleDetails,
} from '../../src/types/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const AGENT_PROMPT_PATH = process.env.AGENT_PROMPT_PEOPLE_PATH || resolve(
  __dirname,
  '..',
  '..',
  'config',
  'agent-prompt-people.json',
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
- Hairstyle knowledge: ${config.styleModifiers.hairstyleKnowledge.value}/10
- Fashion context: ${config.styleModifiers.fashionContext.value}/10`;
}

function validatePersonAnalysis(data: unknown): PersonAnalysis {
  if (!data || typeof data !== 'object') {
    throw new Error('AI response is not a valid object');
  }

  const d = data as Record<string, unknown>;

  const personDescription =
    typeof d.personDescription === 'string' && d.personDescription.trim() !== ''
      ? d.personDescription
      : 'Unknown Person';

  const hairstyleVerdict =
    typeof d.hairstyleVerdict === 'string' && d.hairstyleVerdict.trim() !== ''
      ? d.hairstyleVerdict
      : 'No verdict';

  let hairstyleRating = typeof d.hairstyleRating === 'number' ? d.hairstyleRating : 5;
  hairstyleRating = Math.max(0, Math.min(10, hairstyleRating));

  const rawDetails = (d.hairstyleDetails ?? {}) as Record<string, unknown>;
  const hairstyleDetails: HairstyleDetails = {
    style: typeof rawDetails.style === 'string' ? rawDetails.style : 'Unknown',
    color: typeof rawDetails.color === 'string' ? rawDetails.color : 'Unknown',
    length: typeof rawDetails.length === 'string' ? rawDetails.length : 'Unknown',
    texture: typeof rawDetails.texture === 'string' ? rawDetails.texture : 'Unknown',
    notableFeatures: Array.isArray(rawDetails.notableFeatures)
      ? rawDetails.notableFeatures.filter(
          (f: unknown): f is string => typeof f === 'string',
        )
      : [],
  };

  const styleCommentary = Array.isArray(d.styleCommentary)
    ? d.styleCommentary.filter(
        (c: unknown): c is string => typeof c === 'string',
      )
    : [];

  let summary = typeof d.summary === 'string' ? d.summary : '';
  // Enforce 50-word limit
  const words = summary.split(/\s+/).filter(Boolean);
  if (words.length > 50) {
    summary = words.slice(0, 50).join(' ');
  }

  return {
    personDescription,
    hairstyleVerdict,
    hairstyleRating,
    hairstyleDetails,
    styleCommentary,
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

export async function analyzePerson(
  photo: DishPhoto,
): Promise<PersonAnalysis> {
  const agentConfig = loadAgentPrompt();
  const systemPrompt = buildSystemPrompt(agentConfig);

  const userContent: ContentBlock[] = [
    {
      text: `Analyze this person's hairstyle in the photo. Provide an entertaining, insightful critique.

Respond with ONLY valid JSON matching this schema:
{
  "personDescription": "string (brief description of the person)",
  "hairstyleVerdict": "string (one-line witty verdict)",
  "hairstyleRating": number (0-10),
  "hairstyleDetails": {
    "style": "string (e.g., 'undercut', 'bob', 'pixie')",
    "color": "string (e.g., 'dark brown', 'platinum blonde')",
    "length": "string (e.g., 'short', 'medium', 'long')",
    "texture": "string (e.g., 'straight', 'wavy', 'curly')",
    "notableFeatures": ["string (e.g., 'highlights', 'fade', 'bangs')"]
  },
  "styleCommentary": ["string (2-4 witty observations about the style)"],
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

  return validatePersonAnalysis(parsed);
}

// Exported for testing
export { validatePersonAnalysis, buildSystemPrompt, loadAgentPrompt };
export type { AgentPromptConfig };
