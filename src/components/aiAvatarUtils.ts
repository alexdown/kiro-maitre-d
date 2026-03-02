/**
 * Pure state-machine logic for the AIAvatar component.
 * Extracted for testability and to keep the component file clean.
 */

export interface AIAvatarState {
  phase: 'hidden' | 'entering' | 'speaking' | 'idle' | 'exiting';
  isPaused: boolean;
}

/**
 * Pure state-machine transition logic.
 * Given the current phase and an event, returns the next phase.
 */
export function nextPhase(
  current: AIAvatarState['phase'],
  event: 'analysis_arrived' | 'enter_done' | 'speech_started' | 'speech_ended' | 'exit_done',
): AIAvatarState['phase'] {
  switch (event) {
    case 'analysis_arrived':
      return current === 'hidden' ? 'entering' : current;
    case 'enter_done':
      return current === 'entering' ? 'speaking' : current;
    case 'speech_started':
      return current === 'speaking' ? 'idle' : current;
    case 'speech_ended':
      return 'exiting';
    case 'exit_done':
      return 'hidden';
    default:
      return current;
  }
}

/**
 * Toggles the isPaused flag. Only meaningful during speaking/idle phases.
 */
export function togglePause(state: AIAvatarState): AIAvatarState {
  if (state.phase !== 'speaking' && state.phase !== 'idle') return state;
  return { ...state, isPaused: !state.isPaused };
}
