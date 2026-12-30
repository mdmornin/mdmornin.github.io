// One cloud of dots that rearranges into each project's own map. Data: dots.json (scripts/build_project_dots.py).
(function () {
  "use strict";
  var cv = document.getElementById("dots"), g = cv.getContext("2d"), cap = document.getElementById("cap"), play = document.getElementById("play");
  var rows = Array.prototype.slice.call(document.querySelectorAll(".projects li"));
  var moving = !window.matchMedia("(prefers-reduced-motion: reduce)").matches; // the device decides until the reader presses Play
  var narrow = window.matchMedia("(max-width: 860px)");
  var MS = 1500, HOLD = 6000, REACH = 62;
  var S = null, N = 0, W = 0, H = 0, now = -1, t0 = 0, busy = false, raf = 0, timer = 0, auto = false, visible = true, mouse = null, colors = {};
  var from, to, cur, wait, swing, was, will;

  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2; }

  function readColors() {
    var css = getComputedStyle(document.documentElement);
    "q0 q1 q2 q3 q4 q5 c0 c1 c2 c3 c4 c5 c6 c7 c8 c9".split(" ").forEach(function (k) { colors[k] = css.getPropertyValue("--" + k).trim(); });
  }

  // Where each dot sits on screen for one project, fitted inside the canvas.
  function place(k) {
    var s = S[k], pad = 10, w = Math.min(W - 2 * pad, (H - 2 * pad) * s.aspect), h = w / s.aspect, x0 = (W - w) / 2, y0 = (H - h) / 2, p = new Float32Array(2 * N);
    for (var i = 0; i < N; i++) { p[2 * i] = x0 + s.x[i] / 1000 * w; p[2 * i + 1] = y0 + s.y[i] / 1000 * h; }
    return p;
  }
  function paint(k) { var pre = k === "atlas" ? "q" : "c"; return S[k].c.split("").map(function (c) { return pre + c; }); }

  function draw(ts) {
    raf = 0;
    var T = busy ? (ts - t0) / MS : 1, groups = {}, r = Math.max(1.15, Math.min(2.1, W / 340)), i, x, y;
    if (T >= 1) { T = 1; busy = false; }
    for (i = 0; i < N; i++) {
      var t = busy ? Math.max(0, Math.min(1, (T - wait[i]) / 0.6)) : 1, e = ease(t), bow = Math.sin(Math.PI * e) * swing[i];
      var dx = to[2 * i] - from[2 * i], dy = to[2 * i + 1] - from[2 * i + 1];
      x = cur[2 * i] = from[2 * i] + dx * e - dy * bow; y = cur[2 * i + 1] = from[2 * i + 1] + dy * e + dx * bow;
      if (mouse) { var mx = x - mouse[0], my = y - mouse[1], d = Math.sqrt(mx * mx + my * my) || 1; if (d < REACH) { var f = (1 - d / REACH) * 20 / d; x += mx * f; y += my * f; } }
      var c = e < 0.5 ? was[i] : will[i]; (groups[c] || (groups[c] = [])).push(x, y);
    }
    g.clearRect(0, 0, W, H); g.globalAlpha = 0.9;
    for (var k in groups) {
      var p = groups[k]; g.fillStyle = colors[k]; g.beginPath();
      for (i = 0; i < p.length; i += 2) { g.moveTo(p[i] + r, p[i + 1]); g.arc(p[i], p[i + 1], r, 0, 6.2832); }
      g.fill();
    }
    if (busy) ask();
  }
  function ask() { if (!raf) raf = requestAnimationFrame(draw); }

  function show(n) {
    if (n === now) return;
    now = n;
    var row = rows[n], k = row.dataset.shape;
    rows.forEach(function (r) { r.classList.toggle("on", r === row); });
    cap.textContent = row.dataset.cap; cv.setAttribute("aria-label", row.dataset.alt);
    if (!S) return;
    from = cur.slice(); was = will; to = place(k); will = paint(k);
    busy = moving; t0 = performance.now(); ask();
  }

  function resize() {
    var d = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
    if (!w || (w === W && h === H)) return;
    W = w; H = h; cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0);
    if (!S) return;
    to = place(rows[now].dataset.shape); from = to.slice(); cur = to.slice(); was = will; busy = false; ask();
  }

  function setAuto(on) {
    auto = on; play.textContent = on ? "Pause" : "Play"; clearInterval(timer);
    if (on) timer = setInterval(function () { if (visible && !document.hidden) show((now + 1) % rows.length); }, HOLD);
  }
  play.addEventListener("click", function () { var on = !auto; if (on) moving = true; setAuto(on); if (on) show((now + 1) % rows.length); });

  rows.forEach(function (r, i) {
    function pick() { setAuto(false); show(i); }
    r.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") pick(); });
    r.addEventListener("focusin", pick);
  });

  // On a phone the map stays on top while you scroll, and follows the project being read.
  var ticking = false;
  window.addEventListener("scroll", function () {
    if (!narrow.matches || ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      if (window.scrollY < 40) return;
      // Equal shares of the scroll, so every project gets its turn and its card is on screen when it does.
      var far = document.documentElement.scrollHeight - window.innerHeight;
      var best = Math.min(rows.length - 1, Math.floor(window.scrollY / far * rows.length));
      setAuto(false); show(best);
    });
  }, { passive: true });

  cv.addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse" || !moving) return; mouse = [e.offsetX, e.offsetY]; ask(); });
  cv.addEventListener("pointerleave", function () { mouse = null; ask(); });
  new MutationObserver(function () { readColors(); if (S) ask(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { readColors(); if (S) ask(); });
  if ("IntersectionObserver" in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(cv);
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(cv); else window.addEventListener("resize", resize);

  readColors(); show(0);
  fetch("dots.json").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (data) {
    N = data.atlas.x.length; wait = new Float32Array(N); swing = new Float32Array(N);
    W = 0; resize(); S = data;
    var k = rows[now].dataset.shape, i;
    for (i = 0; i < N; i++) { wait[i] = Math.random() * 0.4; swing[i] = (Math.random() - 0.5) * 0.5; }
    // Start as a loose cloud, then settle into the first map.
    cur = new Float32Array(2 * N);
    for (i = 0; i < N; i++) { var a = Math.random() * 6.2832, q = Math.sqrt(Math.random()) * Math.min(W, H) * 0.42; cur[2 * i] = W / 2 + Math.cos(a) * q; cur[2 * i + 1] = H / 2 + Math.sin(a) * q; }
    from = cur.slice(); to = place(k); was = will = paint(k); busy = moving; t0 = performance.now(); ask();
    play.hidden = false; setAuto(moving);
  }).catch(function () { cv.closest(".stage").hidden = true; });
})();
