import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createVoiceEngine, selectVoice, type VoiceEngine } from './voiceEngine';

// --- Mock SpeechSynthesisUtterance (not available in jsdom) ---

class MockUtterance {
  text: string;
  voice: SpeechSynthesisVoice | null = null;
  rate = 1;
  pitch = 1;
  volume = 1;
  onend: ((ev: Event) => void) | null = null;
  onerror: ((ev: SpeechSynthesisErrorEvent) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

// Assign to global so the service can use `new SpeechSynthesisUtterance()`
(globalThis as Record<string, unknown>).SpeechSynthesisUtterance = MockUtterance;

// --- Helpers to build mock SpeechSynthesisVoice objects ---

function mockVoice(overrides: Partial<SpeechSynthesisVoice> = {}): SpeechSynthesisVoice {
  return {
    default: false,
    lang: 'en-US',
    localService: true,
    name: 'Test Voice',
    voiceURI: 'test-voice',
    ...overrides,
  };
}

// --- selectVoice tests ---

describe('selectVoice', () => {
  it('returns null when no voices are available', () => {
    expect(selectVoice([])).toBeNull();
  });

  it('returns the first voice when no English voices exist', () => {
    const voices = [mockVoice({ lang: 'fr-FR', name: 'French Voice' })];
    expect(selectVoice(voices)?.name).toBe('French Voice');
  });

  it('prefers Samantha voice when available', () => {
    const voices = [
      mockVoice({ name: 'Alex', lang: 'en-US' }),
      mockVoice({ name: 'Samantha', lang: 'en-US' }),
    ];
    expect(selectVoice(voices)?.name).toBe('Samantha');
  });

  it('prefers Karen over generic English voices', () => {
    const voices = [
      mockVoice({ name: 'Daniel', lang: 'en-GB' }),
      mockVoice({ name: 'Karen', lang: 'en-AU' }),
    ];
    expect(selectVoice(voices)?.name).toBe('Karen');
  });

  it('falls back to first English voice when no preferred match', () => {
    const voices = [
      mockVoice({ lang: 'fr-FR', name: 'French' }),
      mockVoice({ lang: 'en-GB', name: 'Daniel' }),
      mockVoice({ lang: 'en-US', name: 'Alex' }),
    ];
    expect(selectVoice(voices)?.name).toBe('Daniel');
  });

  it('matches Google UK English Female voice', () => {
    const voices = [
      mockVoice({ name: 'Google US English', lang: 'en-US' }),
      mockVoice({ name: 'Google UK English Female', lang: 'en-GB' }),
    ];
    expect(selectVoice(voices)?.name).toBe('Google UK English Female');
  });
});

// --- VoiceEngine tests with mocked SpeechSynthesis ---

describe('VoiceEngine', () => {
  let engine: VoiceEngine;
  let mockSynth: {
    speaking: boolean;
    paused: boolean;
    getVoices: ReturnType<typeof vi.fn>;
    speak: ReturnType<typeof vi.fn>;
    cancel: ReturnType<typeof vi.fn>;
    pause: ReturnType<typeof vi.fn>;
    resume: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockSynth = {
      speaking: false,
      paused: false,
      getVoices: vi.fn().mockReturnValue([mockVoice({ name: 'Samantha', lang: 'en-US' })]),
      speak: vi.fn(),
      cancel: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
    };

    Object.defineProperty(window, 'speechSynthesis', {
      value: mockSynth,
      writable: true,
      configurable: true,
    });

    engine = createVoiceEngine();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('isSupported returns true when speechSynthesis exists', () => {
    expect(engine.isSupported()).toBe(true);
  });

  it('speak calls synth.speak with an utterance', () => {
    const promise = engine.speak('Hello world');

    expect(mockSynth.cancel).toHaveBeenCalled();
    expect(mockSynth.speak).toHaveBeenCalledTimes(1);

    const utterance = mockSynth.speak.mock.calls[0][0] as MockUtterance;
    expect(utterance.text).toBe('Hello world');

    // Simulate end event to resolve the promise
    utterance.onend?.(new Event('end'));
    return promise;
  });

  it('speak sets voice from selectVoice', () => {
    engine.speak('Test');

    const utterance = mockSynth.speak.mock.calls[0][0] as MockUtterance;
    expect(utterance.voice?.name).toBe('Samantha');

    utterance.onend?.(new Event('end'));
  });

  it('speak rejects on error', async () => {
    const promise = engine.speak('Fail');

    const utterance = mockSynth.speak.mock.calls[0][0] as MockUtterance;
    const errorEvent = new Event('error') as SpeechSynthesisErrorEvent;
    Object.defineProperty(errorEvent, 'error', { value: 'audio-busy' });
    utterance.onerror?.(errorEvent as SpeechSynthesisErrorEvent);

    await expect(promise).rejects.toThrow('Speech synthesis error: audio-busy');
  });

  it('speak resolves on canceled error (from stop())', async () => {
    const promise = engine.speak('Cancel me');

    const utterance = mockSynth.speak.mock.calls[0][0] as MockUtterance;
    const errorEvent = new Event('error') as SpeechSynthesisErrorEvent;
    Object.defineProperty(errorEvent, 'error', { value: 'canceled' });
    utterance.onerror?.(errorEvent as SpeechSynthesisErrorEvent);

    await expect(promise).resolves.toBeUndefined();
  });

  it('pause calls synth.pause when speaking', () => {
    mockSynth.speaking = true;
    engine.pause();
    expect(mockSynth.pause).toHaveBeenCalled();
  });

  it('pause does nothing when not speaking', () => {
    mockSynth.speaking = false;
    engine.pause();
    expect(mockSynth.pause).not.toHaveBeenCalled();
  });

  it('resume calls synth.resume when paused', () => {
    mockSynth.paused = true;
    engine.resume();
    expect(mockSynth.resume).toHaveBeenCalled();
  });

  it('resume does nothing when not paused', () => {
    mockSynth.paused = false;
    engine.resume();
    expect(mockSynth.resume).not.toHaveBeenCalled();
  });

  it('stop calls synth.cancel', () => {
    engine.stop();
    expect(mockSynth.cancel).toHaveBeenCalled();
  });

  it('speak cancels any ongoing speech before starting', () => {
    engine.speak('First');
    engine.speak('Second');
    expect(mockSynth.cancel).toHaveBeenCalledTimes(2);
  });
});

// --- VoiceEngine when SpeechSynthesis is unavailable ---

describe('VoiceEngine (unsupported)', () => {
  it('isSupported returns false when speechSynthesis is undefined', () => {
    const original = window.speechSynthesis;
    Object.defineProperty(window, 'speechSynthesis', {
      value: undefined,
      writable: true,
      configurable: true,
    });

    const engine = createVoiceEngine();
    expect(engine.isSupported()).toBe(false);

    Object.defineProperty(window, 'speechSynthesis', {
      value: original,
      writable: true,
      configurable: true,
    });
  });

  it('speak rejects when speechSynthesis is unavailable', async () => {
    const original = window.speechSynthesis;
    Object.defineProperty(window, 'speechSynthesis', {
      value: undefined,
      writable: true,
      configurable: true,
    });

    const engine = createVoiceEngine();
    await expect(engine.speak('Hello')).rejects.toThrow('SpeechSynthesis is not supported');

    Object.defineProperty(window, 'speechSynthesis', {
      value: original,
      writable: true,
      configurable: true,
    });
  });
});
