import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { AIAvatar } from './AIAvatar';
import { nextPhase, togglePause } from './aiAvatarUtils';
import type { AIAvatarState } from './aiAvatarUtils';
import type { DishAnalysis } from '../types';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeAnalysis(overrides: Partial<DishAnalysis> = {}): DishAnalysis {
  return {
    dishName: 'Phở Bò',
    matchedFromMenu: true,
    confidence: 0.95,
    ingredients: [
      { name: 'Rice noodles', category: 'grain', isAllergen: false },
      { name: 'Beef brisket', category: 'protein', isAllergen: false },
    ],
    nutrition: {
      calories: 420,
      protein: 28,
      carbs: 52,
      fat: 9,
      fiber: 2,
      highlights: ['High in protein'],
    },
    healthInsights: ['Bone broth provides collagen'],
    summary: 'A classic Vietnamese beef noodle soup.',
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Mock SpeechSynthesis
// ---------------------------------------------------------------------------

let lastUtterance: SpeechSynthesisUtterance | null = null;

function setupSpeechSynthesisMock(supported = true) {
  if (!supported) {
    Object.defineProperty(window, 'speechSynthesis', {
      value: undefined,
      writable: true,
      configurable: true,
    });
    return;
  }

  const mockSynth = {
    speaking: false,
    paused: false,
    getVoices: () => [
      { name: 'Google US English', lang: 'en-US', default: true } as SpeechSynthesisVoice,
    ],
    speak: vi.fn((utterance: SpeechSynthesisUtterance) => {
      lastUtterance = utterance;
      mockSynth.speaking = true;
    }),
    cancel: vi.fn(() => {
      mockSynth.speaking = false;
      mockSynth.paused = false;
    }),
    pause: vi.fn(() => {
      mockSynth.paused = true;
    }),
    resume: vi.fn(() => {
      mockSynth.paused = false;
    }),
  };

  Object.defineProperty(window, 'speechSynthesis', {
    value: mockSynth,
    writable: true,
    configurable: true,
  });

  return mockSynth;
}

function simulateSpeechEnd() {
  if (lastUtterance && lastUtterance.onend) {
    lastUtterance.onend(new Event('end') as SpeechSynthesisEvent);
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  lastUtterance = null;

  // Mock SpeechSynthesisUtterance if not available in jsdom
  if (typeof globalThis.SpeechSynthesisUtterance === 'undefined') {
    globalThis.SpeechSynthesisUtterance = class MockUtterance {
      text = '';
      voice: SpeechSynthesisVoice | null = null;
      rate = 1;
      pitch = 1;
      volume = 1;
      onend: ((ev: SpeechSynthesisEvent) => void) | null = null;
      onerror: ((ev: SpeechSynthesisErrorEvent) => void) | null = null;
      constructor(text?: string) {
        if (text) this.text = text;
      }
    } as unknown as typeof SpeechSynthesisUtterance;
  }
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// Pure function tests (nextPhase, togglePause)
// ---------------------------------------------------------------------------

describe('nextPhase', () => {
  it('transitions from hidden to entering on analysis_arrived', () => {
    expect(nextPhase('hidden', 'analysis_arrived')).toBe('entering');
  });

  it('stays in current phase if analysis_arrived when not hidden', () => {
    expect(nextPhase('speaking', 'analysis_arrived')).toBe('speaking');
  });

  it('transitions from entering to speaking on enter_done', () => {
    expect(nextPhase('entering', 'enter_done')).toBe('speaking');
  });

  it('transitions from speaking to idle on speech_started', () => {
    expect(nextPhase('speaking', 'speech_started')).toBe('idle');
  });

  it('transitions to exiting on speech_ended from any phase', () => {
    expect(nextPhase('idle', 'speech_ended')).toBe('exiting');
    expect(nextPhase('speaking', 'speech_ended')).toBe('exiting');
  });

  it('transitions to hidden on exit_done', () => {
    expect(nextPhase('exiting', 'exit_done')).toBe('hidden');
  });
});

describe('togglePause', () => {
  it('toggles isPaused when in speaking phase', () => {
    const state: AIAvatarState = { phase: 'speaking', isPaused: false };
    expect(togglePause(state)).toEqual({ phase: 'speaking', isPaused: true });
  });

  it('toggles isPaused when in idle phase', () => {
    const state: AIAvatarState = { phase: 'idle', isPaused: false };
    expect(togglePause(state)).toEqual({ phase: 'idle', isPaused: true });
  });

  it('unpauses when already paused', () => {
    const state: AIAvatarState = { phase: 'idle', isPaused: true };
    expect(togglePause(state)).toEqual({ phase: 'idle', isPaused: false });
  });

  it('does not toggle in hidden phase', () => {
    const state: AIAvatarState = { phase: 'hidden', isPaused: false };
    expect(togglePause(state)).toBe(state);
  });

  it('does not toggle in entering phase', () => {
    const state: AIAvatarState = { phase: 'entering', isPaused: false };
    expect(togglePause(state)).toBe(state);
  });

  it('does not toggle in exiting phase', () => {
    const state: AIAvatarState = { phase: 'exiting', isPaused: false };
    expect(togglePause(state)).toBe(state);
  });
});

// ---------------------------------------------------------------------------
// Component tests
// ---------------------------------------------------------------------------

describe('AIAvatar component', () => {
  it('renders nothing when analysis is null', () => {
    setupSpeechSynthesisMock();
    const { container } = render(
      <AIAvatar analysis={null} onPlaybackComplete={vi.fn()} />,
    );
    expect(container.innerHTML).toBe('');
  });

  it('appears with entrance animation when analysis arrives (Req 6.1)', () => {
    setupSpeechSynthesisMock();
    const analysis = makeAnalysis();

    render(<AIAvatar analysis={analysis} onPlaybackComplete={vi.fn()} />);

    const avatar = screen.getByTestId('ai-avatar');
    expect(avatar).toBeInTheDocument();
  });

  it('transitions to idle phase after entrance timer and starts speech (Req 6.4)', async () => {
    const mockSynth = setupSpeechSynthesisMock();
    const analysis = makeAnalysis();

    render(<AIAvatar analysis={analysis} onPlaybackComplete={vi.fn()} />);

    // Advance past entrance animation
    act(() => {
      vi.advanceTimersByTime(600);
    });

    // Speech should have been called
    expect(mockSynth!.speak).toHaveBeenCalledTimes(1);
  });

  it('calls onPlaybackComplete after speech ends and exit animation (Req 6.1)', async () => {
    setupSpeechSynthesisMock();
    const onComplete = vi.fn();
    const analysis = makeAnalysis();

    render(
      <AIAvatar analysis={analysis} onPlaybackComplete={onComplete} />,
    );

    // Advance past entrance
    act(() => {
      vi.advanceTimersByTime(600);
    });

    // Simulate speech ending — the promise resolves as a microtask
    await act(async () => {
      simulateSpeechEnd();
    });

    // Advance past exit animation
    act(() => {
      vi.advanceTimersByTime(400);
    });

    expect(onComplete).toHaveBeenCalled();
  });

  it('pauses speech on tap and shows paused badge (Req 6.5)', async () => {
    const mockSynth = setupSpeechSynthesisMock();
    const analysis = makeAnalysis();

    render(<AIAvatar analysis={analysis} onPlaybackComplete={vi.fn()} />);

    // Advance past entrance to idle/speaking
    act(() => {
      vi.advanceTimersByTime(600);
    });

    // Tap the avatar
    const tapTarget = screen.getByTestId('avatar-tap-target');
    fireEvent.click(tapTarget);

    expect(mockSynth!.pause).toHaveBeenCalled();
    expect(screen.getByTestId('paused-badge')).toBeInTheDocument();
    expect(screen.getByLabelText('Resume voice summary')).toBeInTheDocument();
  });

  it('resumes speech on second tap (Req 6.5)', async () => {
    const mockSynth = setupSpeechSynthesisMock();
    const analysis = makeAnalysis();

    render(<AIAvatar analysis={analysis} onPlaybackComplete={vi.fn()} />);

    act(() => {
      vi.advanceTimersByTime(600);
    });

    const tapTarget = screen.getByTestId('avatar-tap-target');

    // First tap — pause
    fireEvent.click(tapTarget);
    expect(mockSynth!.pause).toHaveBeenCalled();

    // Second tap — resume
    fireEvent.click(tapTarget);
    expect(mockSynth!.resume).toHaveBeenCalled();
    expect(screen.queryByTestId('paused-badge')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Pause voice summary')).toBeInTheDocument();
  });

  it('shows fallback text when TTS is not supported (Req 6.6)', () => {
    setupSpeechSynthesisMock(false);
    const analysis = makeAnalysis({ summary: 'Fallback summary text here.' });

    render(<AIAvatar analysis={analysis} onPlaybackComplete={vi.fn()} />);

    // Advance past entrance
    act(() => {
      vi.advanceTimersByTime(600);
    });

    const fallback = screen.getByTestId('fallback-text');
    expect(fallback).toBeInTheDocument();
    expect(fallback.textContent).toBe('Fallback summary text here.');
  });

  it('renders the Kiro ghost SVG', () => {
    setupSpeechSynthesisMock();
    const analysis = makeAnalysis();

    render(<AIAvatar analysis={analysis} onPlaybackComplete={vi.fn()} />);

    const svg = document.querySelector('svg');
    expect(svg).toBeTruthy();
    expect(svg!.getAttribute('viewBox')).toBe('0 0 120 140');
  });
});
