import { Colony } from './game.mjs';
import { Renderer } from './renderer.mjs';
import { SaveService, autosaveId } from './saves.mjs';
import { STARTING_SEED } from './scenario.mjs';
import { UI } from './ui.mjs';

const STEP = 0.1;
const AUTOSAVE_MS = 55000;

async function start() {
  const canvas = document.getElementById('world');
  const renderer = new Renderer(canvas);
  const saves = new SaveService();
  let game;
  const last = (await saves.list().catch(() => [])).find(slot => slot.id === autosaveId('survival'));
  if (last) {
    try { game = Colony.fromSnapshot((await saves.get(last.id)).data); } catch { /* Older data remains in the save menu. */ }
  }
  game ??= new Colony();

  let accumulator = 0;
  let lastSave = performance.now();
  let saveActive = false;
  const saveCurrent = (name, id) => {
    game.uiPreferences = ui.preferences;
    return saves.save(name, game.snapshot(), id);
  };
  async function autosave() {
    if (saveActive) return;
    saveActive = true;
    lastSave = performance.now();
    try {
      await saveCurrent(game.mode === 'creative' ? 'Taller creativo automático' : 'Campamento automático', autosaveId(game.mode));
    } catch {
      game.note('No se pudo guardar esta partida automáticamente.', 'warning');
    } finally {
      saveActive = false;
    }
  }

  function useGame(newGame) {
    newGame.audio = game.audio;
    game = newGame;
    accumulator = 0;
    lastSave = performance.now();
    ui.setGame(game);
    return game;
  }

  const ui = new UI({
    game, renderer, saveService: saves,
    onSave: saveCurrent,
    onLoad: async id => {
      const saved = await saves.get(id);
      const loaded = Colony.fromSnapshot(saved.data);
      await autosave();
      return useGame(loaded);
    },
    onNewGame: async ({ seed = STARTING_SEED, mode = 'survival' } = {}) => {
      const next = new Colony({ seed, mode });
      await autosave();
      return useGame(next);
    },
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && game.elapsed > 0.5) autosave();
  });

  let previous = performance.now();
  let frameCount = 0, updateTotal = 0, renderTotal = 0, measuredAt = previous;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.15, (now - previous) / 1000));
    previous = now;
    const updateAt = performance.now();
    if (game.speed) {
      accumulator = Math.min(0.8, accumulator + dt * game.speed);
      while (accumulator + 1e-7 >= STEP) {
        game.tick(STEP);
        accumulator -= STEP;
      }
    } else accumulator = 0;
    ui.update(dt);
    const renderAt = performance.now();
    renderer.draw(game, ui.view);
    updateTotal += renderAt - updateAt;
    renderTotal += performance.now() - renderAt;
    frameCount++;
    if (now - measuredAt >= 1000) {
      game.metrics.fps = Math.round(frameCount * 1000 / (now - measuredAt));
      game.metrics.updateMs = updateTotal / frameCount;
      game.metrics.renderMs = renderTotal / frameCount;
      frameCount = updateTotal = renderTotal = 0;
      measuredAt = now;
    }
    if (now - lastSave >= AUTOSAVE_MS && game.elapsed > 0.5) autosave();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

start().catch(error => {
  console.error(error);
  const notice = document.getElementById('status-message');
  if (notice) notice.textContent = 'No se pudo iniciar el mapa. Esta versión requiere un navegador con WebGL 2.';
  const canvas = document.getElementById('world');
  if (canvas) canvas.setAttribute('aria-label', 'Mapa no disponible');
});
