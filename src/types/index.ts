export interface DishPhoto {
  imageData: string; // base64-encoded JPEG
  capturedAt: string; // ISO 8601 timestamp
  dimensions: { width: number; height: number };
}

export interface Ingredient {
  name: string;
  category:
    | 'protein'
    | 'vegetable'
    | 'grain'
    | 'dairy'
    | 'spice'
    | 'sauce'
    | 'other';
  isAllergen: boolean;
}

export interface NutritionInfo {
  calories: number;
  protein: number; // grams
  carbs: number; // grams
  fat: number; // grams
  fiber: number; // grams
  highlights: string[]; // e.g., "Rich in Omega-3", "High in Vitamin C"
}

export interface DishAnalysis {
  dishName: string;
  matchedFromMenu: boolean;
  confidence: number; // 0.0 - 1.0
  ingredients: Ingredient[];
  nutrition: NutritionInfo;
  healthInsights: string[];
  summary: string; // Brief text for TTS (under 50 words)
}

export interface MenuItem {
  id: string;
  dishName: string;
  description: string;
  ingredients: string[];
  cookingMethods: string[];
  nutrition: NutritionInfo;
  courseOrder: number; // 1 = appetizer, 2 = main, etc.
  imageHint?: string; // visual description to aid matching
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface AppState {
  phase: 'welcome' | 'camera' | 'analyzing' | 'results';
  menu: MenuItem[];
  menuLoaded: boolean;
  currentPhoto: DishPhoto | null;
  currentAnalysis: DishAnalysis | null;
  error: AppError | null;
}

export interface AppError {
  code:
    | 'CAMERA_DENIED'
    | 'ANALYSIS_FAILED'
    | 'NETWORK_ERROR'
    | 'MENU_LOAD_FAILED';
  message: string;
  retryable: boolean;
}
