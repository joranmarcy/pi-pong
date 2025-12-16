(() => {
  const STORAGE_KEY = 'pi-pong:v1';

  /** @typedef {'A'|'B'} Side */

  const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

  const els = {
    nameA: /** @type {HTMLInputElement} */ ($('nameA')),
    nameB: /** @type {HTMLInputElement} */ ($('nameB')),
    scoreA: $('scoreA'),
    scoreB: $('scoreB'),
    gamesA: $('gamesA'),
    gamesB: $('gamesB'),
    serveA: $('serveA'),
    serveB: $('serveB'),
    status: $('status'),
    ruleHint: $('ruleHint'),

    btnPlusA: $('btnPlusA'),
    btnPlusB: $('btnPlusB'),
    btnMinusA: $('btnMinusA'),
    btnMinusB: $('btnMinusB'),
    btnUndo: $('btnUndo'),
    btnRedo: $('btnRedo'),
    btnNewGame: $('btnNewGame'),
    btnResetMatch: $('btnResetMatch'),
    btnSwapSides: $('btnSwapSides'),
    btnToggleServer: $('btnToggleServer'),

    btnSettings: $('btnSettings'),
    btnCloseSettings: $('btnCloseSettings'),
    overlay: $('overlay'),
    sheet: $('settingsSheet'),

    targetPoints: /** @type {HTMLSelectElement} */ ($('targetPoints')),
    winBy: /** @type {HTMLSelectElement} */ ($('winBy')),
    bestOf: /** @type {HTMLSelectElement} */ ($('bestOf')),
    startingServer: /** @type {HTMLSelectElement} */ ($('startingServer')),
    serveEvery: /** @type {HTMLSelectElement} */ ($('serveEvery')),
    autoSwap: /** @type {HTMLSelectElement} */ ($('autoSwap')),
    btnFullscreen: $('btnFullscreen')
  };

  const defaultState = () => ({
    names: { A: 'Player A', B: 'Player B' },
    points: { A: 0, B: 0 },
    games: { A: 0, B: 0 },
    currentServer: /** @type {Side} */ ('A'),
    startingServerNextGame: /** @type {Side} */ ('A'),
    swapped: false,
    settings: {
      targetPoints: 11,
      winBy: 2,
      bestOf: 3,
      serveEvery: 2,
      autoSwap: true
    }
  });

  /** @typedef {{ state: ReturnType<typeof defaultState>, ts: number }} Snapshot */

  /** @type {Snapshot[]} */
  let undoStack = [];
  /** @type {Snapshot[]} */
  let redoStack = [];

  let state = loadState() ?? defaultState();

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed;
    } catch {
      return null;
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function pushUndo() {
    undoStack.push({ state: clone(state), ts: Date.now() });
    if (undoStack.length > 50) undoStack.shift();
    redoStack = [];
  }

  function setStatus(text) {
    els.status.textContent = text;
  }

  function totalPoints() {
    return state.points.A + state.points.B;
  }

  function isDeuce() {
    const t = state.settings.targetPoints;
    return state.points.A >= t - 1 && state.points.B >= t - 1;
  }

  function serverForPointTotal(pointTotal) {
    const first = state.startingServerNextGame;
    const interval = isDeuce() ? 1 : state.settings.serveEvery;
    const flips = Math.floor(pointTotal / interval);
    if (flips % 2 === 0) return first;
    return first === 'A' ? 'B' : 'A';
  }

  function recomputeServer() {
    state.currentServer = serverForPointTotal(totalPoints());
  }

  function gameWinningSide() {
    const t = state.settings.targetPoints;
    const w = state.settings.winBy;
    const a = state.points.A;
    const b = state.points.B;

    if (a >= t || b >= t) {
      if (Math.abs(a - b) >= w) return a > b ? 'A' : 'B';
    }
    return null;
  }

  function matchWinningSide() {
    const needed = Math.ceil(state.settings.bestOf / 2);
    if (state.games.A >= needed) return 'A';
    if (state.games.B >= needed) return 'B';
    return null;
  }

  function startNewGame({ carryStartingServer = true } = {}) {
    const winner = gameWinningSide();
    if (winner) state.games[winner] += 1;

    state.points.A = 0;
    state.points.B = 0;

    if (!carryStartingServer) {
      state.startingServerNextGame = state.startingServerNextGame === 'A' ? 'B' : 'A';
    }

    if (state.settings.autoSwap) state.swapped = !state.swapped;

    recomputeServer();

    const matchWinner = matchWinningSide();
    if (matchWinner) {
      setStatus(`${displayName(matchWinner)} wins the match`);
    } else if (winner) {
      setStatus(`${displayName(winner)} wins the game`);
    } else {
      setStatus('New game');
    }
  }

  function displayName(side) {
    return state.names[side];
  }

  function applyPoint(side, delta) {
    const other = side === 'A' ? 'B' : 'A';
    const matchWinner = matchWinningSide();
    if (matchWinner) return;

    const next = state.points[side] + delta;
    if (next < 0) return;

    pushUndo();

    state.points[side] = next;

    const gw = gameWinningSide();
    if (gw) {
      // freeze server display for the winning point, then let user tap "New game"
      setStatus(`${displayName(gw)} wins the game — tap “New game”`);
    } else {
      setStatus(`${displayName(state.currentServer)} to serve`);
    }

    recomputeServer();
    saveState();
    render();

    // Auto-advance to next game if match is not over and someone won.
    if (gw) {
      // keep the same starting server unless user toggles it in settings
    }
  }

  function undo() {
    const snap = undoStack.pop();
    if (!snap) return;
    redoStack.push({ state: clone(state), ts: Date.now() });
    state = clone(snap.state);
    saveState();
    render();
  }

  function redo() {
    const snap = redoStack.pop();
    if (!snap) return;
    undoStack.push({ state: clone(state), ts: Date.now() });
    state = clone(snap.state);
    saveState();
    render();
  }

  function resetMatch() {
    pushUndo();
    const names = clone(state.names);
    const settings = clone(state.settings);
    const starting = state.startingServerNextGame;
    state = defaultState();
    state.names = names;
    state.settings = settings;
    state.startingServerNextGame = starting;
    recomputeServer();
    setStatus('Reset');
    saveState();
    render();
  }

  function swapSides() {
    pushUndo();
    state.swapped = !state.swapped;
    saveState();
    render();
  }

  function toggleServerNow() {
    pushUndo();
    state.startingServerNextGame = state.startingServerNextGame === 'A' ? 'B' : 'A';
    recomputeServer();
    saveState();
    render();
  }

  function updateSettingsFromUI() {
    pushUndo();
    state.settings.targetPoints = parseInt(els.targetPoints.value, 10);
    state.settings.winBy = parseInt(els.winBy.value, 10);
    state.settings.bestOf = parseInt(els.bestOf.value, 10);
    state.settings.serveEvery = parseInt(els.serveEvery.value, 10);
    state.settings.autoSwap = els.autoSwap.value === 'on';
    state.startingServerNextGame = /** @type {Side} */ (els.startingServer.value);

    recomputeServer();
    saveState();
    render();
  }

  function syncUIFromState() {
    els.nameA.value = state.names.A;
    els.nameB.value = state.names.B;

    els.targetPoints.value = String(state.settings.targetPoints);
    els.winBy.value = String(state.settings.winBy);
    els.bestOf.value = String(state.settings.bestOf);
    els.serveEvery.value = String(state.settings.serveEvery);
    els.autoSwap.value = state.settings.autoSwap ? 'on' : 'off';
    els.startingServer.value = state.startingServerNextGame;
  }

  function render() {
    const left = state.swapped ? 'B' : 'A';
    const right = state.swapped ? 'A' : 'B';

    els.scoreA.textContent = String(state.points[left]);
    els.scoreB.textContent = String(state.points[right]);

    els.gamesA.textContent = String(state.games[left]);
    els.gamesB.textContent = String(state.games[right]);

    els.serveA.classList.toggle('on', state.currentServer === left);
    els.serveB.classList.toggle('on', state.currentServer === right);

    els.ruleHint.textContent = `${state.settings.targetPoints} pts · win by ${state.settings.winBy} · serve: every ${state.settings.serveEvery}${isDeuce() ? ' (deuce: 1)' : ''}`;

    const matchWinner = matchWinningSide();
    if (matchWinner) {
      setStatus(`${displayName(matchWinner)} wins the match`);
    } else {
      const gw = gameWinningSide();
      if (gw) setStatus(`${displayName(gw)} wins the game — tap “New game”`);
      else setStatus(`${displayName(state.currentServer)} to serve`);
    }

    els.btnUndo.disabled = undoStack.length === 0;
    els.btnRedo.disabled = redoStack.length === 0;

    // update displayed names according to swap
    els.nameA.value = state.names[left];
    els.nameB.value = state.names[right];

    // update starting server selector to show true A/B, not swapped
    els.startingServer.value = state.startingServerNextGame;

    // keep settings selects in sync when needed
    els.targetPoints.value = String(state.settings.targetPoints);
    els.winBy.value = String(state.settings.winBy);
    els.bestOf.value = String(state.settings.bestOf);
    els.serveEvery.value = String(state.settings.serveEvery);
    els.autoSwap.value = state.settings.autoSwap ? 'on' : 'off';
  }

  function openSettings(open) {
    els.overlay.classList.toggle('hidden', !open);
    els.sheet.classList.toggle('hidden', !open);
    els.overlay.setAttribute('aria-hidden', open ? 'false' : 'true');
  }

  async function requestFullscreen() {
    const el = document.documentElement;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {
      // ignore (often blocked without user gesture)
    }
  }

  function bind() {
    els.btnPlusA.addEventListener('click', () => {
      const side = state.swapped ? 'B' : 'A';
      applyPoint(side, +1);
    });
    els.btnPlusB.addEventListener('click', () => {
      const side = state.swapped ? 'A' : 'B';
      applyPoint(side, +1);
    });

    els.btnMinusA.addEventListener('click', () => {
      const side = state.swapped ? 'B' : 'A';
      applyPoint(side, -1);
    });
    els.btnMinusB.addEventListener('click', () => {
      const side = state.swapped ? 'A' : 'B';
      applyPoint(side, -1);
    });

    els.btnUndo.addEventListener('click', undo);
    els.btnRedo.addEventListener('click', redo);

    els.btnNewGame.addEventListener('click', () => {
      pushUndo();
      startNewGame();
      saveState();
      render();
    });

    els.btnResetMatch.addEventListener('click', resetMatch);
    els.btnSwapSides.addEventListener('click', swapSides);
    els.btnToggleServer.addEventListener('click', toggleServerNow);

    els.btnSettings.addEventListener('click', () => {
      syncUIFromState();
      openSettings(true);
    });

    els.btnCloseSettings.addEventListener('click', () => openSettings(false));
    els.overlay.addEventListener('click', () => openSettings(false));

    const settingsInputs = [els.targetPoints, els.winBy, els.bestOf, els.startingServer, els.serveEvery, els.autoSwap];
    settingsInputs.forEach((el) => el.addEventListener('change', updateSettingsFromUI));

    els.btnFullscreen.addEventListener('click', requestFullscreen);

    // Names editing: store against actual side, regardless of swap
    els.nameA.addEventListener('change', () => {
      pushUndo();
      const left = state.swapped ? 'B' : 'A';
      state.names[left] = els.nameA.value.trim() || (left === 'A' ? 'Player A' : 'Player B');
      saveState();
      render();
    });
    els.nameB.addEventListener('change', () => {
      pushUndo();
      const right = state.swapped ? 'A' : 'B';
      state.names[right] = els.nameB.value.trim() || (right === 'A' ? 'Player A' : 'Player B');
      saveState();
      render();
    });

    // Prevent double-tap zoom, etc.
    document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  }

  // init
  if (!state.names?.A) state = defaultState();

  // normalize older saved state
  state.settings = {
    ...defaultState().settings,
    ...(state.settings ?? {})
  };
  state.names = {
    ...defaultState().names,
    ...(state.names ?? {})
  };
  state.points = { A: state.points?.A ?? 0, B: state.points?.B ?? 0 };
  state.games = { A: state.games?.A ?? 0, B: state.games?.B ?? 0 };
  state.startingServerNextGame = state.startingServerNextGame === 'B' ? 'B' : 'A';
  state.swapped = !!state.swapped;

  recomputeServer();
  bind();
  render();
  saveState();
})();
