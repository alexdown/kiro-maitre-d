import { useRef, useState, useCallback, useEffect } from 'react';
import type { AnalysisResult } from '../types';
import { createVoiceEngine, type VoiceEngine } from '../services/voiceEngine';
import { togglePause } from './aiAvatarUtils';
import type { AIAvatarState } from './aiAvatarUtils';
import { KiroLogo } from './KiroLogo';

export interface AIAvatarProps {
  analysis: AnalysisResult | null;
  onPlaybackComplete: () => void;
}

const ENTER_DURATION_MS = 600;
const EXIT_DURATION_MS = 400;

/**
 * Kiro ghost from official brand SVG.
 */
function KiroGhostImage({ speaking }: { speaking: boolean }) {
  return <KiroLogo size={100} speaking={speaking} />;
}

export function AIAvatar({ analysis, onPlaybackComplete }: AIAvatarProps) {
  const [state, setState] = useState<AIAvatarState>({ phase: 'hidden', isPaused: false });
  const [ttsSupported, setTtsSupported] = useState(true);
  const [activeAnalysis, setActiveAnalysis] = useState<AnalysisResult | null>(null);
  const voiceRef = useRef<VoiceEngine | null>(null);
  const enterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Lazily create voice engine
  const getVoice = useCallback((): VoiceEngine => {
    if (!voiceRef.current) {
      voiceRef.current = createVoiceEngine();
      setTtsSupported(voiceRef.current.isSupported());
    }
    return voiceRef.current;
  }, []);

  // Cleanup timers and speech on unmount
  useEffect(() => {
    return () => {
      if (enterTimerRef.current) clearTimeout(enterTimerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      if (voiceRef.current) voiceRef.current.stop();
    };
  }, []);

  // Detect new analysis during render — derive entering state without effect
  if (analysis !== null && analysis !== activeAnalysis) {
    setActiveAnalysis(analysis);
    setState({ phase: 'entering', isPaused: false });
  }

  // Side-effect: run entrance timer + speech when entering
  useEffect(() => {
    if (state.phase !== 'entering' || !activeAnalysis) return;

    const voice = getVoice();
    voice.stop();

    // Clear any pending timers
    if (enterTimerRef.current) clearTimeout(enterTimerRef.current);
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);

    enterTimerRef.current = setTimeout(() => {
      if (voice.isSupported()) {
        setState((prev) => ({ ...prev, phase: 'idle' }));
        voice
          .speak(activeAnalysis.summary)
          .then(() => {
            setState((prev) => ({ ...prev, phase: 'exiting' }));
            exitTimerRef.current = setTimeout(() => {
              setState({ phase: 'hidden', isPaused: false });
              onPlaybackComplete();
            }, EXIT_DURATION_MS);
          })
          .catch(() => {
            setState((prev) => ({ ...prev, phase: 'exiting' }));
            exitTimerRef.current = setTimeout(() => {
              setState({ phase: 'hidden', isPaused: false });
              onPlaybackComplete();
            }, EXIT_DURATION_MS);
          });
      } else {
        // TTS not supported — show text fallback
        setState((prev) => ({ ...prev, phase: 'speaking' }));
      }
    }, ENTER_DURATION_MS);

    return () => {
      if (enterTimerRef.current) clearTimeout(enterTimerRef.current);
    };
  }, [state.phase, activeAnalysis, getVoice, onPlaybackComplete]);

  // Tap handler — toggle pause/resume
  const handleTap = useCallback(() => {
    setState((prev) => {
      const next = togglePause(prev);
      if (next.isPaused !== prev.isPaused) {
        const voice = getVoice();
        if (next.isPaused) {
          voice.pause();
        } else {
          voice.resume();
        }
      }
      return next;
    });
  }, [getVoice]);

  if (state.phase === 'hidden') return null;

  const isSpeakingOrIdle = state.phase === 'speaking' || state.phase === 'idle';
  const showFallbackText = isSpeakingOrIdle && !ttsSupported;

  return (
    <div
      data-testid="ai-avatar"
      style={{
        ...styles.wrapper,
        ...(state.phase === 'entering' ? styles.entering : {}),
        ...(state.phase === 'exiting' ? styles.exiting : {}),
      }}
    >
      <button
        type="button"
        onClick={handleTap}
        style={styles.ghostButton}
        aria-label={
          state.isPaused ? 'Resume voice summary' : 'Pause voice summary'
        }
        data-testid="avatar-tap-target"
      >
        <div
          style={{
            ...styles.ghostContainer,
            ...(isSpeakingOrIdle && !state.isPaused ? styles.ghostBob : {}),
          }}
        >
          <KiroGhostImage speaking={isSpeakingOrIdle && !state.isPaused} />
        </div>

        {state.isPaused && (
          <span style={styles.pausedBadge} data-testid="paused-badge">
            Paused
          </span>
        )}
      </button>

      {/* Always show the voice summary text */}
      {isSpeakingOrIdle && analysis && (
        <p style={styles.summaryText} data-testid="summary-text">
          {analysis.summary}
        </p>
      )}

      {showFallbackText && analysis && !isSpeakingOrIdle && (
        <p style={styles.fallbackText} data-testid="fallback-text">
          {analysis.summary}
        </p>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 12,
    padding: '16px 0',
    transition: 'opacity 0.4s ease, transform 0.4s ease',
    opacity: 1,
    transform: 'translateY(0)',
  },
  entering: {
    animation: 'avatarEnter 0.6s ease-out forwards',
  },
  exiting: {
    animation: 'avatarExit 0.4s ease-in forwards',
  },
  ghostButton: {
    background: 'none',
    border: 'none',
    padding: 8,
    cursor: 'pointer',
    position: 'relative' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    WebkitTapHighlightColor: 'transparent',
  },
  ghostContainer: {
    transition: 'transform 0.3s ease',
  },
  ghostBob: {
    animation: 'ghostBob 2s ease-in-out infinite',
  },
  pausedBadge: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: 600,
    color: 'rgba(200, 170, 100, 0.9)',
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
  },
  fallbackText: {
    maxWidth: 320,
    margin: '0 auto',
    padding: '0 16px',
    fontSize: 14,
    lineHeight: 1.6,
    color: 'rgba(245, 240, 232, 0.85)',
    textAlign: 'center' as const,
  },
  summaryText: {
    maxWidth: 340,
    margin: '0 auto',
    padding: '0 16px',
    fontSize: 15,
    fontStyle: 'italic' as const,
    lineHeight: 1.6,
    color: 'rgba(245, 240, 232, 0.8)',
    textAlign: 'center' as const,
  },
};
