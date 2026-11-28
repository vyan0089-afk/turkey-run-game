// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Every
// sprite is drawn from flat shapes — an original Thanksgiving scene of the turkey, the farmer,
// the farm and the kitchen in one autumn palette. Canvas text for the HUD and the panels.
import { ESCAPE_DISTANCE, FIELD, FONT, KNIFE, LIVES, PALETTE, STAGES, TURKEY } from './config.js';
import {
  KIND_CRATE,
  KIND_FENCE,
  KIND_HAYBALE,
  KIND_HAYSTACK,
  KIND_OVEN,
  KIND_PITCHFORK,
  KIND_POT,
  KIND_PUMPKIN,
  PICKUP_CORN,
  PICKUP_FEATHER,
  PICKUP_PIE,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 720, top: 150, line: 34, bottom: 76 };
const LIFE_SIZE = 22;
const LIFE_GAP = 8;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas, farmerX) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distanceLabel = cachedLabel('');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  let shakeTime = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function rect(x, y, width, height, color) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }

  /** The autumn sky: a warm gradient, a low sun and slow clouds. */
  function drawSky(scrollX) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    circle(1050, 110, 52, PALETTE.sun);
    circle(1050, 110, 40, PALETTE.sun);
    context.fillStyle = PALETTE.cloud;
    for (let index = 0; index < 3; index += 1) {
      const cx = ((index * 480 - scrollX * 0.2) % 1400 + 1400) % 1400 - 60;
      const cy = 70 + index * 55;
      context.beginPath();
      context.ellipse(cx, cy, 70, 22, 0, 0, Math.PI * 2);
      context.ellipse(cx + 40, cy + 6, 48, 18, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** Distant scenery that slides slower than the ground: barn and trees, or kitchen shelves. */
  function drawBackdrop(stage, scrollX) {
    if (stage === 2) {
      // The kitchen: a tiled wall, a window with the farm outside, hanging pots.
      rect(0, 0, FIELD.width, FIELD.groundY, PALETTE.kitchenWall);
      rect(0, 0, FIELD.width, 26, PALETTE.kitchenTile);
      for (let x = 0; x < FIELD.width; x += 90) {
        rect(x, 26, 2, FIELD.groundY - 26, PALETTE.kitchenTile);
      }
      rect(90, 90, 220, 170, '#7fb2d9');
      rect(104, 104, 192, 142, '#bfe0f2');
      circle(250, 150, 26, PALETTE.sun);
      rect(120, 210, 160, 14, '#5da24a');
      for (let index = 0; index < 4; index += 1) {
        const px = 480 + index * 150;
        circle(px, 120, 26, PALETTE.pot);
        rect(px - 26, 92, 52, 6, PALETTE.pot);
      }
      return;
    }
    const offset = (scrollX * 0.35) % 560;
    if (stage === 1) {
      // The barn: wooden walls and a hayloft door behind the run.
      rect(0, 0, FIELD.width, FIELD.groundY, PALETTE.barnWall);
      for (let x = -offset; x < FIELD.width; x += 140) {
        rect(x, 0, 10, FIELD.groundY, PALETTE.barnWood);
      }
      rect(520, 90, 220, 200, '#5a2c16');
      rect(520, 90, 220, 16, PALETTE.barnWood);
      circle(150, 120, 60, PALETTE.sun);
      return;
    }
    // The farmyard: a red barn and round trees on the horizon.
    rect(0, FIELD.groundY - 190, FIELD.width, 190, '#c96b3f');
    for (let index = 0; index < 4; index += 1) {
      const tx = ((index * 340 - offset) % 1400 + 1400) % 1400 - 60;
      circle(tx, FIELD.groundY - 190, 58, '#5da24a');
      rect(tx - 8, FIELD.groundY - 190, 16, 60, '#6b4a2f');
    }
    const bx = 880 - offset * 0.5;
    rect(bx, FIELD.groundY - 260, 220, 150, '#a34d2d');
    context.beginPath();
    context.moveTo(bx - 20, FIELD.groundY - 260);
    context.lineTo(bx + 110, FIELD.groundY - 330);
    context.lineTo(bx + 240, FIELD.groundY - 260);
    context.closePath();
    context.fillStyle = '#7c3a20';
    context.fill();
    rect(bx + 85, FIELD.groundY - 170, 50, 60, '#5a2c16');
  }

  function drawGround(stage, scrollX) {
    const color = stage === 2 ? PALETTE.groundKitchen : stage === 1 ? PALETTE.groundBarn : PALETTE.groundFarm;
    rect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY, color);
    rect(0, FIELD.groundY, FIELD.width, 8, stage === 2 ? PALETTE.kitchenTile : PALETTE.groundFarmTop);
    context.fillStyle = 'rgba(0,0,0,0.18)';
    for (let x = -((scrollX * 1) % 90); x < FIELD.width; x += 90) {
      context.fillRect(x, FIELD.groundY + 30, 46, 4);
    }
  }

  /** The turkey: a fanned tail of four autumn colours, a round body, a head with a red wattle,
   * and two legs that alternate while it runs. */
  function drawTurkey(turkey, hidden) {
    if (hidden > 0) return;
    const cx = turkey.x + turkey.width / 2;
    const base = turkey.y + turkey.height;
    const bob = turkey.grounded ? Math.sin(turkey.runPhase * 2) * 2 : 0;
    const legSwing = turkey.grounded ? Math.sin(turkey.runPhase * 2) * 7 : 4;
    // Legs first, so the body covers their tops.
    context.strokeStyle = PALETTE.leg;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(cx - 10, base - 14);
    context.lineTo(cx - 10 + legSwing, base + 2);
    context.moveTo(cx + 10, base - 14);
    context.lineTo(cx + 10 - legSwing, base + 2);
    context.stroke();
    // Tail fan.
    for (let index = 0; index < 4; index += 1) {
      context.fillStyle = PALETTE.tail[index];
      context.beginPath();
      context.arc(cx - 6, base - 18 + bob, 30 - index * 4, Math.PI * (1.05 + index * 0.08), Math.PI * (1.95 - index * 0.08));
      context.fill();
    }
    // Body and wing.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx + 4, base - 22 + bob, 26, 22, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyWing;
    context.beginPath();
    context.ellipse(cx - 2, base - 20 + bob, 14, 10, -0.4, 0, Math.PI * 2);
    context.fill();
    // Head, beak and wattle, looking right — toward the forest.
    circle(cx + 22, base - 48 + bob, 12, PALETTE.head);
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(cx + 32, base - 50 + bob);
    context.lineTo(cx + 44, base - 46 + bob);
    context.lineTo(cx + 32, base - 42 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.fillRect(cx + 28, base - 38 + bob, 6, 12);
    circle(cx + 26, base - 52 + bob, 2, '#222');
  }

  /** The farmer, chasing from the left with his rolling pin raised. */
  function drawFarmer(x, runPhase, spotted) {
    if (x < -120 || x > FIELD.width + 40) return;
    const base = FIELD.groundY;
    const bob = Math.sin(runPhase * 2.4) * 3;
    const swing = Math.sin(runPhase * 2.4) * 9;
    // Legs.
    context.strokeStyle = PALETTE.farmerPants;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(x + 24, base - 52);
    context.lineTo(x + 24 + swing, base);
    context.moveTo(x + 40, base - 52);
    context.lineTo(x + 40 - swing, base);
    context.stroke();
    // Body: shirt and apron.
    context.fillStyle = PALETTE.farmerShirt;
    context.beginPath();
    context.ellipse(x + 32, base - 74 + bob, 26, 30, 0, 0, Math.PI * 2);
    context.fill();
    rect(x + 12, base - 96 + bob, 40, 48, PALETTE.farmerApron);
    // Arm with the rolling pin, raised high.
    context.strokeStyle = PALETTE.farmerSkin;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(x + 48, base - 84 + bob);
    context.lineTo(x + 66, base - 118 + bob);
    context.stroke();
    context.strokeStyle = '#c9a13b';
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(x + 58, base - 126 + bob);
    context.lineTo(x + 82, base - 104 + bob);
    context.stroke();
    // Head and straw hat.
    circle(x + 34, base - 116 + bob, 15, PALETTE.farmerSkin);
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(x + 34, base - 126 + bob, 26, 7, 0, 0, Math.PI * 2);
    context.fill();
    rect(x + 20, base - 140 + bob, 28, 14, PALETTE.farmerHat);
    // Angry eyes when he is close.
    context.fillStyle = '#222';
    context.fillRect(x + 38, base - 120 + bob, 3, 3);
    context.fillRect(x + 46, base - 120 + bob, 3, 3);
    if (spotted) {
      text('!', x + 34, base - 158 + bob, 44, PALETTE.danger, 'center');
    }
  }

  function drawFence(item) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(item.x, item.y + 8, item.width, 8);
    context.fillRect(item.x, item.y + 28, item.width, 8);
    context.fillRect(item.x + 4, item.y, 8, item.height);
    context.fillRect(item.x + item.width - 12, item.y, 8, item.height);
  }

  function drawHaybale(item) {
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 3, item.height / 3, 0, 0, Math.PI * 2);
    context.stroke();
  }

  function drawPumpkin(item) {
    context.save();
    context.translate(item.x + item.width / 2, item.y + item.height / 2);
    context.rotate(item.roll);
    context.fillStyle = PALETTE.pumpkin;
    context.beginPath();
    context.ellipse(0, 0, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#b95f16';
    context.lineWidth = 3;
    context.beginPath();
    context.ellipse(0, 0, item.width / 4, item.height / 2, 0, 0, Math.PI * 2);
    context.stroke();
    context.restore();
    context.fillStyle = PALETTE.pumpkinStem;
    context.fillRect(item.x + item.width / 2 - 4, item.y - 6, 8, 10);
  }

  function drawCrate(item) {
    rect(item.x, item.y, item.width, item.height, PALETTE.crate);
    context.strokeStyle = '#7c5a2a';
    context.lineWidth = 4;
    context.strokeRect(item.x + 3, item.y + 3, item.width - 6, item.height - 6);
    context.beginPath();
    context.moveTo(item.x, item.y);
    context.lineTo(item.x + item.width, item.y + item.height);
    context.moveTo(item.x + item.width, item.y);
    context.lineTo(item.x, item.y + item.height);
    context.stroke();
  }

  function drawPitchfork(item) {
    context.strokeStyle = PALETTE.pitchfork;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(item.x + item.width / 2, item.y + item.height);
    context.lineTo(item.x + item.width / 2, item.y + 14);
    context.stroke();
    for (let index = -1; index <= 1; index += 1) {
      context.beginPath();
      context.moveTo(item.x + item.width / 2 + index * 12, item.y + 16);
      context.lineTo(item.x + item.width / 2 + index * 12, item.y);
      context.stroke();
    }
    context.strokeStyle = '#7c4a22';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(item.x + item.width / 2, item.y + item.height);
    context.lineTo(item.x + item.width / 2, item.y + item.height + 8);
    context.stroke();
  }

  function drawOven(item, time) {
    const flicker = 0.7 + Math.sin(time * 9) * 0.3;
    context.fillStyle = PALETTE.oven;
    context.fillRect(item.x, item.y, item.width, item.height);
    context.fillStyle = PALETTE.ovenDoor;
    context.fillRect(item.x + 12, item.y + 18, item.width - 24, item.height - 30);
    context.fillStyle = `rgba(255, 154, 42, ${flicker})`;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height - 26, 34, 14, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ovenFire;
    context.font = `bold 22px ${FONT}`;
    context.textAlign = 'center';
    context.fillText('HOT!', item.x + item.width / 2, item.y - 10);
    rect(item.x - 6, item.y - 8, item.width + 12, 8, '#2a2c32');
  }

  function drawPot(item) {
    context.fillStyle = PALETTE.pot;
    context.fillRect(item.x + 4, item.y + 8, item.width - 8, item.height - 8);
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + 10, item.width / 2, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2f3238';
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + 10, item.width / 2 - 6, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#6a6e78';
    context.fillRect(item.x - 4, item.y + 6, 8, 6);
    context.fillRect(item.x + item.width - 4, item.y + 6, 8, 6);
  }

  function drawHaystack(stack, hidden) {
    const cx = stack.x + stack.width / 2;
    const base = FIELD.groundY;
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.moveTo(stack.x, base);
    context.quadraticCurveTo(cx, base - stack.height * 1.5, stack.x + stack.width, base);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 2;
    for (let index = 0; index < 5; index += 1) {
      context.beginPath();
      context.moveTo(stack.x + 12 + index * 16, base - 8);
      context.lineTo(stack.x + 20 + index * 16, base - 44 - index * 4);
      context.stroke();
    }
    if (hidden > 0) {
      // Only the tail feathers poke out while the turkey hides.
      for (let index = 0; index < 3; index += 1) {
        context.fillStyle = PALETTE.tail[index];
        context.beginPath();
        context.arc(cx - 14 + index * 14, base - stack.height - 4, 10, Math.PI, 0);
        context.fill();
      }
      text('HIDDEN', cx, base - stack.height - 26, 22, PALETTE.text, 'center');
    }
  }

  function drawCorn(item) {
    const y = item.y + Math.sin(item.bob) * 4;
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(item.x + 2, y + item.size);
    context.lineTo(item.x + item.size / 2, y + item.size * 0.6);
    context.lineTo(item.x + item.size - 2, y + item.size);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.corn;
    context.beginPath();
    context.ellipse(item.x + item.size / 2, y + item.size / 2, item.size / 3.4, item.size / 2, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawPie(item) {
    const y = item.y + Math.sin(item.bob) * 4;
    context.fillStyle = PALETTE.pieCrust;
    context.beginPath();
    context.moveTo(item.x, y + item.size);
    context.lineTo(item.x + item.size, y + item.size);
    context.lineTo(item.x + item.size * 0.7, y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.pie;
    context.beginPath();
    context.moveTo(item.x + 3, y + item.size - 3);
    context.lineTo(item.x + item.size - 3, y + item.size - 3);
    context.lineTo(item.x + item.size * 0.68, y + 5);
    context.closePath();
    context.fill();
    // A dollop of cream on top, so the slice reads as food, not a triangle.
    circle(item.x + item.size * 0.55, y + 8, 5, '#fff6e0');
  }

  function drawFeather(item, time) {
    const y = item.y + Math.sin(item.bob) * 4;
    const glow = 0.5 + Math.sin(time * 5) * 0.3;
    context.fillStyle = `rgba(255, 217, 77, ${glow})`;
    context.beginPath();
    context.arc(item.x + item.size / 2, y + item.size / 2, item.size * 0.75, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.feather;
    context.beginPath();
    context.ellipse(item.x + item.size / 2, y + item.size / 2, 7, 16, 0.5, 0, Math.PI * 2);
    context.fill();
  }

  /** A falling carving knife: a pulsing red warning on the ground first, then the drop. */
  function drawKnife(knife, time) {
    if (!knife.falling) {
      const pulse = 0.4 + Math.sin(time * 10) * 0.25;
      context.fillStyle = `rgba(255, 90, 60, ${pulse})`;
      context.beginPath();
      context.ellipse(knife.x + KNIFE.width / 2, FIELD.groundY + 6, 26, 7, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = `rgba(255, 90, 60, ${pulse})`;
      context.lineWidth = 3;
      context.setLineDash([6, 6]);
      context.beginPath();
      context.moveTo(knife.x + KNIFE.width / 2, 0);
      context.lineTo(knife.x + KNIFE.width / 2, FIELD.groundY);
      context.stroke();
      context.setLineDash([]);
      return;
    }
    context.save();
    context.translate(knife.x + KNIFE.width / 2, knife.y + KNIFE.height / 2);
    context.rotate(0.12);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-5, -KNIFE.height / 2, 10, 18);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-11, -KNIFE.height / 2 + 18);
    context.lineTo(11, -KNIFE.height / 2 + 18);
    context.lineTo(0, KNIFE.height / 2);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawField(state, time) {
    drawSky(state.scrollX);
    drawBackdrop(state.stage, state.scrollX);
    drawGround(state.stage, state.scrollX);
    for (let index = 0; index < state.haystacks.length; index += 1) {
      const stack = state.haystacks[index];
      if (stack.active) drawHaystack(stack, state.turkey.hidden);
    }
    for (let index = 0; index < state.obstacles.length; index += 1) {
      const item = state.obstacles[index];
      if (!item.active) continue;
      if (item.kind === KIND_FENCE) drawFence(item);
      else if (item.kind === KIND_HAYBALE) drawHaybale(item);
      else if (item.kind === KIND_PUMPKIN) drawPumpkin(item);
      else if (item.kind === KIND_CRATE) drawCrate(item);
      else if (item.kind === KIND_PITCHFORK) drawPitchfork(item);
      else if (item.kind === KIND_OVEN) drawOven(item, time);
      else if (item.kind === KIND_POT) drawPot(item);
    }
    for (let index = 0; index < state.pickups.length; index += 1) {
      const item = state.pickups[index];
      if (!item.active) continue;
      if (item.kind === PICKUP_CORN) drawCorn(item);
      else if (item.kind === PICKUP_PIE) drawPie(item);
      else drawFeather(item, time);
    }
    for (let index = 0; index < state.knives.length; index += 1) {
      const knife = state.knives[index];
      if (knife.active) drawKnife(knife, time);
    }
    drawFarmer(farmerX(), state.turkey.runPhase, state.spotted);
    const turkey = state.turkey;
    if (turkey.invulnerable === 0 || Math.floor(turkey.invulnerable * 10) % 2 === 1) {
      drawTurkey(turkey, turkey.hidden);
    }
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(Math.floor(state.score)), 24, 26, 30, PALETTE.text, 'left');
    const stageName = STAGES[state.stage].name.toUpperCase();
    text(`${stageName}  ·  ${Math.floor(state.distance)} m / ${ESCAPE_DISTANCE} m`, FIELD.width / 2, 26, 30, PALETTE.text, 'center');
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    text('LIVES', firstLife - 12, 26, 26, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      const x = firstLife + life * (LIFE_SIZE + LIFE_GAP);
      const y = 22;
      context.fillStyle = life < state.lives ? '#ff5a6e' : 'rgba(255,255,255,0.25)';
      context.beginPath();
      context.moveTo(x + LIFE_SIZE / 2, y + LIFE_SIZE - 4);
      context.bezierCurveTo(x - 4, y + 8, x + 2, y - 2, x + LIFE_SIZE / 2, y + 5);
      context.bezierCurveTo(x + LIFE_SIZE - 2, y - 2, x + LIFE_SIZE + 4, y + 8, x + LIFE_SIZE / 2, y + LIFE_SIZE - 4);
      context.fill();
    }
    // The farmer meter: how far behind he is. It drains as he closes in.
    const barWidth = 260;
    const barX = FIELD.width - 24 - barWidth;
    const barY = 62;
    const fraction = Math.max(0, Math.min(1, state.farmerGap / 26));
    text('FARMER', barX - 10, barY - 2, 20, state.spotted ? PALETTE.danger : PALETTE.muted, 'right');
    rect(barX, barY, barWidth, 12, 'rgba(0,0,0,0.45)');
    rect(barX, barY, barWidth * fraction, 12, state.spotted ? PALETTE.danger : PALETTE.good);
    context.strokeStyle = 'rgba(255,246,224,0.6)';
    context.lineWidth = 2;
    context.strokeRect(barX, barY, barWidth, 12);
    if (state.spotted) {
      text('SPOTTED! RUN!', FIELD.width / 2, 96, 34, PALETTE.danger, 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20, 10, 2, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 4;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.corn, 'center');
  }

  /** Touch buttons, shown only on narrow screens: JUMP on the right, HIDE on the left. */
  function drawTouchButtons() {
    const buttons = [
      { label: 'JUMP', x: FIELD.width - 110, y: FIELD.height - 120 },
      { label: 'HIDE', x: 110, y: FIELD.height - 120 },
    ];
    for (const button of buttons) {
      context.fillStyle = 'rgba(42, 26, 12, 0.6)';
      context.beginPath();
      context.arc(button.x, button.y, 62, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 3;
      context.stroke();
      text(button.label, button.x, button.y + 8, 24, PALETTE.text, 'center');
    }
    return buttons;
  }

  function drawConfetti(time) {
    const colors = ['#ff5a3c', '#ffd94d', '#7ed957', '#7fb2d9', '#e8a33c'];
    for (let index = 0; index < 60; index += 1) {
      const x = (index * 97 + time * 40) % FIELD.width;
      const y = (index * 53 + time * 120) % FIELD.height;
      context.fillStyle = colors[index % colors.length];
      context.fillRect(x, y, 10, 6);
    }
  }

  const TITLE_LINES = [
    'Thanksgiving dinner is coming —',
    'and YOU are the main course!',
    'Outrun the farmer from the farmyard to the kitchen,',
    'jump the fences, dodge the carving knives, hide in the hay.',
    'Reach the forest 1000 m away and you are FREE.',
    '← → or A D to run  ·  SPACE to jump  ·  S to hide  ·  P to pause',
    '',
  ];
  const PAUSED_LINES = ['The farmer waits for no turkey.'];
  const CAUGHT_LINES = ['', '', 'The farmer caught up with you...'];
  const ESCAPED_LINES = ['', '', 'You made it to the forest — free at last!'];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, time, showTouch) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    let offsetX = 0;
    let offsetY = 0;
    if (shakeTime > 0) {
      offsetX = (Math.random() - 0.5) * 14;
      offsetY = (Math.random() - 0.5) * 10;
      shakeTime = Math.max(0, shakeTime - 0.016);
    }
    context.setTransform(view.scale, 0, 0, view.scale, view.x + offsetX, view.y + offsetY);
    drawField(state, time);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[6] = bestLabel(best);
      drawPanel('TURKEY RUN', TITLE_LINES, 'Press SPACE or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      if (state.escaped) {
        drawConfetti(time);
        ESCAPED_LINES[0] = finalLabel(Math.floor(state.score));
        ESCAPED_LINES[1] = bestLabel(best);
        drawPanel('ESCAPED!', ESCAPED_LINES, 'Press SPACE or click to run again');
      } else {
        CAUGHT_LINES[0] = finalLabel(Math.floor(state.score));
        CAUGHT_LINES[1] = bestLabel(best);
        drawPanel('CAUGHT!', CAUGHT_LINES, 'Press SPACE or click to run again');
      }
    } else if (showTouch) {
      drawTouchButtons();
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    shake() {
      shakeTime = 0.35;
    },
    /** Where the touch buttons are, in playfield coordinates, for hit-testing. */
    touchButtons() {
      return [
        { label: 'JUMP', x: FIELD.width - 110, y: FIELD.height - 120, radius: 62 },
        { label: 'HIDE', x: 110, y: FIELD.height - 120, radius: 62 },
      ];
    },
    /** Convert a pointer event's client coordinates into playfield coordinates. */
    toField(clientX, clientY) {
      const rectBox = canvas.getBoundingClientRect();
      return {
        x: (clientX - rectBox.left) / rectBox.width * FIELD.width,
        y: (clientY - rectBox.top) / rectBox.height * FIELD.height,
      };
    },
  };
}
