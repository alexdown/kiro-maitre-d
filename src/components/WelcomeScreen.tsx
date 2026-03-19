import type { AnalysisMode } from '../types';
import { KiroLogo } from './KiroLogo';

export interface WelcomeScreenProps {
  onStartCamera: () => void;
  mode: AnalysisMode;
  onModeChange: (mode: AnalysisMode) => void;
}

const SUBTITLE_TEXT: Record<AnalysisMode, string> = {
  food: 'Snap a photo of your dish and let AI reveal its secrets',
  people: 'Take a photo of someone and let AI judge their hairstyle',
};

const CTA_TEXT: Record<AnalysisMode, string> = {
  food: 'Start Camera',
  people: 'Start Camera',
};

export function WelcomeScreen({ onStartCamera, mode, onModeChange }: WelcomeScreenProps) {
  return (
    <div style={styles.container} data-testid="welcome-screen">
      <div style={styles.content}>
        {/* Kiro ghost logo */}
        <div style={styles.ghostIcon} data-testid="welcome-animation" aria-hidden="true">
          <KiroLogo size={96} />
        </div>

        <h1 style={styles.title}>Kiro Maitre D'</h1>
        <p style={styles.subtitle} data-testid="welcome-subtitle">
          {SUBTITLE_TEXT[mode]}
        </p>

        {/* Mode Toggle */}
        <div style={styles.toggleContainer} data-testid="mode-toggle">
          <button
            style={{
              ...styles.toggleOption,
              ...(mode === 'food' ? styles.toggleOptionActive : {}),
            }}
            onClick={() => onModeChange('food')}
            data-testid="mode-toggle-food"
            type="button"
          >
            🍽️ Food Mode
          </button>
          <button
            style={{
              ...styles.toggleOption,
              ...(mode === 'people' ? styles.toggleOptionActive : {}),
            }}
            onClick={() => onModeChange('people')}
            data-testid="mode-toggle-people"
            type="button"
          >
            💇 People Mode
          </button>
        </div>

        <button
          style={styles.ctaButton}
          onClick={onStartCamera}
          data-testid="start-camera-button"
          type="button"
        >
          📸 {CTA_TEXT[mode]}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Styles                                                             */
/* ------------------------------------------------------------------ */

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    background: 'linear-gradient(160deg, #0d0d0d 0%, #1a1a2e 50%, #16213e 100%)',
    padding: '1.5rem',
    animation: 'welcomeFadeIn 0.8s ease-out',
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    maxWidth: '400px',
    animation: 'welcomeSlideUp 0.9s ease-out',
  },
  ghostIcon: {
    marginBottom: '1rem',
    animation: 'welcomeGhostBob 2.5s ease-in-out infinite',
  },
  title: {
    fontSize: '2.2rem',
    fontWeight: 700,
    color: '#f5f5f5',
    margin: '0 0 0.5rem',
    letterSpacing: '0.04em',
    background: 'linear-gradient(135deg, #f5f5f5, #d4a843)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  subtitle: {
    fontSize: '1rem',
    color: '#b0b0b0',
    margin: '0 0 2.5rem',
    lineHeight: 1.5,
  },
  toggleContainer: {
    display: 'flex',
    gap: '4px',
    marginBottom: '1.5rem',
    padding: '4px',
    background: 'rgba(255, 255, 255, 0.06)',
    borderRadius: '1.5rem',
    border: '1px solid rgba(200, 170, 100, 0.15)',
  },
  toggleOption: {
    padding: '0.5rem 1.2rem',
    fontSize: '0.85rem',
    fontWeight: 500,
    color: 'rgba(245, 240, 232, 0.6)',
    background: 'transparent',
    border: 'none',
    borderRadius: '1.2rem',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  toggleOptionActive: {
    color: '#0d0d0d',
    background: 'linear-gradient(135deg, #d4a843, #e8c36a)',
    fontWeight: 600,
  },
  ctaButton: {
    padding: '0.9rem 2.4rem',
    fontSize: '1.1rem',
    fontWeight: 600,
    color: '#0d0d0d',
    background: 'linear-gradient(135deg, #d4a843, #e8c36a)',
    border: 'none',
    borderRadius: '2rem',
    cursor: 'pointer',
    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
    boxShadow: '0 4px 20px rgba(212, 168, 67, 0.35)',
  },
};
