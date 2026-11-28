(function () {
  "use strict";
  var D = window.CONCEPTS;
  var C = D.concepts;
  var BY_ID = {};
  C.forEach(function (c, i) { c.n = i + 1; BY_ID[c.id] = c; });
  var KEY = "concepts.known.v1";
  var view = document.getElementById("view");

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  var known = load();

  function chLink(ref) {
    if (!ref) return "";
    var p = ref.split(":"), g = D.guides[p[0]];
    if (!g) return "";
    return '<a href="../' + g.path + "#ch" + p[1] + '">' + esc(g.name) + " ch " + Number(p[1]) + " →</a>";
  }
  function area(a) { return '<span class="area">' + esc(D.areas[a].name) + "</span>"; }
  function byChip(id, self) {
    var c = BY_ID[id];
    if (!c) return "";
    return '<a class="by' + (id === self ? " self" : "") + '" href="#c/' + id + '">' +
      (id === self ? "same move again: " : "fixed with ") + esc(c.name) + "</a>";
  }

  function renderKnown() {
    var n = C.filter(function (c) { return known[c.id]; }).length;
    document.getElementById("known").innerHTML =
      "<strong>" + n + "</strong> of " + C.length + " concepts you can explain" +
      '<div class="bar"><span style="width:' + (n / C.length * 100) + '%"></span></div>';
  }

  /* ---------- concept page ---------- */
  function concept(id) {
    var c = BY_ID[id] || C[0];
    var list = C.map(function (x) {
      return '<a href="#c/' + x.id + '"' + (x.id === c.id ? ' class="on" aria-current="page"' : "") + '>' +
        '<span class="n">' + x.n + "</span>" + esc(x.name) + (known[x.id] ? '<span class="tick">✓</span>' : "") + "</a>";
    }).join("");

    var rows = c.instances.map(function (it) {
      return '<div class="row">' +
        '<div class="who">' + area(it.area) + "<b>" + esc(it.name) + "</b>" + chLink(it.link) + "</div>" +
        "<div><p><span class=\"k\">Problem</span>" + esc(it.problem) + "</p>" +
        "<p><span class=\"k\">How the idea applies</span>" + esc(it.move) + "</p></div>" +
        "<div><p><span class=\"k\">New cost it created</span>" + esc(it.cost) + "</p>" +
        "<p class=\"fix\"><span class=\"k\">Novel fix</span>" + esc(it.fix) + "</p>" + byChip(it.by, c.id) + "</div>" +
        "</div>";
    }).join("");

    var a = c.instances[c.compare.a], b = c.instances[c.compare.b];
    function side(it) {
      return '<div class="panel">' + area(it.area) + "<b>" + esc(it.name) + "</b>" +
        "<p><span class=\"lbl\">How</span>" + esc(it.move) + "</p>" +
        "<p><span class=\"lbl\">Fix for its cost</span>" + esc(it.fix) + "</p></div>";
    }

    /* builds on: which ideas fix this one's costs; which costs this idea fixes elsewhere */
    var from = {}, into = {};
    c.instances.forEach(function (it) { if (it.by !== c.id) from[it.by] = (from[it.by] || 0) + 1; });
    C.forEach(function (x) {
      if (x.id === c.id) return;
      x.instances.forEach(function (it) { if (it.by === c.id) (into[x.id] = into[x.id] || []).push(it.name); });
    });
    function chips(map, title) {
      var ks = Object.keys(map).sort(function (p, q) {
        var a1 = map[p].length || map[p], b1 = map[q].length || map[q];
        return b1 - a1;
      });
      if (!ks.length) return '<span class="muted">None yet.</span>';
      return '<div class="chips">' + ks.map(function (k) {
        var v = map[k], ct = Array.isArray(v) ? v.length : v;
        var tip = Array.isArray(v) ? ' title="' + esc(v.join(", ")) + '"' : "";
        return '<a class="chip" href="#c/' + k + '"' + tip + ">" + esc(BY_ID[k].name) + ' <span class="ct">' + ct + "</span></a>";
      }).join("") + "</div>";
    }
    var designs = D.designs.filter(function (d) { return d.moves.some(function (m) { return m[0] === c.id; }); });

    var i = C.indexOf(c), prev = C[i - 1], next = C[i + 1];

    view.innerHTML =
      '<div class="layout"><nav class="list" aria-label="Concepts">' + list + "</nav><article>" +
      '<div class="chead"><div><h2>' + esc(c.name) + '</h2><p class="tagline">' + esc(c.tag) + "</p></div>" +
      '<button type="button" class="mark' + (known[c.id] ? " on" : "") + '" id="mark" aria-pressed="' + !!known[c.id] + '">' +
      (known[c.id] ? "✓ I can explain this" : "Mark as understood") + "</button></div>" +

      '<div class="idea">' +
        '<div class="panel abstract"><span class="lbl">The abstract idea</span><p class="big">' + esc(c.idea) + "</p>" +
        '<span class="lbl">Why it works</span><p>' + esc(c.why) + "</p></div>" +
        '<div class="panel"><span class="lbl">What it always costs</span><p>' + esc(c.cost) + "</p>" +
        '<span class="lbl">Reach for it when</span><ul class="signals">' +
        c.signals.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul></div>" +
      "</div>" +

      "<h3>Across computer science: " + c.instances.length + " instances</h3>" +
      '<div class="rowhead"><span>Where</span><span>Problem → the move</span><span>Its cost → the novel fix</span></div>' +
      '<div class="rows">' + rows + "</div>" +

      "<h3>Side by side</h3>" +
      '<div class="vs">' + side(a) + side(b) + "</div>" +
      '<div class="verdict">' +
        '<div class="panel"><span class="lbl">What\'s the same</span><p>' + esc(c.compare.same) + "</p></div>" +
        '<div class="panel"><span class="lbl">What\'s different</span><p>' + esc(c.compare.diff) + "</p></div>" +
        '<div class="panel lesson"><span class="lbl">The general lesson</span><p>' + esc(c.compare.lesson) + "</p></div>" +
      "</div>" +

      "<h3>How it connects</h3>" +
      '<div class="links">' +
        '<div class="panel"><span class="lbl">Its costs get fixed with</span>' + chips(from) + "</div>" +
        '<div class="panel"><span class="lbl">It is the fix inside</span>' + chips(into) + "</div>" +
        '<div class="panel"><span class="lbl">Used in these designs</span>' + (designs.length ? '<div class="chips">' +
          designs.map(function (d) { return '<a class="chip" href="#designs">' + esc(d.name) + "</a>"; }).join("") + "</div>" :
          '<span class="muted">None yet.</span>') + "</div>" +
      "</div>" +

      '<div class="pager">' +
        (prev ? '<a href="#c/' + prev.id + '">← ' + esc(prev.name) + "</a>" : "<span></span>") +
        (next ? '<a href="#c/' + next.id + '">' + esc(next.name) + " →</a>" : "<span></span>") +
      "</div></article></div>";

    document.getElementById("mark").addEventListener("click", function () {
      if (known[c.id]) delete known[c.id]; else known[c.id] = true;
      save(known); renderKnown(); concept(c.id);
    });
  }

  /* ---------- matrix ---------- */
  function matrix() {
    var areas = Object.keys(D.areas);
    var head = "<tr><th>Concept</th>" + areas.map(function (a) { return "<th>" + esc(D.areas[a].name) + "</th>"; }).join("") + "</tr>";
    var body = C.map(function (c) {
      return '<tr><th><a href="#c/' + c.id + '">' + esc(c.name) + "</a></th>" + areas.map(function (a) {
        var its = c.instances.filter(function (it) { return it.area === a; });
        if (!its.length) return '<td class="empty"></td>';
        return "<td>" + its.map(function (it) { return '<a href="#c/' + c.id + '">' + esc(it.name) + "</a>"; }).join("") + "</td>";
      }).join("") + "</tr>";
    }).join("");

    var ids = C.map(function (c) { return c.id; });
    var heatHead = "<tr><th>Cost of ↓ / fixed with →</th>" + C.map(function (c) { return '<th title="' + esc(c.name) + '">' + c.n + "</th>"; }).join("") + "</tr>";
    var heat = C.map(function (c) {
      var counts = {};
      c.instances.forEach(function (it) { counts[it.by] = (counts[it.by] || 0) + 1; });
      return '<tr><th><a href="#c/' + c.id + '">' + c.n + ". " + esc(c.name) + "</a></th>" + ids.map(function (k) {
        var v = counts[k] || 0;
        var mix = v ? Math.min(60, 18 * v) : 0;
        return "<td" + (v ? ' style="background:color-mix(in srgb, var(--c) ' + mix + '%, transparent)"' : ' class="z"') +
          ' title="' + esc(c.name) + " fixed with " + esc(BY_ID[k].name) + '">' + v + "</td>";
      }).join("") + "</tr>";
    }).join("");

    view.innerHTML =
      '<p class="note">Each row is one move, each column one area of CS. A full row means the idea really is general: the same trick, rediscovered in every field.</p>' +
      '<div class="scroll"><table>' + "<thead>" + head + "</thead><tbody>" + body + "</tbody></table></div>" +
      "<h3>Which idea fixes which</h3>" +
      '<p class="note">Every move creates a cost, and the fix is usually another move. Row = the move whose cost hurt; column = the move that fixed it. The big columns are the ideas everything else leans on.</p>' +
      '<div class="scroll"><table class="heat"><thead>' + heatHead + "</thead><tbody>" + heat + "</tbody></table></div>";
  }

  /* ---------- designs ---------- */
  function designs() {
    view.innerHTML =
      '<p class="note">Real systems are a handful of these moves stacked. Seeing a design as its moves is how you explain it quickly, and how you invent a new one.</p>' +
      '<div class="designs">' + D.designs.map(function (d) {
        return '<div class="panel design">' + area(d.area) + "<h4>" + esc(d.name) + '</h4><p class="what">' + esc(d.what) + "</p><ul>" +
          d.moves.map(function (m) {
            return '<li><a href="#c/' + m[0] + '">' + esc(BY_ID[m[0]].name) + "</a><span>" + esc(m[1]) + "</span></li>";
          }).join("") + "</ul>" + (d.link ? '<div class="foot">' + chLink(d.link) + "</div>" : "") + "</div>";
      }).join("") + "</div>";
  }

  /* ---------- drill ---------- */
  var drill = { mode: "signal", right: 0, total: 0, q: null };
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function newQ() {
    var c = pick(C), q = { answer: c.id };
    if (drill.mode === "signal") {
      q.ctx = "Which move does this situation call for?";
      q.text = pick(c.signals);
      q.explain = c.tag + ". " + c.idea;
    } else if (drill.mode === "instance") {
      var it = pick(c.instances);
      q.ctx = D.areas[it.area].name + " · " + it.name;
      q.text = it.problem + " " + it.move;
      q.explain = it.name + " is " + c.name.toLowerCase() + ": " + c.tag.toLowerCase() + ".";
    } else {
      var all = [];
      C.forEach(function (x) { x.instances.forEach(function (i2) { if (i2.by !== x.id) all.push([x, i2]); }); });
      var p = pick(all);
      q.answer = p[1].by;
      q.ctx = D.areas[p[1].area].name + " · " + p[1].name + " (" + p[0].name + ")";
      q.text = "Cost: " + p[1].cost + " Which move fixes it?";
      q.explain = p[1].fix;
    }
    var others = shuffle(C.filter(function (x) { return x.id !== q.answer; })).slice(0, 3).map(function (x) { return x.id; });
    q.opts = shuffle(others.concat([q.answer]));
    drill.q = q;
  }
  function drillView() {
    if (!drill.q) newQ();
    var q = drill.q;
    var modes = [["signal", "Signal → move"], ["instance", "Instance → move"], ["fix", "Cost → fixing move"]];
    view.innerHTML = '<div class="drill">' +
      '<div class="modes">' + modes.map(function (m) {
        return '<button type="button" data-mode="' + m[0] + '"' + (drill.mode === m[0] ? ' class="on"' : "") + ">" + m[1] + "</button>";
      }).join("") + '<span class="score">' + drill.right + " / " + drill.total + "</span></div>" +
      '<div class="panel q"><span class="ctx">' + esc(q.ctx) + "</span>" + esc(q.text) + "</div>" +
      '<div class="opts">' + q.opts.map(function (id) {
        var cls = q.chosen ? (id === q.answer ? "right" : id === q.chosen ? "wrong" : "") : "";
        return '<button type="button" data-id="' + id + '"' + (cls ? ' class="' + cls + '"' : "") + (q.chosen ? " disabled" : "") + ">" +
          esc(BY_ID[id].name) + "</button>";
      }).join("") + "</div>" +
      (q.chosen ? '<div class="after"><div class="panel"><p>' + esc(q.explain) + '</p><p><a href="#c/' + q.answer + '">Open ' +
        esc(BY_ID[q.answer].name) + ' →</a></p></div><p><button type="button" class="next" id="next">Next question</button></p></div>' : "") +
      "</div>";

    view.querySelectorAll("[data-mode]").forEach(function (b) {
      b.addEventListener("click", function () { drill.mode = b.getAttribute("data-mode"); newQ(); drillView(); });
    });
    view.querySelectorAll("[data-id]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (q.chosen) return;
        q.chosen = b.getAttribute("data-id");
        drill.total++; if (q.chosen === q.answer) drill.right++;
        drillView();
      });
    });
    var nx = document.getElementById("next");
    if (nx) { nx.addEventListener("click", function () { newQ(); drillView(); }); nx.focus(); }
  }

  /* ---------- routing ---------- */
  function route() {
    var h = location.hash.replace(/^#/, "");
    var name = h.split("/")[0] || "c";
    if (!/^(c|matrix|designs|drill)$/.test(name)) name = "c";
    document.querySelectorAll("#views a").forEach(function (a) {
      a.classList.toggle("on", a.getAttribute("data-view") === name);
    });
    if (name === "c") {
      var id = h.split("/")[1] || (function () { try { return localStorage.getItem("concepts.last"); } catch (e) { return null; } })() || C[0].id;
      if (!BY_ID[id]) id = C[0].id;
      try { localStorage.setItem("concepts.last", id); } catch (e) {}
      document.querySelector('#views a[data-view="c"]').setAttribute("href", "#c/" + id);
      concept(id);
    } else if (name === "matrix") matrix();
    else if (name === "designs") designs();
    else drillView();
    if (h) window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  renderKnown();
  route();
})();
