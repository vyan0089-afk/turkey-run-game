// The screenshot scenes behind ?shot=start|play|kitchen|end|caught. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot, so the frame is what a real game
// looks like and the same seed always gives the same frame:
// - jump when an obstacle is close ahead, and to grab a pie or a golden feather floating high;
// - sprint when a falling knife is projected to land on the turkey, so it lands behind instead;
// - hide in a haystack when the farmer is close enough to spot the turkey.
import { FIELD, KNIFE, STEP, TURKEY } from './config.js';
import { EVENT_CAUGHT, EVENT_ESCAPED, KIND_OVEN, TURKEY_X } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const PLAY_MIN_SECONDS = 8;
const KITCHEN_DISTANCE = 700;
const KITCHEN_EXTRA_SECONDS = 15;
const END_LIMIT_SECONDS = 600;
const CAUGHT_LIMIT_SECONDS = 600;

/** Where a knife will land if the turkey keeps its current pace, in playfield x. While it warns
 * the knife scrolls with the world; once it drops, it falls straight down and its spot is fixed. */
function knifeLandingX(knife, speed) {
  if (knife.falling) return knife.x;
  return knife.x - speed * knife.warn;
}

export function autopilot(state) {
  const turkey = state.turkey;
  const controls = { speed: 0, jump: false, hide: false };
  const turkeyRight = turkey.x + turkey.width;

  // A knife about to land on the turkey's column: sprint, so it lands behind instead.
  // The dodge happens during the warning — once the knife drops, its spot is fixed.
  for (let index = 0; index < state.knives.length; index += 1) {
    const knife = state.knives[index];
    if (!knife.active) continue;
    const landX = knifeLandingX(knife, TURKEY.baseSpeed);
    if (landX > turkey.x - 32 && landX < turkeyRight + 6) {
      controls.speed = 1;
      break;
    }
  }

  // The nearest ground obstacle ahead: jump before the turkey reaches it.
  let nearest = null;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active) continue;
    if (item.x + item.width < turkey.x || item.x > turkeyRight + 320) continue;
    if (nearest === null || item.x < nearest.x) nearest = item;
  }
  if (nearest !== null && turkey.hidden === 0) {
    const gapAhead = nearest.x - turkeyRight;
    const jumpRange = nearest.height >= 90 ? 120 : 90;
    if (turkey.grounded && gapAhead < jumpRange) {
      controls.jump = true;
    } else if (
      !turkey.grounded &&
      turkey.vy > 0 &&
      turkey.airJumps > 0 &&
      nearest.height >= 90 &&
      gapAhead < 80
    ) {
      // Still over a tall obstacle (the oven) while coming down: one more jump in mid-air.
      controls.jump = true;
    }
  }

  // A pie or a golden feather floating high: jump to grab it — but only when no obstacle is
  // close behind it, so the jump does not land the turkey on the next fence.
  if (turkey.grounded && turkey.hidden === 0) {
    const obstacleNear = nearest !== null && nearest.x < turkeyRight + 380;
    if (!obstacleNear) {
      for (let index = 0; index < state.pickups.length; index += 1) {
        const item = state.pickups[index];
        if (!item.active || item.kind === 'corn') continue;
        if (item.x > turkey.x && item.x < turkeyRight + 140 && item.y < FIELD.groundY - 120) {
          controls.jump = true;
          break;
        }
      }
    }
  }

  // A haystack under the turkey while the farmer is close: hide until he loses the scent.
  if (turkey.grounded && turkey.hidden === 0 && state.farmerGap < 14) {
    for (let index = 0; index < state.haystacks.length; index += 1) {
      const stack = state.haystacks[index];
      if (stack.active && turkeyRight > stack.x && turkey.x < stack.x + stack.width) {
        controls.hide = true;
        break;
      }
    }
  }
  return controls;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score to show.
 * Unknown names stage the title screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'end' && name !== 'caught') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { speed: 0, jump: false, hide: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'caught') {
    // No jumping, no hiding: the farmer catches the turkey, as a hurried player is.
    for (let index = 0; index < CAUGHT_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, { speed: 0, jump: false, hide: false }, false) & EVENT_CAUGHT) break;
    }
    return { screen: SCREEN_OVER, best: Math.floor(world.state.score) };
  }
  if (name === 'end') {
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(world.state), false);
      if (events & (EVENT_ESCAPED | EVENT_CAUGHT)) break;
    }
    return { screen: SCREEN_OVER, best: Math.floor(world.state.score) };
  }
  if (name === 'kitchen') {
    for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(world.state), false);
      if (events & (EVENT_ESCAPED | EVENT_CAUGHT)) break;
      if (world.state.distance >= KITCHEN_DISTANCE) break;
    }
    // A few more seconds, until a carving knife AND an oven are both on screen — or time is up.
    for (let index = 0; index < KITCHEN_EXTRA_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilot(world.state), false) & (EVENT_ESCAPED | EVENT_CAUGHT)) break;
      const knifeShown = world.state.knives.some((knife) => knife.active && knife.x < 1200);
      const ovenShown = world.state.obstacles.some(
        (item) => item.active && item.kind === KIND_OVEN && item.x > -40 && item.x < 1150,
      );
      if (knifeShown && ovenShown) break;
    }
    return { screen: SCREEN_PLAY, best: Math.floor(world.state.score) };
  }
  for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state), false) & (EVENT_ESCAPED | EVENT_CAUGHT)) break;
    // After a few seconds, stop on a mid-jump action frame: the turkey airborne over an obstacle.
    if (index > PLAY_MIN_SECONDS / STEP && !world.state.turkey.grounded) {
      const turkeyRight = world.state.turkey.x + world.state.turkey.width;
      const jumpingOver = world.state.obstacles.some(
        (item) => item.active && item.x < turkeyRight + 250 && item.x + item.width > world.state.turkey.x,
      );
      if (jumpingOver) break;
    }
  }
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: Math.floor(world.state.score) };
}
