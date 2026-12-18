/* Pincode pages: pincode lookup (reads sumivo-data lookup files) and the state -> district picker.
   The office filter and copy buttons on district pages come from ifsc.js. */
(function () {
  "use strict";
  var FIELDS = ["office", "type", "delivery", "division", "region", "circle", "district", "state", "lat", "lng"];
  var TYPES = { HO: "Head office", SO: "Sub office", BO: "Branch office", PO: "Post office" };
  var PIN = /^[1-9]\d{5}$/;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function slug(s) { return s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function getJSON(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }

  // ---- Pincode lookup ----
  var form = document.querySelector(".pin-lookup");
  if (form) {
    var base = form.getAttribute("data-base"), pages = form.getAttribute("data-pages");
    var input = form.querySelector("input"), out = document.querySelector(".pin-result");
    function show(html) { out.innerHTML = html; out.hidden = false; }
    function lookup(pin) {
      if (!PIN.test(pin)) { show('<p class="ifsc-msg">A pincode has 6 digits and does not start with 0 (for example <b>751001</b>).</p>'); return; }
      show('<p class="ifsc-msg muted">Looking up ' + esc(pin) + "…</p>");
      getJSON(base + "pin/" + pin.slice(0, 3) + ".json").then(function (chunk) {
        var rows = chunk[pin];
        if (!rows || !rows.length) throw new Error("missing");
        var os = rows.map(function (r) { var o = {}; FIELDS.forEach(function (f, i) { o[f] = r[i]; }); return o; });
        var o = os[0];
        var link = o.state && o.district ? pages + slug(o.state) + "/" + slug(o.district) + "/" : "";
        var map = o.lat && o.lng ? '<a href="https://www.openstreetmap.org/?mlat=' + o.lat + "&mlon=" + o.lng + '#map=13/' + o.lat + "/" + o.lng + '" rel="noopener" target="_blank">Map</a>' : "";
        var list = os.map(function (x) {
          return "<li><b>" + esc(x.office) + '</b> <span class="muted small">' + esc([TYPES[x.type] || x.type, x.delivery].filter(Boolean).join(" · ")) + "</span></li>";
        }).join("");
        show('<div class="ifsc-card"><div class="ifsc-card-head"><div><p class="muted small">' + esc([o.district, o.state].filter(Boolean).join(", ")) + "</p><h2>" +
          esc(o.office) + (os.length > 1 ? " and " + (os.length - 1) + " more" : "") + '</h2></div><button type="button" class="ifsc-code big" data-copy="' + pin + '" title="Copy">' + pin + "</button></div>" +
          '<dl class="ifsc-dl">' +
          "<dt>District</dt><dd>" + esc(o.district) + "</dd><dt>State</dt><dd>" + esc(o.state) + "</dd>" +
          (o.division ? "<dt>Division</dt><dd>" + esc(o.division) + "</dd>" : "") +
          (o.region ? "<dt>Region</dt><dd>" + esc(o.region) + "</dd>" : "") +
          (o.circle ? "<dt>Circle</dt><dd>" + esc(o.circle) + "</dd>" : "") +
          (map ? "<dt>Location</dt><dd>" + map + "</dd>" : "") + "</dl>" +
          '<p class="muted small pin-head">' + os.length + " post office" + (os.length !== 1 ? "s" : "") + " with this pincode</p>" +
          '<ul class="pin-offices">' + list + "</ul>" +
          (link ? '<a class="mf-more" href="' + link + '">All pincodes in ' + esc(o.district) + " →</a>" : "") + "</div>");
      }).catch(function () { show('<p class="ifsc-msg"><b>' + esc(pin) + "</b> was not found. Check the number for typos, or pick a state and district to browse post offices.</p>"); });
    }
    form.addEventListener("submit", function (ev) { ev.preventDefault(); var p = input.value.replace(/\D/g, ""); input.value = p; lookup(p); });
    var q = new URLSearchParams(location.search).get("pin");
    if (q) { input.value = q.replace(/\D/g, ""); lookup(input.value); }
  }

  // ---- State -> district picker ----
  var finder = document.querySelector(".pin-finder");
  if (finder) {
    var selS = finder.querySelector("#pin-state"), selD = finder.querySelector("#pin-district"), go = finder.querySelector("button");
    var fbase = finder.getAttribute("data-base"), states = [];
    getJSON(finder.getAttribute("data-index")).then(function (d) {
      states = d;
      selS.innerHTML = '<option value="">Choose a state</option>' + d.map(function (s, i) { return '<option value="' + i + '">' + esc(s[1]) + "</option>"; }).join("");
      selS.disabled = false;
    }).catch(function () { selS.innerHTML = '<option value="">Could not load states</option>'; });
    selS.addEventListener("change", function () {
      var s = states[selS.value];
      selD.disabled = !s; go.disabled = !s;
      selD.innerHTML = s ? '<option value="">All districts</option>' + s[2].map(function (x) { return '<option value="' + x[0] + '">' + esc(x[1]) + "</option>"; }).join("")
        : '<option value="">Choose a state first</option>';
    });
    finder.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var s = states[selS.value]; if (!s) return;
      location.href = fbase + s[0] + "/" + (selD.value ? selD.value + "/" : "");
    });
  }
})();
