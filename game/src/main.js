/**
 * Application bootstrap, keyboard & button controls, and ?shot= screenshot harness.
 * Keyboard turns support WASD / Arrow keys for movement, [1][2][3] for encounter tactics,
 * [E] or [Space] to rest/warm, [R] to retry the same seed, [N] for a new seed, and [M] for audio.
 */

import { createInitialState, pushLog } from './state.js';
import { generatePass } from './world.js';
import { grantGear } from './gear.js';
import { restTurn, stepMove } from './turn.js';
import { resolveEncounterChoice } from './encounters.js';
import { renderGame } from './render.js';
import { stageScreenshotScene } from './shots.js';
import { isMuted, toggleAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const initialSeed = Number.isInteger(seedParam) ? seedParam : 7419;

const elements = {
  canvas: document.getElementById('map-canvas'),
  seedBadge: document.getElementById('seed-badge'),
  phaseBadge: document.getElementById('phase-badge'),
  passRibbon: document.getElementById('pass-ribbon'),
  questName: document.getElementById('quest-name'),
  questStatus: document.getElementById('quest-status'),
  clueBox: document.getElementById('clue-box'),
  turnCounter: document.getElementById('turn-counter'),
  barHp: document.getElementById('bar-hp'),
  valHp: document.getElementById('val-hp'),
  barWarmth: document.getElementById('bar-warmth'),
  valWarmth: document.getElementById('val-warmth'),
  barStamina: document.getElementById('bar-stamina'),
  valStamina: document.getElementById('val-stamina'),
  echoLabel: document.getElementById('echo-label'),
  regionProgress: document.getElementById('region-progress'),
  gearCount: document.getElementById('gear-count'),
  gearList: document.getElementById('gear-list'),
  regionTitle: document.getElementById('region-title'),
  deck: document.getElementById('deck'),
  srStatus: document.getElementById('sr-status'),
  btnWait: document.getElementById('btn-wait'),
  btnRetry: document.getElementById('btn-retry'),
  btnNew: document.getElementById('btn-new'),
  btnMute: document.getElementById('btn-mute'),
};

let state = null;

function startFreshRun(seed) {
  state = createInitialState(seed);
  generatePass(state);
  grantGear(state, 'piton', 2);
  grantGear(state, 'lantern', 2);
  pushLog(state, `Set out from Trailhead (1/9) on Seed #${state.seed}. Seek Gear (&) & Clue (!).`, 'info');
  redraw();
}

function redraw() {
  renderGame(state, elements, {
    onRedraw: redraw,
    onRetry: () => startFreshRun(state.seed),
    onNewSeed: () => startFreshRun(Math.floor(1000 + Math.random() * 8999)),
  });
  const region = state.regions[state.regionIndex];
  elements.srStatus.textContent = `Region ${region.id}/9 ${region.name}, HP ${state.player.hp}, Warmth ${state.player.warmth}`;
}

if (shotParam) {
  state = stageScreenshotScene(shotParam, initialSeed);
  let paints = 0;
  function paintShot() {
    redraw();
    paints += 1;
    if (paints < 2) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintShot);
} else {
  startFreshRun(initialSeed);

  window.addEventListener('resize', redraw);
  elements.btnWait.addEventListener('click', () => { if (restTurn(state)) redraw(); });
  elements.btnRetry.addEventListener('click', () => startFreshRun(state.seed));
  elements.btnNew.addEventListener('click', () => startFreshRun(Math.floor(1000 + Math.random() * 8999)));
  elements.btnMute.addEventListener('click', () => {
    const nowMuted = toggleAudio();
    elements.btnMute.textContent = `[M] Audio: ${nowMuted ? 'Off' : 'On'}`;
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }

    if (key === 'm') {
      const nowMuted = toggleAudio();
      elements.btnMute.textContent = `[M] Audio: ${nowMuted ? 'Off' : 'On'}`;
      return;
    }
    if (key === 'r') {
      startFreshRun(state.seed);
      return;
    }
    if (key === 'n') {
      startFreshRun(Math.floor(1000 + Math.random() * 8999));
      return;
    }

    if (state.activeEncounter) {
      if (key === '1' || key === '2' || key === '3') {
        if (resolveEncounterChoice(state, Number(key) - 1)) redraw();
      }
      return;
    }

    if (key === 'w' || key === 'arrowup') { if (stepMove(state, 0, -1)) redraw(); }
    else if (key === 's' || key === 'arrowdown') { if (stepMove(state, 0, 1)) redraw(); }
    else if (key === 'a' || key === 'arrowleft') { if (stepMove(state, -1, 0)) redraw(); }
    else if (key === 'd' || key === 'arrowright') { if (stepMove(state, 1, 0)) redraw(); }
    else if (key === 'e' || key === ' ') { if (restTurn(state)) redraw(); }
  });
}
