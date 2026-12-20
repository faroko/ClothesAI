import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeItem } from '../js/fit.js';

const it = (type, cat, fit) => ({ type, cat, fit });

test('všetky nohavice sú rovnako dlhé bez ohľadu na fotku', () => {
  const a = placeItem(it('rifle', 'bottom'), 0.4), b = placeItem(it('nohavice', 'bottom'), 0.7);
  assert.equal(a.height, b.height); assert.equal(a.top, b.top);
});
test('tielko je rovnako dlhé ako tričko, mikina dlhšia, bunda najširšia', () => {
  const t = placeItem(it('tricko', 'top'), 1), tl = placeItem(it('tielko', 'top'), 0.6);
  const m = placeItem(it('mikina', 'mid'), 1), bu = placeItem(it('bunda', 'outer'), 1.4);
  assert.equal(t.height, tl.height);
  assert.ok(m.height > t.height);
  assert.ok(bu.width >= m.width && bu.width >= t.width);
});
test('topánky majú rovnakú dĺžku a stoja na zemi', () => {
  const a = placeItem(it('tenisky', 'shoes'), 2), b = placeItem(it('cizmy', 'shoes'), 0.8);
  assert.equal(a.width, b.width);
  assert.equal(a.top + a.height, b.top + b.height);
});
test('úprava veľkosti po vyrezaní mení dĺžku a šírku', () => {
  const base = placeItem(it('tricko', 'top'), 1);
  const crop = placeItem(it('tricko', 'top', { length: 0.8, width: 1.1 }), 1);
  assert.ok(Math.abs(crop.height - base.height * 0.8) < 1e-9);
  assert.ok(Math.abs(crop.width - base.width * 1.1) < 1e-9);
  assert.equal(placeItem(it('tricko', 'top', { length: 'dlha' }), 1).height, base.height * 1.18);
});
import { fitToWaist } from '../js/fit.js';
test('tielko a tričko nie sú širšie ako pás nohavíc, sveter mierne širší', () => {
  const waist = 30;
  for (const [type, cat, k] of [['tielko', 'top', 1], ['tricko', 'top', 1], ['sveter', 'mid', 1.1]]) {
    const it = { type, cat };
    const b = fitToWaist(it, placeItem(it, 0.9), 0.9, 0.8, waist);
    assert.ok(Math.abs(b.width * 0.8 - waist * k) < 1e-9, type);
  }
});

test('mikina sa zväčší rovnomerne a zakryje pás nohavíc', () => {
  const it = { type: 'mikina', cat: 'mid' };
  const b = fitToWaist(it, placeItem(it, 1.6), 1.6, 0.5, 30);
  assert.ok(Math.abs(b.width / b.height - 1.6 * 620 / 340) < 1e-9); // pomer strán zachovaný
  assert.ok(b.top + b.height > 44); // končí pod pásom nohavíc
});
