/* Lichens on the text boxes, in three growth forms drawn from real species:
   - Crustose: map lichen (Rhizocarpon geographicum), yellow-green areoles on a black prothallus that shows
     in the cracks and as a line round the edge, beside grey rim lichen (Lecanora) with red-brown discs and
     a little orange Caloplaca. These grow on rock; on bark the map lichen's place is taken by script lichen
     (Graphis scripta). Each thallus spreads from a point, and they stop where they meet.
   - Cladonia: small scales (squamules) along the top edge of a box, from which powdery, hollow stalks
     (podetia) rise that either open into cups (C. fimbriata) or end in scarlet heads (C. macilenta).
   - Beard lichen (Usnea): a wiry tuft hanging from one dark holdfast, forking again and again, its branches
     set with short fibrils. It sways a little in the breeze.

   A box gets its lichens from a data-lichen attribute, a list of form:place pairs:
     crust:br           in a corner (tl, tr, bl or br); bark:br has the species of trees
     cups:top@.4        on the top edge, 40 % of the way along; matches:top@.4 has the scarlet heads
     beard:bottom@.6    below the bottom edge
   with an optional size, as in crust:br*.8, and a question mark for one that is only planted if no other of
   its kind has found room in the section (on phones the boxes are stacked too closely for a beard below any
   but the last). The places are only wishes: a lichen shrinks to fit the free space, moves along the edge to
   keep clear of the mushrooms, and is left out where it would reach text. The sections tell when their
   mushrooms have been placed with a "myco" event (js/main.js).

   Lichens are slow: each starts when it comes into view, takes several seconds and never shrinks back. On
   touchscreens, and for visitors who prefer reduced motion, they are shown fully grown and still. */
(function () {
  'use strict';

  var hosts = [].slice.call(document.querySelectorAll('[data-lichen]'));
  if (!hosts.length || !('IntersectionObserver' in window)) return;
  var still = window.matchMedia('(hover: none) and (pointer: coarse)').matches ||
              window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  var root = document.documentElement, TAU = Math.PI * 2, DOWN = Math.PI / 2;

  function seeded(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function rgb(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')'; }

  /* ---------- Colours ---------- */
  var LIGHT = {
    map: [[184, 196, 108], [195, 205, 122], [175, 189, 98], [200, 203, 112], [186, 197, 126]], mapShade: [112, 124, 56], mapLit: [232, 238, 184],
    proth: [36, 37, 30], disc: [50, 49, 41], discLit: [126, 125, 110],
    rim: [[190, 194, 184], [201, 204, 195], [181, 186, 175]], rimEdge: [221, 223, 212], rimShade: [140, 144, 132], lecRim: [228, 229, 218], lec: [98, 55, 41], lecLit: [148, 94, 72],
    rust: [[205, 104, 38], [218, 126, 48], [190, 88, 32]], rustShade: [130, 54, 18], rustLit: [246, 178, 98],
    script: [211, 213, 198], scriptLip: [232, 232, 220], scriptEdge: [156, 146, 122],
    pod: [171, 186, 152], podLit: [219, 227, 203], podShade: [104, 121, 89], cupIn: [96, 113, 80], cupRim: [209, 219, 190], brown: [112, 76, 52],
    red: [203, 38, 27], redLit: [243, 116, 90], redShade: [128, 14, 13],
    squam: [146, 165, 122], squamLit: [204, 215, 182], squamShade: [92, 111, 74],
    beard: [[126, 139, 108], [159, 171, 137], [184, 195, 163], [213, 221, 194]], beardEdge: [92, 106, 76], hold: [56, 50, 38]
  };
  var DARK = {
    map: [[164, 177, 92], [174, 186, 106], [154, 168, 82], [178, 183, 96], [165, 177, 108]], mapShade: [84, 95, 38], mapLit: [214, 222, 160],
    proth: [7, 9, 7], disc: [30, 31, 26], discLit: [100, 101, 90],
    rim: [[146, 151, 141], [157, 162, 152], [136, 141, 131]], rimEdge: [178, 183, 172], rimShade: [94, 99, 89], lecRim: [190, 193, 182], lec: [84, 46, 34], lecLit: [138, 86, 66],
    rust: [[190, 96, 38], [204, 116, 46], [174, 80, 30]], rustShade: [104, 42, 14], rustLit: [236, 166, 90],
    script: [168, 172, 156], scriptLip: [194, 197, 182], scriptEdge: [104, 98, 80],
    pod: [152, 168, 134], podLit: [207, 217, 190], podShade: [76, 91, 64], cupIn: [66, 80, 54], cupRim: [194, 206, 174], brown: [98, 66, 46],
    red: [208, 46, 34], redLit: [246, 124, 98], redShade: [112, 14, 12],
    squam: [122, 142, 100], squamLit: [182, 196, 158], squamShade: [66, 82, 52],
    beard: [[86, 101, 74], [126, 142, 106], [160, 175, 138], [206, 217, 186]], beardEdge: [40, 50, 34], hold: [20, 18, 14]
  };
  function darkPage() {
    var set = root.getAttribute('data-theme');
    return set ? set === 'dark' : darkQuery.matches;
  }
  var isDark = darkPage(), pal = isDark ? DARK : LIGHT;

  /* ---------- Crustose lichens ----------
     A patch in the corner at (cx, cy), reaching about S into the box in the direction (ux, uy). It is made of
     a few thalli and some young ones. Every point belongs to the thallus whose edge would reach it first, so
     neighbours press against each other along a line. The surface is cut into areoles: the cells of a power
     diagram over scattered points, small at the growing edge and larger further in. With `bark` the patch is
     made of species that grow on trees. `room` gives the distance from a point to the nearest text, `inside`
     whether a point is on the box. */
  function makeCrust(rand, S, cx, cy, ux, uy, bark, room, inside) {
    var thalli = [], cells = [], discs = [], lines = [], size = clamp(S / 44, 0.85, 1.1), i, k;
    var kinds = bark ? ['script', 'rim', 'script'] : rand() < 0.3 ? ['rim', 'map', 'map'] : rand() < 0.5 ? ['map', 'rim', 'map'] : ['map', 'map', 'rim'];
    var n1 = rand() * 9, n2 = rand() * 9, turned = rand() < 0.5;
    function thallus(u, v, R, kind, t0) {   // centred u, v from the corner; smaller where text is near
      var t = { x: cx + ux * (turned ? v : u), y: cy + uy * (turned ? u : v), kind: kind, h: [], t0: t0 || 0 };
      t.R = Math.min(R, room(t.x, t.y) / 1.16 - 4);
      for (var q = 2; q < 8; q++) t.h.push([q, (rand() - 0.5) * 0.34 / Math.sqrt(q), rand() * TAU]);
      if (t.R > 2) thalli.push(t);
    }
    thallus(S * 0.3, S * 0.27, S * 0.52, kinds[0]);
    thallus(S * (0.84 + rand() * 0.16), S * (0.1 + rand() * 0.14), S * (0.26 + rand() * 0.09), kinds[1]);
    thallus(S * (0.08 + rand() * 0.12), S * (0.82 + rand() * 0.12), S * (0.24 + rand() * 0.08), kinds[2]);
    if (rand() < 0.85) {
      var ar = (0.28 + rand() * 0.5) * DOWN, dr = S * (0.84 + rand() * 0.16);
      thallus(Math.cos(ar) * dr, Math.sin(ar) * dr, S * (0.13 + rand() * 0.06), 'rust', 0.1);
    }
    for (k = 0; k < 4; k++) {   // young ones that have only just established
      var a0 = (0.08 + 0.84 * rand()) * DOWN, d0 = S * (0.98 + rand() * 0.34);
      thallus(Math.cos(a0) * d0, Math.sin(a0) * d0, 2.4 + rand() * 3, rand() < 0.65 ? kinds[0] : 'rim', 0.35 + rand() * 0.25);
    }
    function owner(x, y) {
      var best = null, bn = 1;
      for (var q = 0; q < thalli.length; q++) {
        var t = thalli[q], dx = x - t.x, dy = y - t.y, dd = Math.sqrt(dx * dx + dy * dy);
        if (dd > t.R * 1.6) continue;
        var a = Math.atan2(dy, dx), r = 1;
        for (var h = 0; h < t.h.length; h++) r += t.h[h][1] * Math.cos(t.h[h][0] * a + t.h[h][2]);
        if (dd < bn * t.R * r) { bn = dd / (t.R * r); best = t; }
      }
      return best ? { t: best, n: bn } : null;
    }
    // Scatter points, spaced by the size the areoles should have there.
    var G = 6, grid = new Map(), reach = S * 1.4, tries = Math.round(reach * reach * 2.6);
    function near(x, y, r, fn) {
      var c0 = Math.floor((x - r) / G), c1 = Math.floor((x + r) / G), r0 = Math.floor((y - r) / G), r1 = Math.floor((y + r) / G);
      for (var gy = r0; gy <= r1; gy++) for (var gx = c0; gx <= c1; gx++) {
        var b = grid.get(gx * 8192 + gy);
        if (b) for (var q = 0; q < b.length; q++) if (fn(b[q]) === false) return false;
      }
      return true;
    }
    function roomy(x, y, r) {   // no other point too close for an areole of radius r
      return near(x, y, r + 3.6, function (c) { var dx = c.x - x, dy = c.y - y, m = (c.r + r) * 0.9; return dx * dx + dy * dy >= m * m; });
    }
    for (i = 0; i < tries; i++) {
      var x = cx + ux * (rand() * (reach + 4) - 4), y = cy + uy * (rand() * (reach + 4) - 4);
      if (!inside(x, y) || !roomy(x, y, 0.68 * size)) continue;
      var o = owner(x, y);
      if (!o) continue;
      var kind = o.t.kind, big = Math.min(1, o.t.R / 15);
      var r = (kind === 'map' ? lerp(1.15 + 0.85 * big, 0.9, Math.pow(o.n, 1.5)) : kind === 'rust' ? lerp(1.4, 1.05, o.n) : 1.35) * size * (0.76 + rand() * rand() * 0.7);
      if (!roomy(x, y, r)) continue;
      var tone = Math.sin(x * 0.14 + n1) * Math.sin(y * 0.12 + n2) * 1.3 + rand() * 2.4 - 0.2;   // drifts across the patch
      var cell = { x: x, y: y, r: r, n: o.n, t: o.t, kind: kind, tint: kind === 'map' ? Math.floor(clamp(tone + 1, 0, 4.99)) : Math.floor(rand() * 3), seed: rand() };
      var key = Math.floor(x / G) * 8192 + Math.floor(y / G);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(cell);
      cells.push(cell);
    }
    // Each point's cell: a small disc cut back where it meets its neighbours' cells.
    cells.forEach(function (c) {
      var P = [], m = 9, q;
      for (q = 0; q < m; q++) {
        var a = q / m * TAU + c.seed * 6, rr = c.r * (c.n > 0.86 ? 1.3 : 1.65) * (0.94 + 0.12 * Math.sin(q * 2.4 + c.seed * 9));
        P.push([c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr]);
      }
      near(c.x, c.y, c.r * 1.7 + 4.5, function (d) {
        if (d === c) return;
        var dx = d.x - c.x, dy = d.y - c.y, s = (dx * dx + dy * dy + c.r * c.r - d.r * d.r) / 2, out = [];
        for (var v = 0; v < P.length; v++) {
          var A = P[v], B = P[(v + 1) % P.length];
          var fa = (A[0] - c.x) * dx + (A[1] - c.y) * dy - s, fb = (B[0] - c.x) * dx + (B[1] - c.y) * dy - s;
          if (fa <= 0) out.push(A);
          if ((fa < 0) !== (fb < 0)) { var f = fa / (fa - fb); out.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]); }
        }
        P = out;
      });
      c.P = P;
      c.cx = c.cy = 0;
      P.forEach(function (p) { c.cx += p[0] / P.length; c.cy += p[1] / P.length; });
      // Black fruiting discs sit between the areoles of the map lichen, away from its young edge.
      if (c.kind === 'map' && c.n < 0.8 && c.t.R > 9 && c.seed < 0.07) c.kind = 'disc';
      c.born = c.t.t0 + (0.9 - c.t.t0) * Math.pow(c.n, 0.85);
    });
    cells = cells.filter(function (c) { return c.P.length > 2; });
    // Rim lichen: its discs crowd the middle of the thallus, each with a pale rim.
    cells.forEach(function (c) {
      if (c.kind !== 'rim' || c.n > 0.8 || c.t.R < 6) return;
      var r = (0.95 + c.seed * 0.75) * size;
      if (discs.some(function (d) { var dx = d.x - c.x, dy = d.y - c.y, m = d.r + r; return dx * dx + dy * dy < m * m; })) return;
      discs.push({ x: c.x, y: c.y, r: r, born: Math.min(0.93, c.born + 0.14) });
    });
    // Script lichen (Graphis scripta): its fruiting bodies are black lines that look like writing, curved
    // and sometimes branched.
    cells.forEach(function (c) {
      if (c.kind !== 'script' || c.n > 0.84 || c.t.R < 6) return;
      if (lines.some(function (l) { return Math.hypot(l.x - c.x, l.y - c.y) < 4.7 * size; })) return;
      var a = rand() * TAU, turn = (rand() - 0.5) * 0.9, l = { x: c.x, y: c.y, born: Math.min(0.9, c.born + 0.12), P: [], Q: null };
      function walk(x, y, a, n, turn) {
        for (var P = [[x, y]], q = 0; q < n; q++) { a += turn; x += Math.cos(a) * 1.05 * size; y += Math.sin(a) * 1.05 * size; P.push([x, y]); }
        return P;
      }
      l.P = walk(c.x - Math.cos(a) * 2, c.y - Math.sin(a) * 2, a - turn, 3 + Math.floor(rand() * rand() * 8), turn * 0.7);
      if (l.P.length > 4 && rand() < 0.55) l.Q = walk(l.P[2][0], l.P[2][1], a + (rand() < 0.5 ? -1 : 1) * 1.1, 2 + Math.floor(rand() * 4), -turn * 0.5);
      lines.push(l);
    });

    // Add a cell to the path, scaled by k about its middle; its corners are rounded by the share q of each side.
    function trace(ctx, c, k, ox, oy, q) {
      var P = c.P, n = P.length;
      function X(i, j, f) { return c.cx + (lerp(P[i][0], P[j][0], f) - c.cx) * k + ox; }
      function Y(i, j, f) { return c.cy + (lerp(P[i][1], P[j][1], f) - c.cy) * k + oy; }
      ctx.moveTo(X(n - 1, 0, 1 - q), Y(n - 1, 0, 1 - q));
      for (var v = 0; v < n; v++) {
        var w = (v + 1) % n;
        ctx.quadraticCurveTo(X(v, v, 0), Y(v, v, 0), X(v, w, q), Y(v, w, q));
        if (q < 0.5) ctx.lineTo(X(v, w, 1 - q), Y(v, w, 1 - q));
      }
      ctx.closePath();
    }
    return {
      secs: 9, slow: true,
      draw: function (ctx, g) {
        var q;
        function layer(kind, color, k, ox, oy, corner, tint) {
          ctx.beginPath();
          cells.forEach(function (c) {
            if (c.kind !== kind || (tint !== undefined && c.tint !== tint)) return;
            var s = smooth((g - c.born) / 0.09);
            if (s > 0.02) trace(ctx, c, k * s, ox * c.r, oy * c.r, corner);
          });
          ctx.fillStyle = color;
          ctx.fill();
        }
        // The ground of a species, which closes the gaps between the cells and runs a little ahead of them.
        function ground(kind, color, width) {
          ctx.beginPath();
          cells.forEach(function (c) { if (c.t.kind === kind && g > c.born - 0.03) trace(ctx, c, smooth((g - c.born + 0.03) / 0.08), 0, 0, 0.3); });
          ctx.fillStyle = ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.fill();
          ctx.stroke();
        }
        ctx.lineJoin = 'round';
        // Rim lichen: an almost continuous grey crust, palest at the edge.
        ground('rim', rgb(pal.rimEdge), 1.7);
        layer('rim', rgb(pal.rimShade, 0.5), 1.02, 0, 0, 0.35);
        for (q = 0; q < 3; q++) layer('rim', rgb(pal.rim[q]), 0.93, -0.03, -0.04, 0.35, q);
        // Script lichen: a thin, smooth, pale film with a faint brown margin, and the black lines on it.
        ground('script', rgb(pal.scriptEdge), 1.5);
        layer('script', rgb(pal.script), 1.1, 0, 0, 0.15);
        [[pal.scriptLip, 1.9], [pal.disc, 0.85]].forEach(function (w) {
          ctx.beginPath();
          lines.forEach(function (l) {
            var s = smooth((g - l.born) / 0.1);
            if (s > 0.05) [l.P, l.Q].forEach(function (P) {
              if (P) P.forEach(function (p, j) { if (j) ctx.lineTo(lerp(P[0][0], p[0], s), lerp(P[0][1], p[1], s)); else ctx.moveTo(p[0], p[1]); });
            });
          });
          ctx.lineCap = 'round';
          ctx.lineWidth = w[1] * size;
          ctx.strokeStyle = rgb(w[0]);
          ctx.stroke();
        });
        // Map lichen: low, matt bulges on black, each shaded below and catching the light at the upper left.
        ground('map', rgb(pal.proth), 1.5);
        layer('map', rgb(pal.mapShade), 0.95, 0.03, 0.04, 0.3);
        for (q = 0; q < 5; q++) layer('map', rgb(pal.map[q]), 0.87, -0.05, -0.07, 0.32, q);
        layer('map', rgb(pal.mapLit, 0.32), 0.52, -0.2, -0.24, 0.45);
        layer('disc', rgb(pal.disc), 0.8, 0, 0, 0.5);
        layer('disc', rgb(pal.discLit, 0.45), 0.3, -0.2, -0.24, 0.5);
        // The orange one: loose granules.
        layer('rust', rgb(pal.rustShade), 1.08, 0.05, 0.08, 0.5);
        for (q = 0; q < 3; q++) layer('rust', rgb(pal.rust[q]), 0.94, -0.05, -0.08, 0.5, q);
        layer('rust', rgb(pal.rustLit, 0.45), 0.46, -0.2, -0.24, 0.5);
        [[pal.rimShade, 0.8, 1.06, 0.24], [pal.lecRim, 1, 1, 0], [pal.lec, 1, 0.7, 0], [pal.lecLit, 0.7, 0.3, -0.2]].forEach(function (l) {
          ctx.beginPath();
          discs.forEach(function (d) {
            var s = smooth((g - d.born) / 0.07) * d.r;
            if (s < 0.1) return;
            ctx.moveTo(d.x + l[3] + s * l[2], d.y + l[3]);
            ctx.arc(d.x + l[3], d.y + l[3], s * l[2], 0, TAU);
          });
          ctx.fillStyle = rgb(l[0], l[1]);
          ctx.fill();
        });
      }
    };
  }

  /* ---------- Cladonia ----------
     Podetia on a mat of squamules along an edge at height y0, W wide and up to H tall. They stand in three
     rows, the back ones darker, the tallest in the middle. `cupShare` is how many of them open into cups. */
  function makeCladonia(rand, W, H, x0, y0, cupShare) {
    var pods = [], squams = [], n = Math.round(W / lerp(3.2, 4.6, cupShare)), i, k;
    for (i = 0; i < n; i++) {
      var u = (i + 0.5 + (rand() - 0.5) * 0.9) / n * 2 - 1, env = Math.pow(1 - Math.pow(Math.abs(u), 2.4), 0.6), row = i % 3;
      var cup = rand() < cupShare, h = H * (0.36 + 0.64 * env) * (cup ? 0.6 + rand() * 0.4 : 0.48 + rand() * 0.52) * (row === 0 ? 1 : row === 1 ? 0.9 : 0.74);
      var p = { x: x0 + u * W * 0.47, y: y0 + 0.6 - (2 - row) * 0.7, h: Math.max(6, h), row: row, cup: cup,
                a: -DOWN + u * 0.22 + (rand() - 0.5) * 0.26, bend: (rand() - 0.5) * 0.5 - u * 0.12,
                w: cup ? 0.85 + rand() * 0.35 : 0.95 + rand() * 0.4, start: 0.05 + rand() * 0.28, t0: 0.42 + rand() * 0.2, dots: [], caps: [], bumps: rand() * 9 };
      p.cw = cup ? clamp(h * (0.2 + rand() * 0.1), 2.6, 5.2) : 0;   // half the width of the cup
      for (k = Math.round(h * (cup ? 2.1 : 1.6)); k > 0; k--) p.dots.push([Math.pow(rand(), cup ? 0.7 : 1), rand() * 2 - 1, 0.22 + rand() * 0.3, rand() < 0.56]);
      if (cup) {   // brown dots, or now and then scarlet heads, round the rim
        var red = rand() < 0.2, nc = red ? 3 + Math.floor(rand() * 3) : 4 + Math.floor(rand() * 4);
        for (k = 0; k < nc; k++) p.caps.push([rand() * TAU, red ? 0.8 + rand() * 0.5 : 0.34 + rand() * 0.16, red]);
      } else if (rand() < 0.6) {   // a scarlet head, uneven and lobed
        var m = 3 + Math.floor(rand() * 3), big = 0.75 + rand() * 0.5;
        for (k = 0; k < m; k++) p.caps.push([(k - (m - 1) / 2) / m * 2.3 * big + (rand() - 0.5) * 0.4, -rand() * 0.9 * big, big * (0.8 + rand() * 0.35)]);
      }
      pods.push(p);
    }
    pods.sort(function (a, b) { return a.row - b.row || b.h - a.h; });
    for (i = Math.round(W * 1.25); i > 0; i--) {
      var v = (rand() + rand() * 0.35 - 0.175) * 2 - 1, e = Math.max(0, 1 - Math.pow(Math.abs(v), 2.5));
      squams.push({ x: x0 + v * W * 0.52, y: y0 + 1.2 + e * (rand() * 2.2 - 3.2 * rand()), r: (0.8 + rand() * 0.95) * (0.75 + 0.25 * e), a: v * 0.8 + (rand() - 0.5) * 2.2,
                    start: Math.min(0.6, Math.abs(v) * 0.4) + rand() * 0.12, front: rand() < 0.55, lobes: 2 + Math.floor(rand() * 3), tone: rand() });
    }
    squams.sort(function (a, b) { return a.y - b.y; });

    // A podetium's axis, heading and half-width at 13 points, at stage d of its growth.
    function shape(p, d) {
      var N = 12, h = p.h * (0.12 + 0.88 * Math.pow(d, 0.9)), open = smooth((d - 0.35) / 0.65), X = [], x = p.x, y = p.y, a = p.a;
      for (var j = 0; j <= N; j++) {
        var t = j / N, hw = p.w * (1 - 0.16 * t);
        if (p.cup) hw = lerp(hw, Math.max(hw, p.cw * open), Math.pow(clamp((t - p.t0) / (1 - p.t0), 0, 1), 1.7));
        else hw *= 1 + 0.1 * Math.sin(j * 1.9 + p.bumps);
        X.push([x, y, a, hw]);
        a += p.bend / N;
        x += Math.cos(a) * h / N;
        y += Math.sin(a) * h / N;
      }
      return X;
    }
    // Fill the strip of a podetium between u0 and u1: -1 is its left side, 1 its right.
    function band(ctx, X, u0, u1, color) {
      var j, q;
      ctx.beginPath();
      for (j = 0; j < X.length; j++) { q = X[j]; ctx.lineTo(q[0] - Math.sin(q[2]) * q[3] * u0, q[1] + Math.cos(q[2]) * q[3] * u0); }
      for (j = X.length - 1; j >= 0; j--) { q = X[j]; ctx.lineTo(q[0] - Math.sin(q[2]) * q[3] * u1, q[1] + Math.cos(q[2]) * q[3] * u1); }
      ctx.fillStyle = color;
      ctx.fill();
    }
    function oval(ctx, x, y, rx, ry, rot, color) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
      ctx.fillStyle = color;
      ctx.fill();
    }
    // A scarlet fruiting head: lobes [x, y, radius] about (hx, hy), shaded below and lit from the upper left.
    function head(ctx, hx, hy, lobes, k) {
      [[pal.redShade, 1, 0.12, 0.2, 1], [pal.red, 0.9, -0.04, -0.06, 1], [pal.redLit, 0.42, -0.26, -0.34, 0.5]].forEach(function (c) {
        ctx.beginPath();
        lobes.forEach(function (l) {
          var r = l[2] * k, x = hx + l[0] * k + c[2] * r, y = hy + l[1] * k + c[3] * r;
          ctx.moveTo(x + r * c[1], y);
          ctx.arc(x, y, r * c[1], 0, TAU);
        });
        ctx.fillStyle = rgb(c[0], c[4]);
        ctx.fill();
      });
    }
    function drawPod(ctx, p, d) {
      var X = shape(p, d), T = X[X.length - 1], x = T[0], y = T[1], w = T[3], k, lit = rgb(pal.podLit, 0.9), dim = rgb(pal.podShade, 0.6);
      band(ctx, X, -1.12, 1.12, rgb(pal.podShade));
      if (!p.cup) oval(ctx, x, y, w * 1.12, w * 1.12, 0, rgb(pal.podShade));
      band(ctx, X, -0.94, 0.62, rgb(pal.pod));
      if (!p.cup) oval(ctx, x - w * 0.1, y - w * 0.05, w * 0.86, w * 0.86, 0, rgb(pal.pod));
      band(ctx, X, -0.72, -0.12, rgb(pal.podLit, 0.75));
      for (k = 0; k < p.dots.length; k++) {   // powdery soredia
        var q = p.dots[k], j = q[0] * (X.length - 1), j0 = Math.min(X.length - 2, Math.floor(j)), f = j - j0, A = X[j0], B = X[j0 + 1], hw = lerp(A[3], B[3], f) * q[1] * 0.98;
        ctx.fillStyle = q[3] ? lit : dim;
        ctx.fillRect(lerp(A[0], B[0], f) - Math.sin(A[2]) * hw - q[2], lerp(A[1], B[1], f) + Math.cos(A[2]) * hw - q[2], q[2] * 2, q[2] * 2);
      }
      if (p.cup) {   // the mouth of the cup: rim, wall, and the dark inside
        var rx = Math.max(0.6, w * 1.08), ry = Math.max(0.3, rx * 0.36), rot = T[2] + DOWN, ripe = smooth((d - 0.8) / 0.2);
        oval(ctx, x, y, rx, ry, rot, rgb(pal.podShade));
        oval(ctx, x, y - 0.12, rx * 0.97, ry * 0.94, rot, rgb(pal.cupRim));
        oval(ctx, x, y + ry * 0.06, rx * 0.8, ry * 0.72, rot, rgb(pal.pod));
        oval(ctx, x + rx * 0.06, y + ry * 0.16, rx * 0.58, ry * 0.5, rot, rgb(pal.cupIn, 0.85));
        if (ripe > 0.1) p.caps.forEach(function (c) {
          var ex = x + Math.cos(c[0]) * rx * 0.95, ey = y + Math.sin(c[0]) * ry * 0.95;
          if (c[2]) head(ctx, ex, ey - 0.3, [[-0.4 * c[1], 0, c[1] * 0.72], [0.4 * c[1], -0.1, c[1] * 0.78]], ripe);
          else oval(ctx, ex, ey, c[1] * ripe, c[1] * ripe, 0, rgb(pal.brown, 0.9));
        });
      } else if (d > 0.74 && p.caps.length) head(ctx, x, y - 0.1, p.caps, smooth((d - 0.72) / 0.28));
      // The rows behind stand in the shade of those in front.
      if (p.row < 2) band(ctx, X, -1, 1, rgb(pal.podShade, p.row === 0 ? 0.3 : 0.14));
    }
    function drawSquam(ctx, s, g) {   // a scale with two to four lobes, fanned out
      var z = smooth((g - s.start) / 0.25) * s.r;
      if (z < 0.2) return;
      [[pal.squamShade, 1.2, 0.22], [s.tone < 0.5 ? pal.squamLit : pal.podLit, 1, 0], [s.tone < 0.3 ? pal.podShade : pal.squam, 0.78, 0.2]].forEach(function (c) {
        ctx.beginPath();
        for (var j = 0; j < s.lobes; j++) {
          var off = (j - (s.lobes - 1) / 2) * 0.62, lx = Math.sin(off) * z * 1.05, ly = -Math.cos(off) * z * 0.8 + c[2] * z, ca = Math.cos(s.a), sa = Math.sin(s.a);
          var ex = s.x + lx * ca - ly * sa, ey = s.y + lx * sa + ly * ca;
          ctx.moveTo(ex + z * 0.46 * c[1] * Math.cos(off + s.a), ey + z * 0.46 * c[1] * Math.sin(off + s.a));
          ctx.ellipse(ex, ey, z * 0.46 * c[1], z * 0.66 * c[1], off + s.a, 0, TAU);
        }
        ctx.fillStyle = rgb(c[0]);
        ctx.fill();
      });
    }
    return {
      secs: 7,
      draw: function (ctx, g) {
        squams.forEach(function (s) { if (!s.front) drawSquam(ctx, s, g); });
        pods.forEach(function (p) {
          var d = smooth((g - 0.12 - p.start) / 0.58);
          if (d > 0.01) drawPod(ctx, p, d);
        });
        squams.forEach(function (s) { if (s.front) drawSquam(ctx, s, g); });
      }
    };
  }

  /* ---------- Beard lichen ----------
     A tuft on the holdfast at (x0, y0), and often a smaller one beside it. Branches leave in a fan, sag under
     their own weight and fork into two thinner ones, up to four times over; a few long wisps hang out of the
     dense body, down to L. Every point swings sideways with the wind, the more the further along it is. */
  function makeBeard(rand, L, x0, y0) {
    var strands = [], feet = [], tips = 1, W = [0.9, 0.76, 0.62, 0.5, 0.42];
    function grow(x, y, a, left, gen, depth, parent, s0, sag) {
      var len = gen < 4 && left > 10 ? left * (gen ? 0.28 + rand() * 0.3 : 0.14 + rand() * 0.22) : left, n = Math.max(2, Math.round(len / 2.6)), st = len / n, P = [[x, y]], turn = 0, j;
      for (j = 0; j < n; j++) {
        turn = turn * 0.72 + (rand() - 0.5) * 0.32;
        a += turn + (DOWN - a) * sag;
        x += Math.cos(a) * st;
        y += Math.sin(a) * st;
        P.push([x, y]);
      }
      var S = { P: P, Q: new Float32Array(2 * n + 2), st: st, len: len, gen: gen, depth: depth, parent: parent, s0: s0, fib: [], reach: 0,
                lag: parent ? parent.lag : rand() * 0.9, k: parent ? parent.k : 0.75 + rand() * 0.5, pace: parent ? parent.pace : 0.75 + rand() * 0.8 };
      for (var s = 1.5 + rand() * 2; s < len; s += 1.3 + rand() * 2.4) S.fib.push([s, (rand() < 0.5 ? -1 : 1) * (1.15 + rand() * 0.5), 0.8 + rand() * rand() * 2.6]);
      strands.push(S);
      tips = Math.max(tips, s0 + len);
      if (len < left) {
        var side = rand() < 0.5 ? -1 : 1;
        grow(x, y, a + side * (0.06 + rand() * 0.2), (left - len) * (0.88 + rand() * 0.12), gen + 1, depth, S, s0 + len, sag);
        grow(x, y, a - side * (0.3 + rand() * 0.5), (left - len) * (0.4 + rand() * 0.5), gen + 1, depth, S, s0 + len, sag);
      }
    }
    function tuft(x, l) {
      var m = Math.round(8 + l / 7), long = 1 + Math.round(l / 26);
      for (var i = 0; i < m; i++) {
        var u = (i + 0.5 + (rand() - 0.5) * 0.7) / m * 2 - 1;
        grow(x + u * (2 + l * 0.04), y0, DOWN - u * 1.4, l * (0.9 - 0.3 * u * u) * (0.6 + rand() * 0.4), 0, (i * 7 + (rand() < 0.3 ? 1 : 0)) % 4, null, 0, 0.21 + rand() * 0.14);
      }
      for (i = 0; i < long; i++) grow(x + (rand() - 0.5) * 3, y0, DOWN + (rand() - 0.5) * 1.8, l * (1 + rand() * 0.1), 1, 1 + i % 3, null, 0, 0.2 + rand() * 0.08);
      feet.push([x, 1.5 + l * 0.018]);
    }
    tuft(x0, L);
    if (L > 40) tuft(x0 + (rand() < 0.5 ? -1 : 1) * L * (0.34 + rand() * 0.14), L * (0.42 + rand() * 0.2));
    tips *= 0.98;

    function swing(S, s, t, wind) { return wind * S.k * 9 * Math.pow(s / L, 1.5) * (0.45 + 0.55 * Math.sin(t * 1.5 - s * 0.035 - S.lag)); }
    function place(t, wind) {   // where every point is at time t; parents come before their branches
      strands.forEach(function (S) {
        var P = S.P, Q = S.Q, pr = S.parent, e = pr && pr.P.length - 1;
        var base = pr ? pr.Q[2 * e] - pr.P[e][0] - (wind ? swing(S, S.s0, t, wind) : 0) : 0;
        for (var j = 0; j < P.length; j++) {
          var sw = base + (wind ? swing(S, S.s0 + j * S.st, t, wind) : 0);
          Q[2 * j] = P[j][0] + sw;
          Q[2 * j + 1] = P[j][1] - Math.abs(sw) * 0.1;
        }
      });
    }
    function trace(ctx, S) {   // a strand as far as it has grown, as a smooth line
      var Q = S.Q, n = S.P.length, m = (S.reach - S.s0) / S.st;
      if (m <= 0.05) return;
      var last = Math.min(n - 1, Math.floor(m)), f = m - last, j;
      ctx.moveTo(Q[0], Q[1]);
      for (j = 1; j < last; j++) ctx.quadraticCurveTo(Q[2 * j], Q[2 * j + 1], (Q[2 * j] + Q[2 * j + 2]) / 2, (Q[2 * j + 1] + Q[2 * j + 3]) / 2);
      if (last > 0) ctx.lineTo(Q[2 * last], Q[2 * last + 1]);
      if (last < n - 1) ctx.lineTo(lerp(Q[2 * last], Q[2 * last + 2], f), lerp(Q[2 * last + 1], Q[2 * last + 3], f));
    }
    function branches(ctx, depth, color, extra, share) {
      ctx.strokeStyle = color;
      for (var gen = 0; gen < 5; gen++) {
        ctx.beginPath();
        strands.forEach(function (S) { if (S.gen === gen && S.depth === depth) trace(ctx, S); });
        ctx.lineWidth = W[gen] * share + extra;
        ctx.stroke();
      }
    }
    function fibrils(ctx, depth, color) {
      ctx.beginPath();
      strands.forEach(function (S) {
        if (S.depth !== depth) return;
        for (var q = 0; q < S.fib.length; q++) {
          var F = S.fib[q], l = F[2] * clamp((S.reach - S.s0 - F[0]) / 10, 0, 1), Q = S.Q;
          if (l < 0.2) break;
          var j = 2 * Math.min(S.P.length - 2, Math.floor(F[0] / S.st)), f = F[0] / S.st - j / 2, dx = Q[j + 2] - Q[j], dy = Q[j + 3] - Q[j + 1], a = Math.atan2(dy, dx) + F[1];
          ctx.moveTo(Q[j] + dx * f, Q[j + 1] + dy * f);
          ctx.lineTo(Q[j] + dx * f + Math.cos(a) * l, Q[j + 1] + dy * f + Math.sin(a) * l);
        }
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.42;
      ctx.stroke();
    }
    return {
      secs: 8, sways: true,
      draw: function (ctx, g, t, wind) {
        var hold = Math.min(1, g * 10);
        strands.forEach(function (S) { S.reach = tips * Math.pow(g, S.pace); });   // some branches are ahead of others
        place(t, wind);
        ctx.lineCap = ctx.lineJoin = 'round';
        // Four layers: the one at the back is dark, those in front paler, each with a dark edge that
        // sets its branches apart from the ones behind.
        for (var d = 0; d < 4; d++) {
          fibrils(ctx, d, rgb(d ? pal.beard[d - 1] : pal.beard[0], 0.9));
          if (d) branches(ctx, d, rgb(pal.beardEdge, 0.8), 0.5, 1);
          branches(ctx, d, rgb(pal.beard[d]), 0, d ? 0.86 : 1);
        }
        // The blackened bases of the branches, and the holdfast.
        ctx.beginPath();
        strands.forEach(function (S) { if (!S.parent) { ctx.moveTo(S.Q[0], S.Q[1]); ctx.lineTo(lerp(S.Q[0], S.Q[2], 0.8 * hold), lerp(S.Q[1], S.Q[3], 0.8 * hold)); } });
        ctx.strokeStyle = rgb(pal.hold, 0.5);
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.beginPath();
        feet.forEach(function (f) { ctx.moveTo(f[0] + f[1] * hold, y0); ctx.ellipse(f[0], y0 + 0.1, f[1] * hold, f[1] * 0.5 * hold, 0, 0, TAU); });
        ctx.fillStyle = rgb(pal.hold);
        ctx.fill();
      }
    };
  }

  /* ---------- Free space on and around the boxes ----------
     All in the section's own coordinates, as they will be once the reveal fade has moved a box into place. */
  var BOXES = '.card,.skill-group,.facts,.approach,.next-card,.callout,.contact-card,.questions li,.stats';
  var SOLID = 'img,svg,video,button,.btn,.tag,.card-visual,.plot';
  function survey(section) {
    var sr = section.getBoundingClientRect(), left = sr.left + section.clientLeft, top = sr.top + section.clientTop, shifts = new Map(), solid = [], boxes = new Map();
    function shiftOf(el) {
      var rv = el.closest('.reveal');
      if (!rv) return 0;
      if (!shifts.has(rv)) { var tf = getComputedStyle(rv).transform; shifts.set(rv, tf && tf !== 'none' ? -new DOMMatrixReadOnly(tf).m42 : 0); }
      return shifts.get(rv);
    }
    function rect(r, dy) { return { x0: r.left - left, y0: r.top - top + dy, x1: r.right - left, y1: r.bottom - top + dy }; }
    section.querySelectorAll(BOXES).forEach(function (el) {
      if (!(el instanceof HTMLElement)) return;   // parts of some figures have the class "card" too
      var b = rect(el.getBoundingClientRect(), shiftOf(el)), cs = getComputedStyle(el);
      b.r = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map(parseFloat);
      boxes.set(el, b);
    });
    section.querySelectorAll(SOLID).forEach(function (el) {
      if (el.closest('.myco,.fern-layer,.gecko-layer')) return;
      var r = el.getBoundingClientRect();
      if (r.width && r.height) solid.push(rect(r, shiftOf(el)));
    });
    // Text line by line, so that the empty end of a last line counts as free.
    var walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT), range = document.createRange(), node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue.trim()) continue;
      range.selectNodeContents(node);
      var lines = range.getClientRects(), dy = shiftOf(node.parentElement);
      for (var i = 0; i < lines.length; i++) if (lines[i].width > 1) solid.push(rect(lines[i], dy));
    }
    return { boxes: boxes, solid: solid, w: section.clientWidth, h: section.clientHeight, fruits: section.mushrooms || [] };
  }
  // Free height above (dir -1) or below (dir 1) the edge at height y, between xa and xb.
  function clearance(map, own, xa, xb, y, dir) {
    var best = dir < 0 ? y + 40 : map.h - y;
    function check(o) {
      if (o.x1 < xa || o.x0 > xb) return;
      var d = dir < 0 ? y - o.y1 : o.y0 - y;
      if (d > -1) best = Math.min(best, d);
    }
    map.solid.forEach(check);
    map.boxes.forEach(function (b) { if (b !== own) check(b); });
    return best;
  }
  // The place along an edge nearest to the wish with room for something `half` wide to each side and
  // `want` tall, or else the roomiest; null if nothing of at least `least` fits.
  function along(map, b, at, half, want, least, dir) {
    var y = dir < 0 ? b.y0 : b.y1, best = null, wish = lerp(b.x0, b.x1, at), r0 = dir < 0 ? b.r[0] : b.r[3], r1 = dir < 0 ? b.r[1] : b.r[2];
    for (var k = 0; k < 60; k++) {
      var x = wish + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 8;
      if (x - half < b.x0 + r0 * 0.7 || x + half > b.x1 - r1 * 0.7) continue;
      if (dir < 0 && map.fruits.some(function (f) { return Math.abs(f.y - y) < 60 && f.x1 > x - half - 8 && f.x0 < x + half + 8; })) continue;
      var free = clearance(map, b, x - half, x + half, y, dir) - (dir < 0 ? 5 : 22);
      if (free >= want) return { x: x, y: y, room: want };
      if (free >= least && (!best || free > best.room + 6)) best = { x: x, y: y, room: free };
    }
    return best;
  }
  function boxPath(ctx, b, grow) {   // a box's outline, `grow` px outside its edge
    var x0 = b.x0 - grow, y0 = b.y0 - grow, x1 = b.x1 + grow, y1 = b.y1 + grow, r = b.r.map(function (v) { return v ? v + grow : 0; });
    ctx.moveTo(x0 + r[0], y0);
    ctx.arcTo(x1, y0, x1, y1, r[1]);
    ctx.arcTo(x1, y1, x0, y1, r[2]);
    ctx.arcTo(x0, y1, x0, y0, r[3]);
    ctx.arcTo(x0, y0, x1, y0, r[0]);
    ctx.closePath();
  }

  /* ---------- Planting ---------- */
  var lichens = [];
  function plant(section, host, map, spec, key, rand) {
    var m = /^(\w+):(\w+)(?:@([\d.]+))?(?:\*([\d.]+))?(\?)?$/.exec(spec), b = map.boxes.get(host);
    if (!m || !b || b.x1 - b.x0 < 80) return;
    if (m[5] && lichens.some(function (l) { return l.section === section && l.kind === m[1]; })) return;
    var kind = m[1], size = (m[4] ? +m[4] : 1) * (map.w < 760 ? 0.86 : 1), at = m[3] ? +m[3] : 0.5, form, frame, clip = null, spot;
    if (kind === 'crust' || kind === 'bark') {
      var S = 42 * size, ux = m[2][1] === 'l' ? 1 : -1, uy = m[2][0] === 't' ? 1 : -1, cx = ux > 0 ? b.x0 : b.x1, cy = uy > 0 ? b.y0 : b.y1;
      form = makeCrust(rand, S, cx, cy, ux, uy, kind === 'bark', function (x, y) {
        var d = 1e9;
        map.solid.forEach(function (o) { d = Math.min(d, Math.hypot(Math.max(o.x0 - x, 0, x - o.x1), Math.max(o.y0 - y, 0, y - o.y1))); });
        return d;
      }, function (x, y) { return x > b.x0 - 2 && x < b.x1 + 2 && y > b.y0 - 2 && y < b.y1 + 2; });
      frame = [Math.min(cx - ux * 3, cx + ux * S * 1.45), Math.min(cy - uy * 3, cy + uy * S * 1.45), S * 1.45 + 3, S * 1.45 + 3];
      clip = function (ctx) { boxPath(ctx, b, 0.6); };
    } else if (kind === 'beard') {
      spot = along(map, b, at, 24 * size, 64 * size, 24, 1);
      if (!spot) return;
      form = makeBeard(rand, spot.room, spot.x, spot.y - 0.6);
      frame = [spot.x - spot.room * 0.9 - 10, spot.y - 4, spot.room * 1.8 + 20, spot.room + 14];
    } else {
      var W = 84 * size;
      spot = along(map, b, at, W / 2 + 4, 31 * size, 14, -1);
      if (!spot) return;
      form = makeCladonia(rand, W, spot.room, spot.x, spot.y, kind === 'cups' ? 0.72 : 0.12);
      frame = [spot.x - W * 0.75, spot.y - spot.room - 6, W * 1.5, spot.room + 14];
    }
    var cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
    var left = Math.max(0, Math.floor(frame[0])), right = Math.min(map.w, Math.ceil(frame[0] + frame[2]));   // never wider than the page
    frame = [left, Math.floor(frame[1]), right - left, Math.ceil(frame[3])];
    cv.className = 'lichen';
    cv.setAttribute('aria-hidden', 'true');
    cv.width = frame[2] * dpr;
    cv.height = frame[3] * dpr;
    cv.style.cssText = 'left:' + frame[0] + 'px;top:' + frame[1] + 'px;width:' + frame[2] + 'px;height:' + frame[3] + 'px';
    section.appendChild(cv);
    var l = { key: key, kind: kind, cv: cv, ctx: cv.getContext('2d'), dpr: dpr, x: frame[0], y: frame[1], form: form, clip: clip, host: host, section: section, g: still ? 1 : 0, rest: 500, skip: 0 };
    lichens.push(l);
    return l;
  }
  function paint(l, t, wind) {
    var c = l.ctx, k = l.dpr;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, l.cv.width, l.cv.height);
    c.setTransform(k, 0, 0, k, -l.x * k, -l.y * k);
    c.save();
    if (l.clip) { c.beginPath(); l.clip(c); c.clip(); }
    l.form.draw(c, l.g, t || 0, wind || 0);
    c.restore();
  }

  /* ---------- Growth and breeze, only for lichens on screen ---------- */
  var awake = new Set(), running = false, last = 0;
  function windAt(t) { return 0.34 + 0.24 * Math.sin(t * 0.37) + 0.42 * Math.pow(Math.max(0, Math.sin(t * 0.21 + 1)), 4); }   // light air with gusts
  function tick(now) {
    if (!awake.size) { running = false; return; }
    requestAnimationFrame(tick);
    if (now - last < 30) return;   // about 30 frames a second is plenty
    var dt = Math.min(100, now - last), t = now / 1000, wind = windAt(t);
    last = now;
    awake.forEach(function (l) {
      if (l.g < 1) {
        if (l.reveal && !l.reveal.classList.contains('in')) return;   // the box has yet to fade in
        if ((l.rest -= dt) > 0) return;
        l.g = Math.min(1, l.g + dt / 1000 / l.form.secs);
        if (l.form.slow && l.g < 1 && ++l.skip % 3) return;   // a crust creeps: fewer frames will do
      } else if (!l.form.sways) { awake.delete(l); return; }
      paint(l, t, wind * Math.min(1, Math.max(0, l.g * 2 - 1)));
    });
  }
  var watcher = still ? null : new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var l = e.target.lichen;
      if (!e.isIntersecting || (l.g === 1 && !l.form.sways)) { awake.delete(l); return; }
      awake.add(l);
      if (!running) { running = true; requestAnimationFrame(tick); }
    });
  }, { rootMargin: '0px 0px -6% 0px' });

  // A card under the pointer rises a little, and its lichens with it. (Not where the cards fade in on
  // scrolling: there the rule that ends the fade also holds them in place.)
  function lift(host, up) { lichens.forEach(function (l) { if (l.host === host) l.cv.classList.toggle('lifted', up); }); }
  hosts.forEach(function (h) {
    if (!h.matches('.card') || root.classList.contains('reveal-ready')) return;
    h.addEventListener('mouseenter', function () { lift(h, true); });
    h.addEventListener('mouseleave', function () { lift(h, false); });
  });

  /* ---------- One section at a time, whenever its mushrooms have been placed ---------- */
  var whenIdle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 60); }, jobs = [], busy = false;
  function work() {
    var job = jobs.shift();
    if (!job) { busy = false; return; }
    job();
    whenIdle(work);
  }
  function layOut(section) {
    var grown = {}, map = null;
    jobs = jobs.filter(function (j) { return j.section !== section; });
    hosts.forEach(function (host, h) {
      if (host.closest('.section') !== section) return;
      host.getAttribute('data-lichen').trim().split(/\s+/).forEach(function (spec, i) {
        function job() {
          if (!map) {   // first job of this section: clear away an earlier layout, then measure
            lichens = lichens.filter(function (l) {
              if (l.section !== section) return true;
              grown[l.key] = l.g;
              awake.delete(l);
              if (watcher) watcher.unobserve(l.cv);
              l.cv.remove();
              return false;
            });
            map = survey(section);
          }
          var key = h + '/' + i, l = plant(section, host, map, spec, key, seeded(4801 + h * 977 + i * 131 + (document.title.length << 6)));
          if (!l) return;
          l.cv.lichen = l;
          l.reveal = root.classList.contains('reveal-ready') ? host.closest('.reveal') : null;
          if (grown[key]) { l.g = grown[key]; l.rest = 0; }   // a new layout keeps the growth already reached
          if (l.g > 0) paint(l);
          if (watcher) watcher.observe(l.cv);
        }
        job.section = section;
        jobs.push(job);
      });
    });
    if (!busy && jobs.length) { busy = true; whenIdle(work); }
  }
  var sections = [];
  hosts.forEach(function (h) { var s = h.closest('.section'); if (s && sections.indexOf(s) < 0) sections.push(s); });
  sections.forEach(function (s) {
    s.addEventListener('myco', function () { layOut(s); });
    if (s.mushrooms) layOut(s);
  });

  /* ---------- Theme ---------- */
  function retint() {
    if (darkPage() === isDark) return;
    isDark = !isDark;
    pal = isDark ? DARK : LIGHT;
    lichens.forEach(function (l) { if (l.g > 0) paint(l); });
  }
  new MutationObserver(retint).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  if (darkQuery.addEventListener) darkQuery.addEventListener('change', retint);
})();
