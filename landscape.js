// Hatua's walking panel: a Kigali street for the time of day, and a walker on
// the front pavement for today's steps. The two never mix: the clock picks the
// picture, the step total moves the walker, so reaching the aim in the morning
// does not turn the sky dark. Nothing is stored, nothing is fetched except the
// one picture on show, and nothing keeps moving once the walker has arrived.
(function (root) {
  'use strict';

  var DEFAULT_AIM = 10000;
  var LEFT = .12, RIGHT = .88;   // the walker's centre stays inside this share of the width
  var REST = .35;                // a resting walker stands mid-stride, so it still reads as walking

  // Four painted scenes, chosen by the phone's own clock (no location is asked for).
  // `from` is the first hour of each one; the evening scene runs through the night.
  var SCENES = [
    { id: 'kimihurura', from: 5, file: 'assets/kigali/01-kimihurura.webp', tint: '#a88f62',
      label: 'Kimihurura in the morning: a shaded pavement, a café and the hill beyond' },
    { id: 'heights', from: 11, file: 'assets/kigali/02-kigali-heights.webp', tint: '#5d93a8',
      label: 'Kigali Heights at midday: the Convention Centre dome, a bus and a moto' },
    { id: 'downtown', from: 15, file: 'assets/kigali/03-downtown-rain.webp', tint: '#6a5a4c',
      label: 'Downtown after a shower: wet paving and a break in the clouds' },
    { id: 'kiyovu', from: 18, file: 'assets/kigali/04-kiyovu.webp', tint: '#2c3552',
      label: 'Kiyovu in the evening: lamp light and the hills beyond' }
  ];

  // One route for every day, whichever picture is showing.
  var STOPS = [[0, 'your gate'], [.2, 'the corner café'], [.4, 'the bus stop'], [.6, 'the market'], [.8, 'the roundabout'], [1, 'the lookout']];

  function count(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
  function aimOf(v) { v = Number(v); return isFinite(v) && v > 0 ? v : DEFAULT_AIM; }
  function plural(n, one) { return n.toLocaleString() + ' ' + one + (n === 1 ? '' : 's'); }

  function sceneFor(hour) {
    var h = Number(hour);
    if (!isFinite(h)) h = 12;
    h = ((Math.floor(h) % 24) + 24) % 24;
    for (var i = SCENES.length - 1; i >= 0; i--) if (h >= SCENES[i].from) return SCENES[i];
    return SCENES[SCENES.length - 1];   // before 5 in the morning it is still evening
  }

  // 0 at the gate, 1 at the lookout. Steps beyond the aim do not move the walker further.
  function progress(steps, aim) { return Math.min(1, count(steps) / aimOf(aim)); }

  // Where the walker's centre stands, as a share of the visible width.
  function walkerAt(p) { p = Math.max(0, Math.min(1, Number(p) || 0)); return LEFT + (RIGHT - LEFT) * p; }

  function stopIndex(p) { var i = 0; while (i + 1 < STOPS.length && p >= STOPS[i + 1][0]) i++; return i; }

  // The next landmark ahead. Null before the first step and once the aim is reached.
  function nextStop(steps, aim) {
    var n = count(steps), a = aimOf(aim);
    if (n === 0 || n >= a) return null;
    var next = STOPS[stopIndex(n / a) + 1], left = Math.max(1, Math.ceil(next[0] * a - n - 1e-6));
    return 'Next stop: ' + next[1] + ', ' + plural(left, 'step') + ' on.';
  }

  // The words under the picture: where you are, and what is next.
  function place(steps, aim) {
    var n = count(steps), a = aimOf(aim), p = n / a;
    if (n === 0) return { name: 'At your gate', detail: 'Your walk starts with the first step.', reached: false };
    if (p >= 1) {
      var more = Math.floor(n - a);
      return { name: 'At the lookout', detail: more ? 'Aim reached, and ' + plural(more, 'step') + ' more' : 'You made it. Aim reached.', reached: true };
    }
    var i = stopIndex(p), next = STOPS[i + 1], left = Math.max(1, Math.ceil(next[0] * a - n - 1e-6));
    return { name: i === 0 ? 'Setting off from your gate' : 'Past ' + STOPS[i][1], detail: plural(left, 'step') + ' to ' + next[1], reached: false };
  }

  // ---- drawing ----
  function f(v) { return +v.toFixed(2); }

  // A small walker in side view, feet at y = 0, facing right.
  function walkerArt() {
    return '<ellipse class="hw-shadow" cx="1" cy="1" rx="11" ry="2.4"/>' +
      '<g class="hw-body" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
      '<g class="hw-leg-b"><path d="M0 -17 V-1.5" stroke="#4a2e1c" stroke-width="3.8"/><path d="M-1 -1 H4.6" stroke="#d8dfe6" stroke-width="3"/></g>' +
      '<g class="hw-arm-b"><path d="M0 -29 V-18" stroke="#4a2e1c" stroke-width="3"/></g>' +
      '<path d="M0 -21 V-14" stroke="#24333f" stroke-width="7.4"/>' +
      '<path d="M0 -30 V-19" stroke="#ef8a5f" stroke-width="9"/>' +
      '<g class="hw-leg-f"><path d="M0 -17 V-1.5" stroke="#7a4a2c" stroke-width="4.2"/><path d="M-1 -1 H5" stroke="#ffffff" stroke-width="3.2"/></g>' +
      '<circle cx=".8" cy="-38.6" r="5.2" fill="#7a4a2c" stroke="none"/>' +
      '<path d="M-4.2 -39.4 a5.3 5.3 0 0 1 10.2 -1.5 q-4.6 -1.6 -10.2 1.5z" fill="#1d120b" stroke="none"/>' +
      '<g class="hw-arm-f"><path d="M0 -29 V-18" stroke="#7a4a2c" stroke-width="3.4"/></g>' +
      '</g>';
  }

  function markup() {
    return '<div class="hw-frame" role="img" aria-label="">' +
      '<img class="hw-scene" alt="" decoding="async" draggable="false">' +
      '<img class="hw-scene" alt="" decoding="async" draggable="false">' +
      '<svg class="hw-walker" viewBox="-16 -46 32 48" aria-hidden="true" focusable="false">' + walkerArt() + '</svg>' +
      '</div>' +
      '<div class="hw-words" aria-hidden="true"><b></b><span></span></div>';
  }

  function create(box, env) {
    env = env || {};
    var win = env.window || root;
    var raf = env.raf || function (fn) { return win.requestAnimationFrame(fn); };
    var caf = env.caf || function (id) { win.cancelAnimationFrame(id); };
    var now = env.now || function () { return win.performance.now(); };
    var hour = env.hour || function () { return new Date().getHours(); };
    var reduced = env.reduced || function () { return !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches); };
    var visible = env.visible || function () { return !win.document.hidden && box.getClientRects().length > 0; };

    box.innerHTML = markup();
    var q = function (sel) { return box.querySelector(sel); };
    var imgs = Array.prototype.slice.call(box.querySelectorAll('.hw-scene'));
    var el = {
      frame: q('.hw-frame'), walker: q('.hw-walker'), body: q('.hw-body'),
      legF: q('.hw-leg-f'), legB: q('.hw-leg-b'), armF: q('.hw-arm-f'), armB: q('.hw-arm-b'),
      name: q('.hw-words b'), detail: q('.hw-words span')
    };

    var target = 0;     // progress the walker should be at
    var drawn = null;   // progress on screen now (null before the first walk is shown)
    var dayKey = null, frame = 0, moving = false, scene = null, front = 0, words = place(0);

    function turn(node, deg, x, y) { node.setAttribute('transform', 'rotate(' + f(deg) + ' ' + x + ' ' + y + ')'); }

    function pose(swing, bob, cheer) {
      turn(el.legF, 27 * swing, 0, -17);
      turn(el.legB, -27 * swing, 0, -17);
      turn(el.armF, cheer ? -150 : -24 * swing - 4, 0, -29);
      turn(el.armB, cheer ? 150 : 24 * swing + 4, 0, -29);
      el.body.setAttribute('transform', 'translate(0 ' + f(-bob) + ')');
    }

    function label() {
      el.frame.setAttribute('aria-label', (scene ? scene.label + '. ' : '') + 'Your walk today: ' + words.name + '. ' + words.detail + '.');
    }

    function paint(p) {
      drawn = p;
      var x = walkerAt(p);
      el.walker.style.left = f(x * 100) + '%';
      box.classList.toggle('reached', p >= 1);
      box.setAttribute('data-x', Math.round(x * 1000));
    }

    // The picture for this hour. A change is a short dissolve, or instant with reduced motion.
    function showScene() {
      var next = sceneFor(hour());
      if (scene && next.id === scene.id) return;
      var first = !scene;
      scene = next;
      box.setAttribute('data-scene', next.id);
      el.frame.style.backgroundColor = next.tint;   // first paint, before the picture arrives
      label();
      var back = imgs[1 - front], shown = imgs[front];
      var swap = function () {
        if (scene !== next) return;
        box.classList.toggle('still', first || reduced());
        back.classList.add('on');
        shown.classList.remove('on');
        front = 1 - front;
      };
      back.onload = swap;
      back.onerror = function () { back.removeAttribute('src'); };   // the colour stays; the walker still works
      back.setAttribute('src', next.file);
      if (back.complete && back.naturalWidth) { back.onload = null; swap(); }
    }

    function stop() { if (moving) caf(frame); moving = false; box.removeAttribute('data-moving'); }

    function arrive() { stop(); paint(target); pose(REST, 0, target >= 1); }   // arms up at the lookout

    function travel(from) {
      stop();
      var t0 = now(), span = target - from, dur = Math.min(2800, 900 + 2400 * span);
      moving = true;
      box.setAttribute('data-moving', '');
      paint(from);
      (function step() {
        var t = Math.min(1, (now() - t0) / dur);
        if (t >= 1) return arrive();
        var k = t * t * (3 - 2 * t), stride = Math.sin((now() - t0) / 110), ease = Math.min(1, t * 6, (1 - t) * 6);
        paint(from + span * k);
        pose(stride * ease + REST * (1 - ease), Math.abs(stride) * 1.6 * ease, false);
        frame = raf(step);
      })();
    }

    // Walk forward to the target if someone can see it; otherwise just be there.
    function settle() {
      if (!visible()) { stop(); return; }   // show() finishes the job later
      showScene();
      if (moving) return;
      if (drawn !== null && drawn === target) return;
      var from = drawn === null ? Math.max(0, target - .25) : drawn;
      if (!reduced() && target > from) travel(from);
      else arrive();
    }

    paint(0);
    pose(REST, 0, false);
    drawn = null;   // at the gate, but no walk has been shown yet
    showScene();

    return {
      set: function (steps, aim, day) {
        words = place(steps, aim);
        el.name.textContent = words.name;
        el.detail.textContent = words.detail;
        label();
        var next = progress(steps, aim);
        var newDay = day !== dayKey && dayKey !== null;
        var changed = next !== target || newDay;
        dayKey = day === undefined ? null : day;
        target = next;
        if (changed) stop();
        if (newDay || (drawn !== null && target < drawn)) arrive();   // never walk backwards
        else settle();
      },
      show: settle,
      // Called now and then by the page: changes the picture if the hour has moved on.
      tick: function () { if (visible()) showScene(); }
    };
  }

  var api = { create: create, progress: progress, walkerAt: walkerAt, sceneFor: sceneFor, place: place, nextStop: nextStop,
    SCENES: SCENES, STOPS: STOPS, LEFT: LEFT, RIGHT: RIGHT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HatuaLand = api;
})(typeof window !== 'undefined' ? window : globalThis);
