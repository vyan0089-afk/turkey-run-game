// Keyboard and pointer input. Held keys steer the run and hold a hide; one-shot presses (jump,
// start or restart, pause, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. On touch screens, tapping the JUMP
// button jumps and holding the HIDE button hides — the caller supplies `buttonAt`, which names
// the button under a pointer in playfield coordinates.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const HIDE = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target, buttonAt) {
  let left = false;
  let right = false;
  let hideKey = false;
  let hidePointer = false;
  let actions = 0;
  let jumpQueued = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (HIDE.has(event.code)) hideKey = true;
    else if (JUMP.has(event.code)) {
      if (!event.repeat) {
        jumpQueued = true;
        if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      }
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (HIDE.has(event.code)) hideKey = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    hideKey = false;
    hidePointer = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const button = buttonAt ? buttonAt(event.clientX, event.clientY) : null;
    if (button === 'HIDE') {
      hidePointer = true;
    } else {
      jumpQueued = true;
      actions |= ACTION_CONFIRM;
    }
    event.preventDefault();
  });
  target.addEventListener('pointerup', () => {
    hidePointer = false;
  });
  target.addEventListener('pointercancel', () => {
    hidePointer = false;
  });

  return {
    /** -1 to run slower, 1 to run faster, 0 for the steady pace. */
    speed() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** True while the player holds a hide key or the HIDE button. */
    hideHeld() {
      return hideKey || hidePointer;
    },
    /** True once for each jump press since the last call. */
    takeJump() {
      const taken = jumpQueued;
      jumpQueued = false;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
