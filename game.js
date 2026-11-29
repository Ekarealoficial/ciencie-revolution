'use strict';

(() => {
  const { World, BLOCKS, LIQUIDS, MOBS, SIZE, CAPACITY, clamp } = VoxelWorld;
  const { TERRAIN, FLUID, previewBlock, previewMob, icon } = PixelArt;
  const materials = [
    [BLOCKS.grass, false], [BLOCKS.soil, false], [BLOCKS.stone, false], [BLOCKS.sand, false],
    [BLOCKS.wood, false], [BLOCKS.brick, false], [LIQUIDS.water, true], [LIQUIDS.lava, true],
  ].map(([id, liquid]) => ({ id, liquid, name: (liquid ? FLUID[id] : TERRAIN[id])[0] }));
  const descriptions = {
    sheep: 'Camina y come pasto',
    dragonfly: 'Revolotea cerca del agua',
    dragon: 'Planea alto sobre el terreno',
  };
  const $ = id => document.getElementById(id);
  const announce = message => { $('announce').textContent = message; };
  const canvas = $('world');
  const renderer = new Renderer(canvas);
  const state = {
    world: new World(true), mode: 'build', material: 0, creature: null, paused: false,
    source: false, hint: true, time: 0, fluidClock: 0, keyCursor: null,
    pointer: null, gesture: null, dirty: true,
  };

  function useIcon(element, name) {
    element.replaceChildren(icon(name));
  }

  document.querySelectorAll('[data-icon]').forEach(element => useIcon(element, element.dataset.icon));
  previewBlock($('logo'), BLOCKS.grass);

  const materialButtons = materials.map(({ id, liquid, name }, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'material';
    button.title = name + ' (' + (index + 1) + ')';
    const shortcut = document.createElement('span');
    shortcut.className = 'shortcut';
    shortcut.textContent = index + 1;
    shortcut.setAttribute('aria-hidden', 'true');
    const swatch = document.createElement('canvas');
    swatch.width = swatch.height = 32;
    swatch.setAttribute('aria-hidden', 'true');
    previewBlock(swatch, id, liquid);
    const label = document.createElement('span');
    label.textContent = name;
    button.append(shortcut, swatch, label);
    button.addEventListener('click', () => chooseMaterial(index));
    $('inventory').append(button);
    return button;
  });

  const creatureButtons = {};
  const creatureCounts = {};
  Object.entries(MOBS).forEach(([kind, { name }], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mob';
    button.title = name + ' (' + ['Q', 'W', 'E'][index] + ')';
    const picture = document.createElement('canvas');
    picture.width = 45;
    picture.height = 42;
    picture.setAttribute('aria-hidden', 'true');
    previewMob(picture, kind);
    const description = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = name;
    const behavior = document.createElement('span');
    behavior.className = 'mob-description';
    behavior.textContent = descriptions[kind];
    description.append(title, behavior);
    const count = document.createElement('span');
    count.className = 'mob-count';
    button.append(picture, description, count);
    button.addEventListener('click', () => {
      state.creature = kind;
      setMode('creature');
      announce(name + ' seleccionada para añadir.');
    });
    $('creatures').append(button);
    creatureButtons[kind] = button;
    creatureCounts[kind] = count;
  });

  function chooseMaterial(index) {
    state.material = index;
    state.creature = null;
    setMode('build');
    announce(materials[index].name + ' seleccionado para colocar.');
  }

  function setMode(mode) {
    state.mode = mode;
    $('build').setAttribute('aria-pressed', mode === 'build');
    $('erase').setAttribute('aria-pressed', mode === 'erase');
    materialButtons.forEach((button, index) =>
      button.setAttribute('aria-pressed', mode === 'build' && state.material === index));
    Object.entries(creatureButtons).forEach(([kind, button]) =>
      button.setAttribute('aria-pressed', mode === 'creature' && state.creature === kind));
    state.dirty = true;
  }

  function refreshCounts() {
    const counts = { sheep: 0, dragonfly: 0, dragon: 0 };
    for (const mob of state.world.creatures) counts[mob.kind]++;
    for (const [kind, count] of Object.entries(counts)) {
      creatureCounts[kind].textContent = count;
      creatureCounts[kind].setAttribute('aria-label', count + ' en el mapa');
    }
  }

  function refreshWater() {
    const n = state.world.total(LIQUIDS.water) / CAPACITY;
    $('water-total').textContent = 'Agua ' + n.toLocaleString('es', { maximumFractionDigits: 2 });
  }

  function toggleSource() {
    state.source = !state.source;
    $('source').setAttribute('aria-pressed', state.source);
    announce(state.source ? 'Fuente continua activada.' : 'Vertido de una sola carga activado.');
  }

  function setPause(paused) {
    state.paused = paused;
    $('viewport').classList.toggle('paused', paused);
    const action = paused ? 'Reanudar simulación' : 'Pausar simulación';
    const button = $('pause');
    button.setAttribute('aria-pressed', paused);
    button.setAttribute('aria-label', action);
    button.title = action + ' (P)';
    $('sim-status').textContent = paused ? 'SIMULACIÓN EN PAUSA' : 'SIMULACIÓN ACTIVA';
    useIcon(button.firstElementChild, paused ? 'play' : 'pause');
    state.dirty = true;
  }

  function setHint(show) {
    state.hint = show;
    $('map-tip').hidden = !show;
    state.dirty = true;
  }

  function resetWorld() {
    state.world = new World(true);
    renderer.revision = -1;
    state.keyCursor = state.pointer = null;
    state.time = state.fluidClock = 0;
    renderer.center();
    setMode('build');
    setPause(false);
    setHint(true);
    refreshCounts();
    refreshWater();
    announce('Mundo reiniciado.');
  }

  $('build').addEventListener('click', () => setMode('build'));
  $('erase').addEventListener('click', () => setMode('erase'));
  $('source').addEventListener('click', toggleSource);
  $('pause').addEventListener('click', () => setPause(!state.paused));
  $('dismiss-tip').addEventListener('click', () => setHint(false));
  $('zoom-in').addEventListener('click', () => renderer.changeZoom(1.18));
  $('zoom-out').addEventListener('click', () => renderer.changeZoom(1 / 1.18));
  $('zoom-reset').addEventListener('click', () => renderer.center());
  $('help').addEventListener('click', () => $('controls-dialog').showModal());
  $('reset').addEventListener('click', () => $('reset-dialog').showModal());
  $('reset-dialog').addEventListener('close', event => {
    if (event.target.returnValue === 'reset') resetWorld();
    event.target.returnValue = '';
  });

  function act(target, erase) {
    if (!target) return;
    const world = state.world;
    if (target.mob) {
      if (erase && world.removeCreature(target.mob.id)) {
        announce(MOBS[target.mob.kind].name + ' retirada.');
        refreshCounts();
      }
      state.dirty = true;
      return;
    }

    let { x, y, z } = target;
    const i = world.index(x, y, z);
    if (erase) {
      if (world.erase(x, y, z)) {
        if (x === 10 && y >= 8 && y <= 14 && z >= 2) setHint(false);
        announce('Casilla borrada.');
      } else announce('La roca base es permanente.');
    } else if (state.mode === 'creature') {
      const mob = world.spawn(state.creature, x, y);
      announce(mob ? MOBS[mob.kind].name + ' añadida.' : 'No se puede añadir aquí.');
      refreshCounts();
    } else {
      const material = materials[state.material];
      if (target.face === 'right') x++;
      else if (target.face === 'left') y++;
      else {
        const refill = material.liquid && target.kind === material.id
          && (state.source ? !world.sources[i] : world.amount[i] < CAPACITY);
        if (!refill) z++;
      }
      const placed = material.liquid ? world.pour(x, y, z, material.id, state.source)
        : world.placeBlock(x, y, z, material.id);
      announce(placed ? material.name + ' colocado.' : 'Casilla ocupada o fuera del mapa.');
    }
    refreshWater();
    state.dirty = true;
  }

  function localPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || ![0, 1, 2].includes(event.button)) return;
    const at = localPoint(event);
    state.gesture = { id: event.pointerId, start: at, last: at, button: event.button, moved: false };
    state.keyCursor = null;
    canvas.setPointerCapture(event.pointerId);
    state.dirty = true;
  });

  canvas.addEventListener('pointermove', event => {
    if (!event.isPrimary) return;
    const at = localPoint(event);
    state.pointer = at;
    state.keyCursor = null;
    const gesture = state.gesture;
    if (gesture && gesture.id === event.pointerId) {
      const far = Math.hypot(at.x - gesture.start.x, at.y - gesture.start.y) > 4;
      if (gesture.moved || far) {
        renderer.pan(at.x - gesture.last.x, at.y - gesture.last.y);
        gesture.last = at;
        gesture.moved = true;
        canvas.classList.add('panning');
      }
    }
    state.dirty = true;
  });

  function finishGesture(event) {
    const gesture = state.gesture;
    if (!gesture || gesture.id !== event.pointerId) return;
    const at = localPoint(event);
    if (event.type === 'pointerup' && !gesture.moved && gesture.button !== 1) {
      const erase = gesture.button === 2 || state.mode === 'erase';
      if (renderer.cameraDirty || renderer.revision !== state.world.revision) {
        renderer.draw(state.world, state.time, state.hint);
      }
      act(renderer.pick(at.x, at.y, erase), erase);
    }
    state.gesture = null;
    state.pointer = event.pointerType === 'touch' ? null : at;
    canvas.classList.remove('panning');
    state.dirty = true;
  }

  canvas.addEventListener('pointerup', finishGesture);
  canvas.addEventListener('pointercancel', finishGesture);
  canvas.addEventListener('lostpointercapture', finishGesture);
  canvas.addEventListener('pointerleave', () => {
    if (!state.gesture) state.pointer = null;
    state.dirty = true;
  });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const at = localPoint(event);
    state.pointer = at;
    renderer.changeZoom(event.deltaY < 0 ? 1.12 : 1 / 1.12, at.x, at.y);
  }, { passive: false });

  const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  canvas.addEventListener('keydown', event => {
    if (directions[event.key]) {
      event.preventDefault();
      const [dx, dy] = directions[event.key];
      const old = state.keyCursor ?? { x: TARGET_DAM.x, y: TARGET_DAM.y };
      const x = clamp(old.x + dx, 0, SIZE - 1);
      const y = clamp(old.y + dy, 0, SIZE - 1);
      state.keyCursor = state.world.inside(x, y) ? { x, y } : old;
      state.pointer = null;
      state.dirty = true;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const { x, y } = state.keyCursor ?? TARGET_DAM;
      const erase = state.mode === 'erase';
      const mob = erase && state.world.creatures.findLast(item => Math.floor(item.x) === x && Math.floor(item.y) === y);
      if (renderer.revision !== state.world.revision) renderer.rebuild(state.world);
      act(mob ? { mob } : renderer.pickColumn(x, y), erase);
    }
  });

  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.altKey || event.metaKey || event.ctrlKey
        || $('controls-dialog').open || $('reset-dialog').open) return;
    const key = event.key.toLowerCase();
    const i = Number(key) - 1;
    if (Number.isInteger(i) && materials[i]) chooseMaterial(i);
    if (key === 'b') setMode(state.mode === 'erase' ? 'build' : 'erase');
    if (key === 'f') toggleSource();
    if (key === 'p') setPause(!state.paused);
    if (key === 'q') creatureButtons.sheep.click();
    if (key === 'w') creatureButtons.dragonfly.click();
    if (key === 'e') creatureButtons.dragon.click();
  });

  let last = performance.now();
  setMode('build');
  setPause(false);
  refreshCounts();
  refreshWater();

  function frame(now) {
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    if (!state.paused) {
      state.time += dt;
      state.fluidClock += dt;
      if (state.fluidClock >= 1 / 14) {
        state.fluidClock -= 1 / 14;
        state.world.stepLiquids();
        refreshWater();
      }
      state.world.stepCreatures(dt);
    }
    if (state.dirty || renderer.cameraDirty || !state.paused) {
      const target = renderer.draw(state.world, state.time, state.hint, {
        cursor: state.keyCursor,
        pixel: state.gesture?.moved ? null : state.pointer,
        includeMobs: state.mode === 'erase',
      });
      if (target && !target.mob) $('coords').textContent = 'X ' + (target.x + 1) + ' · Y ' + (target.y + 1) + ' · Z ' + target.z;
      else $('coords').textContent = '24 × 24';
      $('zoom-in').disabled = renderer.zoom >= 2.75;
      $('zoom-out').disabled = renderer.zoom <= 0.65;
      state.dirty = false;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
