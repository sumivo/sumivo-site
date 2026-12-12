/* Job alert pages: reload the newest notices from sumivo-data (the page itself is built once a day). */
(function () {
  "use strict";
  var list = document.querySelector(".jobs-list");
  if (!list || !window.fetch) return;
  var LABEL = { "job": "Recruitment", "admit-card": "Admit card", "result": "Result", "answer-key": "Answer key", "notice": "Notice" };
  var SHORT = { ssc: "SSC", ibps: "IBPS", isro: "ISRO" };
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var filt = JSON.parse(list.getAttribute("data-filter") || "{}"), max = +list.getAttribute("data-max") || 120;
  var today = new Date(), fresh = new Date(today.getTime() - 2 * 864e5).toISOString().slice(0, 10);

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nice(d) { var p = (d || "").split("-"); return p.length === 3 ? +p[2] + " " + MONTHS[+p[1] - 1] + " " + p[0] : d; }
  function mark() {
    [].slice.call(list.querySelectorAll(".job")).forEach(function (li) {
      if ((li.getAttribute("data-day") || "") >= fresh && !li.querySelector(".job-new")) {
        var tag = document.createElement("span"); tag.className = "job-new"; tag.textContent = "New";
        li.querySelector(".job-body .small").prepend(tag);
      }
    });
  }
  function keep(it) { return Object.keys(filt).every(function (k) { return it[k] === filt[k]; }); }

  mark();
  fetch(list.getAttribute("data-live")).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    var rows = (d.items || []).filter(keep);
    var first = list.querySelector(".job");
    var known = first ? first.getAttribute("data-day") : "";
    if (!rows.length || (rows[0].day || "") < known) return;   // the built page is as new as the live list
    list.innerHTML = rows.slice(0, max).map(function (it) {
      return '<li class="job" data-kind="' + esc(it.kind) + '" data-source="' + esc(it.source) + '" data-day="' + esc(it.day) + '">' +
        '<span class="job-tag k-' + esc(it.kind) + '">' + (LABEL[it.kind] || "Notice") + '</span><div class="job-body">' +
        '<a href="' + esc(it.url) + '" rel="nofollow noopener" target="_blank">' + esc(it.title) + "</a>" +
        '<span class="muted small">' + (SHORT[it.source] || esc(it.source).toUpperCase()) + " · " + nice(it.day) + "</span></div></li>";
    }).join("");
    var none = document.querySelector(".jobs-none"); if (none) none.hidden = true;
    var count = document.querySelector(".jobs-count"); if (count) count.textContent = Math.min(max, rows.length) + " of " + rows.length;
    mark();
  }).catch(function () {});
})();
