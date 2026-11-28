// The game's rules and state, with no drawing and no browser in it: a side-scrolling runner.
// The turkey runs right toward the forest 1000 metres away while the farmer chases from behind.
// The player steers the run speed, jumps obstacles, hides in haystacks and grabs corn, pie and
// golden feathers. Stumbling lets the farmer gain; if he closes the gap, the turkey is caught.
// step() advances one fixed step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates after createWorld returns.
import {
  ESCAPE_DISTANCE,
  FARMER,
  FARMER_GAP_MAX,
  FARMER_GAP_START,
  FIELD,
  KNIFE,
  LIVES,
  METRES_PER_PIXEL,
  OBSTACLES,
  PICKUPS,
  POOL_SIZE,
  STAGES,
  TURKEY,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_CAUGHT = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_SPOTTED = 16;
export const EVENT_HIDE = 32;

export const KIND_FENCE = 'fence';
export const KIND_HAYBALE = 'haybale';
export const KIND_PUMPKIN = 'pumpkin';
export const KIND_CRATE = 'crate';
export const KIND_PITCHFORK = 'pitchfork';
export const KIND_OVEN = 'oven';
export const KIND_POT = 'pot';
export const KIND_HAYSTACK = 'haystack';

export const PICKUP_CORN = 'corn';
export const PICKUP_PIE = 'pie';
export const PICKUP_FEATHER = 'feather';

/** The turkey's fixed spot on the screen; the world scrolls past it. */
export const TURKEY_X = 300;
/** Pixels on screen for one metre of farmer gap; the farmer is always in view, at the left
 * edge when far behind and right on the turkey's tail when close. */
const GAP_PIXELS = 6;

const GROUND_OBSTACLES = {
  0: [KIND_FENCE, KIND_HAYBALE, KIND_PUMPKIN],
  1: [KIND_CRATE, KIND_HAYBALE, KIND_PITCHFORK, KIND_PUMPKIN],
  2: [KIND_OVEN, KIND_POT, KIND_CRATE, KIND_PITCHFORK],
};

function overlaps(a, b, shrink) {
  const s = shrink || 0;
  return (
    a.x + s < b.x + b.width - s &&
    a.x + a.width - s > b.x + s &&
    a.y + s < b.y + b.height - s &&
    a.y + a.height - s > b.y + s
  );
}

export function createWorld(random) {
  const turkey = {
    x: TURKEY_X,
    y: FIELD.groundY - TURKEY.height,
    width: TURKEY.width,
    height: TURKEY.height,
    vy: 0,
    grounded: true,
    airJumps: 1,
    invulnerable: 0,
    hidden: 0,
    hideCooldown: 0,
    runPhase: 0,
  };
  const obstacles = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, roll: 0 });
  }
  const pickups = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    pickups.push({ active: false, kind: PICKUP_CORN, x: 0, y: 0, size: 0, bob: 0 });
  }
  const knives = [];
  for (let index = 0; index < 12; index += 1) {
    knives.push({ active: false, x: 0, y: 0, warn: 0, falling: false });
  }
  const haystacks = [];
  for (let index = 0; index < 6; index += 1) {
    haystacks.push({ active: false, x: 0, width: 96, height: 78 });
  }
  const state = {
    turkey,
    obstacles,
    pickups,
    knives,
    haystacks,
    scrollX: 0,
    distance: 0,
    score: 0,
    lives: LIVES,
    stage: 0,
    farmerGap: FARMER_GAP_START,
    elapsed: 0,
    over: false,
    escaped: false,
    spotted: false,
    lastPickup: null,
  };
  let obstacleCursor = 0;
  let nextObstacleGap = 200;
  let lastObstacleWidth = 0;
  let pickupCursor = 0;
  let pieCursor = 0;
  let featherCursor = 0;
  let haystackCursor = 0;
  let knifeTimer = 3;
  let wasSpotted = false;

  function reset() {
    turkey.y = FIELD.groundY - TURKEY.height;
    turkey.vy = 0;
    turkey.grounded = true;
    turkey.airJumps = 1;
    turkey.invulnerable = 0;
    turkey.hidden = 0;
    turkey.hideCooldown = 0;
    turkey.runPhase = 0;
    for (const item of obstacles) item.active = false;
    for (const item of pickups) item.active = false;
    for (const item of knives) item.active = false;
    for (const item of haystacks) item.active = false;
    state.scrollX = 0;
    state.distance = 0;
    state.score = 0;
    state.lives = LIVES;
    state.stage = 0;
    state.farmerGap = FARMER_GAP_START;
    state.elapsed = 0;
    state.over = false;
    state.escaped = false;
    state.spotted = false;
    state.lastPickup = null;
    obstacleCursor = 0;
    pickupCursor = 0;
    pieCursor = 0;
    featherCursor = 0;
    haystackCursor = 0;
    knifeTimer = 3;
    wasSpotted = false;
  }

  function freeSlot(pool) {
    for (let index = 0; index < pool.length; index += 1) {
      if (!pool[index].active) return pool[index];
    }
    return null;
  }

  function stageFor(distance) {
    let stage = 0;
    for (let index = 0; index < STAGES.length; index += 1) {
      if (distance >= STAGES[index].start) stage = index;
    }
    return stage;
  }

  function spawnObstacle() {
    const slot = freeSlot(obstacles);
    if (slot === null) return;
    const kinds = GROUND_OBSTACLES[state.stage];
    const kind = kinds[Math.floor(random() * kinds.length)];
    const spec = OBSTACLES[kind];
    slot.active = true;
    slot.kind = kind;
    slot.width = spec.width;
    slot.height = spec.height;
    slot.x = FIELD.width + 60;
    slot.y = FIELD.groundY - spec.height;
    slot.roll = 0;
    lastObstacleWidth = spec.width;
  }

  function spawnPickup(kind) {
    const slot = freeSlot(pickups);
    if (slot === null) return;
    const spec = PICKUPS[kind];
    slot.active = true;
    slot.kind = kind;
    slot.size = spec.size;
    slot.x = FIELD.width + 60;
    // Corn floats low enough to grab on the run; pie and feathers float higher, worth a jump.
    slot.y = kind === PICKUP_CORN ? FIELD.groundY - 90 : FIELD.groundY - 170 - random() * 60;
    slot.bob = random() * Math.PI * 2;
  }

  function spawnHaystack() {
    const slot = freeSlot(haystacks);
    if (slot === null) return;
    slot.active = true;
    slot.x = FIELD.width + 60;
  }

  function spawnKnife() {
    // Never throw a knife while the oven is right in the turkey's jump zone: one threat at a
    // time stays fair. An oven further away is fine — the knife and the oven can share the screen.
    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (item.active && item.kind === KIND_OVEN && item.x > TURKEY_X - 100 && item.x < TURKEY_X + 300) return;
    }
    const slot = freeSlot(knives);
    if (slot === null) return;
    slot.active = true;
    slot.falling = false;
    slot.warn = KNIFE.warnSeconds;
    slot.x = TURKEY_X + 60 + random() * 420;
    slot.y = -KNIFE.height;
  }

  /**
   * One fixed step. `controls` is { speed: -1 | 0 | 1, jump: boolean, hide: boolean }.
   * With `harmless` set (the title screen's backdrop) the turkey runs and things scroll past,
   * but nothing can hurt it and nothing scores.
   */
  function step(dt, controls, harmless) {
    let events = 0;
    state.elapsed += dt;

    const speed = turkey.hidden > 0
      ? 0
      : controls.speed < 0
        ? TURKEY.slowSpeed
        : controls.speed > 0
          ? TURKEY.fastSpeed
          : TURKEY.baseSpeed;
    const scrolled = speed * dt;
    state.scrollX += scrolled;
    if (!harmless) {
      state.distance += scrolled * METRES_PER_PIXEL;
      state.score += scrolled * METRES_PER_PIXEL;
    }
    state.stage = stageFor(state.distance);

    // The turkey's legs keep running; the phase drives the animation.
    turkey.runPhase += dt * (speed / 28);
    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);
    if (turkey.hidden > 0) turkey.hidden = Math.max(0, turkey.hidden - dt);
    if (turkey.hideCooldown > 0) turkey.hideCooldown = Math.max(0, turkey.hideCooldown - dt);

    // Jump: from the ground, or one more in mid-air for a late fence or the oven.
    if (controls.jump && turkey.hidden === 0) {
      if (turkey.grounded) {
        turkey.vy = -TURKEY.jumpSpeed;
        turkey.grounded = false;
        turkey.airJumps = 1;
      } else if (turkey.airJumps > 0) {
        turkey.vy = -TURKEY.airJumpSpeed;
        turkey.airJumps -= 1;
      }
    }
    if (!turkey.grounded) {
      turkey.vy += TURKEY.gravity * dt;
      turkey.y += turkey.vy * dt;
      if (turkey.y >= FIELD.groundY - TURKEY.height) {
        turkey.y = FIELD.groundY - TURKEY.height;
        turkey.vy = 0;
        turkey.grounded = true;
        turkey.airJumps = 1;
      }
    }

    // Hiding: the turkey ducks into a haystack it is running past. While hidden the world
    // freezes — the farmer searches and the knives wait — and a cooldown after each hide
    // stops the player chaining hides inside one haystack.
    if (!harmless && controls.hide && turkey.grounded && turkey.hidden === 0 && turkey.hideCooldown === 0) {
      for (let index = 0; index < haystacks.length; index += 1) {
        const stack = haystacks[index];
        if (stack.active && turkey.x + turkey.width > stack.x && turkey.x < stack.x + stack.width) {
          turkey.hidden = TURKEY.hideSeconds;
          turkey.hideCooldown = TURKEY.hideSeconds + 1.5;
          events |= EVENT_HIDE;
          break;
        }
      }
    }

    // The farmer gains ground every second — unless the turkey is hidden and he is searching.
    if (!harmless && turkey.hidden === 0) {
      state.farmerGap -= FARMER.chasePerSecond * dt;
      if (state.farmerGap <= 0) {
        state.farmerGap = 0;
        state.over = true;
        return events | EVENT_CAUGHT;
      }
    }
    const spottedNow = state.farmerGap <= FARMER.spottedGap;
    if (spottedNow && !wasSpotted && !harmless) events |= EVENT_SPOTTED;
    wasSpotted = spottedNow;
    state.spotted = spottedNow;

    // Spawning, paced by how far the world has scrolled. A wide obstacle (the oven) leaves
    // extra room behind it, so the turkey can land from its jump before the next one arrives.
    obstacleCursor += scrolled;
    if (obstacleCursor >= nextObstacleGap) {
      obstacleCursor = 0;
      nextObstacleGap = Math.max(
        STAGES[state.stage].obstacleGap * (0.85 + random() * 0.3),
        lastObstacleWidth + 280,
      );
      spawnObstacle();
    }
    pickupCursor += scrolled;
    if (pickupCursor >= PICKUPS.corn.every * (0.8 + random() * 0.4)) {
      pickupCursor = 0;
      spawnPickup(PICKUP_CORN);
    }
    pieCursor += scrolled;
    if (pieCursor >= PICKUPS.pie.every) {
      pieCursor = 0;
      spawnPickup(PICKUP_PIE);
    }
    featherCursor += scrolled;
    if (featherCursor >= PICKUPS.feather.every) {
      featherCursor = 0;
      spawnPickup(PICKUP_FEATHER);
    }
    if (state.stage < 2) {
      haystackCursor += scrolled;
      if (haystackCursor >= 1100) {
        haystackCursor = 0;
        spawnHaystack();
      }
    }
    const knifeChance = STAGES[state.stage].knifeChance;
    if (knifeChance > 0) {
      knifeTimer -= dt;
      if (knifeTimer <= 0) {
        knifeTimer = 3.0;
        if (random() < knifeChance + 0.2) spawnKnife();
      }
    }

    // Obstacles scroll left with the world; rolling pumpkins spin as they come.
    for (let index = 0; index < obstacles.length; index += 1) {
      const item = obstacles[index];
      if (!item.active) continue;
      item.x -= scrolled;
      if (item.kind === KIND_PUMPKIN) item.roll += dt * 6;
      if (item.x + item.width < -20) {
        item.active = false;
        continue;
      }
      if (harmless || turkey.hidden > 0) continue;
      if (turkey.invulnerable === 0 && overlaps(turkey, item, 8)) {
        item.active = false;
        state.lives -= 1;
        state.farmerGap = Math.max(0, state.farmerGap - FARMER.gainOnStumble);
        turkey.invulnerable = TURKEY.invulnerable;
        events |= EVENT_HIT;
        if (state.lives <= 0 || state.farmerGap <= 0) {
          state.over = true;
          return events | EVENT_CAUGHT;
        }
      }
    }

    // Falling carving knives: a warning shadow first, then the drop.
    for (let index = 0; index < knives.length; index += 1) {
      const knife = knives[index];
      if (!knife.active) continue;
      if (!knife.falling) {
        knife.warn -= dt;
        knife.x -= scrolled;
        if (knife.warn <= 0) knife.falling = true;
      } else {
        // Once it drops, the knife falls straight down: its landing spot is fixed, and the
        // turkey dodges it by sprinting or slowing while the warning still shows.
        knife.y += KNIFE.fallSpeed * dt;
        if (knife.y > FIELD.groundY) {
          knife.active = false;
          continue;
        }
        if (harmless || turkey.hidden > 0) continue;
        const box = { x: knife.x, y: knife.y, width: KNIFE.width, height: KNIFE.height };
        if (turkey.invulnerable === 0 && overlaps(turkey, box, 6)) {
          knife.active = false;
          state.lives -= 1;
          state.farmerGap = Math.max(0, state.farmerGap - FARMER.gainOnKnife);
          turkey.invulnerable = TURKEY.invulnerable;
          events |= EVENT_HIT;
          if (state.lives <= 0 || state.farmerGap <= 0) {
            state.over = true;
            return events | EVENT_CAUGHT;
          }
        }
      }
    }

    // Haystacks scroll past; a hidden turkey stays inside until the hide ends.
    for (let index = 0; index < haystacks.length; index += 1) {
      const stack = haystacks[index];
      if (!stack.active) continue;
      stack.x -= scrolled;
      if (stack.x + stack.width < -20) stack.active = false;
    }

    // Pickups: grabbed on touch, worth points and a little breathing room from the farmer.
    for (let index = 0; index < pickups.length; index += 1) {
      const item = pickups[index];
      if (!item.active) continue;
      item.x -= scrolled;
      item.bob += dt * 4;
      if (item.x + item.size < -20) {
        item.active = false;
        continue;
      }
      if (harmless || turkey.hidden > 0) continue;
      const box = { x: item.x, y: item.y + Math.sin(item.bob) * 4, width: item.size, height: item.size };
      if (overlaps(turkey, box, 2)) {
        item.active = false;
        const spec = PICKUPS[item.kind];
        state.score += spec.points;
        state.lastPickup = item.kind;
        if (item.kind === PICKUP_CORN) state.farmerGap += FARMER.pullOnCorn;
        else if (item.kind === PICKUP_PIE) state.farmerGap += FARMER.pullOnPie;
        else state.farmerGap += FARMER.pullOnFeather;
        if (state.farmerGap > FARMER_GAP_MAX) state.farmerGap = FARMER_GAP_MAX;
        events |= EVENT_PICKUP;
      }
    }

    // Reaching the forest means the turkey escaped Thanksgiving dinner.
    if (!harmless && state.distance >= ESCAPE_DISTANCE) {
      state.escaped = true;
      state.over = true;
      return events | EVENT_ESCAPED;
    }
    return events;
  }

  /** The farmer's screen position: he closes in from the left as the gap shrinks. */
  function farmerX() {
    return TURKEY_X - 40 - state.farmerGap * GAP_PIXELS;
  }

  reset();
  return { state, reset, step, farmerX };
}
