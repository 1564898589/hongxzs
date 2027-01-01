/* 《红线之上》终极深度扩展 · 第八阶段：音乐与情绪线索（UD mood）
   对应指令第十四部分：
   · 接入现有两种曲库（原声 ost / 古风沉浸 ancient），只产出「逻辑曲目 id」，古风翻译与淡入淡出仍由 HX.musicdyn / HX.ancient 负责；
   · 十二类情绪落点：初入仕途、领导提携与师徒、政治压力、重要会议、领导失势、被迫沉默、人物离别、人物去世、
     多年后回忆、获得权力、面对历史旧事，全部由真实状态触发，不按剧本硬播；
   · 人物离世：先留出一段安静（音乐淡出），再进入与关系、死因匹配的曲目；连续去世按序轮换曲目，绝不同一首放到底；
   · 事件提示音独立闸门 HX_NOTIFY_GATE，与背景音乐、操作音效互不影响。 */
(function () {
  "use strict";
  var U = window.HX && window.HX.ud;
  if (!U) return;
  var HX = window.HX;
  var Mood = HX.mood = HX.mood || {};

  var CUES = {
    entered: { track: "luomu-ideal", label: "初入仕途", holdMs: 45000 },
    mentor: { track: "npc-mentor", label: "领导提携与师徒", holdMs: 45000 },
    pressure: { track: "luomu-blocked", label: "政治压力", holdMs: 60000 },
    meeting: { track: "meet-council", label: "重要会议", holdMs: 45000 },
    bossFall: { track: "npc-boss-shadow", label: "领导失势", holdMs: 60000 },
    silence: { track: "luomu-lonely", label: "被迫沉默", holdMs: 60000 },
    parting: { track: "luomu-ideal", label: "人物离别", holdMs: 45000 },
    death: { track: null, label: "人物去世", holdMs: 90000 },
    recall: { track: "luomu-regret", label: "多年后回忆", holdMs: 60000 },
    power: { track: "luomu-peak", label: "获得权力", holdMs: 60000 },
    oldcase: { track: "luomu-legacy", label: "面对历史旧事", holdMs: 60000 }
  };
  var timing = { quietMs: 9000, holdMs: 90000 };
  var DEATH_POOLS = {
    kin: ["npc-family-shadow", "luomu-lonely", "luomu-regret", "luomu-ideal"],
    mentor: ["npc-mentor-shadow", "luomu-ideal", "luomu-lonely", "npc-boss-shadow"],
    boss: ["npc-boss-shadow", "luomu-regret", "luomu-blocked", "cold-water"],
    rival: ["npc-rival-shadow", "cold-water", "luomu-regret", "luomu-blocked"],
    other: ["luomu-lonely", "luomu-regret", "luomu-ideal", "cold-water", "luomu-blocked"]
  };

  function ensureMood(S) {
    if (!S) return null;
    if (!S.mood || typeof S.mood !== "object") S.mood = {};
    var M = S.mood;
    if (M.cue === undefined) M.cue = null;
    if (M.deathSeq === undefined) M.deathSeq = 0;
    if (!M.deathCued || typeof M.deathCued !== "object") M.deathCued = {};
    return M;
  }
  function resolveNpc(npc) {
    if (!npc) return null;
    if (typeof npc === "string") return U.personObj(npc) || U.call("findNpc", [npc], null);
    return npc;
  }
  function closeKindOf(n) {
    if (!n) return "other";
    var G = window.G || {};
    var tag = n.closeTag;
    var title = String(n.title || "");
    if (tag === "kin" || tag === "family" || (G.fam && G.fam.spouseId === n.id)) return "kin";
    if (tag === "disc" || /导师|恩师|教员|校长/.test(title)) return "mentor";
    if (tag === "boss") return "boss";
    if (tag === "rival") return "rival";
    try {
      var bond = U.call("bondBetween", [U.PC_ID(), n.id], null);
      if (bond && (bond.type === "kin" || bond.type === "inlaw" || bond.type === "sworn")) return "kin";
    } catch (e) { }
    return "other";
  }

  Mood.CUES = CUES;
  Mood.DEATH_POOLS = DEATH_POOLS;
  Mood._setTiming = function (quietMs, holdMs) {
    if (quietMs != null && isFinite(+quietMs)) timing.quietMs = Math.max(0, +quietMs);
    if (holdMs != null && isFinite(+holdMs)) timing.holdMs = Math.max(0, +holdMs);
    return { quietMs: timing.quietMs, holdMs: timing.holdMs };
  };

  /* 选离世曲：关系 + 死因决定候选池，连续去世按序号轮换，同一首不会连着放 */
  Mood.pickDeathTrack = function (npc, cause) {
    var n = resolveNpc(npc);
    var S = U.ensure();
    var M = S ? ensureMood(S) : null;
    var kind = closeKindOf(n);
    var pool = (DEATH_POOLS[kind] || DEATH_POOLS.other).slice();
    var cs = String(cause || (n && n.deathCause) || (n && n.deathKind) || "");
    if (/poison|accident|毒|害|坠|车|意外|凶|谋杀/.test(cs)) {
      pool = ["cold-water"].concat(pool.filter(function (x) { return x !== "cold-water"; }));
    }
    var seq = M ? (M.deathSeq || 0) : 0;
    var idx = seq % pool.length;
    var pick = pool[idx];
    /* 同一首绝不连着放：若和上一次撞了，顺延到池里的下一首 */
    if (M && M.lastDeathTrack && pick === M.lastDeathTrack && pool.length > 1) {
      pick = pool[(idx + 1) % pool.length];
    }
    return pick;
  };

  Mood.triggerDeath = function (npc, opts) {
    opts = opts || {};
    var n = resolveNpc(npc);
    var S = U.ensure(); if (!S) return null;
    var M = ensureMood(S);
    var name = (n && n.name) || opts.name || "一位故人";
    var track = opts.track || Mood.pickDeathTrack(n, opts.causeKind || opts.cause);
    M.deathSeq = U.fin(M.deathSeq, 0) + 1;
    M.lastDeathTrack = track;
    var quietMs = (opts.quietMs != null) ? Math.max(0, +opts.quietMs) : timing.quietMs;
    var holdMs = (opts.holdMs != null) ? Math.max(0, +opts.holdMs) : timing.holdMs;
    M.cue = {
      kind: "death", track: track, label: "人物去世", name: name, at: Date.now(),
      quietMs: quietMs, holdMs: holdMs,
      reason: "先静一静，再送" + name + "一程"
    };
    if (n && n.id) M.deathCued[n.id] = 1;
    return { track: track, quietMs: quietMs, holdMs: holdMs, name: name };
  };

  Mood.triggerCue = function (kind, opts) {
    opts = opts || {};
    var info = CUES[kind];
    if (!info) return null;
    var track = opts.track || info.track;
    if (!track) return null;
    var S = U.ensure(); if (!S) return null;
    var M = ensureMood(S);
    M.cue = {
      kind: kind, track: track, label: info.label, name: opts.name || "", at: Date.now(),
      quietMs: 0, holdMs: (opts.holdMs != null) ? Math.max(0, +opts.holdMs) : info.holdMs,
      reason: opts.reason || info.label
    };
    return { track: track, kind: kind };
  };

  /* 引擎 want() 调用：返回 null=没有情绪线索；{id:null}=留白；{id:track}=播这首 */
  Mood.want = function (G) {
    var S = U.ensure(); if (!S) return null;
    var M = ensureMood(S);
    var cue = M.cue;
    if (!cue || !cue.track && !(cue.quietMs > 0)) { M.cue = null; return null; }
    var age = Date.now() - U.fin(cue.at, 0);
    if (cue.quietMs > 0 && age < cue.quietMs) return { id: null, reason: cue.label + (cue.name ? "·" + cue.name : "") + "：先静一静" };
    if (age > U.fin(cue.quietMs, 0) + U.fin(cue.holdMs, timing.holdMs)) { M.cue = null; return null; }
    if (!cue.track) return null;
    return {
      id: cue.track, kind: "once", loop: false,
      fadeMs: cue.kind === "death" ? 1800 : 1200,
      reason: cue.label + (cue.name ? "（" + cue.name + "）" : "") + "·" + cue.reason
    };
  };
  Mood.cue = function () {
    var S = U.ensure(); if (!S) return null;
    var M = ensureMood(S);
    return M.cue ? Object.assign({}, M.cue) : null;
  };
  Mood.clear = function () {
    var S = U.ensure(); if (!S) return false;
    var M = ensureMood(S); M.cue = null;
    return true;
  };
  Mood.status = function () {
    var S = U.ensure();
    var M = S ? ensureMood(S) : null;
    return {
      cue: M && M.cue ? { kind: M.cue.kind, track: M.cue.track, name: M.cue.name || "", quietMs: M.cue.quietMs || 0 } : null,
      deathSeq: M ? U.fin(M.deathSeq, 0) : 0,
      quietMs: timing.quietMs, holdMs: timing.holdMs,
      cues: Object.keys(CUES)
    };
  };
  Mood._reset = function () {
    var S = U.ensure(); if (!S) return false;
    var M = ensureMood(S); M.cue = null; M.deathSeq = 0; M.deathCued = {}; M.lastDeathTrack = null;
    return true;
  };

  // ---------------- 真实事件挂点 ----------------
  // 被迫沉默：良知账记下「选择沉默」的那一刻
  try {
    if (typeof U.logConscience === "function" && !U.logConscience.__udMood) {
      var origLogCons = U.logConscience;
      var wLogCons = function (kind, targetId, text, evId) {
        var r = origLogCons.apply(this, arguments);
        try {
          if (kind === "silence") Mood.triggerCue("silence", { reason: "有些话到了嘴边，终究咽了回去" });
        } catch (e) { U.noteErr("mood.silence", e); }
        return r;
      };
      wLogCons.__udMood = true;
      U.logConscience = wLogCons;
    }
  } catch (e0) { }

  // 人物离世 / 人物离别：走人生模块真实死亡与退休收口
  try {
    var Life = HX.life;
    if (Life && typeof Life.prepareDeath === "function" && !Life.prepareDeath.__udMood) {
      var origPrep = Life.prepareDeath;
      var wPrep = function (p, opts, preStatus, wasClose) {
        var r = origPrep.apply(this, arguments);
        try {
          var d = r || null;
          var close = !!(wasClose || (d && (d.group === "close" || d.group === "public")));
          if (close && p && p.id) {
            var S = U.ensure();
            var M = S ? ensureMood(S) : null;
            if (M && !M.deathCued[p.id]) {
              M.deathCued[p.id] = 1;
              Mood.triggerDeath(p, { causeKind: (d && d.kind) || p.deathKind || p.deathCause || "", name: p.name });
            }
          }
        } catch (e) { U.noteErr("mood.death", e); }
        return r;
      };
      wPrep.__udMood = true;
      Life.prepareDeath = wPrep;
    }
    if (Life && typeof Life.onRetiredBase === "function" && !Life.onRetiredBase.__udMood) {
      var origRet = Life.onRetiredBase;
      var wRet = function (p, wasClose, prevTitle) {
        var r = origRet.apply(this, arguments);
        try {
          if (wasClose && p && p.id) Mood.triggerCue("parting", { reason: (p.name || "一位老同事") + "退下来了，办公室空出一张桌子" });
        } catch (e) { U.noteErr("mood.parting", e); }
        return r;
      };
      wRet.__udMood = true;
      Life.onRetiredBase = wRet;
    }
  } catch (e1) { }

  // 旧事结论落地：多年后回忆
  try {
    var Hist = HX.history;
    if (Hist) {
      ["processDue", "resolveNow"].forEach(function (fn) {
        var o = Hist[fn];
        if (typeof o !== "function" || o.__udMood) return;
        var w = function () {
          var r = o.apply(this, arguments);
          try {
            var got = (r && r.resolved && r.resolved.length) || (r && r.ok && r.outcome) || 0;
            if (got) Mood.triggerCue("recall", { reason: "隔了这么多年，这桩旧事总算有了个说法" });
          } catch (e) { U.noteErr("mood.recall", e); }
          return r;
        };
        w.__udMood = true;
        Hist[fn] = w;
      });
    }
  } catch (e2) { }

  // 月度状态线索：获得权力 / 政治压力 / 领导失势
  U.onMonth(function () {
    try {
      var S = U.ensure(), G = window.G;
      if (!S || !G) return;
      var M = ensureMood(S);
      // 获得权力：职级比上次记录更高
      var rk = U.fin(G.rank, 0);
      if (M.lastRank === undefined || M.lastRank === null) M.lastRank = rk;
      else if (rk > M.lastRank) {
        M.lastRank = rk;
        var tt = U.call("titleOf", [rk], "新职");
        Mood.triggerCue("power", { reason: "你被提到了「" + tt + "」" });
      } else M.lastRank = rk;
      // 政治压力：举报热值过高，一年最多提示一次
      var heat = U.fin(G.expose && G.expose.heat, 0);
      var ym = U.ym();
      if (heat >= 55 && (!M.pressureYm || ym - M.pressureYm >= 12)) {
        M.pressureYm = ym;
        Mood.triggerCue("pressure", { reason: "举报热值到了 " + Math.round(heat) + "，风声正紧" });
      }
      // 领导失势：老领导的处境第一次变坏时给一次变奏
      var boss = G.npc && G.npc.boss;
      if (boss) {
        var b = U.personObj(boss.wid || boss.id);
        if (b) {
          var bad = b.alive === false || /removed|jail|convict|investig|suspend|fall|prison|arrest|dead/i.test(String(b.status || ""));
          var sig = b.id + ":" + String(b.status || "") + ":" + (b.alive === false ? "dead" : "");
          if (M.lastBoss === undefined) M.lastBoss = sig;
          else if (bad && M.lastBoss !== sig) {
            M.lastBoss = sig;
            Mood.triggerCue("bossFall", { reason: (b.name || "老领导") + "出了事" });
          } else if (!bad) M.lastBoss = sig;
        }
      }
    } catch (e) { U.noteErr("mood.month", e); }
  });

  // 初入仕途：入仕未满一年，第一次翻开干部档案（人生档案）时给一次提示曲
  try {
    U.wrap("openScreen", function (name) {
      try {
        if (name === "dossier") {
          var S = U.ensure(); if (!S) return;
          var M = ensureMood(S);
          var pf = S.pcFirsts || {};
          if (pf.entered && !M.enteredPlayed) {
            var ageM = (U.absY() - U.fin(pf.entered.y, U.absY())) * 12 + ((window.G.month || 1) - U.fin(pf.entered.m, 1));
            if (ageM >= 0 && ageM <= 12) {
              M.enteredPlayed = 1;
              Mood.triggerCue("entered", { reason: "刚入仕途，案头第一盏灯" });
            }
          }
        }
      } catch (e) { }
    }, null);
  } catch (e3) { }

  // 事件提示音独立闸门：只影响事件提示音，不动背景音乐与操作音效
  try {
    var A = window.HX_AUDIO;
    if (A && typeof A.eventOpen === "function" && !A.eventOpen.__udNotifyGate) {
      var oe = A.eventOpen;
      A.eventOpen = function () {
        try { if (typeof window.HX_NOTIFY_GATE === "function" && !window.HX_NOTIFY_GATE().on) return; } catch (e) { }
        return oe.apply(this, arguments);
      };
      A.eventOpen.__udNotifyGate = true;
    }
  } catch (e4) { }
})();
