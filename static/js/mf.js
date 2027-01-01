/* Mutual fund pages: live NAV refresh, fund search, sortable tables. No dependencies. */
(function () {
  "use strict";

  function pct(v) {
    if (v === null || v === undefined) return '<span class="na">–</span>';
    var cls = v >= 0 ? "up" : "down";
    return '<span class="' + cls + '">' + (v >= 0 ? "+" : "") + v.toFixed(2) + "%</span>";
  }
  function niceDate(iso) {
    var d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }

  // 1. Fund page: the HTML is built when the site deploys; fetch today's numbers from the data repository.
  var live = document.getElementById("mf-live");
  if (live && window.fetch) {
    fetch(live.dataset.live, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return;
      d.classes.forEach(function (c) {
        if (c.code === live.dataset.code && c.date > live.dataset.date) {
          live.querySelector('[data-k="nav"]').textContent = "₹" + c.nav.toLocaleString("en-IN", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
          live.querySelector('[data-k="date"]').textContent = "as of " + niceDate(c.date);
          ["1y", "3y", "5y"].forEach(function (k) { var el = live.querySelector('[data-k="' + k + '"]'); if (el) el.innerHTML = pct(c.ret[k]); });
        }
        var row = document.querySelector('tr[data-code="' + c.code + '"]');
        if (row) {
          var nav = row.querySelector('[data-k="nav"]');
          if (nav) nav.textContent = c.nav.toLocaleString("en-IN", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
          Object.keys(c.ret).forEach(function (k) { var el = row.querySelector('[data-k="' + k + '"]'); if (el) el.innerHTML = pct(c.ret[k]); });
        }
      });
    }).catch(function () {});
  }

  // 2. Hub: search box over /mutual-funds/search.json, loaded on first focus.
  var q = document.getElementById("mf-q"), list = document.getElementById("mf-results"), index = null, active = -1;
  if (q && list) {
    var load = function () {
      if (index) return;
      index = [];
      fetch(q.dataset.index).then(function (r) { return r.json(); }).then(function (d) { index = d; show(); });
    };
    var norm = function (s) { return s.toLowerCase().replace(/[^a-z0-9 ]/g, " "); };
    var show = function () {
      var words = norm(q.value).split(/\s+/).filter(Boolean);
      if (!words.length || !index.length) { list.hidden = true; return; }
      var hits = [];
      for (var i = 0; i < index.length && hits.length < 12; i++) {
        var hay = norm(index[i].join(" "));
        if (words.every(function (w) { return hay.indexOf(w) !== -1; })) hits.push(index[i]);
      }
      active = -1;
      list.innerHTML = hits.length ? hits.map(function (h) {
        return '<li><a href="' + q.dataset.base + h[3] + '/">' + h[0].replace(/</g, "&lt;") + "<small>" + h[1] + " · " + h[2] + "</small></a></li>";
      }).join("") : '<li class="muted" style="padding:9px 12px">No fund matches that search.</li>';
      list.hidden = false;
    };
    q.addEventListener("focus", load);
    q.addEventListener("input", function () { load(); show(); });
    q.addEventListener("keydown", function (e) {
      var links = list.querySelectorAll("a");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        active = Math.max(0, Math.min(links.length - 1, active + (e.key === "ArrowDown" ? 1 : -1)));
        links.forEach(function (a, i) { a.classList.toggle("active", i === active); });
      } else if (e.key === "Enter" && links.length) {
        location.href = links[Math.max(active, 0)].href;
      } else if (e.key === "Escape") { list.hidden = true; }
    });
    document.addEventListener("click", function (e) { if (!q.parentNode.contains(e.target)) list.hidden = true; });
  }

  // 3. Sortable tables: click a header to sort by it.
  document.querySelectorAll("table[data-sortable]").forEach(function (table) {
    var heads = table.querySelectorAll("th[data-sort]");
    heads.forEach(function (th, col) {
      var idx = Array.prototype.indexOf.call(th.parentNode.children, th);
      th.tabIndex = 0;
      var sort = function () {
        var desc = th.getAttribute("aria-sort") !== "descending";
        heads.forEach(function (h) { h.removeAttribute("aria-sort"); });
        th.setAttribute("aria-sort", desc ? "descending" : "ascending");
        var body = table.tBodies[0], rows = Array.prototype.slice.call(body.rows);
        var num = th.dataset.sort === "num";
        rows.sort(function (a, b) {
          var x = a.cells[idx], y = b.cells[idx];
          if (num) {
            var xv = x.dataset.v, yv = y.dataset.v;
            if (xv === undefined) { xv = x.textContent; yv = y.textContent; }
            xv = xv === "" ? -Infinity : parseFloat(xv); yv = yv === "" ? -Infinity : parseFloat(yv);
            if (isNaN(xv)) xv = -Infinity; if (isNaN(yv)) yv = -Infinity;
            return desc ? yv - xv : xv - yv;
          }
          return desc ? y.textContent.localeCompare(x.textContent) : x.textContent.localeCompare(y.textContent);
        });
        rows.forEach(function (r) { body.appendChild(r); });
      };
      th.addEventListener("click", sort);
      th.addEventListener("keydown", function (e) { if (e.key === "Enter") sort(); });
    });
  });
  // What <amount> became: the fund page shows 10,000; any amount typed in the heading scales the results.
  var amt = document.getElementById("mf-amt");
  if (amt) {
    var fmt = function (n) { return Math.round(n).toLocaleString("en-IN"); };
    var outs = [].slice.call(document.querySelectorAll(".mf-grown b[data-mult]"));
    var fit = function () { amt.style.width = Math.max(3, amt.value.length * 0.92 + 0.3) + "ch"; };
    var update = function () {
      var raw = amt.value.replace(/[^0-9]/g, "").slice(0, 12), a = +raw;
      amt.value = raw ? fmt(a) : "";
      fit();
      outs.forEach(function (b) {
        var v = a * parseFloat(b.getAttribute("data-mult")), gain = v - a, small = b.nextElementSibling;
        b.textContent = raw ? "₹" + fmt(v) : "–";
        b.className = gain >= 0 ? "up" : "down";
        if (small) small.textContent = raw ? (gain >= 0 ? "₹" + fmt(gain) + " gain" : "−₹" + fmt(-gain) + " loss") : "";
      });
    };
    amt.addEventListener("input", update);
    amt.addEventListener("focus", function () { amt.select(); });
    amt.addEventListener("blur", function () { if (!amt.value) { amt.value = "10,000"; update(); } });
    fit();
  }
})();
