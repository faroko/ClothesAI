import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateOutfits, applyFeedback, planWeek, tempBand } from '../js/engine.js';
import { harmony, nameColor } from '../js/colors.js';
import { defaultsForType } from '../js/taxonomy.js';
import { findGaps } from '../js/gaps.js';

const mk = (id, type, color, extra = {}) => ({ id, ...defaultsForType(type), colors: [color], status: 'clean', ...extra });

const wardrobe = [
  mk('t1', 'tricko', '#f7f7f5'), mk('t2', 'sveter', '#8e8e93'), mk('t3', 'kosela', '#a9c8ea'),
  mk('b1', 'rifle', '#3f5a85'), mk('b2', 'nohavice', '#1c1c1e'),
  mk('s1', 'tenisky', '#f7f7f5'), mk('s2', 'cizmy', '#7a5134'), mk('s3', 'poltopanky', '#1c1c1e'),
  mk('o1', 'kabat', '#d6c3a1'), mk('o2', 'bunda', '#2f8f4e'),
  mk('a1', 'ciapka', '#8e8e93'), mk('a2', 'sal', '#d0312d'), mk('a3', 'rukavice', '#1c1c1e'),
  mk('a4', 'nahrdelnik', '#c8a951'),
];

test('teplotné pásma', () => {
  assert.equal(tempBand(-2), 'cold');
  assert.equal(tempBand(10), 'mild');
  assert.equal(tempBand(25), 'warm');
});

test('v zime pridá kabát a zimné doplnky', () => {
  const res = generateOutfits(wardrobe, { temp: 0, occasion: 'casual' });
  assert.ok(res.length > 0);
  const best = res[0];
  const cats = best.items.map((i) => i.cat);
  assert.ok(cats.includes('outer'), 'chýba vrchná vrstva');
  assert.ok(best.items.some((i) => i.type === 'ciapka'), 'chýba čiapka');
  assert.ok(best.items.some((i) => i.type === 'cizmy' || i.type === 'poltopanky' || i.type === 'tenisky'));
  assert.ok(!best.items.some((i) => i.type === 'tricko' && cats.filter((c) => c === 'top').length > 1));
});

test('v teple nepridá kabát ani čiapku', () => {
  const res = generateOutfits(wardrobe, { temp: 24, occasion: 'casual' });
  assert.ok(res.length > 0);
  for (const o of res) {
    assert.ok(!o.items.some((i) => i.type === 'kabat'));
    assert.ok(!o.items.some((i) => i.type === 'ciapka'));
  }
});

test('kúsky v práčke sa nenavrhujú', () => {
  const w = wardrobe.map((i) => (i.id === 'b1' ? { ...i, status: 'laundry' } : i));
  const res = generateOutfits(w, { temp: 10, occasion: 'casual' }, {}, { count: 50 });
  assert.ok(res.every((o) => !o.items.some((i) => i.id === 'b1')));
});

test('nepáči sa mi zníži poradie kombinácie', () => {
  const ctx = { temp: 10, occasion: 'casual', now: Date.now() };
  const first = generateOutfits(wardrobe, ctx)[0];
  let prefs = {};
  for (let i = 0; i < 3; i++) prefs = applyFeedback(prefs, first.items, -1);
  const again = generateOutfits(wardrobe, ctx, prefs)[0];
  assert.notEqual(again.key, first.key);
});

test('farebná harmónia', () => {
  assert.ok(harmony(['#1c1c1e', '#f7f7f5']).score > 0);
  assert.ok(harmony(['#d0312d', '#2f6fd6', '#f2c94c', '#2f8f4e']).score < 0);
  assert.equal(nameColor('#000000').name, 'čierna');
});

test('týždenný plán má 7 dní', () => {
  const days = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-2${i}`, temp: 3 + i, rain: false, time: Date.now() + i * 864e5 }));
  const plan = planWeek(wardrobe, days);
  assert.equal(plan.length, 7);
  assert.ok(plan.every((d) => d.outfit));
});

test('odporúčania čo dokúpiť', () => {
  const gaps = findGaps([mk('t1', 'tricko', '#d0312d')]);
  assert.ok(gaps.length > 0);
  assert.ok(gaps.some((g) => g.cat === 'bottom' || g.cat === 'shoes'));
});

test('outfit má časti: tričko, nohavice, sveter/mikina, bunda, topánky', () => {
  const w = [...wardrobe, mk('m1', 'mikina', '#8e8e93')];
  const cold = generateOutfits(w, { temp: 3, occasion: 'casual' })[0];
  const cats = cold.items.map((i) => i.cat);
  for (const c of ['top', 'bottom', 'mid', 'outer', 'shoes']) assert.ok(cats.includes(c), 'chýba ' + c);
  assert.equal(cats.filter((c) => c === 'mid').length, 1);
  const warm = generateOutfits(w, { temp: 25, occasion: 'casual' });
  assert.ok(warm.every((o) => !o.items.some((i) => i.cat === 'mid')));
});

import { outfitsAround } from '../js/engine.js';
test('outfity ku kúsku: každý look obsahuje vybraný kúsok a looky sa líšia', () => {
  const w = [...wardrobe, mk('t4', 'tielko', '#ffffff'), mk('t5', 'tricko', '#1c1c1e'), mk('m1', 'mikina', '#a9c8ea'), mk('s4', 'lodicky', '#1c1c1e', { formality: 4 })];
  for (const id of ['b1', 't1', 'm1', 'o2', 's1', 'a4']) {
    const it = w.find((x) => x.id === id);
    const looks = outfitsAround(w, it, {}, { now: Date.parse('2026-12-20') });
    assert.ok(looks.length >= 2, id + ' má aspoň 2 looky');
    for (const o of looks) assert.ok(o.items.some((x) => x.id === id), id + ' je v každom looku');
    assert.equal(new Set(looks.map((o) => o.key)).size, looks.length);
    for (const o of looks) assert.equal(o.items.filter((x) => x.cat === it.cat).length, it.cat === 'accessory' ? o.items.filter((x) => x.cat === 'accessory').length : 1);
  }
});

import { layerProblems, scoreOutfit } from '../js/engine.js';
test('pravidlá tričko + mikina: dĺžka strihu a najviac 2 farby', () => {
  const t = (cut, colors) => ({ ...mk('x', 'tricko', colors[0]), colors, cut });
  const m = (cut, colors) => ({ ...mk('y', 'mikina', colors[0]), colors, cut });
  assert.deepEqual(layerProblems(t('bezna', ['#ffffff']), m('bezna', ['#1c1c1e'])), []);
  assert.equal(layerProblems(t('dlha', ['#ffffff']), m('kratka', ['#ffffff'])).length, 1);
  assert.deepEqual(layerProblems(t('kratka', ['#ffffff']), m('dlha', ['#ffffff'])), []);
  assert.equal(layerProblems(t('bezna', ['#ffffff', '#d0312d']), m('bezna', ['#2f8f4e'])).length, 1);
  // generátor nedá dlhé tričko pod krátku mikinu, ak je iná možnosť
  const w = [mk('t1', 'tricko', '#ffffff', { cut: 'dlha' }), mk('t2', 'tricko', '#ffffff', { cut: 'kratka' }), mk('m1', 'mikina', '#1c1c1e', { cut: 'kratka' }),
    mk('b1', 'rifle', '#3f5a85'), mk('s1', 'tenisky', '#ffffff')];
  const res = generateOutfits(w, { temp: 5, occasion: 'casual', now: Date.now() });
  assert.ok(res.length > 0);
  for (const o of res) assert.ok(!o.items.some((i) => i.id === 't1'));
  assert.ok(scoreOutfit([w[0], w[2]], { temp: 5, occasion: 'casual', now: Date.now() }).reasons[0].startsWith('⚠'));
});

import { colorProblems } from '../js/colors.js';
test('celý outfit: farby sa nebijú a nie je príliš pestrý', () => {
  assert.equal(colorProblems([['#d0312d'], ['#2f8f4e']]).length, 1); // červená + zelená sa bijú
  assert.deepEqual(colorProblems([['#d0312d'], ['#3f5a85'], ['#f7f7f5']]), []); // akcent + neutrálne
  assert.ok(colorProblems([['#d0312d'], ['#f2c94c'], ['#2f6fd6']]).length >= 1); // 3 výrazné
  const w = [mk('t1', 'tricko', '#d0312d'), mk('b1', 'nohavice', '#2f8f4e'), mk('b2', 'rifle', '#3f5a85'), mk('s1', 'tenisky', '#f7f7f5')];
  const res = generateOutfits(w, { temp: 22, occasion: 'casual', now: Date.now() });
  assert.ok(res.length > 0);
  for (const o of res) assert.ok(!o.items.some((i) => i.id === 'b1'), 'zelené nohavice k červenému tričku nie');
});
