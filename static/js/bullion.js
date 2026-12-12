// Gold rate page: jewellery price calculator (rate x weight + making charges, then 3% GST on the total).
(function () {
  "use strict";
  var form = document.querySelector(".bu-form");
  if (!form) return;
  var out = {};
  document.querySelectorAll(".bu-out [data-out]").forEach(function (el) { out[el.getAttribute("data-out")] = el; });
  var fmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });  // en-IN: ₹1,28,945
  function num(name) {
    var v = parseFloat(form.elements[name].value);
    return isFinite(v) && v > 0 ? v : 0;
  }
  function calc() {
    var rate = num("purity"), weight = num("weight"), making = num("making"), mode = form.elements.mode.value;
    var gold = rate * weight;
    var mk = mode === "pct" ? gold * making / 100 : mode === "gram" ? making * weight : making;
    var gst = (gold + mk) * 0.03;
    out.gold.textContent = fmt.format(gold);
    out.making.textContent = fmt.format(mk);
    out.gst.textContent = fmt.format(gst);
    out.total.textContent = fmt.format(gold + mk + gst);
  }
  form.addEventListener("input", calc);
  form.addEventListener("change", calc);
  calc();
})();
