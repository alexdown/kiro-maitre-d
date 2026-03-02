# Design Document: Kiro Maitre D' - Dinner AI Showcase

## Overview

The Kiro Maitre D' - Dinner AI Showcase is a mobile-first single-page web application built with React and TypeScript. Guests at an exclusive CEO dinner in Vietnam scan a QR code to open the app, photograph dishes using the device camera, and receive AI-powered analysis including ingredient breakdowns, nutritional data, and health insights. An animated Kiro ghost avatar delivers a brief voice summary using text-to-speech.

The architecture follows a client-heavy approach: a React SPA handles camera capture, UI rendering, avatar animation, and TTS playback, while a lightweight backend API proxies requests to an AI vision model (Amazon Bedrock / Claude) for dish analysis. The dinner menu is pre-loaded as structured JSON and sent as context alongside each photo to improve recognition accuracy.

## Architecture

```mermaid
graph TB
    subgraph Client ["Client (React SPA)"]
        UI[UI Layer<br/>Dark Theme / Elegant]
        CAM[Camera Module<br/>MediaDevices API]
        AVATAR[AI Avatar<br/>Kiro Ghost + Animation]
        TTS[Voice Engine<br/>Web Speech API / Cloud TTS]
        DISPLAY[Results Display<br/>Dish Analysis Renderer]
    end

    subgraph Server ["Backend API"]
        API[API Gateway<br/>REST Endpoints]
        MENU[Menu Service<br/>Menu Database]
        ANALYZER[Dish Analyzer<br/>AI Vision Proxy]
    end

    subgraph External ["External Services"]
        BEDROCK[Amazon Bedrock<br/>Claude Vision Model]
    end

    UI --> CAM
    CAM -->|Dish Photo base64| API
    API --> ANALYZER
    ANALYZER -->|Photo + Menu Context| BEDROCK
    BEDROCK -->|Structured Analysis JSON| ANALYZER
    ANALYZER --> API
    API -->|Dish Analysis JSON| DISPLAY
    API -->|Menu JSON| UI
    DISPLAY --> AVATAR
    AVATAR --> TTS
    MENU --> ANALYZER
```

### Key Architectural Decisions

1. **Client-heavy SPA**: Minimizes server round-trips. Camera, avatar, and TTS all run client-side.
2. **Menu as context injection**: The pre-loaded menu is sent alongside each photo to the vision model as structured context, enabling accurate dish matching without fine-tuning.
3. **Amazon Bedrock with Claude**: Provides vision capabilities for dish recognition with structured JSON output. The menu context is included in the prompt to ground the model's response. AWS credentials and region are read exclusively from environment variables (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`, `AWS_REGION`) — nothing is hardcoded.
4. **Web Speech API as primary TTS**: Uses the browser's built-in speech synthesis for zero-latency voice. Falls back to displaying text if unavailable.
5. **No authentication**: The app is open-access by design — scan and go.

### REST API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/menu` | Returns the pre-loaded menu as a JSON array of `MenuItem` objects. Called by the client on startup so the UI can display menu data and the analyzer has context. |
| `POST` | `/api/analyze` | Accepts `{ imageData: string }` (base64 JPEG), passes it with menu context to Amazon Bedrock Claude Vision, and returns a `DishAnalysis` JSON object. |

The Express server starts on port 3001 (configurable via `PORT` env var). The Vite dev server proxies `/api` requests to `http://localhost:3001`.

If AWS credentials are missing, the server starts with a warning — `GET /api/menu` still works, but `POST /api/analyze` will fail until credentials are set.

## Components and Interfaces

### 1. Camera Module

Handles device camera access and photo capture using the `MediaDevices` API.

```typescript
interface CameraModule {
  requestAccess(): Promise<MediaStream>;
  startViewfinder(videoElement: HTMLVideoElement): void;
  capturePhoto(): Promise<DishPhoto>;
  stopCamera(): void;
}

interface DishPhoto {
  imageData: string;       // base64-encoded JPEG
  capturedAt: string;      // ISO 8601 timestamp
  dimensions: { width: number; height: number };
}
```

- Uses `navigator.mediaDevices.getUserMedia()` with constraints optimized for rear camera and indoor lighting
- Captures frames from the video stream onto an offscreen canvas
- Compresses to JPEG at quality suitable for analysis (target ~500KB)

### 2. Dish Analyzer (Backend)

Proxies dish photos to Amazon Bedrock Claude Vision with menu context.

```typescript
interface DishAnalyzerService {
  analyze(photo: DishPhoto, menu: MenuItem[]): Promise<DishAnalysis>;
}

interface DishAnalysis {
  dishName: string;
  matchedFromMenu: boolean;
  confidence: number;            // 0.0 - 1.0
  ingredients: Ingredient[];
  nutrition: NutritionInfo;
  healthInsights: string[];
  summary: string;               // Brief text for TTS
}

interface Ingredient {
  name: string;
  category: 'protein' | 'vegetable' | 'grain' | 'dairy' | 'spice' | 'sauce' | 'other';
  isAllergen: boolean;
}

interface NutritionInfo {
  calories: number;
  protein: number;       // grams
  carbs: number;         // grams
  fat: number;           // grams
  fiber: number;         // grams
  highlights: string[];  // e.g., "Rich in Omega-3", "High in Vitamin C"
}
```

- Constructs a prompt containing the menu items as context + the dish photo
- Requests structured JSON output from Claude
- Validates the response against the `DishAnalysis` schema before returning
- Uses AWS SDK with default credential chain (environment variables) — no hardcoded region or credentials

### 3. Menu Service

Manages the pre-loaded dinner menu data.

```typescript
interface MenuService {
  loadMenu(): Promise<MenuItem[]>;
  getMenuItem(dishName: string): MenuItem | undefined;
  validateMenuItem(item: MenuItem): ValidationResult;
}

interface MenuItem {
  id: string;
  dishName: string;
  description: string;
  ingredients: string[];
  cookingMethods: string[];
  nutrition: NutritionInfo;
  courseOrder: number;        // 1 = appetizer, 2 = main, etc.
  imageHint?: string;        // visual description to aid matching
}

interface ValidationResult {
  valid: boolean;
  errors: string[];
}
```

- Menu data stored as a JSON file bundled with the app or fetched from the API at startup
- Validates required fields on load
- Provides menu items to the Dish Analyzer as context for each analysis request

### 4. AI Avatar Component

Animated Kiro ghost character that presents voice summaries.

```typescript
interface AIAvatarProps {
  analysis: DishAnalysis | null;
  onPlaybackComplete: () => void;
}

interface AIAvatarState {
  phase: 'hidden' | 'entering' | 'speaking' | 'idle' | 'exiting';
  isPaused: boolean;
}
```

- CSS/SVG animation for the Kiro ghost character
- Entrance animation triggers when a new `DishAnalysis` arrives
- Idle animation loops during speech playback
- Tap-to-pause/resume interaction

### 5. Voice Engine

Text-to-speech using the Web Speech API.

```typescript
interface VoiceEngine {
  speak(text: string): Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
  isSupported(): boolean;
}
```

- Uses `SpeechSynthesis` API with a natural-sounding voice selection
- Selects English voice with preference for female, natural-sounding options
- Falls back to text display if speech synthesis is unavailable
- Summary text kept under ~50 words for a 15-20 second readout

### 6. Results Display Component

Renders the Dish Analysis in an elegant, scrollable layout.

```typescript
interface ResultsDisplayProps {
  analysis: DishAnalysis;
  isLoading: boolean;
}
```

- Dark theme with gold/warm accent colors
- Structured sections: dish name, ingredients grid, nutrition bars, health insights
- Smooth scroll with no content clipping
- Loading skeleton animation during analysis

## Data Models

### Dish Analysis JSON Schema

```json
{
  "dishName": "Phở Bò",
  "matchedFromMenu": true,
  "confidence": 0.95,
  "ingredients": [
    { "name": "Rice noodles", "category": "grain", "isAllergen": false },
    { "name": "Beef brisket", "category": "protein", "isAllergen": false },
    { "name": "Star anise", "category": "spice", "isAllergen": false },
    { "name": "Fish sauce", "category": "sauce", "isAllergen": true }
  ],
  "nutrition": {
    "calories": 420,
    "protein": 28,
    "carbs": 52,
    "fat": 9,
    "fiber": 2,
    "highlights": ["High in protein", "Low in fat", "Rich in B vitamins"]
  },
  "healthInsights": [
    "Bone broth provides collagen and minerals",
    "Fresh herbs add antioxidants with minimal calories",
    "Rice noodles are naturally gluten-free"
  ],
  "summary": "This is Phở Bò, a classic Vietnamese beef noodle soup. It's rich in protein from the slow-cooked brisket, light on fat, and the fresh herbs give you a nice antioxidant boost."
}
```

### Menu Item JSON Schema

```json
{
  "id": "dish-001",
  "dishName": "Phở Bò",
  "description": "Traditional Vietnamese beef pho with slow-cooked bone broth, rice noodles, and fresh herbs",
  "ingredients": ["rice noodles", "beef brisket", "bone broth", "star anise", "cinnamon", "fish sauce", "bean sprouts", "Thai basil", "lime"],
  "cookingMethods": ["slow-simmered broth", "blanched noodles", "thinly sliced raw beef cooked by broth"],
  "nutrition": {
    "calories": 420,
    "protein": 28,
    "carbs": 52,
    "fat": 9,
    "fiber": 2,
    "highlights": ["High in protein", "Low in fat"]
  },
  "courseOrder": 2,
  "imageHint": "Large bowl with clear brown broth, white rice noodles, sliced beef, and fresh green herbs on top"
}
```

### Application State

```typescript
interface AppState {
  phase: 'welcome' | 'camera' | 'analyzing' | 'results';
  menu: MenuItem[];
  menuLoaded: boolean;
  currentPhoto: DishPhoto | null;
  currentAnalysis: DishAnalysis | null;
  error: AppError | null;
}

interface AppError {
  code: 'CAMERA_DENIED' | 'ANALYSIS_FAILED' | 'NETWORK_ERROR' | 'MENU_LOAD_FAILED';
  message: string;
  retryable: boolean;
}
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Photo capture produces valid output

*For any* frame captured from the camera viewfinder, the resulting `DishPhoto` object shall contain a non-empty base64-encoded string, a valid ISO 8601 timestamp, and positive width and height dimensions.

**Validates: Requirements 2.3**

### Property 2: Dish analysis structural completeness

*For any* valid response from the AI vision model, the resulting `DishAnalysis` object shall contain a non-empty dish name, a boolean `matchedFromMenu` flag, a confidence score between 0.0 and 1.0, a non-empty ingredients array where each ingredient has a name and category, a `NutritionInfo` object with non-negative numeric values, a non-empty `healthInsights` array, and a non-empty summary string.

**Validates: Requirements 3.2**

### Property 3: Menu item validation correctness

*For any* `MenuItem` object, the validation function shall return `valid: true` if and only if the object contains a non-empty `dishName`, a non-empty `description`, a non-empty `ingredients` array, a non-empty `cookingMethods` array, and a valid `NutritionInfo` object. For any `MenuItem` missing one or more of these fields, validation shall return `valid: false` with errors identifying the missing fields.

**Validates: Requirements 4.1, 4.4**

### Property 4: Results display contains all analysis sections

*For any* valid `DishAnalysis` object, the rendered results display shall include the dish name text, all ingredient names from the ingredients array, all nutritional values from the nutrition object, and all health insight strings.

**Validates: Requirements 5.1**

### Property 5: Voice summary length constraint

*For any* valid `DishAnalysis` object, the `summary` field shall contain no more than 50 words, ensuring the voice readout stays within the 20-second limit at conversational speaking pace.

**Validates: Requirements 6.2**

### Property 6: Avatar tap toggles playback state

*For any* sequence of tap events on the AI_Avatar during voice playback, each tap shall toggle the playback state between paused and playing. After an even number of taps, playback shall be in the same state as before the first tap. After an odd number of taps, playback shall be in the opposite state.

**Validates: Requirements 6.5**

### Property 7: Dish analysis serialization round-trip

*For any* valid `DishAnalysis` object, serializing it to JSON and then deserializing the resulting JSON string shall produce a `DishAnalysis` object that is deeply equal to the original.

**Validates: Requirements 7.1, 7.2, 7.3**

## Error Handling

### Error Categories and Responses

| Error Scenario | Error Code | User-Facing Message | Recovery Action |
|---|---|---|---|
| Camera permission denied | `CAMERA_DENIED` | "Camera access is needed to analyze your dish. Please enable it in your browser settings." | Show step-by-step instructions for iOS Safari and Android Chrome |
| AI analysis fails | `ANALYSIS_FAILED` | "We couldn't analyze that photo. Let's try again." | Show retry button to re-capture and re-analyze |
| Network connectivity lost | `NETWORK_ERROR` | "Connection interrupted. Please check your Wi-Fi and try again." | Show retry button; auto-retry once after 3 seconds |
| Menu data fails to load | `MENU_LOAD_FAILED` | "Setting things up — please try again in a moment." | Auto-retry menu load up to 3 times with exponential backoff |
| TTS not supported | (graceful fallback) | No error shown — summary displayed as text | Display summary text below the AI Avatar |
| Low-confidence dish match | (graceful fallback) | "This dish isn't on tonight's menu, but here's what we found." | Show best-effort analysis with `matchedFromMenu: false` |

### Error Handling Principles

1. Errors are never shown as technical messages — all copy is friendly and conversational
2. Retryable errors always offer a clear retry action
3. Non-retryable errors provide guidance on how to resolve (e.g., camera permissions)
4. The app never crashes or shows a blank screen — every error state has a designed fallback UI
5. Network errors use a single auto-retry before showing the error to the user

## Testing Strategy

### Dual Testing Approach

Both unit tests and property-based tests are required for comprehensive coverage.

**Unit Tests** focus on:
- Specific examples: known menu items, specific DishAnalysis fixtures
- Edge cases: empty menu, camera denied, TTS unavailable, low-confidence matches
- Integration points: API request/response format, component rendering with specific data
- Error conditions: network failures, malformed AI responses, missing fields

**Property-Based Tests** focus on:
- Universal properties that hold for all valid inputs
- Structural invariants of data models
- Round-trip consistency of serialization
- State machine correctness (avatar playback toggling)

### Property-Based Testing Configuration

- **Library**: `fast-check` (TypeScript/JavaScript property-based testing library)
- **Minimum iterations**: 100 per property test
- **Tag format**: `Feature: dinner-ai-showcase, Property {number}: {property_text}`

### Test Plan

| Property | Test Type | What It Validates |
|---|---|---|
| Property 1: Photo capture output | Property test | Camera module produces valid DishPhoto objects |
| Property 2: Analysis completeness | Property test | DishAnalysis always has all required fields |
| Property 3: Menu validation | Property test | Validation correctly accepts/rejects MenuItems |
| Property 4: Display completeness | Property test | Rendered results contain all analysis data |
| Property 5: Summary length | Property test | Voice summary stays within word limit |
| Property 6: Tap toggle | Property test | Playback state toggles correctly on each tap |
| Property 7: Serialization round-trip | Property test | JSON serialize/deserialize preserves DishAnalysis |

### Unit Test Coverage

- Welcome screen renders call-to-action (Req 1.4)
- Camera permission request triggered on button tap (Req 2.1)
- Viewfinder displays when stream is available (Req 2.2)
- Camera denied shows permission instructions (Req 2.4)
- Camera constraints include rear camera and indoor lighting settings (Req 2.5)
- Analyzer sends menu context with photo (Req 3.1)
- Loading animation shown during analysis (Req 3.3)
- Low-confidence match returns best-effort analysis (Req 3.5)
- Menu loads successfully at startup (Req 4.2)
- Menu supports 20+ entries (Req 4.3)
- Nutrition values render as visual indicators (Req 5.4)
- Avatar enters when analysis arrives (Req 6.1)
- Avatar animates during speech (Req 6.4)
- TTS failure falls back to text display (Req 6.6)
- Network error shows retry option (Req 8.3)
