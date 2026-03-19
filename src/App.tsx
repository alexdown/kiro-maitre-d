import { useState, useEffect, useCallback } from 'react';
import './App.css';
import type { AppState, DishPhoto, DishAnalysis, PersonAnalysis, AnalysisMode, MenuItem } from './types';
import { WelcomeScreen } from './components/WelcomeScreen';
import { CameraModule } from './components/CameraModule';
import { ResultsDisplay } from './components/ResultsDisplay';
import { AIAvatar } from './components/AIAvatar';

const INITIAL_STATE: AppState = {
  phase: 'welcome',
  analysisMode: 'food',
  menu: [],
  menuLoaded: false,
  currentPhoto: null,
  currentAnalysis: null,
  error: null,
};

const MENU_RETRY_MAX = 3;

const API_BASE = import.meta.env.VITE_API_URL || '';

async function fetchMenu(): Promise<MenuItem[]> {
  const res = await fetch(`${API_BASE}/api/menu`);
  if (!res.ok) throw new Error(`Menu fetch failed: ${res.status}`);
  return res.json();
}

async function analyzePhoto(photo: DishPhoto): Promise<DishAnalysis> {
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageData: photo.imageData }),
  });
  if (!res.ok) throw new Error(`Analysis failed: ${res.status}`);
  return res.json();
}

async function analyzePersonPhoto(photo: DishPhoto): Promise<PersonAnalysis> {
  const res = await fetch(`${API_BASE}/api/analyze-person`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageData: photo.imageData }),
  });
  if (!res.ok) throw new Error(`Analysis failed: ${res.status}`);
  return res.json();
}

function App() {
  const [state, setState] = useState<AppState>(INITIAL_STATE);

  // Load menu on startup with retry
  useEffect(() => {
    let cancelled = false;
    let attempt = 0;

    async function loadMenu() {
      while (attempt < MENU_RETRY_MAX) {
        try {
          const menu = await fetchMenu();
          if (!cancelled) {
            setState((s) => ({ ...s, menu, menuLoaded: true, error: null }));
          }
          return;
        } catch {
          attempt++;
          if (attempt < MENU_RETRY_MAX) {
            await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
          }
        }
      }
      if (!cancelled) {
        setState((s) => ({
          ...s,
          error: {
            code: 'MENU_LOAD_FAILED',
            message: 'Setting things up — please try again in a moment.',
            retryable: true,
          },
        }));
      }
    }

    loadMenu();
    return () => { cancelled = true; };
  }, []);

  const handleStartCamera = useCallback(() => {
    setState((s) => ({ ...s, phase: 'camera', error: null }));
  }, []);

  const handleModeChange = useCallback((mode: AnalysisMode) => {
    setState((s) => ({ ...s, analysisMode: mode }));
  }, []);

  const handlePhotoCapture = useCallback(async (photo: DishPhoto) => {
    setState((s) => ({ ...s, phase: 'analyzing', currentPhoto: photo, error: null }));

    const analyzeFn = state.analysisMode === 'people' ? analyzePersonPhoto : analyzePhoto;

    // Auto-retry once on network error, then show error
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const analysis = await analyzeFn(photo);
        setState((s) => ({ ...s, phase: 'results', currentAnalysis: analysis, error: null }));
        return;
      } catch {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
    }

    setState((s) => ({
      ...s,
      phase: 'camera',
      error: {
        code: 'NETWORK_ERROR',
        message: 'Connection interrupted. Please check your internet and try again.',
        retryable: true,
      },
    }));
  }, [state.analysisMode]);

  const handleCameraError = useCallback((message: string) => {
    setState((s) => ({
      ...s,
      error: {
        code: 'CAMERA_DENIED',
        message,
        retryable: false,
      },
    }));
  }, []);

  const handlePlaybackComplete = useCallback(() => {
    // Avatar finished speaking — no state change needed
  }, []);

  const handleRetry = useCallback(() => {
    const { error, currentPhoto } = state;
    if (!error) return;

    if (error.code === 'NETWORK_ERROR' && currentPhoto) {
      handlePhotoCapture(currentPhoto);
    } else if (error.code === 'ANALYSIS_FAILED') {
      setState((s) => ({ ...s, phase: 'camera', error: null }));
    } else if (error.code === 'MENU_LOAD_FAILED') {
      setState((s) => ({ ...s, error: null }));
      // Re-trigger menu load by remounting — simple approach
      window.location.reload();
    } else {
      setState((s) => ({ ...s, error: null }));
    }
  }, [state, handlePhotoCapture]);

  const handleAnalyzeAnother = useCallback(() => {
    setState((s) => ({
      ...s,
      phase: 'camera',
      currentPhoto: null,
      currentAnalysis: null,
      error: null,
    }));
  }, []);

  const analyzeAnotherText = state.analysisMode === 'people'
    ? '📸 Analyze Another Person'
    : '📸 Analyze Another Dish';

  return (
    <div className="app-container" data-testid="app-container">
      {/* Error overlay */}
      {state.error && (
        <div className="error-overlay" data-testid="error-overlay" role="alert">
          <p className="error-message">{state.error.message}</p>
          {state.error.retryable && (
            <button
              className="error-retry-button"
              onClick={handleRetry}
              data-testid="retry-button"
              type="button"
            >
              Try Again
            </button>
          )}
        </div>
      )}

      {/* Phase: Welcome */}
      {state.phase === 'welcome' && (
        <WelcomeScreen
          onStartCamera={handleStartCamera}
          mode={state.analysisMode}
          onModeChange={handleModeChange}
        />
      )}

      {/* Phase: Camera */}
      {state.phase === 'camera' && (
        <CameraModule onPhotoCapture={handlePhotoCapture} onError={handleCameraError} />
      )}

      {/* Phase: Analyzing */}
      {state.phase === 'analyzing' && (
        <div className="analyzing-container" data-testid="analyzing-loader">
          <ResultsDisplay analysis={null as unknown as DishAnalysis} isLoading={true} mode={state.analysisMode} />
        </div>
      )}

      {/* Phase: Results */}
      {state.phase === 'results' && state.currentAnalysis && (
        <div className="results-container">
          <AIAvatar
            analysis={state.currentAnalysis}
            onPlaybackComplete={handlePlaybackComplete}
          />
          <ResultsDisplay analysis={state.currentAnalysis} isLoading={false} mode={state.analysisMode} />
          <button
            className="analyze-another-button"
            onClick={handleAnalyzeAnother}
            data-testid="analyze-another-button"
            type="button"
          >
            {analyzeAnotherText}
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
