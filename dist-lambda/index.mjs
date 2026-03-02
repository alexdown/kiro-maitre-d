// server/services/menuService.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

// src/services/menuService.ts
function validateNutrition(nutrition) {
  const errors = [];
  if (nutrition === null || nutrition === void 0 || typeof nutrition !== "object") {
    errors.push("nutrition is required and must be an object");
    return errors;
  }
  const n = nutrition;
  const numericFields = ["calories", "protein", "carbs", "fat", "fiber"];
  for (const field of numericFields) {
    if (typeof n[field] !== "number" || n[field] < 0) {
      errors.push(`nutrition.${field} must be a non-negative number`);
    }
  }
  if (!Array.isArray(n.highlights)) {
    errors.push("nutrition.highlights must be an array");
  }
  return errors;
}
function validateMenuItem(item) {
  const errors = [];
  if (item === null || item === void 0 || typeof item !== "object") {
    return { valid: false, errors: ["item must be a non-null object"] };
  }
  const m = item;
  if (typeof m.dishName !== "string" || m.dishName.trim() === "") {
    errors.push("dishName is required and must be a non-empty string");
  }
  if (typeof m.description !== "string" || m.description.trim() === "") {
    errors.push("description is required and must be a non-empty string");
  }
  if (!Array.isArray(m.ingredients) || m.ingredients.length === 0) {
    errors.push("ingredients is required and must be a non-empty array");
  }
  if (!Array.isArray(m.cookingMethods) || m.cookingMethods.length === 0) {
    errors.push("cookingMethods is required and must be a non-empty array");
  }
  const nutritionErrors = validateNutrition(m.nutrition);
  errors.push(...nutritionErrors);
  return { valid: errors.length === 0, errors };
}

// server/services/menuService.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = dirname(__filename);
var DEFAULT_MENU_PATH = resolve(__dirname, "..", "data", "menu.json");
var cachedMenu = null;
function loadMenu(filePath = DEFAULT_MENU_PATH) {
  const raw = readFileSync(filePath, "utf-8");
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("Menu JSON must be an array of MenuItem objects");
  }
  const errors = [];
  const items = parsed.map((entry, index) => {
    const result = validateMenuItem(entry);
    if (!result.valid) {
      errors.push(`Menu item at index ${index}: ${result.errors.join(", ")}`);
    }
    return entry;
  });
  if (errors.length > 0) {
    throw new Error(
      `Menu validation failed:
${errors.join("\n")}`
    );
  }
  cachedMenu = items;
  return items;
}
function getMenu() {
  if (!cachedMenu) {
    throw new Error("Menu has not been loaded. Call loadMenu() first.");
  }
  return cachedMenu;
}

// server/services/dishAnalyzer.ts
import {
  BedrockRuntimeClient,
  ConverseCommand
} from "@aws-sdk/client-bedrock-runtime";
import { readFileSync as readFileSync2 } from "node:fs";
import { fileURLToPath as fileURLToPath2 } from "node:url";
import { dirname as dirname2, resolve as resolve2 } from "node:path";
var __filename2 = fileURLToPath2(import.meta.url);
var __dirname2 = dirname2(__filename2);
var AGENT_PROMPT_PATH = process.env.AGENT_PROMPT_PATH || resolve2(
  __dirname2,
  "..",
  "..",
  "config",
  "agent-prompt.json"
);
var MODEL_ID = "anthropic.claude-sonnet-4-20250514";
function loadAgentPrompt() {
  const raw = readFileSync2(AGENT_PROMPT_PATH, "utf-8");
  return JSON.parse(raw);
}
function buildSystemPrompt(config) {
  const guidelines = config.instructions.summaryGuidelines.map((g) => `- ${g}`).join("\n");
  return `${config.instructions.systemPrompt}

Summary guidelines:
${guidelines}

Style modifiers:
- Sarcasm: ${config.styleModifiers.sarcasm.value}/10
- Enthusiasm: ${config.styleModifiers.enthusiasm.value}/10
- Technical depth: ${config.styleModifiers.technicalDepth.value}/10
- Cultural context: ${config.styleModifiers.culturalContext.value}/10`;
}
function buildMenuContext(menu2) {
  const menuEntries = menu2.map(
    (item) => `- ${item.dishName}: ${item.description} (Ingredients: ${item.ingredients.join(", ")}; Cooking: ${item.cookingMethods.join(", ")}; Visual: ${item.imageHint ?? "N/A"})`
  ).join("\n");
  return `Tonight's dinner menu:
${menuEntries}`;
}
var VALID_CATEGORIES = /* @__PURE__ */ new Set([
  "protein",
  "vegetable",
  "grain",
  "dairy",
  "spice",
  "sauce",
  "other"
]);
function validateDishAnalysis(data) {
  if (!data || typeof data !== "object") {
    throw new Error("AI response is not a valid object");
  }
  const d = data;
  const dishName = typeof d.dishName === "string" && d.dishName.trim() !== "" ? d.dishName : "Unknown Dish";
  const matchedFromMenu = typeof d.matchedFromMenu === "boolean" ? d.matchedFromMenu : false;
  let confidence = typeof d.confidence === "number" ? d.confidence : 0;
  confidence = Math.max(0, Math.min(1, confidence));
  const ingredients = Array.isArray(d.ingredients) ? d.ingredients.map((ing) => {
    const i = ing ?? {};
    return {
      name: typeof i.name === "string" ? i.name : "Unknown",
      category: VALID_CATEGORIES.has(i.category) ? i.category : "other",
      isAllergen: typeof i.isAllergen === "boolean" ? i.isAllergen : false
    };
  }) : [];
  const rawNutrition = d.nutrition ?? {};
  const nutrition = {
    calories: Math.max(0, Number(rawNutrition.calories) || 0),
    protein: Math.max(0, Number(rawNutrition.protein) || 0),
    carbs: Math.max(0, Number(rawNutrition.carbs) || 0),
    fat: Math.max(0, Number(rawNutrition.fat) || 0),
    fiber: Math.max(0, Number(rawNutrition.fiber) || 0),
    highlights: Array.isArray(rawNutrition.highlights) ? rawNutrition.highlights.filter(
      (h) => typeof h === "string"
    ) : []
  };
  const healthInsights = Array.isArray(d.healthInsights) ? d.healthInsights.filter(
    (h) => typeof h === "string"
  ) : [];
  let summary = typeof d.summary === "string" ? d.summary : "";
  const words = summary.split(/\s+/).filter(Boolean);
  if (words.length > 50) {
    summary = words.slice(0, 50).join(" ");
  }
  return {
    dishName,
    matchedFromMenu,
    confidence,
    ingredients,
    nutrition,
    healthInsights,
    summary
  };
}
var bedrockClient = null;
function getBedrockClient() {
  if (!bedrockClient) {
    bedrockClient = new BedrockRuntimeClient({});
  }
  return bedrockClient;
}
async function analyzeDish(photo, menu2) {
  const agentConfig = loadAgentPrompt();
  const systemPrompt = buildSystemPrompt(agentConfig);
  const menuContext = buildMenuContext(menu2);
  const userContent = [
    {
      text: `${menuContext}

Analyze this dish photo. Match it against the menu above if possible. If you cannot confidently match it to a menu item, set matchedFromMenu to false and provide a best-effort general analysis.

Respond with ONLY valid JSON matching this schema:
{
  "dishName": "string",
  "matchedFromMenu": boolean,
  "confidence": number (0.0-1.0),
  "ingredients": [{ "name": "string", "category": "protein|vegetable|grain|dairy|spice|sauce|other", "isAllergen": boolean }],
  "nutrition": { "calories": number, "protein": number, "carbs": number, "fat": number, "fiber": number, "highlights": ["string"] },
  "healthInsights": ["string"],
  "summary": "string (under 50 words, for voice readout)"
}`
    },
    {
      image: {
        format: "jpeg",
        source: {
          bytes: Buffer.from(photo.imageData, "base64")
        }
      }
    }
  ];
  const messages = [
    {
      role: "user",
      content: userContent
    }
  ];
  const client = getBedrockClient();
  const command = new ConverseCommand({
    modelId: MODEL_ID,
    system: [{ text: systemPrompt }],
    messages,
    inferenceConfig: {
      maxTokens: 1024,
      temperature: 0.3
    }
  });
  const response = await client.send(command);
  const assistantContent = response.output?.message?.content;
  if (!assistantContent || assistantContent.length === 0) {
    throw new Error("Empty response from Bedrock");
  }
  const textBlock = assistantContent.find((block) => "text" in block);
  if (!textBlock || !("text" in textBlock) || !textBlock.text) {
    throw new Error("No text content in Bedrock response");
  }
  let parsed;
  try {
    const jsonMatch = textBlock.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON object found in response");
    }
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    throw new Error(
      `Failed to parse AI response as JSON: ${textBlock.text.slice(0, 200)}`
    );
  }
  return validateDishAnalysis(parsed);
}

// server/lambda.ts
import { resolve as resolve3 } from "node:path";
var LAMBDA_MENU_PATH = resolve3(process.env.LAMBDA_TASK_ROOT || ".", "data", "menu.json");
var menu = loadMenu(LAMBDA_MENU_PATH);
console.log(`Menu loaded: ${menu.length} dishes`);
async function handler(event) {
  const path = event.rawPath || "";
  const method = event.requestContext?.http?.method || "GET";
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
  if (method === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }
  if (path === "/api/menu" && method === "GET") {
    try {
      return { statusCode: 200, headers, body: JSON.stringify(getMenu()) };
    } catch (err) {
      console.error("Menu fetch failed:", err);
      return { statusCode: 500, headers, body: JSON.stringify({ error: "Menu not available" }) };
    }
  }
  if (path === "/api/analyze" && method === "POST") {
    try {
      const body = event.body ? event.isBase64Encoded ? Buffer.from(event.body, "base64").toString() : event.body : "{}";
      const { imageData } = JSON.parse(body);
      if (!imageData || typeof imageData !== "string") {
        return { statusCode: 400, headers, body: JSON.stringify({ error: "Missing or invalid imageData." }) };
      }
      const photo = {
        imageData,
        capturedAt: (/* @__PURE__ */ new Date()).toISOString(),
        dimensions: { width: 0, height: 0 }
      };
      const analysis = await analyzeDish(photo, getMenu());
      return { statusCode: 200, headers, body: JSON.stringify(analysis) };
    } catch (err) {
      console.error("Analysis failed:", err);
      return { statusCode: 500, headers, body: JSON.stringify({ error: "Couldn't analyze that photo. Please try again." }) };
    }
  }
  return { statusCode: 404, headers, body: JSON.stringify({ error: "Not found" }) };
}
export {
  handler
};
