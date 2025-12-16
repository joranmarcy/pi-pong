const STORAGE_KEY = 'pi-pong:v1';

function clampNonNeg(n) {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.floor(n));
}

function defaultState() {
  return {
    p1: { name: 'Player 1', score: 0 },
    p2: { name: 'Player 2', score: 0 },
    server: 'p1',
    settings: {
      pointsToWin: 11,
      winByTwo: true,
      autoServer: true
    },
    // used for auto-server
    scoreHistory: [] // array of { p1, p2, server }
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return {
      ...defaultState(),
      ...parsed,
      p1: { ...defaultState().p1, ...(parsed.p1 || {}) },
      p2: { ...defaultState().p2, ...(parsed.p2 || {}) },
      settings: { ...defaultState().settings, ...(parsed.settings || {}) },
      scoreHistory: Array.isArray(parsed.scoreHistory) ? parsed.scoreHistory : []
    };
  } catch {
    return defaultState();
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function totalPoints(state) {
  return (state.p1.score || 0) + (state.p2.score || 0);
}

function isDeuce(state) {
  const { pointsToWin } = state.settings;
  return state.p1.score >= pointsToWin - 1 && state.p2.score >= pointsToWin - 1;
}

function pointsNeededToWin(state) {
  const { pointsToWin, winByTwo } = state.settings;
  if (!winByTwo) return pointsToWin;
  // win by 2: minimum is pointsToWin, but at deuce it extends
  const maxScore = Math.max(state.p1.score, state.p2.score);
  const minTarget = pointsToWin;
  if (maxScore < minTarget) return minTarget;
  return Math.max(minTarget, Math.min(state.p1.score, state.p2.score) + 2);
}

function winner(state) {
  const target = pointsNeededToWin(state);
  if (state.p1.score >= target && state.p1.score - state.p2.score >= (state.settings.winByTwo ? 2 : 1)) return 'p1';
  if (state.p2.score >= target && state.p2.score - state.p1.score >= (state.settings.winByTwo ? 2 : 1)) return 'p2';
  return null;
}

function computeAutoServer(state) {
  if (!state.settings.autoServer) return state.server;

  // Common table tennis rule: switch every 2 points; at deuce switch every point.
  const total = totalPoints(state);
  const interval = isDeuce(state) ? 1 : 2;

  // Assume p1 starts serving at total=0.
  const blocks = Math.floor(total / interval);
  return (blocks % 2 === 0) ? 'p1' : 'p2';
}

function setStatus(text) {
  const el = document.getElementById('status');
  el.textContent = text || '';
}

function render(state) {
  document.getElementById('p1Name').textContent = state.p1.name;
  document.getElementById('p2Name').textContent = state.p2.name;
  document.getElementById('p1Score').textContent = String(state.p1.score);
  document.getElementById('p2Score').textContent = String(state.p2.score);

  document.getElementById('p1Server').hidden = state.server !== 'p1';
  document.getElementById('p2Server').hidden = state.server !== 'p2';

  document.getElementById('pointsToWin').value = String(state.settings.pointsToWin);
  document.getElementById('winByTwo').checked = !!state.settings.winByTwo;
  document.getElementById('autoServer').checked = !!state.settings.autoServer;

  document.getElementById('targetPoints').textContent = String(state.settings.pointsToWin);

  const w = winner(state);
  if (w) {
    setStatus(`${w === 'p1' ? state.p1.name : state.p2.name} wins!`);
  } else {
    const servingName = state.server === 'p1' ? state.p1.name : state.p2.name;
    setStatus(`${servingName} serves`);
  }
}

function pushHistory(state) {
  state.scoreHistory.push({
    p1: state.p1.score,
    p2: state.p2.score,
    server: state.server
  });
  if (state.scoreHistory.length > 200) state.scoreHistory.shift();
}

function applyScoreChange(state, which, delta) {
  if (winner(state)) return; // lock after win

  pushHistory(state);

  if (which === 'p1') state.p1.score = clampNonNeg(state.p1.score + delta);
  if (which === 'p2') state.p2.score = clampNonNeg(state.p2.score + delta);

  // auto server recalculation (p1 starts serving by convention)
  state.server = computeAutoServer(state);
}

function toggleServer(state) {
  pushHistory(state);
  state.server = state.server === 'p1' ? 'p2' : 'p1';
}

function swapSides(state) {
  pushHistory(state);
  const tmp = state.p1;
  state.p1 = state.p2;
  state.p2 = tmp;
  state.server = state.server === 'p1' ? 'p2' : 'p1';
}

function resetMatch(state) {
  const fresh = defaultState();
  // keep names + settings
  fresh.p1.name = state.p1.name;
  fresh.p2.name = state.p2.name;
  fresh.settings = { ...state.settings };
  return fresh;
}

function promptName(current) {
  const name = window.prompt('Player name:', current);
  if (name == null) return null;
  const trimmed = String(name).trim();
  return trimmed.length ? trimmed : current;
}

function setup() {
  let state = loadState();
  // ensure server is consistent with settings
  state.server = state.settings.autoServer ? computeAutoServer(state) : state.server;
  render(state);

  const commit = () => {
    saveState(state);
    render(state);
  };

  document.getElementById('p1Plus').addEventListener('click', () => { applyScoreChange(state, 'p1', +1); commit(); });
  document.getElementById('p1Minus').addEventListener('click', () => { applyScoreChange(state, 'p1', -1); commit(); });
  document.getElementById('p2Plus').addEventListener('click', () => { applyScoreChange(state, 'p2', +1); commit(); });
  document.getElementById('p2Minus').addEventListener('click', () => { applyScoreChange(state, 'p2', -1); commit(); });

  document.getElementById('toggleServer').addEventListener('click', () => {
    if (state.settings.autoServer) {
      // If auto-server is on, toggling server means turning it off and flipping.
      state.settings.autoServer = false;
      toggleServer(state);
    } else {
      toggleServer(state);
    }
    commit();
  });

  document.getElementById('swapSides').addEventListener('click', () => { swapSides(state); commit(); });
  document.getElementById('reset').addEventListener('click', () => { state = resetMatch(state); commit(); });

  document.getElementById('p1Name').addEventListener('click', () => {
    const n = promptName(state.p1.name);
    if (n) { state.p1.name = n; commit(); }
  });

  document.getElementById('p2Name').addEventListener('click', () => {
    const n = promptName(state.p2.name);
    if (n) { state.p2.name = n; commit(); }
  });

  const settingsDialog = document.getElementById('settingsDialog');
  document.getElementById('settingsBtn').addEventListener('click', () => settingsDialog.showModal());

  document.getElementById('saveSettings').addEventListener('click', () => {
    pushHistory(state);
    const pointsToWin = clampNonNeg(Number(document.getElementById('pointsToWin').value)) || 11;
    state.settings.pointsToWin = Math.max(1, pointsToWin);
    state.settings.winByTwo = document.getElementById('winByTwo').checked;
    state.settings.autoServer = document.getElementById('autoServer').checked;
    state.server = state.settings.autoServer ? computeAutoServer(state) : state.server;
    commit();
  });

  document.getElementById('fullscreenBtn').addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  });

  // Keyboard shortcuts (helpful during dev)
  window.addEventListener('keydown', (e) => {
    if (e.key === '1') { applyScoreChange(state, 'p1', +1); commit(); }
    if (e.key === 'q') { applyScoreChange(state, 'p1', -1); commit(); }
    if (e.key === '2') { applyScoreChange(state, 'p2', +1); commit(); }
    if (e.key === 'w') { applyScoreChange(state, 'p2', -1); commit(); }
    if (e.key === 's') { toggleServer(state); commit(); }
    if (e.key === 'x') { swapSides(state); commit(); }
    if (e.key === 'r') { state = resetMatch(state); commit(); }
  });
}

setup();
