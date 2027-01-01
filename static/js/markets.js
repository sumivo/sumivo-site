/* Stock market close page: index filter, index chart (switch index and period, crosshair readout) and a live
   reload of the latest close (the page is built once a day; NSE publishes around 6 to 8 pm IST). */
(function () {
  "use strict";
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function num(v, d) { if (v == null) return "–"; d = d == null ? 2 : d; return v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function signed(v) { return v == null ? "–" : v > 0 ? "+" + num(v) : v < 0 ? "−" + num(-v) : "0"; }
  function arrow(p) {
    if (p == null) return '<span class="muted">–</span>';
    if (p > 0) return '<span class="up">▲ ' + p.toFixed(2) + "%</span>";
    if (p < 0) return '<span class="down">▼ ' + (-p).toFixed(2) + "%</span>";
    return '<span class="muted">• 0.00%</span>';
  }
  function nice(iso) { var p = iso.split("-"); return +p[2] + " " + MON[+p[1] - 1] + " " + p[0]; }

  // ---- Filter the all-indices table ----
  var f = document.getElementById("mk-f");
  if (f) {
    var rows = [].slice.call(document.querySelectorAll(".mk-all tbody tr"));
    f.addEventListener("input", function () {
      var w = f.value.toLowerCase().split(/\s+/).filter(Boolean);
      rows.forEach(function (r) { var t = r.cells[0].textContent.toLowerCase(); r.hidden = !w.every(function (x) { return t.indexOf(x) >= 0; }); });
    });
  }

  // ---- Chart ----
  var svg = document.getElementById("mk-chart"), dataEl = document.getElementById("mk-chart-data");
  if (svg && dataEl && window.JSON) {
    var D = JSON.parse(dataEl.textContent), names = Object.keys(D.series), cur = "Nifty 50", range = 250;
    var W = 760, H = 260, L = 56, R = 14, T = 14, B = 30, NS = "http://www.w3.org/2000/svg";
    var plot = svg.parentNode, tip = plot.querySelector(".mk-tip"), pts = [], X = [];
    var ctl = document.querySelector(".mk-controls"), segS = ctl.querySelector('[data-k="series"]'), segR = ctl.querySelector('[data-k="range"]');
    names.forEach(function (n) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = n.replace(/^Nifty /, "");
      b.setAttribute("data-series", n); b.setAttribute("aria-pressed", String(n === cur)); segS.appendChild(b);
    });
    ctl.hidden = false;
    function el(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
    function draw() {
      var all = D.dates.map(function (d, i) { return [d, D.series[cur][i]]; }).filter(function (p) { return p[1] != null; });
      pts = range ? all.slice(-range) : all;
      // Draw at the plot's real width so labels keep their size on phones (the server copy is 760 wide).
      W = Math.max(300, Math.min(900, plot.clientWidth || 760)); H = W < 520 ? 220 : 260;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.classList.add("mk-js");
      while (svg.lastChild) svg.removeChild(svg.lastChild);
      if (pts.length < 2) return;
      var vals = pts.map(function (p) { return p[1]; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      var span = (hi - lo) || hi * 0.01 || 1; lo -= span * 0.06; hi += span * 0.06;
      var n = pts.length, up = pts[n - 1][1] >= pts[0][1], col = up ? "#10b981" : "#ef4444";
      function x(i) { return L + (W - L - R) * i / (n - 1); }
      function y(v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); }
      X = pts.map(function (p, i) { return x(i); });
      var defs = el("defs", {}), g = el("linearGradient", { id: "mkg", x1: 0, x2: 0, y1: 0, y2: 1 });
      g.appendChild(el("stop", { offset: 0, "stop-color": col, "stop-opacity": ".22" }));
      g.appendChild(el("stop", { offset: 1, "stop-color": col, "stop-opacity": "0" }));
      defs.appendChild(g); svg.appendChild(defs);
      for (var k = 0; k < 4; k++) {
        var v = lo + (hi - lo) * k / 3, yy = y(v).toFixed(1);
        svg.appendChild(el("line", { x1: L, x2: W - R, y1: yy, y2: yy, "class": "grid" }));
        var t = el("text", { x: L - 8, y: +yy + 4, "class": "ytick" }); t.textContent = Math.round(v).toLocaleString("en-US"); svg.appendChild(t);
      }
      var lastM = "", every = Math.max(1, Math.ceil((n > 300 ? 6 : n > 130 ? 3 : 1) * 700 / W)), mc = 0;
      pts.forEach(function (p, i) {
        var m = p[0].slice(0, 7);
        if (i > 0 && m !== lastM && n > 30) { if (mc++ % every === 0) { var t = el("text", { x: x(i).toFixed(1), y: H - 8, "class": "xtick" }); t.textContent = MON[+m.slice(5) - 1] + " " + m.slice(2, 4); svg.appendChild(t); } }
        else if (n <= 30 && i % 5 === 0) { var t2 = el("text", { x: x(i).toFixed(1), y: H - 8, "class": "xtick" }); t2.textContent = nice(p[0]).replace(/ \d{4}$/, ""); svg.appendChild(t2); }
        lastM = m;
      });
      var d = pts.map(function (p, i) { return (i ? "L" : "M") + x(i).toFixed(1) + "," + y(p[1]).toFixed(1); }).join(" ");
      svg.appendChild(el("path", { d: d + " L" + x(n - 1).toFixed(1) + "," + (H - B) + " L" + L + "," + (H - B) + " Z", fill: "url(#mkg)" }));
      svg.appendChild(el("path", { d: d, "class": "line " + (up ? "up" : "down") }));
      svg.appendChild(el("circle", { cx: x(n - 1).toFixed(1), cy: y(pts[n - 1][1]).toFixed(1), r: 4, "class": "dot " + (up ? "up" : "down") }));
      svg.appendChild(el("line", { "class": "hair", x1: 0, x2: 0, y1: T, y2: H - B, visibility: "hidden" }));
      svg.appendChild(el("circle", { "class": "hdot dot " + (up ? "up" : "down"), r: 4, cx: 0, cy: 0, visibility: "hidden" }));
      svg._y = y;
      var ch = (pts[n - 1][1] / pts[0][1] - 1) * 100, period = { 22: "last month", 125: "last 6 months", 250: "last year", 0: "all saved days" }[range];
      document.getElementById("mk-chart-title").textContent = cur + ", " + period;
      document.getElementById("mk-chart-change").innerHTML = "Since " + nice(pts[0][0]) + ': <strong class="' + (up ? "up" : "down") + '">' + (ch >= 0 ? "+" : "") + ch.toFixed(2) + "%</strong>";
      svg.setAttribute("aria-label", "Daily closes of the " + cur + " since " + nice(pts[0][0]));
      hide();
    }
    function hide() { tip.hidden = true; [].forEach.call(svg.querySelectorAll(".hair,.hdot"), function (e) { e.setAttribute("visibility", "hidden"); }); }
    function show(i) {
      var p = pts[i], hx = X[i], hy = svg._y(p[1]), prev = i > 0 ? pts[i - 1][1] : null;
      var hair = svg.querySelector(".hair"), dot = svg.querySelector(".hdot");
      hair.setAttribute("x1", hx); hair.setAttribute("x2", hx); hair.setAttribute("visibility", "visible");
      dot.setAttribute("cx", hx); dot.setAttribute("cy", hy); dot.setAttribute("visibility", "visible");
      tip.innerHTML = nice(p[0]) + "<br><b>" + num(p[1]) + "</b>" + (prev ? " " + arrow((p[1] / prev - 1) * 100) : "");
      tip.hidden = false;
      var box = svg.getBoundingClientRect(), px = hx / W * box.width, tw = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(box.width - tw, px + (px > box.width / 2 ? -tw - 12 : 12))) + "px";
      svg._i = i;
    }
    function at(ev) {
      var box = svg.getBoundingClientRect(), vx = (ev.clientX - box.left) / box.width * W, best = 0;
      for (var i = 1; i < X.length; i++) if (Math.abs(X[i] - vx) < Math.abs(X[best] - vx)) best = i;
      show(best);
    }
    svg.addEventListener("pointermove", at);
    svg.addEventListener("pointerdown", at);
    svg.addEventListener("pointerleave", hide);
    svg.setAttribute("tabindex", "0");
    svg.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      var i = svg._i == null || tip.hidden ? pts.length - 1 : svg._i + (e.key === "ArrowRight" ? 1 : -1);
      show(Math.max(0, Math.min(pts.length - 1, i)));
    });
    svg.addEventListener("blur", hide);
    segS.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      cur = b.getAttribute("data-series");
      [].forEach.call(segS.children, function (x) { x.setAttribute("aria-pressed", String(x === b)); }); draw();
    });
    segR.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      range = +b.getAttribute("data-range");
      [].forEach.call(segR.children, function (x) { x.setAttribute("aria-pressed", String(x === b)); }); draw();
    });
    draw();
    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(draw, 150); });
  }

  // ---- Live: show a newer close than the one this page was built with ----
  var live = document.getElementById("mk-live");
  if (!live || !window.fetch) return;
  fetch(live.getAttribute("data-live"), { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    if (!d || !d.date || d.date <= live.getAttribute("data-date")) return;
    live.setAttribute("data-date", d.date);
    var q = function (k) { return document.querySelector('[data-k="' + k + '"]'); };
    q("date").textContent = nice(d.date);
    var n = d.headline.filter(function (i) { return i.name === "Nifty 50"; })[0], b = d.breadth;
    if (n && n.pct != null) {
      var mv = n.pct > 0 ? "up" : n.pct < 0 ? "down" : "unchanged";
      q("summary").textContent = "The Nifty 50 closed at " + num(n.close) + " on " + nice(d.date) + ", " + mv +
        (mv !== "unchanged" ? " " + num(Math.abs(n.chg)) + " points (" + Math.abs(n.pct).toFixed(2) + "%)" : "") + ". " +
        b.advances.toLocaleString("en-US") + " NSE stocks rose and " + b.declines.toLocaleString("en-US") + " fell.";
    }
    q("cards").innerHTML = d.headline.map(function (i, k) {
      return '<div class="mf-stat' + (k ? "" : " big") + '"><span>' + esc(i.name) + "</span><b>" + num(i.close) + "</b><small>" + arrow(i.pct) + " " + signed(i.chg) + "</small></div>";
    }).join("");
    var top = Math.max.apply(null, d.sectors.map(function (s) { return Math.abs(s.pct); }).concat([0])) || 1;
    q("sectors").innerHTML = d.sectors.map(function (s) {
      var w = (Math.abs(s.pct) / top * 50).toFixed(2);
      return '<li><span class="mk-bar-name">' + esc(s.name) + '</span><span class="mk-bar-track"><span class="mk-bar ' + (s.pct >= 0 ? "up" : "down") + '" style="' + (s.pct >= 0 ? "left:50%" : "right:50%") + ";width:" + w + '%"></span></span><span class="mk-bar-val">' + arrow(s.pct) + "</span></li>";
    }).join("");
    var tot = (b.advances + b.declines + b.unchanged) || 1, br = q("breadth");
    br.querySelector(".mk-breadth").innerHTML = '<span class="mk-adv" style="width:' + (b.advances / tot * 100).toFixed(2) + '%"></span><span class="mk-unch" style="width:' + (b.unchanged / tot * 100).toFixed(2) + '%"></span><span class="mk-dec" style="width:' + (b.declines / tot * 100).toFixed(2) + '%"></span>';
    var bs = br.querySelectorAll(".mk-breadth-legend b");
    if (bs.length === 3) { bs[0].textContent = b.advances.toLocaleString("en-US"); bs[1].textContent = b.unchanged.toLocaleString("en-US"); bs[2].textContent = b.declines.toLocaleString("en-US"); }
    var x = d.extremes, ex = br.querySelector(".mk-extremes");
    if (x && ex) {
      [[x.highs, x.high_list], [x.lows, x.low_list]].forEach(function (pair, k) {
        var box = ex.children[k];
        box.querySelector("h3 .muted").textContent = pair[0];
        var list = pair[1].map(function (r) { return "<span>" + esc(r.symbol) + ' <small class="' + (r.pct > 0 ? "up" : "down") + '">' + signed(r.pct) + "%</small></span>"; }).join("");
        box.querySelector("h3").nextElementSibling.outerHTML = list ? '<p class="mk-syms">' + list + "</p>" : '<p class="muted">None today.</p>';
      });
    }
    var tb = q("movers").querySelectorAll("tbody");
    [d.nifty50.gainers, d.nifty50.losers].forEach(function (rows, k) {
      if (!tb[k]) return;
      tb[k].innerHTML = rows.length ? rows.map(function (r) { return "<tr><td><strong>" + esc(r.symbol) + '</strong><br><span class="muted small">' + esc(r.name) + '</span></td><td class="num">' + num(r.close) + '</td><td class="num">' + arrow(r.pct) + "</td></tr>"; }).join("") : '<tr><td colspan="3" class="muted">None</td></tr>';
    });
    var fx = q("fx");
    if (fx && d.usdinr) fx.querySelector("strong").textContent = "USD/INR " + d.usdinr.rate.toFixed(2);
  }).catch(function () {});
})();
