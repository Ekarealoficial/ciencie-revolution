import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Colony } from '../src/game.mjs';
import { LESSONS, Tutorials } from '../src/tutorials.mjs';

test('una guía aparece al descubrir su mecánica y se puede releer tras cerrarla', () => {
  const tutorials = new Tutorials('survival');
  assert.equal(tutorials.current, LESSONS.welcome);
  assert.equal(tutorials.record('explore'), true);
  assert.equal(tutorials.current, LESSONS.explore);
  assert.equal(tutorials.practiced(LESSONS.welcome), true);
  tutorials.dismiss();
  assert.equal(tutorials.record('explore'), false);
  assert.equal(tutorials.current, null);
  assert.equal(tutorials.show('research'), false);
  assert.equal(tutorials.show('welcome'), true);
  assert.equal(tutorials.current, LESSONS.welcome);
});

test('el diario conserva descubrimientos y preferencias al cargar una partida', () => {
  const original = new Colony({ fauna: false });
  original.tutorials.setAutomatic(false);
  assert.equal(original.tutorials.record('crops'), true);
  assert.equal(original.tutorials.current, null);
  const restored = Colony.fromSnapshot(original.snapshot(), { fauna: false });
  assert.equal(restored.tutorials.automatic, false);
  assert.equal(restored.tutorials.current, null);
  assert.deepEqual(restored.tutorials.discovered, ['welcome','crops']);
  assert.equal(restored.tutorials.show('crops'), true);
  assert.equal(restored.tutorials.current, LESSONS.crops);
  restored.tutorials.setAutomatic(true);
  assert.equal(restored.tutorials.record('crops'), false);

  const previous = original.snapshot();
  delete previous.tutorials;
  assert.equal(Colony.fromSnapshot(previous).tutorials.current, LESSONS.welcome);
});

test('el taller creativo enseña su propia edición y admite las lecciones compartidas', () => {
  const tutorials = new Tutorials('creative');
  assert.equal(tutorials.current, LESSONS['creative-welcome']);
  assert.equal(tutorials.record('gather'), false);
  assert.equal(tutorials.record('creative-block'), true);
  assert.equal(tutorials.practiced(LESSONS['creative-welcome']), true);
  assert.equal(tutorials.record('layers'), true);
  assert.equal(tutorials.record('surface'), true);
  assert.equal(tutorials.current, LESSONS.layers);
  assert.equal(tutorials.practiced(LESSONS.layers), true);
  assert.equal(new Tutorials('creative', tutorials.snapshot()).current, LESSONS.layers);
  assert.equal(new Tutorials('survival').record('creative-block'), false);
});

test('la recolección válida abre la guía y la entrega real completa su práctica', () => {
  const game = new Colony({ fauna: false });
  const actor = game.units[0];
  const target = { x: 4, y: 2, z: game.world.surface(4,2), kind: 'block' };
  assert.equal(game.command([actor.id],target,{ kind: 'gather' }),0);
  assert.equal(game.tutorials.current,LESSONS.welcome);
  assert.ok(game.changeBlock(target.x,target.y,target.z,'log'));
  const start = game.ledger.count('wood');
  assert.equal(game.command([actor.id],target),1);
  assert.equal(game.tutorials.current,LESSONS.gather);
  assert.equal(game.tutorials.practiced(LESSONS.gather),false);
  assert.equal(game.ledger.count('wood'),start);
  for (let tick = 0; tick < 900 && !game.tutorials.practiced(LESSONS.gather); tick++) game.tick(0.1);
  assert.equal(game.tutorials.practiced(LESSONS.gather),true);
  assert.ok(game.ledger.count('wood') > start);
  assert.equal(game.tutorials.current,LESSONS.gather);
});
