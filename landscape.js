// Hatua's walking landscape. The walker's place in the scene comes only from
// today's step total and the step aim the app already has. Nothing is stored,
// nothing is fetched, and nothing keeps moving once the walker has arrived.
(function (root) {
  'use strict';

  var VIEW_W = 360, VIEW_H = 170;
  var WALKER_AT = 130;     // where the walker stands on the screen
  var GOAL_X = 1800;       // the hilltop, in scene units
  var LAKE_X = 2400;       // the far end, reached at twice the aim
  var DEFAULT_AIM = 10000;

  // Path height at points along the walk (smaller y is higher up).
  var GROUND = [[-400, 146], [0, 144], [220, 138], [430, 146], [660, 140], [712, 143], [760, 134], [808, 143], [860, 140],
    [1050, 142], [1300, 128], [1500, 118], [1660, 112], [1800, 100], [1900, 101], [2100, 124],
    [2300, 146], [2400, 148], [3000, 148]];

  function count(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
  function aimOf(v) { v = Number(v); return isFinite(v) && v > 0 ? v : DEFAULT_AIM; }

  // 0 at home, 1 on the hilltop, 2 at the lake. Never further than 2.
  function progress(steps, aim) { return Math.min(2, count(steps) / aimOf(aim)); }

  function worldX(p) { return p <= 1 ? p * GOAL_X : GOAL_X + (p - 1) * (LAKE_X - GOAL_X); }

  function groundY(x) {
    if (x <= GROUND[0][0]) return GROUND[0][1];
    for (var i = 1; i < GROUND.length; i++) {
      var a = GROUND[i - 1], b = GROUND[i];
      if (x <= b[0]) {
        var t = (x - a[0]) / (b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * (1 - Math.cos(Math.PI * t)) / 2;
      }
    }
    return GROUND[GROUND.length - 1][1];
  }

  // The next landmark ahead, for the line beside the ring. Null before the first
  // step and once the aim is reached.
  var STOPS = [[.2, 'the eucalyptus'], [.37, 'the river bridge'], [.5, 'the tea terraces'], [.75, 'the ridge'], [1, 'the hilltop']];
  function nextStop(steps, aim) {
    var n = count(steps), a = aimOf(aim);
    if (n === 0 || n >= a) return null;
    for (var i = 0; i < STOPS.length; i++) {
      if (n / a < STOPS[i][0]) {
        var left = Math.max(1, Math.ceil(STOPS[i][0] * a - n - 1e-6));
        return 'Next stop: ' + STOPS[i][1] + ', ' + left.toLocaleString() + (left === 1 ? ' step' : ' steps') + ' on.';
      }
    }
    return null;
  }

  // The words under the picture.
  function place(steps, aim) {
    var n = count(steps), a = aimOf(aim), p = n / a, name, detail;
    if (n === 0) name = 'At your front door';
    else if (p < .2) name = 'Leaving home';
    else if (p < .37) name = 'Through the eucalyptus';
    else if (p < .5) name = 'Over the river bridge';
    else if (p < .75) name = 'Up past the tea terraces';
    else if (p < 1) name = 'Along the ridge';
    else if (p < 1.25) name = 'On the hilltop';
    else if (p < 2) name = 'Down the far side';
    else name = 'Resting by the lake';
    if (n === 0) detail = 'Your walk starts here.';
    else if (p < 1) detail = Math.ceil(a - n).toLocaleString() + (Math.ceil(a - n) === 1 ? ' step' : ' steps') + ' to the hilltop';
    else if (n === a) detail = 'You made it. Aim reached.';
    else detail = 'Aim reached, and ' + Math.floor(n - a).toLocaleString() + (Math.floor(n - a) === 1 ? ' step' : ' steps') + ' more';
    return { name: name, detail: detail, reached: p >= 1 };
  }

  // ---- drawing ----
  function f(v) { return +v.toFixed(1); }

  // A repeating range of hills, wide enough for the whole journey at its speed.
  function ridge(width, base, lift, span) {
    var d = 'M-40 ' + VIEW_H + ' V' + base, i = 0;
    for (var x = -40; x < width; x += span, i++) {
      var h = lift * (i % 3 === 0 ? 1 : i % 3 === 1 ? .6 : .82);
      d += ' Q' + f(x + span / 2) + ' ' + f(base - h) + ' ' + f(x + span) + ' ' + base;
    }
    return d + ' V' + VIEW_H + ' Z';
  }

  function trail() {
    var pts = [];
    for (var x = -200; x <= LAKE_X + 300; x += 12) pts.push(x + ' ' + f(groundY(x)));
    return 'M' + pts.join(' L');
  }

  function at(x, inner, dy) { return '<g transform="translate(' + x + ' ' + f(groundY(x) + (dy || 0)) + ')">' + inner + '</g>'; }

  function eucalyptus(h) {
    return '<path class="hl-trunk" d="M0 2 V' + -h + '"/>' +
      '<ellipse class="hl-leaf" cx="0" cy="' + -h + '" rx="8" ry="15"/>' +
      '<ellipse class="hl-leaf2" cx="5" cy="' + -(h - 12) + '" rx="6" ry="10"/>';
  }

  function landmarks() {
    var s = '';
    // home
    s += at(-46, '<path class="hl-wall" d="M-18 0 V-22 H18 V0 Z"/><path class="hl-roof" d="M-23 -21 L0 -37 L23 -21 Z"/>' +
      '<path class="hl-door" d="M-4 0 V-13 H5 V0 Z"/><path class="hl-lamp" d="M-14 -16 h6 v6 h-6 Z"/>');
    // banana plant by the house
    s += at(70, '<path class="hl-trunk" d="M0 0 V-16"/><path class="hl-leaf2" d="M0 -15 q-18 -10 -22 3 q10 -6 22 -3 q-4 -20 9 -22 q-6 9 -9 22 q12 -16 23 -5 q-13 -1 -23 5 Z"/>');
    // eucalyptus grove
    [[380, 46], [418, 60], [458, 40], [540, 54], [590, 36]].forEach(function (t) { s += at(t[0], eucalyptus(t[1])); });
    // river and bridge
    s += '<path class="hl-water" d="M714 172 C732 154 736 142 748 141 H774 C786 144 792 156 810 172 Z"/>' +
      '<path class="hl-bridge" d="M712 143 Q760 125 808 143"/>' +
      '<path class="hl-rail" d="M716 133 Q760 115 804 133 M730 128 V138 M760 124 V134 M790 128 V138"/>';
    // tea terraces on the climb
    for (var r = 0; r < 3; r++) {
      var y = 140 + r * 9;
      s += '<path class="hl-tea" d="M' + (1010 + r * 26) + ' ' + (y + 16) + ' C1140 ' + (y + 4) + ' 1230 ' + (y - 8) + ' ' + (1400 - r * 14) + ' ' + (y - 12) + '"/>';
    }
    // rocks and an acacia on the ridge
    s += at(1520, '<ellipse class="hl-rock" cx="0" cy="-3" rx="13" ry="7"/><ellipse class="hl-rock" cx="16" cy="-1" rx="7" ry="4"/>');
    s += at(1600, '<path class="hl-trunk" d="M0 2 C2 -12 -2 -20 0 -30 M0 -22 L-12 -32 M0 -24 L12 -34"/><ellipse class="hl-leaf" cx="0" cy="-36" rx="27" ry="8"/>');
    // hilltop: flag pole and bench. The flag goes up when the aim is reached.
    s += at(1832, '<path class="hl-pole" d="M0 0 V-52"/><g class="hl-flag"><path d="M1 -52 L27 -45 L1 -37 Z"/></g>');
    s += at(1872, '<path class="hl-bench" d="M-12 -9 H12 M-9 -9 V0 M9 -9 V0 M-12 -16 H12"/>', 1);
    // lake
    s += '<path class="hl-water" d="M2320 170 C2350 156 2400 154 2470 155 S2650 157 2760 155 V170 Z"/>';
    s += at(2300, eucalyptus(38));
    return s;
  }

  // Quarter-way markers beside the path.
  function markers() {
    return [.25, .5, .75].map(function (q) {
      return at(q * GOAL_X, '<path class="hl-mark" data-at="' + q + '" d="M-3 1 V-7 Q0 -11 3 -7 V1 Z"/>', 9);
    }).join('');
  }

  function walkerArt() {
    return '<ellipse cx="1" cy="1" rx="10" ry="2.2" fill="#000" opacity=".3"/>' +
      '<g class="hl-body">' +
      '<g class="hl-leg-b"><path d="M0 -17 V-1 H4" stroke="#5e3a24" stroke-width="3.8"/></g>' +
      '<g class="hl-arm-b"><path d="M0 -29 V-17" stroke="#5e3a24" stroke-width="3"/></g>' +
      '<path d="M0 -30 V-18" stroke="#ef8a5f" stroke-width="9"/>' +
      '<g class="hl-leg-f"><path d="M0 -17 V-1 H4.4" stroke="#8f5a38" stroke-width="4.2"/></g>' +
      '<circle cx=".8" cy="-39" r="5.2" fill="#8f5a38" stroke="none"/>' +
      '<path d="M-4.2 -39.6 a5.3 5.3 0 0 1 10.2 -1.5 q-4.6 -1.6 -10.2 1.5z" fill="#20130b" stroke="none"/>' +
      '<g class="hl-arm-f"><path d="M0 -29 V-17" stroke="#8f5a38" stroke-width="3.4"/></g>' +
      '</g>';
  }

  function markup() {
    var clouds = '';
    [[40, 34], [250, 22], [430, 46]].forEach(function (c) {
      clouds += '<path class="hl-cloud" transform="translate(' + c[0] + ' ' + c[1] + ')" d="M0 0 a9 9 0 0 1 16 -4 a11 11 0 0 1 20 3 a7 7 0 0 1 4 11 H2 a6 6 0 0 1 -2 -10 Z"/>';
    });
    var stars = '';
    [[22, 18], [64, 40], [110, 14], [168, 30], [214, 12], [292, 36], [330, 16]].forEach(function (s) {
      stars += '<circle cx="' + s[0] + '" cy="' + s[1] + '" r="1.1"/>';
    });
    return '<svg class="hl-scene" viewBox="0 0 ' + VIEW_W + ' ' + VIEW_H + '" preserveAspectRatio="xMidYMax slice" role="img" aria-label="">' +
      '<defs><linearGradient id="hlSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="hl-sky1"/><stop offset=".55" class="hl-sky2"/><stop offset=".92" class="hl-sky3"/></linearGradient></defs>' +
      '<rect width="' + VIEW_W + '" height="' + VIEW_H + '" fill="url(#hlSky)"/>' +
      '<g class="hl-stars">' + stars + '</g>' +
      '<g class="hl-sun"><circle r="27" class="hl-halo"/><circle r="14" class="hl-disc"/></g>' +
      '<g class="hl-clouds">' + clouds + '</g>' +
      '<path class="hl-far" d="' + ridge(VIEW_W + LAKE_X * .15 + 80, 122, 62, 170) + '"/>' +
      '<path class="hl-mid" d="' + ridge(VIEW_W + LAKE_X * .4 + 80, 140, 48, 220) + '"/>' +
      '<g class="hl-near">' +
        '<path class="hl-ground" d="' + trail() + ' V' + VIEW_H + ' H-200 Z"/>' +
        '<path class="hl-path" d="' + trail() + '"/>' +
        landmarks() + markers() +
      '</g>' +
      '<g class="hl-walker" fill="none" stroke-linecap="round" stroke-linejoin="round">' + walkerArt() + '</g>' +
      '</svg>' +
      '<div class="hl-words"><b></b><span></span></div>';
  }

  function create(box, env) {
    env = env || {};
    var win = env.window || root;
    var raf = env.raf || function (fn) { return win.requestAnimationFrame(fn); };
    var caf = env.caf || function (id) { win.cancelAnimationFrame(id); };
    var now = env.now || function () { return win.performance.now(); };
    var reduced = env.reduced || function () { return !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches); };
    var visible = env.visible || function () { return !win.document.hidden && box.getClientRects().length > 0; };

    box.innerHTML = markup();
    var q = function (sel) { return box.querySelector(sel); };
    var el = {
      scene: q('.hl-scene'), near: q('.hl-near'), mid: q('.hl-mid'), far: q('.hl-far'), clouds: q('.hl-clouds'), stars: q('.hl-stars'),
      sun: q('.hl-sun'), walker: q('.hl-walker'), body: q('.hl-body'), legF: q('.hl-leg-f'), legB: q('.hl-leg-b'), armF: q('.hl-arm-f'), armB: q('.hl-arm-b'),
      name: q('.hl-words b'), detail: q('.hl-words span'),
      marks: Array.prototype.slice.call(box.querySelectorAll('.hl-mark'))
    };

    var target = 0;     // progress the walker should be at
    var drawn = null;   // progress on screen now (null before the first draw)
    var dayKey = null, frame = 0, moving = false;

    function turn(node, deg, x, y) { node.setAttribute('transform', 'rotate(' + f(deg) + ' ' + x + ' ' + y + ')'); }

    function pose(swing, bob, cheer) {
      turn(el.legF, 27 * swing, 0, -17);
      turn(el.legB, -27 * swing, 0, -17);
      turn(el.armF, cheer ? -148 : -24 * swing - 4, 0, -29);
      turn(el.armB, cheer ? 148 : 24 * swing + 4, 0, -29);
      el.body.setAttribute('transform', 'translate(0 ' + f(-bob) + ')');
    }

    function paint(p) {
      drawn = p;
      var x = worldX(p), climb = Math.min(1, p);
      el.near.setAttribute('transform', 'translate(' + f(WALKER_AT - x) + ' 0)');
      el.mid.setAttribute('transform', 'translate(' + f(-x * .4) + ' 0)');
      el.far.setAttribute('transform', 'translate(' + f(-x * .15) + ' 0)');
      el.clouds.setAttribute('transform', 'translate(' + f(-x * .05) + ' 0)');
      el.sun.setAttribute('transform', 'translate(288 ' + f(96 - 62 * climb) + ')');
      el.stars.setAttribute('opacity', f(1 - .8 * climb));
      el.walker.setAttribute('transform', 'translate(' + WALKER_AT + ' ' + f(groundY(x)) + ') scale(1.2)');
      el.marks.forEach(function (m) { m.classList.toggle('passed', p >= +m.getAttribute('data-at')); });
      box.classList.toggle('reached', p >= 1);
      box.setAttribute('data-x', Math.round(x));
    }

    function stop() { if (moving) caf(frame); moving = false; box.removeAttribute('data-moving'); }

    function arrive() { stop(); paint(target); pose(0, 0, target >= 1 && target < 1.04); }

    function travel(from) {
      stop();
      var t0 = now(), span = target - from, dur = Math.min(2800, 900 + 2200 * span);
      moving = true;
      box.setAttribute('data-moving', '');
      paint(from);
      (function step() {
        var t = Math.min(1, (now() - t0) / dur);
        if (t >= 1) return arrive();
        var k = t * t * (3 - 2 * t), stride = Math.sin((now() - t0) / 95), ease = Math.min(1, t * 6, (1 - t) * 6);
        paint(from + span * k);
        pose(stride * ease, Math.abs(stride) * 1.8 * ease, false);
        frame = raf(step);
      })();
    }

    // Walk forward to the target if someone can see it; otherwise just be there.
    function settle() {
      if (!visible()) { stop(); return; }   // show() finishes the job later
      if (moving) return;
      if (drawn !== null && drawn === target) return;
      var from = drawn === null ? Math.max(0, target - .25) : drawn;
      if (!reduced() && target > from) travel(from);
      else arrive();
    }

    paint(0);
    pose(0, 0, false);
    drawn = null;   // at the door, but no walk has been shown yet

    return {
      set: function (steps, aim, day) {
        var words = place(steps, aim);
        el.name.textContent = words.name;
        el.detail.textContent = words.detail;
        el.scene.setAttribute('aria-label', 'Your walk today: ' + words.name + '. ' + words.detail);
        var next = progress(steps, aim);
        var newDay = day !== dayKey && dayKey !== null;
        var changed = next !== target || newDay;
        dayKey = day === undefined ? null : day;
        target = next;
        if (changed) stop();
        if (newDay || (drawn !== null && target < drawn)) arrive();   // never walk backwards
        else settle();
      },
      show: settle
    };
  }

  var api = { create: create, progress: progress, worldX: worldX, groundY: groundY, place: place, nextStop: nextStop, GOAL_X: GOAL_X, LAKE_X: LAKE_X };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HatuaLand = api;
})(typeof window !== 'undefined' ? window : globalThis);
