/* Site search with suggestions as you type: tools, categories, India data sections (from /search.json) and
   mutual fund names (from /mutual-funds/search.json, loaded on first use). A full 6-digit pincode or an
   11-character IFSC code offers a direct lookup. Used by inputs with data-site-search. */
(function () {
  "use strict";
  var MAX = 8, MAX_FUNDS = 3;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function norm(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9ऀ-ॿ]+/g, " ").trim(); }
  function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }

  function score(words, q, title, hay) {
    for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) < 0) return 0;
    var s = 1;
    if (title.indexOf(q) === 0) s += 100;
    else if ((" " + title).indexOf(" " + q) >= 0) s += 60;
    if (words.every(function (w) { return (" " + title).indexOf(" " + w) >= 0; })) s += 40;
    else if (words.every(function (w) { return title.indexOf(w) >= 0; })) s += 20;
    return s - title.length / 100;   // shorter titles first among equals
  }

  document.querySelectorAll("[data-site-search]").forEach(function (input, n) {
    var root = input.getAttribute("data-base") || "/", idxUrl = input.getAttribute("data-index"), fundsUrl = input.getAttribute("data-funds");
    var box = input.closest(".hero-search") || input.parentNode, form = input.closest("form");
    var list = document.createElement("ul"), items = [], active = -1, index = null, funds = null, loading = null;
    list.className = "ss-list"; list.id = "ss-list-" + n; list.setAttribute("role", "listbox"); list.hidden = true;
    box.classList.add("ss-box"); box.appendChild(list);
    input.setAttribute("role", "combobox"); input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false"); input.setAttribute("aria-controls", list.id);

    function load() {
      if (loading) return loading;
      loading = getJSON(idxUrl).then(function (d) {
        index = d.map(function (e) { return { t: e[0], sub: e[1], url: root + e[2].replace(/^\//, ""), kind: e[3], title: norm(e[0]), hay: norm(e.join(" ")) }; });
      }).catch(function () { index = []; });
      if (fundsUrl) getJSON(fundsUrl).then(function (d) {
        funds = d.map(function (f) { return { t: f[0], sub: f[1] + " · " + f[2], url: root + "mutual-funds/" + f[3] + "/", kind: "Fund", title: norm(f[0]), hay: norm(f.join(" ") + " mutual fund") }; });
        if (input.value.trim()) update();
      }).catch(function () { funds = []; });
      return loading;
    }
    function has(path) { return index && index.some(function (e) { return e.url === root + path; }); }

    function results(raw) {
      var q = norm(raw), words = q.split(" ").filter(Boolean), out = [];
      if (!q) return out;
      var compact = raw.replace(/\s+/g, "").toUpperCase();
      if (/^[1-9]\d{5}$/.test(compact) && has("pincode/")) out.push({ t: "Look up pincode " + compact, sub: "Post offices and area", url: root + "pincode/?pin=" + compact, kind: "Pincode" });
      if (/^[A-Z]{4}0[A-Z0-9]{6}$/.test(compact) && has("ifsc/")) out.push({ t: "Look up IFSC " + compact, sub: "Bank, branch and address", url: root + "ifsc/?ifsc=" + compact, kind: "IFSC" });
      var scored = [];
      (index || []).forEach(function (e) { var s = score(words, q, e.title, e.hay); if (s > 0) scored.push([s, e]); });
      if (funds && q.length >= 3) {
        // Funds compete on the same score (a fund named "Parag..." beats a tool that only mentions "paragraph"), at most MAX_FUNDS.
        var fs = [];
        funds.forEach(function (e) { var s = score(words, q, e.title, e.hay); if (s > 0) fs.push([s, e]); });
        fs.sort(function (a, b) { return b[0] - a[0]; });
        scored = scored.concat(fs.slice(0, MAX_FUNDS));
      }
      scored.sort(function (a, b) { return b[0] - a[0]; });
      var main = scored.map(function (x) { return x[1]; });
      return out.concat(main).slice(0, MAX);
    }

    function render() {
      list.innerHTML = items.map(function (e, i) {
        return '<li role="option" id="' + list.id + "-" + i + '"' + (i === active ? ' aria-selected="true"' : "") + '><a href="' + esc(e.url) + '"><span class="ss-t">' + esc(e.t) +
          '</span><span class="ss-sub">' + esc(e.sub) + '</span><span class="ss-kind">' + esc(e.kind) + "</span></a></li>";
      }).join("");
      var open = items.length > 0;
      list.hidden = !open; input.setAttribute("aria-expanded", open ? "true" : "false");
      if (active >= 0) input.setAttribute("aria-activedescendant", list.id + "-" + active); else input.removeAttribute("aria-activedescendant");
    }
    function update() { items = results(input.value); active = -1; render(); }
    function close() { items = []; active = -1; render(); }

    input.addEventListener("focus", load);
    input.addEventListener("input", function () { if (index) update(); else load().then(update); });
    input.addEventListener("keydown", function (ev) {
      if (list.hidden) return;
      if (ev.key === "ArrowDown") { ev.preventDefault(); active = (active + 1) % items.length; render(); }
      else if (ev.key === "ArrowUp") { ev.preventDefault(); active = active <= 0 ? items.length - 1 : active - 1; render(); }
      else if (ev.key === "Escape") { close(); }
      else if (ev.key === "Enter" && active >= 0) { ev.preventDefault(); location.href = items[active].url; }
    });
    if (form) form.addEventListener("submit", function (ev) {
      // Enter without choosing: go to the best match unless it is a tool (then the tools page lists every match).
      var first = results(input.value)[0];
      if (first && first.kind !== "Tool") { ev.preventDefault(); location.href = first.url; }
    });
    document.addEventListener("click", function (ev) { if (!box.contains(ev.target)) close(); });
  });
})();
