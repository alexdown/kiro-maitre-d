# Implementation Plan: Kiro Maitre D' - Dinner AI Showcase

## Overview

Build a mobile-first React + TypeScript SPA with a Node.js backend API. The client handles camera capture, UI rendering, avatar animation, and TTS. The backend proxies dish photos to Amazon Bedrock Claude Vision with pre-loaded menu context. Implementation proceeds from data models and validation, through backend API, to client-side components, wiring everything together at the end.

## Tasks

- [x] 1. Project setup and data models
  - [x] 1.1 Initialize React + TypeScript project with Vite, install dependencies (fast-check, react, etc.), set up project structure with `src/components/`, `src/services/`, `src/types/`, `src/api/`, and `server/`
    - _Requirements: 1.1, 1.3_
  - [x] 1.2 Define TypeScript interfaces and types: `DishPhoto`, `DishAnalysis`, `Ingredient`, `NutritionInfo`, `MenuItem`, `ValidationResult`, `AppState`, `AppError` in `src/types/`
    - _Requirements: 3.2, 4.1, 7.1_
  - [x] 1.3 Implement `validateMenuItem()` function in `src/services/menuService.ts` that checks all required fields (dishName, description, ingredients, cookingMethods, nutrition) and returns a `ValidationResult`
    - _Requirements: 4.1, 4.4_
  - [x] 1.4 Write property test for menu item validation (Property 3: Menu item validation correctness)
    - **Property 3: Menu item validation correctness**
    - Generate random MenuItem objects with and without required fields; assert validation passes iff all required fields are present
    - **Validates: Requirements 4.1, 4.4**
  - [x] 1.5 Implement `serializeDishAnalysis()` and `deserializeDishAnalysis()` functions in `src/services/analysisSerializer.ts`
    - _Requirements: 7.1, 7.2, 7.3_
  - [x] 1.6 Write property test for serialization round-trip (Property 7: Dish analysis serialization round-trip)
    - **Property 7: Dish analysis serialization round-trip**
    - Generate random valid DishAnalysis objects; assert `deserialize(serialize(obj))` deeply equals the original
    - **Validates: Requirements 7.1, 7.2, 7.3**

- [x] 2. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Menu service and backend API
  - [x] 3.1 Create sample menu data JSON file at `server/data/menu.json` with at least 5 example Vietnamese dishes following the MenuItem schema
    - _Requirements: 4.1, 4.2, 4.3_
  - [x] 3.2 Implement menu loading service in `server/services/menuService.ts` that reads and validates the menu JSON file on startup using `validateMenuItem()`
    - _Requirements: 4.2, 4.4_
  - [x] 3.3 Implement dish analyzer service in `server/services/dishAnalyzer.ts` that constructs a prompt with menu context + base64 photo, calls Amazon Bedrock Claude Vision API, and parses the structured JSON response into a `DishAnalysis`
    - _Requirements: 3.1, 3.2, 3.4, 3.5_
  - [x] 3.4 Create Express API server in `server/index.ts` with `GET /api/menu` endpoint that returns the loaded menu JSON and `POST /api/analyze` endpoint that accepts a base64 image, passes it to the dish analyzer with menu context, and returns the DishAnalysis JSON
    - _Requirements: 3.1, 3.2, 7.1_
  - [x] 3.5 Write property test for dish analysis structural completeness (Property 2: Dish analysis structural completeness)
    - **Property 2: Dish analysis structural completeness**
    - Generate random AI model response payloads; assert the parsed DishAnalysis always contains all required fields with correct types and value ranges
    - **Validates: Requirements 3.2**
  - [x] 3.6 Write property test for voice summary length constraint (Property 5: Voice summary length constraint)
    - **Property 5: Voice summary length constraint**
    - Generate random valid DishAnalysis objects; assert the summary field contains no more than 50 words
    - **Validates: Requirements 6.2**

- [x] 4. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Camera module
  - [x] 5.1 Implement `CameraModule` component in `src/components/CameraModule.tsx` with `requestAccess()` using `getUserMedia` with rear camera and indoor lighting constraints, live viewfinder display, and `capturePhoto()` that captures a frame to canvas and returns a `DishPhoto`
    - _Requirements: 2.1, 2.2, 2.3, 2.5_
  - [x] 5.2 Implement camera permission denied state in `CameraModule` that shows instructions for enabling camera access on iOS Safari and Android Chrome
    - _Requirements: 2.4_
  - [x] 5.3 Write property test for photo capture output (Property 1: Photo capture produces valid output)
    - **Property 1: Photo capture produces valid output**
    - Generate random canvas image data; assert the resulting DishPhoto has non-empty base64 string, valid ISO timestamp, and positive dimensions
    - **Validates: Requirements 2.3**

- [x] 6. AI Avatar and Voice Engine
  - [x] 6.1 Implement `VoiceEngine` service in `src/services/voiceEngine.ts` using the Web Speech API (`SpeechSynthesis`), with `speak()`, `pause()`, `resume()`, `stop()`, and `isSupported()` methods; select a natural-sounding English voice
    - _Requirements: 6.2, 6.3_
  - [x] 6.2 Implement `AIAvatar` component in `src/components/AIAvatar.tsx` with Kiro ghost SVG/CSS animation, state machine (hidden → entering → speaking → idle → exiting), tap-to-pause/resume interaction, and TTS fallback to text display
    - _Requirements: 6.1, 6.4, 6.5, 6.6_
  - [x] 6.3 Write property test for avatar tap toggle (Property 6: Avatar tap toggles playback state)
    - **Property 6: Avatar tap toggles playback state**
    - Generate random sequences of tap events; assert that after N taps, playback state equals initial state if N is even, opposite if N is odd
    - **Validates: Requirements 6.5**

- [x] 7. Results display and app shell
  - [x] 7.1 Implement `ResultsDisplay` component in `src/components/ResultsDisplay.tsx` with dark elegant theme, structured sections for dish name, ingredients grid, nutrition progress bars, and health insights; include loading skeleton animation
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_
  - [x] 7.2 Write property test for results display completeness (Property 4: Results display contains all analysis sections)
    - **Property 4: Results display contains all analysis sections**
    - Generate random valid DishAnalysis objects; render the component and assert the output contains dish name, all ingredient names, all nutrition values, and all health insight strings
    - **Validates: Requirements 5.1**
  - [x] 7.3 Implement `WelcomeScreen` component in `src/components/WelcomeScreen.tsx` with entrance animation and call-to-action button to start camera
    - _Requirements: 1.4_
  - [x] 7.4 Implement main `App` component in `src/App.tsx` wiring together the full flow: WelcomeScreen → CameraModule → analyzing loader → ResultsDisplay + AIAvatar; manage `AppState` transitions and error handling with retry logic
    - _Requirements: 1.1, 1.2, 3.3, 8.3_

- [x] 8. Styling and polish
  - [x] 8.1 Create global dark theme styles in `src/styles/` with elegant color palette (dark backgrounds, gold/warm accents), typography scale for mobile readability, and smooth transitions/animations
    - _Requirements: 5.2, 5.3, 5.5_
  - [x] 8.2 Add responsive layout and mobile viewport meta tags, ensure all components render correctly at common mobile screen sizes
    - _Requirements: 1.3, 5.5_

- [x] 9. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation
- Property tests validate universal correctness properties using fast-check
- Unit tests validate specific examples and edge cases
- The menu JSON file (task 3.1) should be replaced with the actual dinner menu when provided by the event organizer
