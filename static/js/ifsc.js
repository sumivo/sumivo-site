/* IFSC pages: code lookup (reads sumivo-data lookup files), bank -> state picker, branch filter, copy buttons. */
(function () {
  "use strict";
  var FIELDS = ["bank", "branch", "address", "city", "district", "state", "micr", "contact", "neft", "rtgs", "imps", "upi", "swift"];
  var CODE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function slug(s) { return s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  // Same string hash as ifsc/build.py bucket() in sumivo-data.
  function bucket(s, n) { var h = 0; for (var i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0; return h % n; }
  function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }

  function copy(text, el) {
    var done = function () { el.classList.add("copied"); setTimeout(function () { el.classList.remove("copied"); }, 1300); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () {});
    else { var t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); done(); } catch (e) {} t.remove(); }
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-copy]");
    if (b) copy(b.getAttribute("data-copy") || b.textContent.trim(), b);
  });

  // ---- Code lookup ----
  var form = document.querySelector(".ifsc-lookup");
  if (form) {
    var base = form.getAttribute("data-base"), pages = form.getAttribute("data-pages");
    var input = form.querySelector("input"), out = document.querySelector(".ifsc-result"), index = null;
    function show(html) { out.innerHTML = html; out.hidden = false; }
    function lookup(code) {
      if (!CODE.test(code)) { show('<p class="ifsc-msg">An IFSC code has 11 characters: 4 letters, a zero, then 6 letters or digits (for example <b>SBIN0005943</b>).</p>'); return; }
      show('<p class="ifsc-msg muted">Looking up ' + esc(code) + '…</p>');
      (index ? Promise.resolve(index) : getJSON(base + "index.json").then(function (d) { index = d; return d; }))
        .then(function (idx) {
          var bank = code.slice(0, 4), n = idx.split[bank];
          return getJSON(base + "code/" + bank + (n ? "-" + bucket(code, n) : "") + ".json");
        })
        .then(function (chunk) {
          var r = chunk[code];
          if (!r) throw new Error("missing");
          var o = {}; FIELDS.forEach(function (f, i) { o[f] = r[i]; });
          var pay = ["neft", "rtgs", "imps", "upi"].map(function (k) { return '<span class="ifsc-pay ' + (o[k] ? "yes" : "no") + '">' + k.toUpperCase() + "</span>"; }).join("");
          var link = o.bank && o.state ? pages + slug(o.bank) + "/" : "";
          show('<div class="ifsc-card"><div class="ifsc-card-head"><div><p class="muted small">' + esc(o.bank || "Bank code " + code.slice(0, 4)) + '</p><h2>' + esc(o.branch) + '</h2></div>' +
            '<button type="button" class="ifsc-code big" data-copy="' + code + '" title="Copy">' + code + '</button></div>' +
            '<dl class="ifsc-dl">' +
            (o.address ? "<dt>Address</dt><dd>" + esc(o.address) + "</dd>" : "") +
            "<dt>City</dt><dd>" + esc([o.city, o.district].filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(", ")) + "</dd>" +
            "<dt>State</dt><dd>" + esc(o.state) + "</dd>" +
            "<dt>MICR</dt><dd class=\"mono\">" + esc(o.micr || "–") + "</dd>" +
            (o.contact ? "<dt>Phone</dt><dd>" + esc(o.contact) + "</dd>" : "") +
            (o.swift ? "<dt>SWIFT</dt><dd class=\"mono\">" + esc(o.swift) + "</dd>" : "") +
            "<dt>Payments</dt><dd>" + pay + "</dd></dl>" +
            (link ? '<a class="mf-more" href="' + link + '">All ' + esc(o.bank) + " branches →</a>" : "") + "</div>");
        })
        .catch(function () { show('<p class="ifsc-msg"><b>' + esc(code) + "</b> was not found. Check the code for typos (the fifth character is a zero), or pick your bank and state to browse branches.</p>"); });
    }
    form.addEventListener("submit", function (ev) { ev.preventDefault(); var c = input.value.trim().toUpperCase(); input.value = c; lookup(c); });
    var q = new URLSearchParams(location.search).get("ifsc");
    if (q) { input.value = q.toUpperCase(); lookup(input.value); }
  }

  // ---- Bank -> state picker ----
  var finder = document.querySelector(".ifsc-finder:not(.pin-finder)");   // the pincode picker reuses the look, not this code
  if (finder) {
    var selB = finder.querySelector("#ifsc-bank"), selS = finder.querySelector("#ifsc-state"), go = finder.querySelector("button");
    var fbase = finder.getAttribute("data-base"), banks = [];
    getJSON(finder.getAttribute("data-index")).then(function (d) {
      banks = d;
      selB.innerHTML = '<option value="">Choose a bank</option>' + d.map(function (b, i) { return '<option value="' + i + '">' + esc(b[1]) + "</option>"; }).join("");
      selB.disabled = false;
    }).catch(function () { selB.innerHTML = '<option value="">Could not load banks</option>'; });
    selB.addEventListener("change", function () {
      var b = banks[selB.value];
      selS.innerHTML = ""; selS.disabled = true; go.disabled = !b;
      if (!b) { selS.innerHTML = '<option value="">Choose a bank first</option>'; return; }
      if (!b[2].length) { selS.innerHTML = '<option value="">All branches on one page</option>'; return; }
      selS.innerHTML = '<option value="">All states</option>' + b[2].map(function (s) { return '<option value="' + s[0] + '">' + esc(s[1]) + " (" + s[2] + ")</option>"; }).join("");
      selS.disabled = false;
    });
    finder.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var b = banks[selB.value]; if (!b) return;
      location.href = fbase + b[0] + "/" + (selS.value ? selS.value + "/" : "");
    });
  }

  // ---- Branch filter (also searches the other parts of a split list, fetched on first use) ----
  var f = document.getElementById("ifsc-f");
  if (f) {
    var box = f.closest(".ifsc-filter"), wrap = document.querySelector(".ifsc-sections");
    var others = JSON.parse(box.getAttribute("data-parts") || "[]"), total = +box.getAttribute("data-total");
    var count = document.querySelector(".ifsc-count"), none = document.querySelector(".ifsc-none");
    var dchips = document.querySelector(".ifsc-jump") || document.querySelector(".ifsc-dists"), pager = document.querySelector(".ifsc-pager");
    var loaded = !others.length, loading = null, timer;
    function index(root) {
      [].slice.call(root.querySelectorAll(".ifsc-district")).forEach(function (sec) {
        var h = sec.querySelector("h3"), dn = h ? h.textContent.toLowerCase() : "";
        [].slice.call(sec.querySelectorAll("tbody tr")).forEach(function (r) { r._t = r.textContent.toLowerCase() + " " + dn; });
      });
    }
    function loadOthers() {
      if (loaded || loading) return loading;
      count.textContent = "Loading all " + total.toLocaleString("en-IN") + " branches…";
      loading = Promise.all(others.map(function (u) { return fetch(u).then(function (r) { return r.text(); }); })).then(function (pages) {
        pages.forEach(function (html, i) {
          var doc = new DOMParser().parseFromString(html, "text/html");
          [].slice.call(doc.querySelectorAll(".ifsc-district")).forEach(function (sec) {
            sec.classList.add("ifsc-extra"); sec.setAttribute("data-from", others[i]); sec.removeAttribute("id");
            wrap.appendChild(document.importNode(sec, true));
          });
        });
        index(wrap); loaded = true;
      }).catch(function () { loaded = true; });
      return loading;
    }
    index(wrap);
    function run() {
      var words = f.value.toLowerCase().split(/\s+/).filter(Boolean), shown = 0, all = 0;
      [].slice.call(wrap.querySelectorAll(".ifsc-district")).forEach(function (sec) {
        var extra = sec.classList.contains("ifsc-extra"), any = false;
        [].slice.call(sec.querySelectorAll("tbody tr")).forEach(function (r) {
          all++;
          var ok = words.length ? words.every(function (w) { return r._t.indexOf(w) >= 0; }) : !extra;
          r.hidden = !ok; if (ok) { shown++; any = true; }
        });
        sec.hidden = !any;
      });
      if (dchips) dchips.hidden = words.length > 0;
      if (pager) pager.hidden = words.length > 0;
      count.textContent = words.length ? shown.toLocaleString("en-IN") + " of " + (loaded ? all : total).toLocaleString("en-IN") + " branches" : "";
      none.hidden = !words.length || shown > 0;
    }
    f.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { if (f.value.trim() && !loaded) loadOthers().then(run); else run(); }, 150);
    });
  }
})();
