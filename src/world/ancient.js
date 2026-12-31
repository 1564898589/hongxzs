/* ============================================================
   古风沉浸曲库（HX.ancient）—— 第二套配乐模式
   ------------------------------------------------------------
   · 定位：游戏原声之外的第二套曲库。场景识别、优先级、淡入淡出、音量、
     防抖全部沿用 HX.musicdyn（唯一 BGM 引擎），这里只做三件事：
       ① 读 assets/audio/ancient/index.json（素材索引），离线时用本地缓存；
       ② 把引擎算出的「逻辑曲目 id」（gov-night / crisis-front / npc-boss-shadow …）
          翻译成索引里的一首古风曲；翻不到就返回 null，引擎照旧播原声（缺素材降级）；
       ③ 重大剧情的余韵：重曲放完不立刻切回日常，留一段时间，再缓缓回去。
   · 索引由 _dev/ancient-index.mjs 按目录里实际存在的文件生成，一条对一首，
     不虚构文件。字段说明见 _dev/古风音乐素材接入说明.md。
   · 原声模式（libMode="ost"）下本模块不参与任何决策。
   ============================================================ */
(function (root) {
  "use strict";
  var HX = root.HX = root.HX || {};
  var DIR = "assets/audio/ancient/";
  var IDX = DIR + "index.json";
  var LS = "hx_ancient_idx_v1";

  /* 逻辑曲目 → 情绪标签。引擎认的是场景，索引认的是情绪，两边在这里对上。 */
  var LOGICAL = {
    shanhe: ["menu", "history"], shitu: ["official"], "gov-night": ["official"], anliu: ["daily"], renjian: ["daily"],
    shidai: ["history", "official"], "meet-council": ["court"], "econ-market": ["official", "scheme"],
    "crisis-front": ["tense", "escalate"], "hist-moment": ["history", "rise"],
    "intl-neg": ["scheme", "tense"], "intl-conf": ["tense", "escalate"], "intl-coop": ["official"],
    "intl-crisis": ["tense", "escalate"], "intl-war": ["tense", "escalate"], "intl-cease": ["fall", "grief"],
    "intl-rebuild": ["daily"], "intl-win": ["rise"], "intl-lose": ["fall", "heavy"],
    "npc-boss": ["talk", "official"], "npc-mentor": ["talk"], "npc-family": ["daily", "talk"],
    "npc-faction": ["scheme"], "npc-rival": ["scheme", "tense"],
    "npc-boss-shadow": ["fall", "grief"], "npc-mentor-shadow": ["fall", "parting"], "npc-family-shadow": ["death", "grief"],
    "npc-faction-shadow": ["scheme", "tense"], "npc-rival-shadow": ["tense", "scheme"],
    "luomu-peak": ["rise"], "luomu-success": ["rise"], "luomu-ideal": ["parting", "memory"],
    "luomu-blocked": ["fall", "heavy"], "luomu-lonely": ["fall", "grief"], "luomu-regret": ["fall", "memory"], "luomu-legacy": ["memory", "history"],
    "cold-water": ["heavy", "death"], easter: ["daily"]
  };
  /* 沉重的情绪：这些曲子放完之后要留余韵（afterglow），不能下一秒就回日常 */
  var HEAVY = ["death", "heavy", "fall", "parting", "tense", "escalate"];
  var URGENT_KINDS = { event: 1, ending: 1, menu: 1, npc: 1, manual: 1, special: 1 };

  var idx = null, missing = {}, plays = { _n: 0 }, lastAid = null, curMap = {}, hold = null;
  var loadState = "idle", loadedAt = 0;

  function hstr(s) { var h = 2166136261; s = String(s || ""); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function fileOf(tr) {
    var f = String(tr.file || "");
    if (/^(https?:)?\/\//.test(f) || f.charAt(0) === "/") return f;
    return DIR + f;
  }
  function normalize(j) {
    if (!j || !Array.isArray(j.tracks)) return null;
    var seen = {};
    j.tracks = j.tracks.filter(function (t) {
      if (!t || !t.file || seen[t.id || t.file]) return false;
      seen[t.id || t.file] = 1; return true;
    }).map(function (t) {
      return {
        id: String(t.id || t.file), file: fileOf(t), title: String(t.title || t.id || t.file).replace(/\.[a-z0-9]+$/i, ""),
        dur: +t.dur > 0 ? +t.dur : 0, mood: Array.isArray(t.mood) ? t.mood.map(String) : [], tempo: t.tempo || null,
        scenes: Array.isArray(t.scenes) ? t.scenes.map(String) : [], not: Array.isArray(t.not) ? t.not.map(String) : [],
        loop: (t.loop === "yes" || t.loop === "no") ? t.loop : "auto", gain: (+t.gain > 0 && +t.gain <= 1.5) ? +t.gain : 1,
        fadeIn: +t.fadeIn > 0 ? +t.fadeIn : 0, fadeOut: +t.fadeOut > 0 ? +t.fadeOut : 0, phase: t.phase || null, note: t.note || ""
      };
    });
    j.lingerMs = +j.lingerMs > 0 ? +j.lingerMs : 150000;
    return j;
  }
  function setIndex(j) {
    idx = normalize(j);
    missing = {}; curMap = {}; hold = null;
    loadState = idx && idx.tracks.length ? "ready" : "empty";
    loadedAt = Date.now();
    return state();
  }
  /* 读索引：先联网取最新；取不到（离线、file:// 打开）用本地缓存；都没有就是「素材未就位」 */
  function load(cb) {
    loadState = "loading";
    var done = function () { if (typeof cb === "function") { try { cb(state()); } catch (e) { } } };
    var fromCache = function () {
      try {
        var c = JSON.parse(root.localStorage.getItem(LS) || "null");
        if (c && c.j) { setIndex(c.j); return true; }
      } catch (e) { }
      loadState = "missing"; return false;
    };
    if (typeof root.fetch !== "function") { fromCache(); done(); return; }
    try {
      root.fetch(IDX, { cache: "no-cache" }).then(function (r) { return r && r.ok ? r.json() : null; })
        .then(function (j) {
          if (j) { setIndex(j); try { root.localStorage.setItem(LS, JSON.stringify({ t: Date.now(), j: j })); } catch (e) { } }
          else fromCache();
          done();
        })
        .catch(function () { fromCache(); done(); });
    } catch (e) { fromCache(); done(); }
  }
  function state() {
    return { load: loadState, n: idx ? idx.tracks.length : 0, dir: DIR, indexedAt: loadedAt, missing: Object.keys(missing).length };
  }
  function ready() { return !!(idx && idx.tracks && idx.tracks.length); }
  function moodsFor(id) {
    id = String(id || "");
    if (LOGICAL[id]) return LOGICAL[id];
    if (/^c-/.test(id)) return ["travel", "daily"];     /* 各地方曲：出行与日常 */
    return null;                                        /* 事件专属配乐等不翻译，照原样播 */
  }
  function match(tr, id, moods) {
    if (missing[tr.id]) return false;
    if (tr.scenes.length && tr.scenes.indexOf(id) >= 0) return true;
    if (!moods || !tr.mood.length) return false;
    if (tr.not.length && tr.not.some(function (m) { return moods.indexOf(m) >= 0; })) return false;
    return tr.mood.some(function (m) { return moods.indexOf(m) >= 0; });
  }
  /* 同一场景内选定一首就不换；换场景时不紧接着重播上一首，优先本场播得最少的 */
  function choose(id, cands, phase) {
    if (phase) {
      var ph = cands.filter(function (c) { return c.phase === phase; });
      if (ph.length) cands = ph;
    }
    var keep = curMap[id];
    if (keep) { var k = cands.filter(function (c) { return c.id === keep; })[0]; if (k) return k; }
    var pool = cands.filter(function (c) { return c.id !== lastAid; });
    if (!pool.length) pool = cands;
    var min = Math.min.apply(null, pool.map(function (c) { return plays[c.id] || 0; }));
    var ties = pool.filter(function (c) { return (plays[c.id] || 0) === min; });
    var pick = ties.length > 1 ? ties[(hstr(id) + Math.floor(plays._n / ties.length)) % ties.length] : ties[0];
    curMap[id] = pick.id;
    return pick;
  }
  function toTrack(pick, base) {
    return {
      aid: pick.id, file: pick.file, title: pick.title, sub: "古风",
      loop: pick.loop === "no" ? false : (pick.loop === "yes" ? true : !!(base && base.loop)),
      gain: pick.gain, fadeMs: pick.fadeIn || 0, fadeOutMs: pick.fadeOut || 0, mood: pick.mood.slice(), phase: pick.phase
    };
  }
  /* 引擎调用：把逻辑曲目翻译成一首古风曲；翻不到返回 null（引擎播原声）。
     evAgeS：当前事件曲已经播了多少秒 —— 刚开场优先「压抑克制」，之后才是「升级」 */
  function map(base, evAgeS) {
    if (!ready() || !base || !base.id) return null;
    var id = String(base.id), moods = moodsFor(id);
    if (!moods) return null;
    var cands = idx.tracks.filter(function (t) { return match(t, id, moods); });
    if (!cands.length) return null;
    var phase = null;
    if (HEAVY.indexOf(moods[0]) >= 0 || moods.indexOf("escalate") >= 0) phase = (evAgeS != null && evAgeS < 45) ? "pre" : "escalate";
    return toTrack(choose(id, cands, phase), base);
  }
  function markPlay(aid) { if (!aid) return; plays[aid] = (plays[aid] || 0) + 1; lastAid = aid; plays._n++; }
  function markFail(aid) { if (aid) { missing[aid] = Date.now(); delete curMap[Object.keys(curMap).filter(function (k) { return curMap[k] === aid; })[0]]; } }
  function clearFails() { missing = {}; }
  function isHeavy(t) { return !!(t && t.mood && t.mood.some(function (m) { return HEAVY.indexOf(m) >= 0; })); }
  function griefTrack() {
    if (!ready()) return null;
    var g = idx.tracks.filter(function (t) { return !missing[t.id] && (t.phase === "grief" || t.mood.indexOf("grief") >= 0); });
    if (!g.length) return null;
    var pick = g[Math.floor(plays._n / 1) % g.length];
    return toTrack(pick, { loop: false });
  }
  /* 重大剧情的余韵：重曲（变故、死亡、失势、危机）之后不立刻回日常。
     返回 {hold:true}＝先别切；{play:曲}＝换到留白曲；{pass:true,fadeMs}＝可以回了，慢慢淡 */
  function afterglow(cur, w, now) {
    if (!ready()) return { pass: true };
    now = now || Date.now();
    var urgent = !w || !w.id || w.manual || URGENT_KINDS[w.kind] || isHeavy(w);
    var heavyCur = isHeavy(cur) || !!(cur && cur.kind === "event" && !cur.light);
    if (urgent) { hold = null; return { pass: true }; }
    if (heavyCur && (!hold || hold.id !== cur.id)) hold = { id: cur.id, until: now + idx.lingerMs, grief: false };
    if (hold && now < hold.until) {
      var dead = !cur || cur.ended || !cur.el || cur.el.ended || cur.el.error || cur.el.paused;
      if (dead) {
        if (hold.grief) return { hold: true };                 /* 留白：安静到余韵散尽 */
        hold.grief = true;
        var g = griefTrack();
        return g ? { play: g } : { hold: true };
      }
      return { hold: true };
    }
    if (hold) { hold = null; return { pass: true, fadeMs: 2200 }; }
    return { pass: true };
  }
  function list() { return ready() ? idx.tracks.map(function (t) { return { id: t.id, title: t.title, file: t.file, mood: t.mood.slice(), dur: t.dur }; }) : []; }
  function _setIndex(j) { return setIndex(j); }
  function _reset() { idx = null; loadState = "idle"; missing = {}; plays = { _n: 0 }; lastAid = null; curMap = {}; hold = null; }

  HX.ancient = {
    DIR: DIR, IDX: IDX, MOODS: LOGICAL, HEAVY: HEAVY,
    load: load, state: state, ready: ready, map: map, afterglow: afterglow, list: list,
    markPlay: markPlay, markFail: markFail, clearFails: clearFails, isHeavy: isHeavy,
    _setIndex: _setIndex, _reset: _reset
  };
})(typeof window !== "undefined" ? window : this);
