/* Small touches: name reveal, fade-up on scroll, count-up numbers, top bar state, copy email. */
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var h1 = document.querySelector(".hero h1");
  if (h1) {
    var text = h1.textContent; h1.textContent = ""; h1.setAttribute("aria-label", text);
    text.split("").forEach(function (c, i) {
      var s = document.createElement("span"); s.className = "ch"; s.setAttribute("aria-hidden", "true");
      s.textContent = c === " " ? "\u00a0" : c; s.style.animationDelay = (0.15 + i * 0.045) + "s";
      h1.appendChild(s);
    });
  }

  function countUp(el) {
    var to = parseFloat(el.dataset.count), dec = +el.dataset.dec || 0, pre = el.dataset.pre || "", post = el.dataset.post || "";
    if (reduce || to === 0) { el.textContent = pre + to.toFixed(dec) + post; return; }
    var t0 = null;
    function step(t) {
      t0 = t0 || t; var p = Math.min(1, (t - t0) / 1400), e = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + (to * e).toFixed(dec) + post;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var items = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        en.target.querySelectorAll("[data-count]").forEach(countUp);
        io.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    items.forEach(function (el) { io.observe(el); });

    var links = {};
    document.querySelectorAll(".nav a[href^='#']").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var so = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting || !links[en.target.id]) return;
        Object.keys(links).forEach(function (k) { links[k].classList.remove("on"); });
        links[en.target.id].classList.add("on");
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(links).forEach(function (id) { var s = document.getElementById(id); if (s) so.observe(s); });
  } else {
    items.forEach(function (el) { el.classList.add("in"); });
  }

  // Interest train: an engine pulling one carriage per interest, drawn twice so the loop is seamless
  var train = document.getElementById("train");
  if (train) {
    var work = ["AI / ML", "AI for high-stakes industries", "Information retrieval", "Human-computer interaction", "Building with AI tools"];
    var life = ["Kathak", "Reading", "Writing", "Music", "Baking", "Films", "Basketball", "Trying new food", "Travelling", "Mountains", "Volunteering", "Snoopy fan"];
    var engine = '<div class="engine" aria-hidden="true"><span class="puff"></span><span class="puff"></span><span class="puff"></span>' +
      '<svg viewBox="0 0 112 72"><rect x="70" y="10" width="38" height="44" rx="5" fill="#0A3323"/><rect x="77" y="18" width="24" height="16" rx="3" fill="#F7F4D5"/>' +
      '<rect x="66" y="4" width="46" height="9" rx="3" fill="#D3968C"/><rect x="14" y="26" width="60" height="28" rx="12" fill="#105666"/>' +
      '<rect x="22" y="10" width="12" height="18" rx="3" fill="#0A3323"/><rect x="19" y="6" width="18" height="6" rx="2" fill="#0A3323"/>' +
      '<circle cx="46" cy="22" r="6" fill="#D3968C"/><path d="M14 54 L2 66 H20 Z" fill="#839958"/><rect x="10" y="34" width="6" height="8" rx="2" fill="#F3D48B"/>' +
      '<rect x="14" y="50" width="94" height="6" rx="3" fill="#0A3323"/>' +
      '<circle cx="32" cy="60" r="9" fill="#0A3323" stroke="#FFFDF2" stroke-width="3"/><circle cx="60" cy="60" r="9" fill="#0A3323" stroke="#FFFDF2" stroke-width="3"/><circle cx="92" cy="62" r="7" fill="#0A3323" stroke="#FFFDF2" stroke-width="3"/>' +
      '</svg></div>';
    function car(t, cls) { var d = document.createElement("div"); d.textContent = t; return '<div class="car ' + cls + '">' + d.innerHTML + '<span class="wheels" aria-hidden="true"><i></i><i></i></span></div>'; }
    var one = engine + work.map(function (t) { return car(t, "work"); }).join("") + life.map(function (t) { return car(t, "life"); }).join("") + '<div style="width:80px;flex:none"></div>';
    train.innerHTML = reduce ? one : one + one;
  }

  var bar = document.querySelector(".topbar");
  function onScroll() { bar.classList.toggle("scrolled", window.scrollY > 24); }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

  var btn = document.getElementById("copy-email");
  if (btn) btn.addEventListener("click", function () {
    var v = btn.getAttribute("data-copy");
    function done() { btn.textContent = "Copied!"; setTimeout(function () { btn.textContent = "Copy"; }, 1600); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(done, function () { window.location.href = "mailto:" + v; });
    else window.location.href = "mailto:" + v;
  });
})();
