/* Night radio: tabs as stations, a tuner for navigation, liner notes, and optional music made in code. */
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var body = document.body;
  var stations = [].slice.call(document.querySelectorAll(".station"));
  var MIN = 86.2, MAX = 109.8;
  var MUSIC = { "on-air": "midnight", "records": "campfire", "credits": "aurora", "after-hours": "rainy", "request-line": "midnight" };
  var current = -1;

  // ---------- Tuner marks ----------
  var marks = document.getElementById("marks"), needle = document.getElementById("needle");
  function pos(f) { return ((f - MIN) / (MAX - MIN) * 100) + "%"; }
  stations.forEach(function (s, i) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "mark"; b.style.left = pos(parseFloat(s.dataset.freq));
    b.setAttribute("aria-label", s.dataset.name + ", FM " + s.dataset.freq);
    b.innerHTML = s.dataset.name + "<small>" + s.dataset.freq + "</small>";
    b.addEventListener("click", function () { go(key(s)); });
    marks.appendChild(b);
  });
  var markEls = [].slice.call(marks.children);

  // ---------- Static flicker when tuning ----------
  var sc = document.getElementById("static"), sx = sc.getContext("2d"), sTimer = null;
  function flicker() {
    if (reduce) return;
    sc.width = Math.ceil(innerWidth / 4); sc.height = Math.ceil(innerHeight / 4);
    var img = sx.createImageData(sc.width, sc.height), d = img.data, frames = 0;
    sc.classList.add("on");
    clearInterval(sTimer);
    sTimer = setInterval(function () {
      for (var i = 0; i < d.length; i += 4) { var v = Math.random() * 255; d[i] = v; d[i + 1] = v * 0.92; d[i + 2] = v * 1.0; d[i + 3] = Math.random() < 0.5 ? 70 : 0; }
      sx.putImageData(img, 0, 0);
      if (++frames > 6) { clearInterval(sTimer); sc.classList.remove("on"); }
    }, 40);
  }

  // ---------- Routing ----------
  function key(s) { return s.id.slice(3); }
  function idx(id) { for (var i = 0; i < stations.length; i++) if (key(stations[i]) === id) return i; return -1; }
  function go(id) { if (location.hash !== "#" + id) location.hash = id; else route(); }
  function route() {
    var h = (location.hash || "#on-air").slice(1);
    if (h === "tracklist") {
      body.classList.add("tracklist-mode");
      stations.forEach(function (s) { s.classList.add("active"); });
      window.scrollTo(0, 0); current = -1; setMusic(null); return;
    }
    var wasList = body.classList.contains("tracklist-mode");
    var i = idx(h);
    if (i < 0) i = 0;
    if (wasList) body.classList.remove("tracklist-mode");
    if (i === current && !wasList) return;
    var first = current === -1 && !wasList;
    current = i;
    stations.forEach(function (s, k) { s.classList.toggle("active", k === i); });
    var s = stations[i];
    needle.style.left = pos(parseFloat(s.dataset.freq));
    markEls.forEach(function (m, k) { m.classList.toggle("on", k === i); if (k === i) m.setAttribute("aria-current", "page"); else m.removeAttribute("aria-current"); });
    document.getElementById("lcdFreq").textContent = s.dataset.freq;
    document.getElementById("lcdName").textContent = s.dataset.name;
    document.title = (i === 0 ? "Anvi Gupta" : s.dataset.name + " · Anvi Gupta");
    if (!first) { flicker(); window.scrollTo(0, 0); staticBurst(); }
    setMusic(MUSIC[key(s)]);
  }
  window.addEventListener("hashchange", route);
  document.getElementById("prevSt").addEventListener("click", function () { step(-1); });
  document.getElementById("nextSt").addEventListener("click", function () { step(1); });
  function step(d) { var i = current < 0 ? 0 : (current + d + stations.length) % stations.length; go(key(stations[i])); }
  document.addEventListener("keydown", function (e) {
    if (body.classList.contains("tracklist-mode") || body.classList.contains("liner-open")) return;
    var t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
    if (e.key === "ArrowRight") { step(1); e.preventDefault(); }
    if (e.key === "ArrowLeft") { step(-1); e.preventDefault(); }
  });

  // ---------- Liner notes ----------
  var liner = document.getElementById("liner"), lb = document.getElementById("linerBody"), scrim = document.getElementById("linerScrim"), lastFocus = null;
  function openNotes(key) {
    var tpl = document.getElementById("notes-" + key); if (!tpl) return;
    lastFocus = document.activeElement;
    lb.innerHTML = ""; lb.appendChild(tpl.content.cloneNode(true));
    liner.classList.add("open"); scrim.classList.add("open"); body.classList.add("liner-open");
    liner.setAttribute("aria-hidden", "false"); liner.setAttribute("role", "dialog"); liner.setAttribute("aria-modal", "true");
    liner.scrollTop = 0;
    setTimeout(function () { document.getElementById("linerClose").focus(); }, 60);
  }
  function closeNotes() {
    liner.classList.remove("open"); scrim.classList.remove("open"); body.classList.remove("liner-open");
    liner.setAttribute("aria-hidden", "true");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.querySelectorAll("[data-open]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      if (el.tagName === "A") { e.preventDefault(); go("records"); }
      openNotes(el.dataset.open);
    });
  });
  document.getElementById("linerClose").addEventListener("click", closeNotes);
  scrim.addEventListener("click", closeNotes);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && liner.classList.contains("open")) closeNotes(); });

  // ---------- Copy email ----------
  var copyBtn = document.getElementById("copy-email");
  if (copyBtn) copyBtn.addEventListener("click", function () {
    var v = copyBtn.dataset.copy;
    function done() { copyBtn.textContent = "Copied"; setTimeout(function () { copyBtn.textContent = "Copy"; }, 1600); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, function () { window.location.href = "mailto:" + v; });
    else window.location.href = "mailto:" + v;
  });

  // ---------- Radio sound (off until the visitor turns it on) ----------
  var R = { ac: null, station: "midnight", playing: false, vol: 0.85, timer: null, next: 0, i: 0 };
  var SILENT = "data:audio/wav;base64,UklGRsQPAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function ensureAudio() {
    if (R.ac) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
    var ac = R.ac = new AC();
    // a gentle limiter keeps everything loud enough on small speakers without distorting
    var comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.25;
    var makeup = ac.createGain(); makeup.gain.value = 1.7;
    comp.connect(makeup); makeup.connect(ac.destination);
    R.master = ac.createGain(); R.master.gain.value = R.vol; R.master.connect(comp);
    R.music = ac.createGain(); R.music.gain.value = 0;
    R.tone = ac.createBiquadFilter(); R.tone.type = "lowpass"; R.tone.frequency.value = 3200;
    R.music.connect(R.tone); R.tone.connect(R.master);
    R.echo = ac.createDelay(2); R.echoFb = ac.createGain(); R.echoFb.gain.value = 0.32;
    var echoOut = ac.createGain(); echoOut.gain.value = 0.35;
    R.echo.connect(R.echoFb); R.echoFb.connect(R.echo); R.echo.connect(echoOut); echoOut.connect(R.music);
    // white noise for hats
    R.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    var nd = R.noise.getChannelData(0); for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // vinyl crackle, always under the music
    var cb = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), cd = cb.getChannelData(0);
    for (var j = 0; j < cd.length; j++) cd[j] = (Math.random() * 2 - 1) * 0.01 + (Math.random() < 0.0004 ? (Math.random() * 2 - 1) * 0.45 : 0);
    loopBuffer(cb, R.music, 0.5, "highpass", 1200);
    // rain: soft filtered hiss with scattered drops
    var rb = ac.createBuffer(1, ac.sampleRate * 6, ac.sampleRate), rd = rb.getChannelData(0), last = 0;
    for (var k = 0; k < rd.length; k++) {
      var w = Math.random() * 2 - 1; last = 0.97 * last + 0.03 * w;
      rd[k] = last * 0.9 + w * 0.06;
      if (Math.random() < 0.0012) { var amp = 0.25 + Math.random() * 0.35; for (var q = 0; q < 220 && k + q < rd.length; q++) rd[k + q] += (Math.random() * 2 - 1) * amp * Math.exp(-q / 40); }
    }
    R.rainGain = loopBuffer(rb, R.master, 0, "lowpass", 5200);
    // fire: deep rumble with crackles and pops
    var fb = ac.createBuffer(1, ac.sampleRate * 7, ac.sampleRate), fd = fb.getChannelData(0), b = 0;
    for (var f = 0; f < fd.length; f++) {
      b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; fd[f] = b * 2.4;
      if (Math.random() < 0.0009) { var a2 = 0.3 + Math.random() * 0.6, len = 60 + Math.random() * 300; for (var z = 0; z < len && f + z < fd.length; z++) fd[f + z] += (Math.random() * 2 - 1) * a2 * Math.exp(-z / (len / 5)); }
    }
    R.fireGain = loopBuffer(fb, R.master, 0, "lowpass", 2600);
    return true;
  }
  function loopBuffer(buf, dest, gain, ftype, freq) {
    var s = R.ac.createBufferSource(); s.buffer = buf; s.loop = true;
    var flt = R.ac.createBiquadFilter(); flt.type = ftype; flt.frequency.value = freq;
    var g = R.ac.createGain(); g.gain.value = gain;
    s.connect(flt); flt.connect(g); g.connect(dest); s.start();
    return g;
  }

  // ---- instruments ----
  function env(g, t, peak, attack, release) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + release); }
  function osc(type, m, t, dur, out) { var o = R.ac.createOscillator(); o.type = type; o.frequency.value = hz(m); o.connect(out); o.start(t); o.stop(t + dur); return o; }
  function musicBox(t, m, vol) {
    var g = R.ac.createGain(); env(g, t, vol, 0.01, 1.4); g.connect(R.music); g.connect(R.echo);
    osc("sine", m, t, 1.5, g);
    var h = R.ac.createGain(); h.gain.value = 0.18; h.connect(g); var o2 = R.ac.createOscillator(); o2.frequency.value = hz(m) * 2.01; o2.connect(h); o2.start(t); o2.stop(t + 1.5);
  }
  function keys(t, m, vol, dur) {          // soft electric piano with a little tremolo
    var g = R.ac.createGain(); env(g, t, vol, 0.02, dur); g.connect(R.music); g.connect(R.echo);
    var trem = R.ac.createOscillator(), tg = R.ac.createGain(); trem.frequency.value = 4.5; tg.gain.value = vol * 0.35; trem.connect(tg); tg.connect(g.gain); trem.start(t); trem.stop(t + dur + 0.1);
    osc("sine", m, t, dur + 0.1, g);
    var h = R.ac.createGain(); h.gain.value = 0.25; h.connect(g); osc("triangle", m + 12, t, dur + 0.1, h);
  }
  function pad(t, notes, dur, type, peak, cutoff) {
    var flt = R.ac.createBiquadFilter(); flt.type = "lowpass"; flt.frequency.setValueAtTime(cutoff * 0.6, t); flt.frequency.linearRampToValueAtTime(cutoff, t + dur * 0.5); flt.frequency.linearRampToValueAtTime(cutoff * 0.6, t + dur);
    flt.connect(R.music);
    notes.forEach(function (m, k) {
      var g = R.ac.createGain(), o = R.ac.createOscillator();
      o.type = type; o.frequency.value = hz(m); o.detune.value = (k - 1.5) * 6;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(1.2, dur * 0.3));
      g.gain.setValueAtTime(peak, t + dur - Math.min(1, dur * 0.25)); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.4);
      o.connect(g); g.connect(flt); o.start(t); o.stop(t + dur + 0.5);
    });
  }
  function bass(t, m, dur, vol) { var g = R.ac.createGain(); env(g, t, vol || 0.16, 0.03, dur); g.connect(R.music); osc("sine", m, t, dur + 0.1, g); var h = R.ac.createGain(); h.gain.value = 0.45; h.connect(g); osc("triangle", m + 12, t, dur + 0.1, h); }
  function kick(t, vol) {
    var o = R.ac.createOscillator(), g = R.ac.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    g.gain.setValueAtTime(vol || 0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(R.music); o.start(t); o.stop(t + 0.32);
  }
  function hat(t, vol) {
    var s = R.ac.createBufferSource(), f = R.ac.createBiquadFilter(), g = R.ac.createGain();
    s.buffer = R.noise; f.type = "highpass"; f.frequency.value = 7000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    s.connect(f); f.connect(g); g.connect(R.music); s.start(t, Math.random()); s.stop(t + 0.08);
  }
  function pluck(t, m, vol) {               // plucked string: bright attack that mellows quickly
    var g = R.ac.createGain(); env(g, t, vol * 0.38, 0.004, 1.6);
    var f = R.ac.createBiquadFilter(); f.type = "lowpass"; f.Q.value = 2;
    f.frequency.setValueAtTime(Math.min(9000, hz(m) * 8), t); f.frequency.exponentialRampToValueAtTime(Math.max(300, hz(m) * 1.5), t + 0.5);
    g.connect(f); f.connect(R.music); f.connect(R.echo);
    osc("triangle", m, t, 1.7, g);
    var h = R.ac.createGain(); h.gain.value = 0.35; h.connect(g); osc("sawtooth", m, t, 0.4, h);
    var o2 = R.ac.createGain(); o2.gain.value = 0.2; o2.connect(g); osc("sine", m + 12, t, 1.7, o2);
  }
  function bell(t, m, vol) {
    var g = R.ac.createGain(); env(g, t, vol, 0.005, 2.6); g.connect(R.music); g.connect(R.echo);
    osc("sine", m, t, 2.8, g);
    var h = R.ac.createGain(); h.gain.value = 0.3; h.connect(g); var o = R.ac.createOscillator(); o.frequency.value = hz(m) * 2.76; o.connect(h); o.start(t); o.stop(t + 1.2);
  }

  // ---- stations ----
  var STATIONS = {
    midnight: {
      name: "Midnight Pages", mood: "Lo-fi beats, music box, vinyl", bpm: 72, echo: 0.75,
      chords: [{ r: 41, n: [53, 57, 60, 64] }, { r: 40, n: [52, 55, 59, 62] }, { r: 38, n: [50, 53, 57, 60] }, { r: 36, n: [48, 52, 55, 59] }],
      mel: [[3, 12, 14, -1, 13, 12, 3, -1], [12, -1, 13, 14, 13, -1, 3, 2], [14, 13, 12, -1, 3, -1, 12, 13], [12, -1, 3, 2, 3, -1, -1, -1]],
      play: function (t, bar, s, beat, step) {
        var c = this.chords[bar % 4], sw = (s % 2) ? step * 0.12 : 0;
        if (s === 0) { pad(t, c.n, beat * 4, "triangle", 0.04, 1300); bass(t, c.r, beat * 1.8); kick(t); }
        if (s === 4) bass(t, c.r + 7, beat * 1.6);
        if (s === 5 && bar % 2) kick(t + sw);
        hat(t + sw, s % 2 ? 0.035 : 0.02);
        var n = this.mel[bar % 4][s]; if (n >= 0) musicBox(t + sw, (n >= 12 ? c.n[n - 12] + 12 : c.n[n]) + 12, 0.1 + Math.random() * 0.02);
      }
    },
    rainy: {
      name: "Rainy Window", mood: "Slow keys, soft and sleepy", bpm: 62, echo: 0.9, ambience: "rain",
      chords: [{ r: 45, n: [57, 60, 64, 67] }, { r: 41, n: [53, 57, 60, 64] }, { r: 36, n: [52, 55, 59, 62] }, { r: 43, n: [55, 59, 62, 64] }],
      mel: [[-1, -1, 3, -1, 14, -1, 13, -1], [12, -1, -1, -1, 3, -1, -1, -1], [-1, 13, -1, 14, -1, 13, 12, -1], [3, -1, -1, -1, -1, -1, -1, -1]],
      play: function (t, bar, s, beat) {
        var c = this.chords[bar % 4];
        if (s === 0) { c.n.forEach(function (m, k) { keys(t + k * 0.03, m, 0.05, beat * 3); }); bass(t, c.r, beat * 3, 0.13); kick(t, 0.12); }
        if (s === 5) c.n.slice(1).forEach(function (m, k) { keys(t + k * 0.03, m, 0.022, beat * 1.5); });
        var n = this.mel[bar % 4][s]; if (n >= 0) keys(t, (n >= 12 ? c.n[n - 12] + 12 : c.n[n]) + 12, 0.06, beat * 2);
      }
    },
    campfire: {
      name: "Campfire", mood: "Plucked strings by the fire", bpm: 80, echo: 0.56, ambience: "fire",
      chords: [{ r: 38, n: [50, 54, 57, 61] }, { r: 35, n: [47, 50, 54, 57] }, { r: 31, n: [43, 47, 50, 54] }, { r: 33, n: [45, 49, 52, 54] }],
      pat: [0, 2, 1, 3, 2, 1, 3, 2],
      play: function (t, bar, s, beat) {
        var c = this.chords[bar % 4], m = c.n[this.pat[s]] + (s === 3 || s === 6 ? 12 : 0);
        pluck(t + Math.random() * 0.01, m, s === 0 ? 0.5 : 0.32);
        if (s === 0) bass(t, c.r + 12, beat * 2.2, 0.12);
        if (s === 4) bass(t, c.r + 19, beat * 1.6, 0.09);
        if (s % 2 === 1) hat(t, 0.012);
      }
    },
    aurora: {
      name: "Aurora", mood: "Floating pads, no drums", bpm: 50, echo: 1.2,
      chords: [{ r: 39, n: [51, 55, 58, 62, 65] }, { r: 36, n: [48, 51, 55, 58, 62] }, { r: 32, n: [44, 48, 51, 55, 58] }, { r: 34, n: [46, 51, 53, 58, 60] }],
      play: function (t, bar, s, beat) {
        var c = this.chords[bar % 4];
        if (s === 0) { pad(t, c.n, beat * 4.2, "sawtooth", 0.018, 1600); pad(t, [c.n[0] + 12, c.n[2] + 12], beat * 4.2, "sine", 0.02, 2400); bass(t, c.r, beat * 4, 0.1); }
        if (Math.random() < 0.3) bell(t, c.n[Math.floor(Math.random() * c.n.length)] + 24, 0.07);
      }
    }
  };
  function schedule() {
    var st = STATIONS[R.station], beat = 60 / st.bpm, step = beat / 2;
    while (R.next < R.ac.currentTime + 0.4) {
      var bar = Math.floor(R.i / 8), s = R.i % 8;
      st.play(R.next, bar, s, beat, step);
      R.next += step; R.i++;
    }
  }
  function startStation() {
    var st = STATIONS[R.station];
    R.echo.delayTime.setTargetAtTime(Math.min(1.9, st.echo * 60 / st.bpm), R.ac.currentTime, 0.05);
    R.i = 0; R.next = R.ac.currentTime + 0.15;
    clearInterval(R.timer); R.timer = setInterval(schedule, 100); schedule();
  }
  var unlockEl = null;
  function unlockSilentMode() {
    try {
      if (!unlockEl) { unlockEl = new Audio(SILENT); unlockEl.loop = true; unlockEl.setAttribute("playsinline", ""); unlockEl.volume = 0.01; }
      var pr = unlockEl.play(); if (pr && pr.catch) pr.catch(function () {});
    } catch (e) {}
  }
  function staticBurst() {
    if (!R.playing || !R.ac) return;
    var t = R.ac.currentTime, s = R.ac.createBufferSource(), f = R.ac.createBiquadFilter(), g = R.ac.createGain();
    s.buffer = R.noise; f.type = "bandpass"; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.35); f.Q.value = 0.8;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    s.connect(f); f.connect(g); g.connect(R.master); s.start(t, Math.random()); s.stop(t + 0.45);
  }
  var wanted = null;
  function setMusic(key) {
    wanted = key;
    if (!R.playing || !R.ac) return;
    if (!key) { R.music.gain.setTargetAtTime(0, R.ac.currentTime, 0.2); R.rainGain.gain.setTargetAtTime(0, R.ac.currentTime, 0.3); R.fireGain.gain.setTargetAtTime(0, R.ac.currentTime, 0.3); return; }
    var t = R.ac.currentTime;
    R.rainGain.gain.setTargetAtTime(key === "rainy" ? 0.22 : 0, t, 0.4);
    R.fireGain.gain.setTargetAtTime(key === "campfire" ? 0.16 : 0, t, 0.4);
    if (key === R.station && R.timer) { R.music.gain.setTargetAtTime(1, t, 0.3); return; }
    R.music.gain.setTargetAtTime(0, t, 0.08);
    clearInterval(R.timer); R.timer = null;
    setTimeout(function () {
      if (!R.playing) return;
      R.station = key; startStation();
      R.music.gain.setTargetAtTime(1, R.ac.currentTime + 0.05, 0.4);
    }, 380);
  }
  var soundBtn = document.getElementById("soundBtn");
  function setPlaying(on) {
    if (on) {
      unlockSilentMode();
      if (!ensureAudio()) return;
      if (R.ac.state === "suspended") R.ac.resume();
      R.playing = true;
      R.station = null; setMusic(wanted || "midnight");
    } else {
      R.playing = false;
      if (unlockEl) try { unlockEl.pause(); } catch (e) {}
      if (R.ac) {
        var t = R.ac.currentTime;
        R.music.gain.setTargetAtTime(0, t, 0.15); R.rainGain.gain.setTargetAtTime(0, t, 0.15); R.fireGain.gain.setTargetAtTime(0, t, 0.15);
        setTimeout(function () { if (!R.playing) { clearInterval(R.timer); R.timer = null; R.ac.suspend(); } }, 900);
      }
    }
    soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
    soundBtn.setAttribute("aria-label", on ? "Turn the radio sound off" : "Turn the radio sound on");
    soundBtn.querySelector(".sound-txt").textContent = on ? "Sound on" : "Sound off";
  }
  soundBtn.addEventListener("click", function () { setPlaying(!R.playing); });
  document.addEventListener("visibilitychange", function () {
    if (!R.ac || !R.playing) return;
    if (document.hidden) R.ac.suspend(); else R.ac.resume();
  });

  route();
})();
