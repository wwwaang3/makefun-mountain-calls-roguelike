/**
 * High-DPI ASCII map renderer and responsive HUD synchronization.
 * Draws the 28x11 alpine grid with luminous tile contrast, ambient warmth halos,
 * and altered Return Descent atmosphere, while keeping HUD panels legible at thumbnail scale.
 */

import {
  MAP_COLS,
  MAP_ROWS,
  OUTCOME_VICTORY,
  PHASE_ENDED,
  PHASE_RETURN,
} from './state.js';
import { GEAR_CATALOG, GEAR_ORDER } from './gear.js';
import { canUseOption, resolveEncounterChoice } from './encounters.js';

const TILE_STYLES = {
  '#': { fg: '#5a6b80', bg: '#131922', bold: false },
  'T': { fg: '#4ea86d', bg: '#0c1812', bold: true },
  '.': { fg: '#445366', bg: '#0a0e14', bold: false },
  ',': { fg: '#a89f91', bg: '#141311', bold: false },
  '~': { fg: '#66d9ef', bg: '#0b1e29', bold: true },
  '^': { fg: '#c8a675', bg: '#17130f', bold: true },
  '%': { fg: '#fb923c', bg: '#24140d', bold: true },
  '=': { fg: '#facc15', bg: '#1f1a0d', bold: true },
  'v': { fg: '#394f6e', bg: '#05080d', bold: false },
  ';': { fg: '#cbd5e1', bg: '#16202e', bold: true },
  '*': { fg: '#ff8a3d', bg: '#2b1408', bold: true },
  '+': { fg: '#fb7185', bg: '#261017', bold: true },
  '&': { fg: '#34d399', bg: '#0b221a', bold: true },
  '!': { fg: '#38bdf8', bg: '#0c2030', bold: true },
  'E': { fg: '#f87171', bg: '#2c1014', bold: true },
  'Ω': { fg: '#f59e0b', bg: '#2c1c07', bold: true },
  '<': { fg: '#93c5fd', bg: '#111d2c', bold: true },
  '>': { fg: '#93c5fd', bg: '#111d2c', bold: true },
};

/** Render both the high-DPI ASCII canvas and all surrounding tactical HUD panels. */
export function renderGame(state, elements, callbacks) {
  drawAsciiCanvas(state, elements.canvas);
  syncTopBar(state, elements);
  syncPassRibbon(state, elements.passRibbon);
  syncSidebar(state, elements);
  syncDeck(state, elements.deck, callbacks);
}

/** Paint the 28x11 ASCII grid cleanly scaled to devicePixelRatio with atmospheric lighting. */
function drawAsciiCanvas(state, canvas) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(640, Math.round(rect.width || 880));
  const height = Math.max(280, Math.round(rect.height || 340));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
    canvas.width = width * dpr;
    canvas.height = height * dpr;
  }

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const isReturn = state.phase === PHASE_RETURN || (state.phase === PHASE_ENDED && state.quest?.settled);
  ctx.fillStyle = isReturn ? '#0b0912' : '#080b0f';
  ctx.fillRect(0, 0, width, height);

  const padX = 14;
  const padY = 10;
  const cellW = (width - padX * 2) / MAP_COLS;
  const cellH = (height - padY * 2) / MAP_ROWS;
  const fontSize = Math.max(16, Math.min(22, Math.floor(Math.min(cellW * 0.78, cellH * 0.78))));

  const region = state.regions[state.regionIndex];
  if (!region) return;

  // Ambient subtle atmospheric wash for Return Descent or Ice Shelf
  if (isReturn) {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, 'rgba(139, 92, 246, 0.08)');
    grad.addColorStop(1, 'rgba(220, 38, 38, 0.06)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let y = 0; y < MAP_ROWS; y++) {
    for (let x = 0; x < MAP_COLS; x++) {
      const ch = region.grid[y][x];
      const px = padX + x * cellW;
      const py = padY + y * cellH;
      const cx = px + cellW / 2;
      const cy = py + cellH / 2;

      const style = TILE_STYLES[ch] ?? TILE_STYLES['.'];
      ctx.fillStyle = style.bg;
      ctx.fillRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1);

      // Subtle warm glow behind player @, braziers *, and Vault Ω
      if ((x === state.player.x && y === state.player.y) || ch === '*' || ch === 'Ω') {
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cellW * 1.1);
        const tint = ch === '*' ? 'rgba(255, 138, 61, 0.28)' : 'rgba(247, 185, 85, 0.25)';
        glow.addColorStop(0, tint);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(px - cellW * 0.4, py - cellH * 0.4, cellW * 1.8, cellH * 1.8);
      }

      if (x === state.player.x && y === state.player.y) {
        ctx.fillStyle = '#2b2009';
        ctx.fillRect(px + 1, py + 1, cellW - 2, cellH - 2);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 1.5, py + 1.5, cellW - 3, cellH - 3);
        ctx.font = `800 ${fontSize + 2}px Menlo, Monaco, Consolas, monospace`;
        ctx.fillStyle = '#fde047';
        ctx.fillText('@', cx, cy + 1);
      } else {
        ctx.font = `${style.bold ? '800' : '600'} ${fontSize}px Menlo, Monaco, Consolas, monospace`;
        ctx.fillStyle = style.fg;
        ctx.fillText(ch, cx, cy + 1);
      }
    }
  }

  // Subtle Return Descent snow streaks overlay (visual cue for altered pass)
  if (isReturn) {
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.18)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 97 + state.turn * 17) % (width - 40)) + 20;
      const sy = ((i * 53 + state.turn * 11) % (height - 24)) + 12;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 12, sy + 7);
      ctx.stroke();
    }
  }
}

function syncTopBar(state, el) {
  const region = state.regions[state.regionIndex];
  el.seedBadge.textContent = `SEED #${state.seed}`;
  el.phaseBadge.className = 'pill';
  if (state.phase === PHASE_ENDED) {
    el.phaseBadge.classList.add('phase-ended');
    el.phaseBadge.textContent = state.outcome === OUTCOME_VICTORY ? 'VICTORY' : 'FALLEN';
  } else if (state.phase === PHASE_RETURN) {
    el.phaseBadge.classList.add('phase-return');
    el.phaseBadge.textContent = `RETURN DESCENT ${region.id}/9`;
  } else {
    el.phaseBadge.textContent = `ASCENT ${region.id}/9`;
  }

  const alteredNote = region.collapsed
    ? ' [COLLAPSED]'
    : region.altered
      ? ' [ALTERED]'
      : '';
  const altPart = (region.collapsed || region.altered) ? '' : ` (${region.alt})`;
  el.regionTitle.textContent = `${region.id}/9 ${region.name}${altPart} · ${region.weather}${alteredNote}`;
}

function syncPassRibbon(state, container) {
  container.innerHTML = '';
  for (const r of state.regions) {
    const node = document.createElement('div');
    node.className = 'reg-node';
    if (r.index === state.regionIndex) node.classList.add('active');
    else if (r.collapsed) node.classList.add('collapsed');
    else if (r.altered) node.classList.add('altered');
    else if (r.visited) node.classList.add('visited');

    let tag = '';
    if (r.index === state.regionIndex) tag = '@';
    else if (r.collapsed) tag = 'X';
    else if (r.altered) tag = '!';
    else if (r.index === 8) tag = state.quest?.settled ? '✓' : 'Ω';
    else if (r.visited) tag = '✓';

    node.innerHTML = `
      <div class="reg-top"><span>${r.id}/9</span><span>${tag}</span></div>
      <div class="reg-name">${r.name}</div>
    `;
    container.appendChild(node);
  }
}

function syncSidebar(state, el) {
  const q = state.quest;
  el.questName.textContent = q.title;
  el.questStatus.textContent = q.settled ? 'SETTLED ✓' : 'ACTIVE';
  el.questStatus.style.color = q.settled ? '#6ee7b7' : '#f7b955';

  if (state.clueVerified) {
    el.clueBox.innerHTML = `<span class="clue-tag verified">VERIFIED CLUE:</span> ${q.trueClue.replace(/^True Clue:\s*/i, '')}`;
  } else {
    el.clueBox.innerHTML = `<span class="clue-tag">CLUE RUMOR:</span> ${q.rumor.replace(/^Rumor:\s*/i, '')}`;
  }

  el.turnCounter.textContent = `TURN ${state.turn}`;
  const { hp, maxHp, warmth, maxWarmth, stamina, maxStamina } = state.player;
  el.barHp.style.width = `${Math.round((hp / maxHp) * 100)}%`;
  el.valHp.textContent = `${hp}/${maxHp}`;
  el.barWarmth.style.width = `${Math.round((warmth / maxWarmth) * 100)}%`;
  el.valWarmth.textContent = `${warmth}/${maxWarmth}`;
  el.barStamina.style.width = `${Math.round((stamina / maxStamina) * 100)}%`;
  el.valStamina.textContent = `${stamina}/${maxStamina}`;

  const echoDesc = state.alertness === 0 ? 'Calm' : state.alertness === 1 ? 'Stirred' : 'Waking';
  el.echoLabel.textContent = `Mountain Echo: ${echoDesc} (${state.alertness})`;
  el.regionProgress.textContent = state.phase === PHASE_RETURN
    ? `Return ${state.regionIndex + 1}→1`
    : `Peak ${state.highestRegion + 1}/9`;

  const carriedCount = GEAR_ORDER.filter((id) => Boolean(state.gear[id])).length;
  el.gearCount.textContent = `${carriedCount}/6`;
  el.gearList.innerHTML = '';

  for (const id of GEAR_ORDER) {
    const def = GEAR_CATALOG[id];
    const owned = state.gear[id];
    const item = document.createElement('div');
    item.className = owned ? 'gear-item' : 'gear-item empty';
    const chargeText = !owned
      ? 'Not Found'
      : owned.charges === null
        ? 'Equipped'
        : `x${owned.charges} left`;
    item.innerHTML = `
      <div class="gear-head"><span>${def.code} ${def.name}</span><span>${chargeText}</span></div>
      <div class="gear-desc">Gates: ${def.gates}</div>
    `;
    el.gearList.appendChild(item);
  }
}

function syncDeck(state, deck, callbacks) {
  deck.innerHTML = '';

  if (state.phase === PHASE_ENDED) {
    const isWin = state.outcome === OUTCOME_VICTORY;
    const region = state.regions[state.regionIndex];
    const uniqueGear = [...new Set(state.gearLog)];
    const gearSummary = uniqueGear.slice(-3).join(' · ') || 'Basic kit';
    const wrap = document.createElement('div');
    wrap.className = 'outcome-panel';
    wrap.innerHTML = `
      <div class="outcome-banner ${isWin ? 'victory' : ''}">
        <div>
          <div class="outcome-title">${state.outcomeTitle}</div>
          <div class="outcome-cause">${state.outcomeCause}</div>
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <button id="deck-retry" class="btn" type="button">[R] Retry Seed #${state.seed}</button>
          <button id="deck-new" class="btn" type="button">[N] New Seed</button>
        </div>
      </div>
      <div class="outcome-stats">
        <div><strong>Seed:</strong> #${state.seed}</div>
        <div><strong>Final Region:</strong> ${region.id}/9 (${region.name})</div>
        <div><strong>Quest:</strong> ${state.quest.title}</div>
        <div><strong>Quest Status:</strong> ${state.quest.settled ? 'Settled ✓' : 'Unfinished'}</div>
        <div><strong>Peak Reached:</strong> Region ${state.highestRegion + 1}/9</div>
        <div><strong>Turns Survived:</strong> ${state.turn}</div>
        <div><strong>Tactics Resolved:</strong> ${state.encountersResolved}</div>
        <div><strong>Gear Log:</strong> ${gearSummary}</div>
      </div>
    `;
    deck.appendChild(wrap);
    wrap.querySelector('#deck-retry').addEventListener('click', callbacks.onRetry);
    wrap.querySelector('#deck-new').addEventListener('click', callbacks.onNewSeed);
    return;
  }

  if (state.activeEncounter) {
    const enc = state.activeEncounter;
    const head = document.createElement('div');
    head.className = 'encounter-head';
    head.innerHTML = `
      <span class="encounter-title">ORDINARY ENCOUNTER: ${enc.name}</span>
      <span class="encounter-sub">${enc.prompt}</span>
    `;
    deck.appendChild(head);

    const grid = document.createElement('div');
    grid.className = 'choices-grid';
    enc.options.forEach((opt, index) => {
      const check = canUseOption(state, opt);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = check.ok ? 'choice-card' : 'choice-card locked';
      btn.disabled = !check.ok;

      let tagHtml = '<span class="choice-tag cost">ALWAYS READY</span>';
      if (opt.gear) {
        const gearName = GEAR_CATALOG[opt.gear]?.name ?? opt.gear;
        if (!check.ok) tagHtml = `<span class="choice-tag missing">NEED ${gearName.toUpperCase()}</span>`;
        else if (opt.gearCost > 0) tagHtml = `<span class="choice-tag">${gearName.toUpperCase()} (-${opt.gearCost})</span>`;
        else tagHtml = `<span class="choice-tag">${gearName.toUpperCase()}</span>`;
      } else if (opt.preferGear && state.gear[opt.preferGear]) {
        tagHtml = `<span class="choice-tag">${GEAR_CATALOG[opt.preferGear].name.toUpperCase()} BONUS</span>`;
      }

      btn.innerHTML = `
        <div>
          <div class="choice-top">
            <span class="choice-key">[${opt.key}] OPTION ${opt.key}</span>
            ${tagHtml}
          </div>
          <div class="choice-label">${opt.label}</div>
          <div class="choice-effect">${opt.effect}</div>
        </div>
        <div class="choice-tradeoff">Trade-off: ${opt.tradeoff}</div>
      `;
      btn.addEventListener('click', () => {
        if (resolveEncounterChoice(state, index)) callbacks.onRedraw();
      });
      grid.appendChild(btn);
    });
    deck.appendChild(grid);
    return;
  }

  // Normal exploration deck: Field Log + Quick Tactical Reference
  const exp = document.createElement('div');
  exp.className = 'explore-deck';

  const logCol = document.createElement('div');
  logCol.className = 'log-list';
  for (const entry of state.logs.slice(0, 6)) {
    const row = document.createElement('div');
    row.className = `log-entry ${entry.tone}`;
    row.textContent = `[T${entry.turn}] ${entry.text}`;
    logCol.appendChild(row);
  }
  exp.appendChild(logCol);

  const helpCol = document.createElement('div');
  helpCol.className = 'help-box';
  helpCol.innerHTML = `
    <div><strong>PASS TACTICS &amp; GATING</strong></div>
    <div>• <strong>Crampons [C]</strong> prevent slips on Glazed Ice (<code>~</code>) &amp; Scree (<code>^</code>).</div>
    <div>• <strong>Iron Pitons [P]</strong> rig permanent Ropes (<code>=</code>) at Belay Drops (<code>%</code>).</div>
    <div>• <strong>Wolf-Pelt Cloak [K]</strong> blocks Whiteout Gale (<code>;</code>) warmth loss.</div>
    <div>• Step onto <code>E</code> for 3-choice encounters · Reach <code>Ω</code> in 9/9 then return to <code>&lt;</code> in 1/9.</div>
  `;
  exp.appendChild(helpCol);
  deck.appendChild(exp);
}
