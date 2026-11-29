import { PACK_SPECIES, moveActor } from './actors.mjs';
import { HUSBANDRY } from './husbandry.mjs';

export const isPackAnimal = animal => Boolean(animal && Object.hasOwn(PACK_SPECIES, animal.kind));
export const isOwnedPack = animal => isPackAnimal(animal) && animal.domesticated && animal.health > 0;

export function foundPackAnimals(game) {
  const settlers = [
    { kind: 'donkey', name: 'Bruma', x: -3, y: 0, items: { pack_saddle: 1, saddlebags: 1 }, cargo: { stone: 6, wood: 2 } },
    { kind: 'llama', name: 'Canela', x: 2, y: 2, items: { animal_blanket: 1, pack_saddle: 1 }, cargo: { planks: 3 } },
  ];
  for (const { kind, name, x, y, items, cargo } of settlers) {
    const animal = game.ecology.spawn(kind, { x, y, z: game.world.surface(x, y) });
    if (!animal) continue;
    Object.assign(animal, { name, domesticated: true, trust: HUSBANDRY[kind].meals });
    for (const [item, amount] of Object.entries(items)) {
      animal.inventory.add(item, amount);
      game.equip(animal.id, item);
    }
    for (const [item, amount] of Object.entries(cargo)) animal.inventory.add(item, amount);
  }
}

export function stepPackAnimal(game, animal, dt) {
  if (!animal.work && animal.orders.length) {
    const order = animal.orders.shift();
    game.workers.start(animal, order.type, order);
    animal.destination = null;
    animal.targetId = null;
  }
  if (!animal.work) {
    if (animal.handled && animal.motion) moveActor(animal, [], dt, game.navigator);
    animal.handled = Boolean(animal.handled && animal.motion);
    return;
  }
  animal.handled = true;
  if (!game.navigator.standable(animal.cell)) {
    moveActor(animal, [], dt, game.navigator);
    animal.path = [];
    return;
  }
  game.workers.stepIntent(animal, dt);
  if (!animal.work) {
    animal.handled = false;
    animal.home = { ...animal.cell };
    animal.think = Math.max(animal.think ?? 0, 2);
  }
}
