/* 《红线之上》终极深度扩展 · 第八阶段：旧事回溯 / 人生档案 / 人性画像 UI（UD history UI）
   对应指令第十二部分（12.1–12.5）与第十三部分文本要求：
   · 旧事回溯独立屏（G.screen="oldcase"）：卷宗目录 → 卷宗详情 → 九项行动按钮 → 结局与办理记录；
     只展示玩家已经知道或通过真实行动查到的内容，绝不把 ev.unknown / 隐藏动机直接摆给玩家；
   · 干部档案概览内的「旧事与人性」区块（不改动三签结构）：人生档案、人性画像、旧事与旧账；
   · 人物档案卡内的「旧事与旧账」区块（不改动五签结构）：NPC 对玩家的历史评价、合作意愿、旧事回忆；
   · 人生档案 lifeArchive() 全部由真实经历推导（履历、提携记录、良知账、项目、讣告、旧案），
     没有发生过的经历不会出现，也不预设玩家一定会经历什么。 */
(function () {
  "use strict";
  var U = window.HX && window.HX.ud;
  if (!U || !U.history) return;
  var H = U.history;

  function esc(s) { return (s == null ? "" : String(s)).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function fin(v, d) { v = +v; return isFinite(v) ? v : d; }
  function absY() { try { return (typeof absYear === "function") ? absYear() : U.absY(); } catch (e) { return U.absY(); } }
  function ayOf(y) { try { return (typeof absYearOf === "function") ? absYearOf(y) : y; } catch (e) { return y; } }
  function toastSafe(s) { try { if (typeof window.toast === "function") window.toast(String(s || "").slice(0, 90)); } catch (e) { } }

  var ui = { sel: null, filter: "all", msg: "", msgKind: "ok" };
  var FILTERS = [["all", "全部旧事"], ["unopened", "尚未调阅"], ["reviewed", "已有结论"], ["opened", "已调阅未结"], ["dropped", "已放下"]];

  function ensureCss() {
    if (document.getElementById("hx-ocx-css")) return;
    try {
      var st = document.createElement("style");
      st.id = "hx-ocx-css";
      st.textContent = ""
        + ".ocx-wrap{display:flex;flex-direction:column;gap:14px}"
        + ".ocx-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}"
        + ".ocx-stat{border:1px solid var(--line);border-radius:8px;background:var(--paper);padding:9px 11px}"
        + ".ocx-stat span{display:block;font-size:11px;color:var(--ink-3)}"
        + ".ocx-stat b{display:block;font-size:19px;line-height:1.35;color:var(--navy);font-weight:600}"
        + ".ocx-stat em{font-style:normal;font-size:11px;color:var(--ink-3)}"
        + ".ocx-filters{display:flex;flex-wrap:wrap;gap:8px}"
        + ".ocx-chip{border:1px solid var(--line);background:var(--paper);color:var(--ink-2);border-radius:14px;padding:3px 11px;font-size:12px;cursor:pointer}"
        + ".ocx-chip.on{background:var(--navy);border-color:var(--navy);color:#fff}"
        + ".ocx-layout{display:grid;grid-template-columns:minmax(0,310px) minmax(0,1fr);gap:14px;align-items:start}"
        + "@media (max-width:900px){.ocx-layout{grid-template-columns:minmax(0,1fr)}.ocx-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}"
        + ".ocx-list{display:flex;flex-direction:column;gap:8px}"
        + ".ocx-row{border:1px solid var(--line);border-left:3px solid var(--line-2);border-radius:6px;background:var(--paper);padding:9px 11px;cursor:pointer;text-align:left;width:100%;display:block}"
        + ".ocx-row:hover{border-left-color:var(--navy)}"
        + ".ocx-row.on{border-left-color:var(--seal);background:var(--paper-2)}"
        + ".ocx-row-t{font-size:13.5px;font-weight:600;color:var(--ink);line-height:1.4}"
        + ".ocx-row-m{font-size:11.5px;color:var(--ink-3);margin-top:3px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}"
        + ".ocx-row-c{font-size:12px;color:var(--ink-2);margin-top:4px;line-height:1.5}"
        + ".ocx-tag{display:inline-block;font-size:10.5px;line-height:1.5;padding:0 6px;border-radius:3px;border:1px solid var(--line);color:var(--ink-2);background:var(--paper-2);white-space:nowrap}"
        + ".ocx-tag.ok{color:#1F5B3A;border-color:#9CC7AC;background:#EDF6F0}"
        + ".ocx-tag.warn{color:#7A5212;border-color:#D8BE86;background:#FBF4E3}"
        + ".ocx-tag.bad{color:#8A2C24;border-color:#DBA9A4;background:#FBEDEB}"
        + ".ocx-main{min-width:0}"
        + ".ocx-card{border:1px solid var(--line);border-radius:8px;background:var(--paper);padding:13px 15px}"
        + ".ocx-h{display:flex;flex-wrap:wrap;gap:8px;align-items:baseline;justify-content:space-between}"
        + ".ocx-h h3{margin:0;font-size:18px;font-weight:600;color:var(--ink);letter-spacing:.5px}"
        + ".ocx-h-m{font-size:12px;color:var(--ink-3)}"
        + ".ocx-lead{font-size:12.5px;color:var(--ink-2);line-height:1.7;margin:7px 0 0}"
        + ".ocx-note{font-size:11.5px;color:var(--ink-3);line-height:1.65;margin-top:6px}"
        + ".ocx-sec{margin-top:14px;padding-top:11px;border-top:1px dashed var(--line)}"
        + ".ocx-sec-t{font-size:12.5px;font-weight:600;color:var(--navy);margin-bottom:7px;display:flex;flex-wrap:wrap;gap:7px;align-items:baseline}"
        + ".ocx-sec-t span{font-weight:400;font-size:11px;color:var(--ink-3)}"
        + ".ocx-kv{display:flex;flex-direction:column;gap:6px}"
        + ".ocx-kv-i{font-size:12.5px;color:var(--ink-2);line-height:1.65;padding-left:11px;border-left:2px solid var(--line-2)}"
        + ".ocx-kv-i em{font-style:normal;color:var(--ink-3);font-size:11px;margin-right:6px}"
        + ".ocx-people{display:flex;flex-direction:column;gap:7px}"
        + ".ocx-person{border:1px solid var(--line);border-radius:6px;padding:8px 10px;background:var(--paper-2)}"
        + ".ocx-person-top{display:flex;flex-wrap:wrap;gap:7px;align-items:center}"
        + ".ocx-person-name{font-size:13px;font-weight:600;color:var(--ink)}"
        + ".ocx-person-sub{font-size:11.5px;color:var(--ink-3);line-height:1.55;margin-top:3px}"
        + ".ocx-person-view{font-size:12px;color:var(--ink-2);line-height:1.6;margin-top:4px}"
        + ".ocx-docs{display:flex;flex-direction:column;gap:7px}"
        + ".ocx-doc{border:1px solid var(--line);border-radius:6px;padding:8px 10px;background:var(--paper-2)}"
        + ".ocx-doc-top{display:flex;flex-wrap:wrap;gap:7px;align-items:center;justify-content:space-between}"
        + ".ocx-doc-text{font-size:12px;color:var(--ink-2);line-height:1.65;margin-top:5px;white-space:pre-wrap}"
        + ".ocx-acts{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}"
        + ".ocx-act{border:1px solid var(--line);border-radius:6px;background:var(--paper);padding:8px 10px;text-align:left;cursor:pointer;display:block;width:100%}"
        + ".ocx-act:hover{border-color:var(--navy)}"
        + ".ocx-act.dis{opacity:.62;cursor:not-allowed;background:var(--paper-2)}"
        + ".ocx-act-t{font-size:12.5px;font-weight:600;color:var(--ink);display:flex;justify-content:space-between;gap:6px;align-items:baseline}"
        + ".ocx-act-t em{font-style:normal;font-size:10.5px;color:var(--ink-3);font-weight:400}"
        + ".ocx-act-d{font-size:11.5px;color:var(--ink-2);line-height:1.55;margin-top:3px}"
        + ".ocx-act-w{font-size:11px;color:#8A2C24;line-height:1.5;margin-top:4px}"
        + ".ocx-banner{border-radius:6px;padding:8px 11px;font-size:12.5px;line-height:1.6;border:1px solid var(--line)}"
        + ".ocx-banner.ok{background:#EDF6F0;border-color:#9CC7AC;color:#1F4D34}"
        + ".ocx-banner.warn{background:#FBF4E3;border-color:#D8BE86;color:#6E4A10}"
        + ".ocx-empty{font-size:12.5px;color:var(--ink-3);line-height:1.8;padding:14px 4px}"
        + ".ocx-outcome{border:1px solid var(--line);border-left:3px solid var(--seal);border-radius:6px;padding:9px 11px;background:var(--paper-2)}"
        + ".ocx-outcome b{display:block;font-size:13.5px;color:var(--ink);margin-bottom:4px}"
        + ".ocx-outcome p{margin:0;font-size:12.5px;color:var(--ink-2);line-height:1.7}"
        + ".ocx-dos .ocx-dos-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}"
        + "@media (max-width:980px){.ocx-dos .ocx-dos-grid{grid-template-columns:minmax(0,1fr)}}"
        + ".ocx-sub{font-size:12px;font-weight:600;color:var(--navy);margin-bottom:7px;display:flex;flex-wrap:wrap;gap:6px;align-items:baseline}"
        + ".ocx-sub span{font-weight:400;font-size:11px;color:var(--ink-3)}"
        + ".ocx-arc{display:flex;flex-direction:column;gap:7px}"
        + ".ocx-arc-i{border-left:2px solid var(--line-2);padding:0 0 0 10px}"
        + ".ocx-arc-y{font-size:11px;color:var(--ink-3)}"
        + ".ocx-arc-t{font-size:12.5px;font-weight:600;color:var(--ink);line-height:1.45}"
        + ".ocx-arc-d{font-size:11.5px;color:var(--ink-2);line-height:1.6;margin-top:2px}"
        + ".ocx-dims{display:flex;flex-direction:column;gap:5px}"
        + ".ocx-dim{display:grid;grid-template-columns:44px minmax(0,1fr) 28px;gap:7px;align-items:center;font-size:11.5px;color:var(--ink-2)}"
        + ".ocx-dim-bar{height:6px;border-radius:3px;background:var(--paper-2);overflow:hidden;border:1px solid var(--line)}"
        + ".ocx-dim-bar i{display:block;height:100%;background:var(--navy)}"
        + ".ocx-dim.neg .ocx-dim-bar i{background:var(--seal)}"
        + ".ocx-dos-lines{font-size:11.5px;color:var(--ink-2);line-height:1.65;margin-top:7px}"
        + ".ocx-debt{font-size:12px;color:var(--ink-2);line-height:1.65;border-left:2px solid var(--line-2);padding-left:9px;margin-top:6px}"
        + ".ocx-pb .ocx-pb-line{display:flex;flex-wrap:wrap;gap:8px;align-items:center}"
        + ".ocx-pb-coop{font-size:11.5px;color:var(--ink-3)}"
        + ".ocx-pb-text{font-size:12.5px;color:var(--ink-2);line-height:1.7;margin-top:6px}"
        + ".ocx-pb-sub{font-size:12px;color:var(--ink-2);line-height:1.65;margin-top:5px}"
        + ".ocx-pb-mems{margin:6px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px}"
        + ".ocx-pb-mems li{font-size:12px;color:var(--ink-2);line-height:1.6}"
        + ".ocx-pb-mems em{font-style:normal;color:var(--ink-3);font-size:11px;margin-right:6px}"
        + ".ocx-pb-mems span{color:var(--navy);margin-right:5px}"
        + "@keyframes ocxIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}"
        + ".ocx-wrap{animation:ocxIn .26s ease}"
        + ".ocx-row,.ocx-act,.ocx-chip{transition:border-color .15s,background-color .15s,color .15s}"
        + "@media (prefers-reduced-motion:reduce){.ocx-wrap{animation:none}.ocx-row,.ocx-act,.ocx-chip{transition:none}}";
      document.head.appendChild(st);
    } catch (e) { }
  }

  // ---------------- 人生档案：全部从真实经历推导 ----------------
  function lifeArchive() {
    var S = U.ensure(), G = window.G, out = [], seen = {};
    if (!S) return { ok: false, entries: [], count: 0 };
    function add(key, title, detail, y, m, kind) {
      if (!key || seen[key]) return;
      seen[key] = 1;
      out.push({ key: key, title: String(title || key), detail: String(detail || ""), y: fin(y, absY()), m: Math.max(1, Math.min(12, fin(m, 1))), kind: kind || "life" });
    }
    var pf = S.pcFirsts || {};
    var hist = (G && Array.isArray(G.history)) ? G.history : [];
    var first = hist[0] || null;
    // 初入仕途
    if (pf.entered) add("entered", pf.entered.title || "初入仕途", pf.entered.detail || "", pf.entered.y, pf.entered.m, "career");
    else if (first) add("entered", "初入仕途", ayOf(first.year) + "年，你以「" + (first.title || "干部") + "」的身份开始了仕途生涯。", ayOf(first.year), first.m || 1, "career");
    // 提携与师徒
    if (pf.firstGrace) add("firstGrace", pf.firstGrace.title, pf.firstGrace.detail, pf.firstGrace.y, pf.firstGrace.m, "grace");
    Object.keys(pf).sort().forEach(function (k) {
      if (k.indexOf("grace_") === 0) { var g = pf[k]; add(k, g.title, g.detail, g.y, g.m, "grace"); }
    });
    // 第一次公开站台 / 第一次回看风波
    if (pf.firstPublicStand) add("firstPublicStand", pf.firstPublicStand.title, pf.firstPublicStand.detail, pf.firstPublicStand.y, pf.firstPublicStand.m, "choice");
    if (pf.firstHistoryReview) add("firstHistoryReview", pf.firstHistoryReview.title, pf.firstHistoryReview.detail, pf.firstHistoryReview.y, pf.firstHistoryReview.m, "memory");
    // 第一次升职（履历中第一次出现比起点更高的职级）
    if (first && hist.length > 1) {
      var r0 = fin(first.rank, 0);
      for (var i = 1; i < hist.length; i++) {
        if (fin(hist[i].rank, 0) > r0) {
          var h = hist[i];
          add("firstPromotion", "第一次升职", "从「" + (first.title || "原职") + "」到「" + (h.title || "新职") + "」——" + ayOf(h.year) + "年" + (h.m || 1) + "月，你第一次真正站上更高的位置。", ayOf(h.year), h.m || 1, "career");
          break;
        }
      }
    }
    // 第一次独立担起一件实事（最早接手的那条工程）
    if (G && Array.isArray(G.projects) && G.projects.length) {
      var pj = G.projects.slice().sort(function (a, b) { return (fin(a.startYear, 0) * 12 + fin(a.startMonth, 1)) - (fin(b.startYear, 0) * 12 + fin(b.startMonth, 1)); })[0];
      if (pj) add("firstResponsibility", "第一次独立担起一件实事", "「" + (pj.name || "一项工程") + "」压到了你名下（" + (pj.source || "上级下达") + "）。签了字，往后是好是坏都得算在你头上。", ayOf(fin(pj.startYear, 1)), fin(pj.startMonth, 1), "work");
    }
    // 第一次艰难选择（良知账里最早一笔有分量的选择）
    var cons = (S.conscience && Array.isArray(S.conscience.acts)) ? S.conscience.acts : [];
    if (cons.length) {
      var earliest = null;
      for (var j = cons.length - 1; j >= 0; j--) {
        var a = cons[j];
        if (!a) continue;
        var info = H.KIND_INFO && H.KIND_INFO[a.kind];
        if (a.kind === "acceptGrace" || a.kind === "reopenOldCase" || a.kind === "dropOldCase" || a.kind === "seekRehab") continue;
        if (info && info.w === 0) continue;
        earliest = a; break;
      }
      if (earliest) {
        add("firstHardChoice", "第一次艰难选择", earliest.y + "年" + earliest.m + "月，" + (earliest.text || ("你选择了「" + H.kindLabel(earliest.kind) + "」")) , earliest.y, earliest.m, "choice");
      }
    }
    // 第一次真正感到政治压力（卷入过的危机/调查/约谈类事件，或确有人递了举报材料）
    try {
      var evs = [];
      U.evList(function (ev) {
        if (!ev) return false;
        var pc = U.PC_ID();
        var rel = ev.playerRelated || (ev.people || []).indexOf(pc) >= 0 || !!(ev.flags && ev.flags.pcInvolved);
        if (!rel) return false;
        var txt = String(ev.title || "") + " " + String(ev.cause || "");
        return !!(ev.crisis || ev.kind === "crisis" || /调查|举报|约谈|问责|警告|处分|压力|风头|盯上/.test(txt));
      }).forEach(function (ev) {
        var ym = fin(ev.at && ev.at.ym, (fin(ev.at && ev.at.y, 1) - 1) * 12 + fin(ev.at && ev.at.m, 1));
        evs.push({ ev: ev, ym: ym, y: ev.at ? ev.at.y : absY(), m: ev.at ? ev.at.m : 1 });
      });
      evs.sort(function (a, b) { return a.ym - b.ym; });
      if (evs.length) add("firstPressure", "第一次真正感到压力", "「" + (evs[0].ev.title || "一桩风波") + "」压到头上时，你才明白有些事不是把手里活干好就能躲过去的。", evs[0].y, evs[0].m, "pressure");
      else if (G && G.expose && fin(G.expose.reports, 0) > 0) add("firstPressure", "第一次有人把材料递了上去", "举报热值一度到了 " + Math.round(fin(G.expose.heat, 0)) + "，累计 " + Math.round(fin(G.expose.reports, 0)) + " 次——从此说话做事都多了一层顾忌。", absY(), (G.month || 1), "pressure");
    } catch (eP) { }
    // 第一次失去重要的人（讣告里最早一位关系亲近或公开的人物）
    try {
      var L = S.life && S.life.deaths ? S.life.deaths : null;
      if (L) {
        var arr = [];
        Object.keys(L).forEach(function (id) {
          var d = L[id]; if (!d) return;
          if (d.group === "close" || d.wasClose || d.group === "public") arr.push(d);
        });
        arr.sort(function (a, b) { return fin(a.deathYm, 0) - fin(b.deathYm, 0); });
        if (arr.length) {
          var d0 = arr[0];
          add("firstLoss", "第一次失去重要的人", "「" + (d0.name || "一位故人") + "」走了，" + (d0.cause || "走得很突然") + "。消息传到手里那天，办公室的灯好像比平时暗一些。", fin(d0.deadY, absY()), fin(d0.deadM, 1), "loss");
        }
      }
    } catch (eL) { }
    // 第一次重查旧事 / 第一次为旧事申请纠正
    try {
      var cases = H.listCases ? H.listCases({ limit: 120 }).cases || [] : [];
      for (var c = 0; c < cases.length; c++) {
        var cs = cases[c];
        if (cs.reviewed && !seen["firstOldOutcome"]) add("firstOldOutcome", "第一次给一桩旧事下了结论", "「" + cs.title + "」：" + (cs.outcomeLabel || "有了结果") + "。", cs.y, cs.m, "memory");
        if (cs.dropped && !seen["firstDrop"]) add("firstDrop", "第一次把一桩旧事放下", "「" + cs.title + "」——不是忘了，只是不再揪着它过日子。", cs.y, cs.m, "memory");
      }
    } catch (eC) { }
    out.sort(function (a, b) { return (a.y * 12 + a.m) - (b.y * 12 + b.m); });
    // 记入 pcFirsts（有则留档，不重复写）
    try {
      ["firstPromotion", "firstResponsibility", "firstHardChoice", "firstPressure", "firstLoss", "firstOldOutcome", "firstDrop"].forEach(function (k) {
        var it = out.filter(function (x) { return x.key === k; })[0];
        if (it && typeof U.logPcFirst === "function") U.logPcFirst(k, it.title, it.detail);
      });
    } catch (eF) { }
    return { ok: true, entries: out, count: out.length };
  }
  H.lifeArchive = lifeArchive;

  // ---------------- 卷宗详情 ----------------
  function outcomeBlock(d) {
    var h = "";
    if (d.pendingReviews && d.pendingReviews.length) {
      h += '<div class="ocx-note">复查申请已递上去：' + d.pendingReviews.map(function (p) { return "预计 " + esc(p.dueLabel) + " 出结论"; }).join("；") + '。结论下来之前，急也没用。</div>';
    }
    if (d.outcome) {
      h += '<div class="ocx-outcome" data-ocx-outcome="' + esc(d.outcome.code) + '"><b>' + esc(d.outcome.label || "查证结论") + '</b><p>' + esc(d.outcome.text || "") + '</p></div>';
    } else if (!d.pendingReviews || !d.pendingReviews.length) {
      h += '<div class="ocx-note">这桩旧事还没有重新查过，也没有正式结论。</div>';
    }
    if (d.rehab) {
      h += '<div class="ocx-outcome" data-ocx-rehab="' + esc(d.rehab.code) + '" style="margin-top:8px"><b>纠正申请：' + esc(d.rehab.label || d.rehab.code) + '</b><p>' + esc(d.rehab.text || "") + '</p></div>';
    }
    if (d.dropped) h += '<div class="ocx-note">你已经把这桩旧事放下了。卷宗还在，只是不再往下翻了。</div>';
    return h;
  }

  function detailHtml(d) {
    if (!d || !d.ok) {
      return '<div class="ocx-card"><div class="ocx-empty">' + esc((d && d.why) || "这桩旧事暂时调不出卷宗。") + '</div></div>';
    }
    var actMap = {};
    (d.actions || []).forEach(function (a) { actMap[a.id] = a; });
    function actBtn(id, label, extra, cls) {
      var a = actMap[id];
      var ok = a && a.available;
      var why = a && !a.available ? (a.why || "现在做不了") : "";
      return '<button type="button" class="mini-btn ' + (cls || "") + '" ' + (ok ? 'onclick="HX.historyUi.act(\'' + esc(d.evId) + '\',\'' + esc(id) + '\'' + (extra ? ',\'' + esc(extra) + '\'' : '') + ')"' : 'disabled title="' + esc(why) + '"') + '>' + esc(label) + '</button>';
    }
    // 当年卷宗所载
    var known = (d.knownFacts && d.knownFacts.length) ? '<div class="ocx-kv">' + d.knownFacts.map(function (t) { return '<div class="ocx-kv-i">' + esc(t) + '</div>'; }).join("") + '</div>'
      : '<div class="ocx-note">卷宗里没有留下更多可查的记载。</div>';
    // 你当年所知
    var your = (d.yourKnown && d.yourKnown.length) ? '<div class="ocx-kv">' + d.yourKnown.map(function (k) {
      return '<div class="ocx-kv-i"><em>' + esc((k.y || "") + "年" + (k.m || "") + "月") + '</em>' + esc(k.text || "") + (k.src ? ' <span class="ocx-tag">' + esc(k.src) + '</span>' : '') + '</div>';
    }).join("") + '</div>' : '<div class="ocx-note">当年你只听到些风言风语，没留下确切的记载。</div>';
    // 相关人物现状
    var people = (d.people && d.people.length) ? '<div class="ocx-people">' + d.people.map(function (p) {
      var stCls = p.statusCode === "dead" ? "bad" : (p.statusCode === "unheard" || p.statusCode === "unknown" ? "warn" : (p.statusCode === "active" ? "ok" : ""));
      var v = null; try { v = H.npcViewOfPc(p.id); } catch (e) { v = null; }
      var visitOk = actMap.visitInsider && actMap.visitInsider.available && p.reachable;
      return '<div class="ocx-person" data-ocx-person="' + esc(p.id) + '" data-ocx-status="' + esc(p.statusCode) + '">'
        + '<div class="ocx-person-top"><span class="ocx-person-name">' + esc(p.name) + '</span>'
        + '<span class="ocx-tag ' + stCls + '">' + esc(p.statusText || "") + '</span>'
        + (p.roles && p.roles.length ? '<span class="ocx-tag">' + esc(p.roles.join(" / ")) + '</span>' : '')
        + (visitOk ? '<button type="button" class="mini-btn" onclick="HX.historyUi.act(\'' + esc(d.evId) + '\',\'visitInsider\',\'' + esc(p.id) + '\')">走访此人</button>' : '')
        + '<button type="button" class="mini-btn" onclick="if(typeof openPerson===\'function\')openPerson(\'' + esc(p.id) + '\')">人物档案</button>'
        + '</div>'
        + '<div class="ocx-person-sub">' + esc(p.title || "") + (p.age != null ? (" · " + p.age + " 岁") : "") + '</div>'
        + (v && v.ok ? '<div class="ocx-person-view">' + esc(v.label || "") + '（合作意愿 ' + v.cooperation + '）</div>' : '')
        + '</div>';
    }).join("") + '</div>' : '<div class="ocx-note">卷宗里没有记下其他相关的人。</div>';
    // 卷内材料
    var recheckOk = actMap.recheckEvidence && actMap.recheckEvidence.available;
    var docs = (d.evidence && d.evidence.length) ? '<div class="ocx-docs">' + d.evidence.map(function (doc) {
      var tags = "";
      if (doc.lost) tags += '<span class="ocx-tag bad">已散佚</span>';
      if (doc.preservingCopy) tags += '<span class="ocx-tag">抄本' + (doc.copiedAt ? " · " + esc(doc.copiedAt) : "") + '</span>';
      if (doc.tamperedKnown) tags += '<span class="ocx-tag bad">发现涂改拼接</span>';
      tags += '<span class="ocx-tag ' + (doc.verified === "verified" ? "ok" : doc.verified === "disproved" ? "bad" : "") + '">' + esc(doc.verifiedLabel || "尚未核验") + '</span>';
      var body;
      if (doc.canRead) body = '<div class="ocx-doc-text">' + esc(doc.text || "（材料字迹漫漶，只看得出大意）") + '</div>';
      else body = '<div class="ocx-note">' + esc(doc.lost ? "这份材料已经散佚，只剩卷宗里的目录。" : (doc.accessWhy || "以你现在的权限，还调不出这份材料的原文。")) + '</div>';
      return '<div class="ocx-doc" data-ocx-doc="' + esc(doc.id) + '">'
        + '<div class="ocx-doc-top"><span class="ocx-person-name">' + esc(doc.label || "未名材料") + '</span>'
        + '<span class="ocx-tag">' + esc(doc.formedAt || "年代不详") + (doc.custodyOrg ? " · " + esc(doc.custodyOrg) : "") + '</span>'
        + (recheckOk && !doc.lost ? '<button type="button" class="mini-btn" onclick="HX.historyUi.act(\'' + esc(d.evId) + '\',\'recheckEvidence\',\'' + esc(doc.id) + '\')">重新核验</button>' : '')
        + '</div>'
        + '<div class="ocx-doc-top" style="margin-top:5px">' + tags + '</div>'
        + body + '</div>';
    }).join("") + '</div>' : '<div class="ocx-note">卷宗里没有找到与这件事直接相关的材料。</div>';
    // 你当年的位置
    var role = d.yourRole || {};
    var roleHtml = '<div class="ocx-note">' + esc(role.note || "") + '</div>';
    if (role.roleLabels && role.roleLabels.length) roleHtml += '<div class="ocx-note">当年角色：' + esc(role.roleLabels.join("、")) + '</div>';
    if (role.playerActions && role.playerActions.length) roleHtml += '<div class="ocx-kv" style="margin-top:6px">' + role.playerActions.map(function (a) { return '<div class="ocx-kv-i"><em>' + esc((a.y || "") + "年" + (a.m || "") + "月") + '</em>' + esc(a.text || a.label || "") + '</div>'; }).join("") + '</div>';
    if (role.conscienceActs && role.conscienceActs.length) roleHtml += '<div class="ocx-kv" style="margin-top:6px">' + role.conscienceActs.map(function (a) { return '<div class="ocx-kv-i"><em>' + esc((a.y || "") + "年" + (a.m || "") + "月 · " + (a.label || "")) + '</em>' + esc(a.text || "") + '</div>'; }).join("") + '</div>';
    // 查证所得
    var findings = (d.findings && d.findings.length) ? '<div class="ocx-kv">' + d.findings.map(function (f) {
      return '<div class="ocx-kv-i" data-ocx-finding="' + esc(f.code) + '"><em>' + esc((f.y || "") + "年" + (f.m || "") + "月 · " + (f.label || "")) + '</em>' + esc(f.text || "") + '</div>';
    }).join("") + '</div>' : '<div class="ocx-note">还没有查到什么新的东西。</div>';
    // 可做的事
    var actsHtml = '<div class="ocx-acts">' + (d.actions || []).map(function (a) {
      var cost = [];
      if (a.cost && a.cost.energy) cost.push("精力 -" + a.cost.energy);
      if (a.risk) cost.push("风险 " + a.risk);
      var miss = (a.missingPerm && a.missingPerm.length) ? ('缺权限：' + a.missingPerm.join("、")) : "";
      return '<button type="button" class="ocx-act' + (a.available ? "" : " dis") + '" data-ocx-act="' + esc(a.id) + '" ' + (a.available ? 'onclick="HX.historyUi.act(\'' + esc(d.evId) + '\',\'' + esc(a.id) + '\')"' : 'disabled') + '>'
        + '<div class="ocx-act-t">' + esc(a.label) + '<em>' + esc(cost.join(" · ")) + '</em></div>'
        + '<div class="ocx-act-d">' + esc(a.desc || "") + '</div>'
        + (!a.available ? '<div class="ocx-act-w">' + esc(a.why || "现在做不了") + (miss ? "（" + esc(miss) + "）" : "") + '</div>' : '')
        + '</button>';
    }).join("") + '</div>'
      + '<div class="ocx-note">每做一步都要花精力、担风险，而且做完就不能当没做过。有些事以你现在的位子办不成，升了职能做的事会变多，但旧事本身未必因此改变。</div>';
    // 办理记录
    var hist = (d.history && d.history.length) ? '<div class="ocx-kv">' + d.history.map(function (a) {
      return '<div class="ocx-kv-i"><em>' + esc((a.y || "") + "年" + (a.m || "") + "月 · " + (a.label || "")) + '</em>' + esc(a.text || "") + '</div>';
    }).join("") + '</div>' : '<div class="ocx-note">这桩旧事你还没有动过。</div>';
    // 权限提示
    var pw = d.yourPowerNow || {};
    var permLine = pw.title ? ('你现在的位置：' + esc(pw.title) + '（' + (pw.active ? "在职" : "已不在位") + '）· 正式职权：信息 ' + fin(pw.formal && pw.formal.info, 0) + ' / 调查 ' + fin(pw.formal && pw.formal.investigate, 0) + ' / 决定 ' + fin(pw.formal && pw.formal.decide, 0) + ' / 人事 ' + fin(pw.formal && pw.formal.personnel, 0)) : "";
    return '<div class="ocx-card" data-ocx-dossier="' + esc(d.evId) + '">'
      + '<div class="ocx-h"><h3>' + esc(d.title || "未名旧事") + '</h3>'
      + '<span class="ocx-h-m">' + esc((d.at && d.at.y) || "") + '年' + esc((d.at && d.at.m) || "") + '月 · ' + (d.isOld ? ('距今约 ' + d.ageYears + ' 年') : '刚过去不久') + '</span></div>'
      + '<div class="ocx-lead">' + esc(d.cause || "") + '</div>'
      + '<div class="ocx-row-m" style="margin-top:7px"><span class="ocx-tag ' + (d.status === "resolved" ? "ok" : "warn") + '">' + esc(d.statusLabel || d.status || "") + '</span>'
      + (d.conclusion ? '<span class="ocx-tag">当年结论：' + esc(d.conclusion) + '</span>' : '')
      + (d.unknownCount ? '<span class="ocx-tag warn">尚有 ' + d.unknownCount + ' 项当年未能确认</span>' : '')
      + '</div>'
      + (permLine ? '<div class="ocx-note">' + permLine + '</div>' : '')
      + '<div class="ocx-sec"><div class="ocx-sec-t">当年卷宗所载 <span>只有卷面上写着的，不一定就是全部</span></div>' + known + '</div>'
      + '<div class="ocx-sec"><div class="ocx-sec-t">你当年所知 <span>你当时听到、看到的那一部分</span></div>' + your + '</div>'
      + '<div class="ocx-sec"><div class="ocx-sec-t">相关人物与近况 <span>未通确切消息的，卷宗上只能写近况不明</span></div>' + people + '</div>'
      + '<div class="ocx-sec"><div class="ocx-sec-t">卷内材料 <span>能不能读到原文，看你现在的权限</span></div>' + docs + '</div>'
      + '<div class="ocx-sec"><div class="ocx-sec-t">你当年的位置 <span>有些文件上，也有你的名字</span></div>' + roleHtml + '</div>'
      + '<div class="ocx-sec"><div class="ocx-sec-t">查证所得 <span>调档、走访、核验之后新知道的</span></div>' + findings + '</div>'
      + '<div class="ocx-sec"><div class="ocx-sec-t">可做的事 <span>每一步都有代价</span></div>' + actsHtml + '</div>'
      + '<div class="ocx-sec"><div class="ocx-sec-t">复查与结局 <span>查清也未必能平反</span></div>' + outcomeBlock(d) + '</div>'
      + '<div class="ocx-sec"><div class="ocx-sec-t">办理记录 <span>你为这桩旧事做过的每一步</span></div>' + hist + '</div>'
      + '</div>';
  }

  function filteredCases() {
    var list = H.listCases({ limit: 120 });
    var cases = list.cases || [];
    var f = ui.filter;
    var out = cases.filter(function (c) {
      if (f === "unopened") return !c.opened;
      if (f === "reviewed") return !!c.reviewed;
      if (f === "opened") return !!c.opened && !c.reviewed && !c.dropped;
      if (f === "dropped") return !!c.dropped;
      return true;
    });
    return { total: list.total, all: cases, cases: out };
  }

  function listHtml(L) {
    var rows = L.cases.length ? L.cases.map(function (c) {
      var tags = "";
      if (!c.opened) tags += '<span class="ocx-tag warn">未调阅</span>';
      if (c.reviewed) tags += '<span class="ocx-tag ok">' + esc(c.outcomeLabel || "已有结论") + '</span>';
      else if (c.opened) tags += '<span class="ocx-tag">已调阅</span>';
      if (c.dropped) tags += '<span class="ocx-tag">已放下</span>';
      if (c.isOld) tags += '<span class="ocx-tag">旧事</span>';
      return '<button type="button" class="ocx-row' + (ui.sel === c.evId ? " on" : "") + '" data-ocx-case="' + esc(c.evId) + '" onclick="HX.historyUi.openCase(\'' + esc(c.evId) + '\')">'
        + '<div class="ocx-row-t">' + esc(c.title || "未名旧事") + '</div>'
        + '<div class="ocx-row-m">' + esc(c.y + "年" + c.m + "月") + (c.isOld ? (' · 距今 ' + c.ageYears + ' 年') : "") + tags + '</div>'
        + (c.conclusion ? '<div class="ocx-row-c">当年：' + esc(c.conclusion) + '</div>' : '')
        + '</button>';
    }).join("") : '<div class="ocx-empty">' + (L.all.length ? "这个筛子底下暂时没有旧事。" : "还没有了结的旧事落在卷宗里。有些事，要等很多年才看得出它的分量。") + '</div>';
    return '<div class="ocx-card"><div class="ocx-sec-t" style="margin-bottom:9px">卷宗目录 <span>共 ' + L.total + ' 桩 · 当前 ' + L.cases.length + ' 桩</span></div><div class="ocx-list">' + rows + '</div></div>';
  }

  function emptyMain() {
    return '<div class="ocx-card"><div class="ocx-empty">左边挑一桩旧事翻开卷宗。<br>可以调档、走访、核验材料、申请复查——但别指望把过去一笔勾销。</div></div>';
  }

  function screenHtml() {
    ensureCss();
    if (!window.G || !window.G.juris) { try { return (typeof gameHtml === "function") ? gameHtml() : ""; } catch (e) { return ""; } }
    var L = filteredCases();
    var prof = H.conscienceProfile();
    var reviewedN = L.all.filter(function (c) { return c.reviewed; }).length;
    var openedN = L.all.filter(function (c) { return c.opened; }).length;
    var stats = '<div class="ocx-stats">'
      + '<div class="ocx-stat"><span>卷宗里的旧事</span><b>' + L.total + '</b><em>了结且与你有过交集</em></div>'
      + '<div class="ocx-stat"><span>已调阅</span><b>' + openedN + '</b><em>翻开过卷宗的</em></div>'
      + '<div class="ocx-stat"><span>已有查证结论</span><b>' + reviewedN + '</b><em>八类结局之一</em></div>'
      + '<div class="ocx-stat"><span>良知账上的选择</span><b>' + fin(prof.total, 0) + '</b><em>不可删除</em></div>'
      + '</div>';
    var filters = '<div class="ocx-filters" role="group" aria-label="旧事筛选">' + FILTERS.map(function (f) {
      return '<button type="button" class="ocx-chip' + (ui.filter === f[0] ? " on" : "") + '" data-ocx-filter="' + f[0] + '" aria-pressed="' + (ui.filter === f[0] ? "true" : "false") + '" onclick="HX.historyUi.setFilter(\'' + f[0] + '\')">' + f[1] + '</button>';
    }).join("") + '</div>';
    var banner = ui.msg ? ('<div class="ocx-banner ' + esc(ui.msgKind || "ok") + '" data-ocx-msg="1">' + esc(ui.msg) + '</div>') : "";
    var detail = emptyMain();
    if (ui.sel) {
      try {
        var d = H.open(ui.sel);
        detail = detailHtml(d);
      } catch (e) {
        U.noteErr("historyUi.detail", e);
        detail = '<div class="ocx-card"><div class="ocx-empty">这桩卷宗暂时打不开。</div></div>';
      }
    }
    var top = (typeof screenTop === "function") ? screenTop("旧事回溯", "往事可以重看，未必能改写", '<button class="icon-btn" onclick="closeScreen()">返回</button>') : "";
    return '<div class="screen ocx-screen"><div class="screen-in">' + top
      + '<div class="screen-body"><div class="ocx-wrap">' + stats + filters + banner
      + '<div class="ocx-layout"><div class="ocx-side">' + listHtml(L) + '</div><div class="ocx-main">' + detail + '</div></div>'
      + '</div></div></div></div>';
  }

  // ---------------- 干部档案内「旧事与人性」区块 ----------------
  function dimsHtml(prof) {
    var dims = prof.dims || {}, keys = ["保护", "担当", "责任", "沉默", "辜负", "伤害", "妥协", "受恩"];
    var max = 1;
    keys.forEach(function (k) { if (fin(dims[k], 0) > max) max = fin(dims[k], 0); });
    return '<div class="ocx-dims">' + keys.map(function (k) {
      var v = fin(dims[k], 0);
      var neg = (k === "沉默" || k === "辜负" || k === "伤害" || k === "妥协");
      return '<div class="ocx-dim' + (neg ? " neg" : "") + '"><span>' + k + '</span><div class="ocx-dim-bar"><i style="width:' + Math.round(v / max * 100) + '%"></i></div><b>' + v + '</b></div>';
    }).join("") + '</div>';
  }

  function dossierBlockHtml() {
    try {
      ensureCss();
      if (!window.G || !window.G.juris) return "";
      var L = H.listCases({ limit: 60 });
      var prof = H.conscienceProfile();
      var arc = lifeArchive();
      var arcRows = (arc.entries || []).slice(0, 6).map(function (e) {
        return '<div class="ocx-arc-i"><div class="ocx-arc-y">' + esc(e.y + "年" + e.m + "月") + '</div>'
          + '<div class="ocx-arc-t">' + esc(e.title) + '</div><div class="ocx-arc-d">' + esc(e.detail) + '</div></div>';
      }).join("") || '<div class="ocx-note">履历才刚起了个头，往后的事还得一步步走出来。</div>';
      var caseRows = (L.cases || []).slice(0, 4).map(function (c) {
        return '<button type="button" class="ocx-row" onclick="HX.historyUi.open(\'' + esc(c.evId) + '\')">'
          + '<div class="ocx-row-t">' + esc(c.title || "未名旧事") + '</div>'
          + '<div class="ocx-row-m">' + esc(c.y + "年" + c.m + "月") + (c.reviewed ? ' <span class="ocx-tag ok">' + esc(c.outcomeLabel || "已有结论") + '</span>' : (c.opened ? ' <span class="ocx-tag">已调阅</span>' : ' <span class="ocx-tag warn">未调阅</span>')) + '</div></button>';
      }).join("") || '<div class="ocx-note">眼下卷宗里还没有与你有关的旧事。</div>';
      var debtRows = (prof.byPerson || []).slice(0, 4).map(function (b) {
        return '<div class="ocx-debt"><b>' + esc(b.name || b.id) + '</b>：' + esc(b.label || "") + '（' + (b.score > 0 ? "+" : "") + esc(b.score) + '）</div>';
      }).join("") || '<div class="ocx-note">你还没有在别人的命运上留下太重的痕迹。</div>';
      var lines = (prof.lines || []).slice(0, 3).map(function (t) { return '<div>' + esc(t) + '</div>'; }).join("");
      return '<section class="dosx-sec ocx-dos" data-ocx-dos="1">'
        + '<div class="sec-t">旧事与人性 <span class="pill">' + L.total + ' 桩旧事 · ' + fin(prof.total, 0) + ' 笔选择</span></div>'
        + '<div class="ocx-dos-grid">'
        + '<div><div class="ocx-sub">人生档案 <span>按实际经历生成</span></div><div class="ocx-arc">' + arcRows + '</div>'
        + '<div style="margin-top:9px"><button type="button" class="mini-btn" data-ocx-open="1" onclick="HX.historyUi.open()">翻开旧事卷宗</button></div></div>'
        + '<div><div class="ocx-sub">人性画像 <span>不是单一道德分，删不掉</span></div>' + dimsHtml(prof)
        + '<div class="ocx-dos-lines">' + lines + '</div></div>'
        + '<div><div class="ocx-sub">旧事与旧账 <span>过去的选择会影响别人怎么待你</span></div><div class="ocx-list">' + caseRows + '</div>'
        + '<div style="margin-top:8px">' + debtRows + '</div></div>'
        + '</div></section>';
    } catch (e) { try { U.noteErr("historyUi.dossierBlock", e); } catch (e2) { } return ""; }
  }

  // ---------------- 人物档案卡内「旧事与旧账」区块 ----------------
  function personBlockHtml(npcId) {
    try {
      if (!npcId || !H || !H.npcViewOfPc) return "";
      var v = H.npcViewOfPc(npcId);
      if (!v || !v.ok) return "";
      var prof = H.conscienceProfile();
      var bp = (prof.byPerson || []).filter(function (x) { return x && String(x.id) === String(npcId); })[0] || null;
      var rc = H.recallByNpc(npcId);
      var mems = (v.memories || []).slice(0, 4);
      var cls = v.score >= 3 ? "ok" : (v.score <= -3 ? "bad" : "");
      return '<div class="pgrp ocx-pb" data-ocx-pb="1"><div class="pgrp-t">旧事与旧账</div>'
        + '<div class="ocx-pb-line"><span class="ocx-tag ' + cls + '">' + esc(v.label || "") + '</span>'
        + '<span class="ocx-pb-coop">合作意愿 ' + v.cooperation + ' / 100</span></div>'
        + '<div class="ocx-pb-text">' + esc((rc && rc.text) || "") + '</div>'
        + (bp ? '<div class="ocx-pb-sub">你与他之间的旧账：' + esc(bp.label || "") + '（' + (bp.score > 0 ? "+" : "") + esc(bp.score) + '）</div>' : '')
        + (mems.length ? '<ul class="ocx-pb-mems">' + mems.map(function (m) {
          return '<li><em>' + esc((m.y || "") + "年" + (m.m || "") + "月") + '</em><span>' + esc(m.label || "") + '</span>' + esc(m.text || "") + '</li>';
        }).join("") + '</ul>' : '<div class="ocx-note">你们之间还没有太深的旧账。</div>')
        + '</div>';
    } catch (e) { return ""; }
  }

  // ---------------- 交互入口（onclick 直接调用） ----------------
  function open(evId) {
    ui.sel = evId || null; ui.msg = ""; ui.msgKind = "ok";
    if (window.G && typeof window.openScreen === "function") window.openScreen("oldcase");
    else if (typeof window.render === "function") window.render();
    return true;
  }
  function openCase(evId) {
    ui.sel = evId || null; ui.msg = ""; ui.msgKind = "ok";
    if (window.G && window.G.screen === "oldcase" && typeof window.render === "function") window.render();
    else open(evId);
    return true;
  }
  function setFilter(f) {
    if (!FILTERS.some(function (x) { return x[0] === f; })) return false;
    ui.filter = f;
    if (window.G && window.G.screen === "oldcase" && typeof window.render === "function") window.render();
    return true;
  }
  function act(evId, actId, extra) {
    var opts = {};
    if (extra && typeof extra === "object") opts = extra;
    else if (typeof extra === "string" && extra) {
      if (actId === "visitInsider") opts.personId = extra;
      else if (actId === "recheckEvidence") opts.docId = extra;
    }
    var res;
    try { res = H.act(evId, actId, opts); }
    catch (e) { try { U.noteErr("historyUi.act", e); } catch (e2) { } res = { ok: false, code: "error", why: "这一步没办成，稍后再试" }; }
    if (res && res.ok) { ui.msg = String(res.text || res.shortText || "办完了"); ui.msgKind = "ok"; }
    else { ui.msg = String((res && (res.why || res.text)) || "这一步现在办不了"); ui.msgKind = "warn"; }
    try { toastSafe(ui.msg); } catch (e3) { }
    try {
      if (window.G && window.G.screen === "oldcase" && typeof window.render === "function") window.render();
      else if (typeof window.render === "function" && ui.sel) window.render();
    } catch (e4) { }
    return res;
  }
  function openLife() {
    ui.filter = "all"; ui.sel = null;
    if (window.G && typeof window.openScreen === "function") window.openScreen("oldcase");
    return true;
  }

  window.hxHistoryBlock = function () { try { return dossierBlockHtml(); } catch (e) { return ""; } };

  // 人物档案卡追写「旧事与旧账」（不动五签结构）
  function hookPersonCard() {
    try {
      var cur = window.personMenuHtml;
      if (typeof cur !== "function" || cur.__udHistUi) return false;
      var wrapped = function () {
        var h = cur.apply(this, arguments);
        try {
          if (window.G && window.G.personView && typeof h === "string" && h.indexOf("data-ocx-pb") < 0) {
            var b = personBlockHtml(window.G.personView);
            if (b) {
              if (h.indexOf('<div class="dz-foot">') >= 0) h = h.replace('<div class="dz-foot">', b + '<div class="dz-foot">');
              else if (h.indexOf("</div></div>") >= 0) h = h.replace(/<\/div><\/div>\s*$/, b + "</div></div>");
            }
          }
        } catch (e) { }
        return h;
      };
      wrapped.__udHistUi = true; wrapped.__udOrig = cur;
      window.personMenuHtml = wrapped;
      return true;
    } catch (e) { return false; }
  }
  hookPersonCard();
  try {
    if (typeof setTimeout === "function") {
      setTimeout(function () { hookPersonCard(); }, 80);
      setTimeout(function () { hookPersonCard(); }, 1200);
    }
  } catch (e) { }
  try {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { hookPersonCard(); });
  } catch (e) { }

  window.HX.historyUi = {
    screenHtml: screenHtml, open: open, openCase: openCase, openLife: openLife, setFilter: setFilter, act: act,
    dossierBlockHtml: dossierBlockHtml, personBlockHtml: personBlockHtml, lifeArchive: lifeArchive,
    _ui: ui, _hookPersonCard: hookPersonCard
  };
  window.HX.oldcase = window.HX.historyUi;
})();
