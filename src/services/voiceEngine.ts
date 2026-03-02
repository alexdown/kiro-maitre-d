/**
 * VoiceEngine service using the Web Speech API (SpeechSynthesis).
 * Provides text-to-speech with natural-sounding English voice selection.
 * Falls back gracefully when speech synthesis is unavailable.
 */

export interface VoiceEngine {
  speak(text: string): Promise<void>;
  pause(): void;
  resume(): void;
  stop(): void;
  isSupported(): boolean;
}

/** Preferred voice name fragments, ordered by priority. */
const PREFERRED_VOICES = [
  'samantha',
  'karen',
  'google uk english female',
  'google us english',
  'microsoft zira',
  'female',
  'english',
];

/**
 * Select the best available English voice.
 * Prefers natural / female voices, falls back to any English voice,
 * then to the browser default.
 */
export function selectVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;

  const englishVoices = voices.filter((v) => v.lang.startsWith('en'));
  if (englishVoices.length === 0) return voices[0];

  for (const pref of PREFERRED_VOICES) {
    const match = englishVoices.find((v) => v.name.toLowerCase().includes(pref));
    if (match) return match;
  }

  return englishVoices[0];
}

export function createVoiceEngine(): VoiceEngine {
  const synth: SpeechSynthesis | undefined =
    typeof window !== 'undefined' ? window.speechSynthesis : undefined;

  function getVoice(): SpeechSynthesisVoice | null {
    if (!synth) return null;
    return selectVoice(synth.getVoices());
  }

  return {
    isSupported(): boolean {
      return synth !== undefined;
    },

    speak(text: string): Promise<void> {
      return new Promise<void>((resolve, reject) => {
        if (!synth) {
          reject(new Error('SpeechSynthesis is not supported'));
          return;
        }

        // Cancel any ongoing speech first
        synth.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        const voice = getVoice();
        if (voice) {
          utterance.voice = voice;
        }
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        utterance.onend = () => {
          resolve();
        };

        utterance.onerror = (event) => {
          // 'canceled' / 'interrupted' are expected when stop() is called
          if (event.error === 'canceled' || event.error === 'interrupted') {
            resolve();
          } else {
            reject(new Error(`Speech synthesis error: ${event.error}`));
          }
        };

        synth.speak(utterance);
      });
    },

    pause(): void {
      if (synth && synth.speaking) {
        synth.pause();
      }
    },

    resume(): void {
      if (synth && synth.paused) {
        synth.resume();
      }
    },

    stop(): void {
      if (synth) {
        synth.cancel();
      }
    },
  };
}
