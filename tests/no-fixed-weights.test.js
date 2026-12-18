// This repository is public, so no one's body weight may be written into it.
// The rules look for the shape of a fixed weight; they hold no real figure.
// To also check exact figures without committing them:
//   PRIVATE_NUMBERS=a,b,c node --test tests/no-fixed-weights.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILES = fs.readdirSync(ROOT).filter(f => /\.(html|js|json|md)$/.test(f));
const RULES = [
  ['a number beside a weight word', /\b\d{2,3}(\.\d+)?\s*(kg\b|kilo|start\b|halfway\b|goal\b|finish\b)/gi],
  ['a weight word before a number', /\b(start(ing)? weight|goal weight|road to|toward)\s+(of\s+)?\d{2,3}(\.\d+)?\b/gi],
  ['a built-in start or goal', /\b(startWeight|goalWeight)\s*(\|\||\?\?|:|=)\s*['"]?\d/g],
  ['a built-in weigh-in', /\bw\s*:\s*\d{2,3}(\.\d+)?\b/g],
  ['an example weight', /e\.g\.\s*\d{2,3}\.\d/g],
];

test('no weight is written into the public files', () => {
  const found = [];
  for (const file of FILES) {
    fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n').forEach((line, i) => {
      for (const [what, rule] of RULES) if (line.match(rule)) found.push(`${file}:${i + 1} ${what}`);
    });
  }
  assert.deepStrictEqual(found, []);
});

const exact = (process.env.PRIVATE_NUMBERS || '').split(',').filter(Boolean);
test('none of the private figures appear', { skip: !exact.length && 'PRIVATE_NUMBERS not set' }, () => {
  for (const file of FILES) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    exact.forEach((n, i) => assert.ok(!new RegExp('(?<![\\d.])' + n.replace('.', '\\.') + '(?![\\d])').test(text), `figure ${i + 1} is in ${file}`));
  }
});
