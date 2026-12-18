const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const land = require('../landscape.js');

test('no steps is the gate', () => {
  for (const none of [0, null, undefined, '', NaN, -50]) {
    assert.strictEqual(land.progress(none, 10000), 0);
    assert.strictEqual(land.place(none, 10000).name, 'At your gate');
  }
  assert.strictEqual(land.walkerAt(0), land.LEFT);
});

test('further walked means further along, never backwards, and never off the pavement', () => {
  let last = -1;
  for (let steps = 0; steps <= 10000; steps += 250) {
    const x = land.walkerAt(land.progress(steps, 10000));
    assert.ok(x > last, 'at ' + steps);
    assert.ok(x >= .12 && x <= .88, 'inside 12% to 88% at ' + steps);
    last = x;
  }
});

test('the aim is the lookout, and more steps keep the walker there', () => {
  assert.strictEqual(land.walkerAt(land.progress(10000, 10000)), land.RIGHT);
  assert.strictEqual(land.place(9999, 10000).reached, false);
  assert.strictEqual(land.place(9999, 10000).detail, '1 step to the lookout');
  assert.strictEqual(land.place(10000, 10000).reached, true);
  assert.strictEqual(land.place(10000, 10000).detail, 'You made it. Aim reached.');
  assert.match(land.place(12000, 10000).detail, /^Aim reached, and 2.?000 steps more$/);
  assert.strictEqual(land.walkerAt(land.progress(9e9, 10000)), land.RIGHT);
  assert.strictEqual(land.progress(Infinity, 10000), 0, 'not a real count');
});

test('one route: where you are and what is next', () => {
  assert.deepStrictEqual(land.place(1, 10000), { name: 'Setting off from your gate', detail: (1999).toLocaleString() + ' steps to the corner café', reached: false });
  assert.strictEqual(land.place(2000, 10000).name, 'Past the corner café');
  assert.match(land.place(6400, 10000).detail, /^1.?600 steps to the roundabout$/);
  assert.strictEqual(land.place(6400, 10000).name, 'Past the market');
});

test('a missing or broken aim falls back to the app default', () => {
  for (const aim of [undefined, 0, -1, 'x']) assert.strictEqual(land.progress(5000, aim), .5);
});

test('the next landmark, only between the first step and the aim', () => {
  assert.strictEqual(land.nextStop(0, 10000), null);
  assert.strictEqual(land.nextStop(1, 10000), 'Next stop: the corner café, ' + (1999).toLocaleString() + ' steps on.');
  assert.match(land.nextStop(4000, 10000), /the market/);
  assert.strictEqual(land.nextStop(9999, 10000), 'Next stop: the lookout, 1 step on.');
  assert.strictEqual(land.nextStop(10000, 10000), null);
  assert.strictEqual(land.nextStop(25000, 10000), null);
});

test('the clock picks the picture, every hour of the day has one', () => {
  const at = h => land.sceneFor(h).id;
  assert.strictEqual(at(5), 'kimihurura');
  assert.strictEqual(at(10), 'kimihurura');
  assert.strictEqual(at(11), 'heights');
  assert.strictEqual(at(14), 'heights');
  assert.strictEqual(at(15), 'downtown');
  assert.strictEqual(at(17), 'downtown');
  assert.strictEqual(at(18), 'kiyovu');
  assert.strictEqual(at(23), 'kiyovu');
  assert.strictEqual(at(0), 'kiyovu');
  assert.strictEqual(at(4), 'kiyovu');
  for (const odd of [undefined, NaN, 'x']) assert.ok(land.sceneFor(odd).id);
});

test('each picture is in the app, small enough for a phone, and has a description', () => {
  let total = 0;
  for (const s of land.SCENES) {
    const file = path.join(__dirname, '..', s.file);
    const size = fs.statSync(file).size;
    total += size;
    assert.ok(size < 200 * 1024, s.file + ' is ' + size + ' bytes');
    assert.ok(s.label.length > 20);
    // A plain WebP: one picture chunk and nothing else, so no room for location,
    // camera or editing data.
    const d = fs.readFileSync(file);
    assert.strictEqual(d.toString('latin1', 0, 4) + d.toString('latin1', 8, 16), 'RIFFWEBPVP8 ', s.file);
    const vp8 = d.readUInt32LE(16);
    assert.strictEqual(20 + vp8 + (vp8 & 1), d.length, s.file + ' has more than the picture');
  }
  assert.ok(total < 600 * 1024, 'all four together: ' + total);
});
