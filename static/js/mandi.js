// Mandi pages: filter a table as you type (commodities on the hub and state pages, markets on commodity pages).
(function () {
  "use strict";
  document.querySelectorAll(".md-filter").forEach(function (box) {
    var input = box.querySelector("input");
    var table = document.getElementById(box.getAttribute("data-target"));
    var count = box.querySelector(".md-count");
    var none = table && table.closest("section") ? table.closest("section").querySelector(".md-none") : null;
    if (!input || !table) return;
    var rows = Array.prototype.slice.call(table.tBodies[0].rows);
    var text = rows.map(function (r) { return r.textContent.toLowerCase(); });
    function apply() {
      var words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      var shown = 0;
      rows.forEach(function (r, i) {
        var ok = words.every(function (w) { return text[i].indexOf(w) !== -1; });
        r.hidden = !ok;
        if (ok) shown++;
      });
      if (count) count.textContent = words.length ? shown + " of " + rows.length : "";
      if (none) none.hidden = shown !== 0;
    }
    input.addEventListener("input", apply);
    if (input.value) apply();
  });
})();
