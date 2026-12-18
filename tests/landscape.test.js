const test = require('node:test');
const assert = require('node:assert');
const land = require('../landscape.js');

test('no steps is the front door', () => {
  for (const none of [0, null, undefined, '', NaN, -50]) {
    assert.strictEqual(land.progress(none, 10000), 0);
    assert.strictEqual(land.place(none, 10000).name, 'At your front door');
  }
});

test('further walked means further along, never backwards', () => {
  let last = -1;
  for (let steps = 0; steps <= 20000; steps += 250) {
    const x = land.worldX(land.progress(steps, 10000));
    assert.ok(x > last, 'at ' + steps);
    last = x;
  }
});

test('the aim is the hilltop', () => {
  assert.strictEqual(land.worldX(land.progress(10000, 10000)), land.GOAL_X);
  assert.strictEqual(land.place(9999, 10000).reached, false);
  assert.strictEqual(land.place(9999, 10000).detail, '1 step to the hilltop');
  assert.strictEqual(land.place(10000, 10000).reached, true);
  assert.strictEqual(land.place(10000, 10000).detail, 'You made it. Aim reached.');
  assert.match(land.place(12000, 10000).detail, /^Aim reached, and 2.?000 steps more$/);
});

test('a very large count stops at the lake', () => {
  assert.strictEqual(land.worldX(land.progress(9e9, 10000)), land.LAKE_X);
  assert.strictEqual(land.worldX(land.progress(Infinity, 10000)), 0, 'not a real count');
  assert.strictEqual(land.place(250000, 10000).name, 'Resting by the lake');
});

test('a missing or broken aim falls back to the app default', () => {
  for (const aim of [undefined, 0, -1, 'x']) assert.strictEqual(land.progress(5000, aim), .5);
});

test('the next landmark, only between the first step and the aim', () => {
  assert.strictEqual(land.nextStop(0, 10000), null);
  assert.strictEqual(land.nextStop(1, 10000), 'Next stop: the eucalyptus, ' + (1999).toLocaleString() + ' steps on.');
  assert.match(land.nextStop(2000, 10000), /the river bridge/);
  assert.match(land.nextStop(6400, 10000), /^Next stop: the ridge, 1.?100 steps on\.$/);
  assert.strictEqual(land.nextStop(9999, 10000), 'Next stop: the hilltop, 1 step on.');
  assert.strictEqual(land.nextStop(10000, 10000), null);
  assert.strictEqual(land.nextStop(25000, 10000), null);
});

test('the path has no jumps', () => {
  for (let x = -200; x < 2700; x += 2) assert.ok(Math.abs(land.groundY(x + 2) - land.groundY(x)) < 2, 'at ' + x);
});
