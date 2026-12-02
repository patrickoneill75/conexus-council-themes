/**
 * Consensus results as tabs: Q1, Q2, ... one per analyzed question, then "Respondents" when the survey has
 * questions listed as plain answers. Shared by the staff results page and the public results link, so the
 * two always look the same.
 *
 *   ConsensusResults.render(container, data)
 *
 * data is the analysis output: { surveyName, generatedAt, questions: [{ id, text, responseCount, themes,
 * consensus, needsMoreInfo }], summary: { columns, rows } }. The open tab is kept in the address (#q2,
 * #respondents), so a link can open on a given question and Back returns to it.
 */
(function () {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var plural = function (n, one, many) { return n + " " + (n === 1 ? one : many); };

  function bulletBox(kind, label, items) {
    var body = items.length
      ? "<ul>" + items.map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") + "</ul>"
      : '<p class="empty">None identified.</p>';
    return '<div class="box ' + kind + '"><h4>' + esc(label) + "</h4>" + body + "</div>";
  }

  function themeHtml(theme, index, q) {
    var details = (theme.details || []).map(function (d) { return "<div>" + esc(d) + "</div>"; }).join("");
    var id = "dd-" + q + "-" + index;
    return '<div class="theme"><div class="theme-head"><span class="theme-num">' + (index + 1) + ".</span>" +
      '<span class="theme-summary">' + esc(theme.summary) + "</span></div>" +
      (details ? '<div class="theme-details">' + details + "</div>" : "") +
      (theme.deepDive ? '<button type="button" class="deepdive-toggle" aria-expanded="false" aria-controls="' + id + '">' +
        '<span class="chevron" aria-hidden="true">▸</span> Deep dive</button>' +
        '<div class="deepdive-body" id="' + id + '" hidden>' + esc(theme.deepDive) + "</div>" : "") +
      "</div>";
  }

  function questionBody(q, n) {
    if (!q.responseCount) return '<p class="no-responses">No responses yet for this question.</p>';
    return (q.themes || []).map(function (t, i) { return themeHtml(t, i, n); }).join("") +
      '<div class="boxes">' + bulletBox("good", "Areas of Consensus", q.consensus || []) +
      bulletBox("warn", "Needs More Information", q.needsMoreInfo || []) + "</div>";
  }

  function summaryBody(summary) {
    var head = "<tr>" + summary.columns.map(function (c) { return '<th scope="col">' + esc(c.text) + "</th>"; }).join("") + "</tr>";
    var rows = summary.rows.map(function (row) {
      return "<tr>" + summary.columns.map(function (c) { return "<td>" + esc((row.answers && row.answers[c.id]) || "") + "</td>"; }).join("") + "</tr>";
    }).join("");
    return '<div class="summary-wrap"><table class="summary-table"><thead>' + head + "</thead><tbody>" + rows + "</tbody></table></div>";
  }

  function render(container, data) {
    var questions = data.questions || [];
    var summary = data.summary && data.summary.columns && data.summary.columns.length && (data.summary.rows || []).length ? data.summary : null;
    var tabs = questions.map(function (q, i) {
      return { key: "q" + (i + 1), label: "Q" + (i + 1), title: q.text,
               eyebrow: "Question " + (i + 1) + " of " + questions.length, heading: q.text,
               meta: plural(q.responseCount || 0, "response", "responses"), body: questionBody(q, i + 1) };
    });
    if (summary) {
      tabs.push({ key: "respondents", label: "Respondents", title: "Each respondent's answers to the questions listed as plain answers",
                  eyebrow: "Respondents", heading: "Each respondent's answers", meta: plural(summary.rows.length, "respondent", "respondents"),
                  body: summaryBody(summary) });
    }
    if (!tabs.length) { container.innerHTML = '<div class="notice">There are no results to show yet.</div>'; return; }

    container.innerHTML = '<div class="qtabs" role="tablist" aria-label="Questions">' + tabs.map(function (t) {
      return '<button type="button" class="qtab" role="tab" id="tab-' + t.key + '" data-key="' + t.key + '" aria-controls="panel-' + t.key +
        '" aria-selected="false" tabindex="-1" title="' + esc(t.title) + '">' + esc(t.label) + "</button>";
    }).join("") + "</div>" + tabs.map(function (t, i) {
      var prev = tabs[i - 1], next = tabs[i + 1];
      return '<section class="qpanel" role="tabpanel" id="panel-' + t.key + '" aria-labelledby="tab-' + t.key + '" tabindex="-1" hidden>' +
        '<div class="qhead"><div class="eyebrow">' + esc(t.eyebrow) + "</div><h2>" + esc(t.heading) + '</h2><div class="qmeta">' + esc(t.meta) + "</div></div>" +
        t.body +
        '<div class="pager">' + (prev ? '<button type="button" data-go="' + prev.key + '">&larr; ' + esc(prev.label) + "</button>" : "") +
        '<span class="spacer"></span>' + (next ? '<button type="button" data-go="' + next.key + '">' + esc(next.label) + " &rarr;</button>" : "") + "</div>" +
        "</section>";
    }).join("");

    var bar = container.querySelector(".qtabs");
    var buttons = Array.prototype.slice.call(bar.querySelectorAll(".qtab"));

    function show(key, opts) {
      opts = opts || {};
      var found = tabs.some(function (t) { return t.key === key; });
      if (!found) key = tabs[0].key;
      buttons.forEach(function (b) {
        var on = b.getAttribute("data-key") === key;
        b.setAttribute("aria-selected", on ? "true" : "false");
        b.tabIndex = on ? 0 : -1;
        if (on) b.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
      tabs.forEach(function (t) { container.querySelector("#panel-" + t.key).hidden = t.key !== key; });
      if (opts.focusTab) container.querySelector("#tab-" + key).focus();
      // A tab picked further down the page starts the new question just under the tabs.
      if (opts.toTop) {
        var top = container.getBoundingClientRect().top + window.scrollY;
        if (window.scrollY > top) window.scrollTo(0, top);
      }
      if (opts.remember && location.hash !== "#" + key) history.replaceState(null, "", "#" + key);
    }

    bar.addEventListener("click", function (e) {
      var b = e.target.closest(".qtab");
      if (b) show(b.getAttribute("data-key"), { remember: true, toTop: true });
    });
    bar.addEventListener("keydown", function (e) {
      var at = buttons.indexOf(document.activeElement);
      if (at < 0) return;
      var to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: buttons.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      to = (to + buttons.length) % buttons.length;
      show(buttons[to].getAttribute("data-key"), { remember: true, focusTab: true });
    });
    container.addEventListener("click", function (e) {
      var go = e.target.closest("[data-go]");
      if (go) { show(go.getAttribute("data-go"), { remember: true, toTop: true, focusTab: true }); return; }
      var dd = e.target.closest(".deepdive-toggle");
      if (dd) {
        var open = dd.getAttribute("aria-expanded") === "true";
        dd.setAttribute("aria-expanded", open ? "false" : "true");
        document.getElementById(dd.getAttribute("aria-controls")).hidden = open;
      }
    });
    window.addEventListener("hashchange", function () { show(location.hash.slice(1)); });
    show(location.hash.slice(1));
  }

  function analyzedLine(generatedAt) {
    return generatedAt ? "Analyzed " + new Date(generatedAt).toLocaleString("en-US",
      { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  }

  window.ConsensusResults = { render: render, analyzedLine: analyzedLine, esc: esc };
})();
