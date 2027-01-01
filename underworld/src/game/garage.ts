// Aurelio Auto: pull a car into the bay to repaint it (the cops lose your
// description), keep it, or sell it for parts. On foot, take a kept car out.

import { GARAGE } from './config';
import { GARAGE_SITE } from './city';
import { consumePress } from './input';
import { standDown } from './police';
import { useGame } from './store';
import { carModel, exitCar, PAINT_COUNT, spawnVehicle, withModel } from './vehicle';
import { world } from './world';

let sellCd = 0;

export function resetGarage() {
  sellCd = 0;
}

function where(): 'car' | 'foot' | null {
  const v = world.vehicle;
  if (v) {
    const d = Math.hypot(v.pos.x - GARAGE_SITE.bayX, v.pos.z - GARAGE_SITE.bayZ);
    return d < 4.5 && Math.abs(v.fwd) < 2.5 ? 'car' : null;
  }
  const p = world.player.pos;
  return Math.hypot(p.x - GARAGE_SITE.x, p.z - GARAGE_SITE.z) < 3.2 ? 'foot' : null;
}

export function repaint() {
  const g = useGame.getState();
  const v = world.vehicle;
  if (!v || where() !== 'car') return;
  if (g.cash < GARAGE.repaintCost) return g.toast(`Need $${GARAGE.repaintCost} for a respray`, 'bad');
  g.addCash(-GARAGE.repaintCost);
  // new colour, same body
  v.paint = withModel(v.paint + 1 + Math.floor(Math.random() * (PAINT_COUNT - 1)), carModel(v.paint));
  g.setHeat(Math.max(0, g.heat - GARAGE.repaintHeat));
  standDown();
  g.toast('Fresh paint — the cops lost your description', 'good');
}

export function storeCar() {
  const g = useGame.getState();
  const v = world.vehicle;
  if (!v || where() !== 'car') return;
  if (g.garage.length >= GARAGE.slots) return g.toast(`Garage is full (${GARAGE.slots} cars)`, 'bad');
  const paint = v.paint;
  exitCar(true);
  world.parked.pop(); // exitCar left it at the curb: it's inside now
  world.player.pos.set(GARAGE_SITE.x, 0, GARAGE_SITE.z);
  useGame.setState({ garage: [...g.garage, paint] });
  g.toast(`Car kept at ${GARAGE.name} (${g.garage.length + 1}/${GARAGE.slots})`, 'good');
}

export function sellCar() {
  const g = useGame.getState();
  if (!world.vehicle || where() !== 'car') return;
  if (sellCd > 0) return g.toast(`The buyer needs ${Math.ceil(sellCd)} s`, 'info');
  const price = Math.round(GARAGE.sellPrice[0] + Math.random() * (GARAGE.sellPrice[1] - GARAGE.sellPrice[0]));
  exitCar(true);
  world.parked.pop();
  world.player.pos.set(GARAGE_SITE.x, 0, GARAGE_SITE.z);
  g.addCash(price);
  sellCd = GARAGE.sellCooldown;
  g.toast(`Sold for parts · +$${price}`, 'money');
}

export function takeOut(i: number) {
  const g = useGame.getState();
  if (world.vehicle || where() !== 'foot') return;
  const paint = g.garage[i];
  if (paint === undefined) return;
  // clear the bay of anything dumped there
  world.parked = world.parked.filter((c) => Math.hypot(c.pos.x - GARAGE_SITE.bayX, c.pos.z - GARAGE_SITE.bayZ) > 4);
  spawnVehicle(GARAGE_SITE.bayX, GARAGE_SITE.bayZ, GARAGE_SITE.bayHeading, paint);
  useGame.setState({ garage: g.garage.filter((_, k) => k !== i) });
  g.toast('Your car, fresh out of the garage', 'good');
}

export function updateGarage(dt: number) {
  sellCd = Math.max(0, sellCd - dt);
  const at = where();
  const g = useGame.getState();
  if (g.atGarage !== at) useGame.setState({ atGarage: at });
  const sellIn = Math.ceil(sellCd);
  if (g.sellIn !== sellIn) useGame.setState({ sellIn });
  // keyboard shortcuts (the panel has buttons too)
  const r = consumePress('repaint');
  const s = consumePress('store');
  const v = consumePress('sell');
  const t = consumePress('takeout');
  if (at === 'car') {
    if (r) repaint();
    else if (s) storeCar();
    else if (v) sellCar();
  } else if (at === 'foot' && t) takeOut(0);
}
