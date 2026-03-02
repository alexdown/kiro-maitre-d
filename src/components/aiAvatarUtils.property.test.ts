import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { togglePause, type AIAvatarState } from './aiAvatarUtils';

/**
 * Feature: dinner-ai-showcase, Property 6: Avatar tap toggles playback state
 *
 * For any sequence of tap events on the AI_Avatar during voice playback,
 * each tap shall toggle the playback state between paused and playing.
 * After an even number of taps, playback shall be in the same state as
 * before the first tap. After an odd number of taps, playback shall be
 * in the opposite state.
 *
 * Validates: Requirements 6.5
 */

// Generator for phases where togglePause is active
const arbToggleablePhase = fc.constantFrom<AIAvatarState['phase']>('speaking', 'idle');

// Generator for initial isPaused state
const arbIsPaused = fc.boolean();

// Generator for number of taps (1 to 200 to cover a wide range)
const arbTapCount = fc.integer({ min: 0, max: 200 });

describe('Property 6: Avatar tap toggles playback state', () => {
  it('after N taps, isPaused equals initial state if N is even, opposite if N is odd', () => {
    fc.assert(
      fc.property(
        arbToggleablePhase,
        arbIsPaused,
        arbTapCount,
        (phase, initialPaused, tapCount) => {
          const initialState: AIAvatarState = { phase, isPaused: initialPaused };

          // Apply togglePause N times
          let state = initialState;
          for (let i = 0; i < tapCount; i++) {
            state = togglePause(state);
          }

          // After even taps: same as initial; after odd taps: opposite
          const expectedPaused = tapCount % 2 === 0 ? initialPaused : !initialPaused;
          expect(state.isPaused).toBe(expectedPaused);

          // Phase should remain unchanged
          expect(state.phase).toBe(phase);
        },
      ),
      { numRuns: 100 },
    );
  });
});
