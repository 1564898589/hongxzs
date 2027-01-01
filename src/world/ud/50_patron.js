/* 《红线之上》终极深度扩展 · 第五阶段：领导遭陷害与玩家无力感（HX.ud.patron）
   设计原则：
   1) 不另起一套平行假事件：危机本体就是 31_plot 的真实 kind="plot" 事件（真实发起者/利益动机/参与者认知分层/7 类材料/
      组织程序权限/10 类受害者反制/内部猜疑退出泄密坦白），本模块为其挂上 f.patronCrisis 子状态与玩家的 9 类干预行动。
   2) 玩家低职不等于零选择，但绝不因主角身份获得调查权：canDirectInvestigate 严格按 formal.investigate 实时计算。
   3) 信息边界：玩家当前只能看到自己感知到的时间轴与 playerIntel；未落幕时不泄露 unknown/secret/材料性质真值/误导信息标签。
      落幕（或事后凭权限回溯）后才可查看整理成文字的完整经历。
   4) 离开方式多样且由系统共同计算，绝不固定强制领导死亡；玩家保存的私人副本在复制时点定格正文，为第七阶段历史回溯留底。 */
(function () {
  "use strict";
  var U = window.HX && window.HX.ud;
  if (!U || U.patron) return;
  var P = U.power;
  var Pl = U.plots;
  var Int = U.intel;
  var Mentor = U.patron = {};
  window.HX.patron = Mentor;

  // ---------------- 静态定义 ----------------
  Mentor.GRACE_KINDS = [
    { k: "opportunity", n: "给予机会", desc: "把能出彩也能锻炼人的担子交给你" },
    { k: "solveProblem", n: "解难纾困", desc: "在你遇上实际麻烦时替你出面化解" },
    { k: "recommend", n: "重要场合推荐", desc: "在班子或上级面前郑重提你的名字" },
    { k: "guide", n: "指导复杂事务", desc: "手把手教你看材料背后的门道与分寸" },
    { k: "explainFor", n: "被误解时替你解释", desc: "在上头对你有看法时替你把原委说清楚" }
  ];

  // 对应情境 C 的 10 类失势节点；序列按事件抽样 3–8 个中间节点，settle 仅在终局进入
  Mentor.FALL_PHASES = [
    { k: "rumor", n: "初期传闻", dur: 2 },
    { k: "workAnomaly", n: "工作异常", dur: 2 },
    { k: "supportersWait", n: "支持者开始观望", dur: 2 },
    { k: "absentMeeting", n: "重要会议缺席", dur: 1 },
    { k: "tiesAdjust", n: "相关人员调整关系", dur: 2 },
    { k: "procedureStart", n: "调查或组织程序启动", dur: 2 },
    { k: "losePower", n: "领导失去部分权限", dur: 2 },
    { k: "oldGuardChoice", n: "旧部面临选择", dur: 2 },
    { k: "develop", n: "事件进一步发展", dur: 2 },
    { k: "settle", n: "最终处理或长期悬置", dur: 1 }
  ];
  var PHASE_MAP = {};
  Mentor.FALL_PHASES.forEach(function (p) { PHASE_MAP[p.k] = p; });
  Mentor.PHASE_MAP = PHASE_MAP;

  // 对应情境 B 的 9 类行动（id 与 31_plot 已有 5 个 action 兼容）
  Mentor.ACTS9 = [
    { id: "warn", label: "私下提醒", perm: null, cost: { energy: 6 }, risk: 18, cooldown: 2, desc: "把听到的苗头私下递给他，让他早做准备；说得太多也可能暴露给你递话的人。" },
    { id: "gather", label: "寻找证据", perm: null, cost: { energy: 12 }, risk: 26, cooldown: 3, pendingMonths: 2, desc: "托人翻原始记录、找能说明情况的凭证。很花时间，这段时间外头局势照样在变。" },
    { id: "inquire", label: "向相关人员打听", perm: null, cost: { energy: 5 }, risk: 18, cooldown: 1, desc: "找可能知情的人探口风；他只说他知道的版本，信不信你、肯不肯说另算。" },
    { id: "askHelp", label: "请求其他领导帮助", perm: null, cost: { energy: 8, favor: 1 }, risk: 30, cooldown: 3, desc: "登门求别的领导出面。他肯不肯帮、帮得上还是转头透给对手，要看他的位置与心思。" },
    { id: "reportUp", label: "向有权限部门反映", alias: "向上级反映", perm: null, cost: { energy: 8 }, risk: 34, cooldown: 3, desc: "向纪检监察、组织部门或上级如实反映/提交你掌握的材料。检举是权利，受理与查处由有权机关按程序定。" },
    { id: "contactSupporters", label: "联系领导的支持者", perm: null, cost: { energy: 7 }, risk: 22, cooldown: 2, desc: "找他平素交好的人或旧部，商量能不能一起说句话；太张扬也可能被说成结党。" },
    { id: "preserveDocs", label: "保存相关材料", perm: null, cost: { energy: 6 }, risk: 22, cooldown: 1, desc: "把你有权看到的材料抄录留底（或整理自己知道的手记），免得日后档案改易或散佚；私自留存本身也有风险。" },
    { id: "keepSilent", label: "选择沉默", alias: "保持沉默", perm: null, cost: { energy: 0 }, risk: 2, cooldown: 0, desc: "把自己摘出来，少惹是非；可他要挺不过这一关，你们之间有些东西就回不去了。" },
    { id: "publicSupport", label: "公开表达支持", perm: null, cost: { energy: 8 }, risk: 46, cooldown: 2, desc: "在公开场合替他说话。低职分量轻，但别人都看得见；他若最终坐实，你也要跟着担代价。" }
  ];
  var ACT_MAP = {};
  Mentor.ACTS9.forEach(function (a) { ACT_MAP[a.id] = a; });
  Mentor.ACT_MAP = ACT_MAP;

  Mentor.EXIT_KINDS = [
    { k: "cleared", n: "查无实据，恢复履职" },
    { k: "stayedWeakened", n: "留任原岗，威信与处境受损" },
    { k: "transfer", n: "调任他职，离开原有位置" },
    { k: "retire", n: "退休或提前退下" },
    { k: "removed", n: "免职撤职" },
    { k: "longSidelined", n: "调闲架空，长期失去影响力" },
    { k: "pending", n: "长期悬而未决，职权受限" },
    { k: "relationshipBroke", n: "师徒/上下情分破裂，旧恩难续" },
    { k: "healthDeath", n: "因病或健康恶化离世" },
    { k: "naturalDeath", n: "在玩家尚未掌权前自然衰老离世" }
  ];

  // ---------------- 通用小工具 ----------------
  function Sroot() {
    var S = U.ensure();
    if (!S) return null;
    if (!S.patron || typeof S.patron !== "object") S.patron = { mentors: {}, seq: 0, autoGraceYm: 0, lastAutoCrisisYm: 0 };
    if (!S.patron.mentors || typeof S.patron.mentors !== "object") S.patron.mentors = {};
    return S;
  }
  function pcName() { return (window.G && window.G.pcName) || "你"; }
  function curM() { return (window.G && window.G.month) || 1; }
  function roll(salt, opts) {
    if (opts && typeof opts.roll === "number") return U.clamp(opts.roll, 0, 0.9999);
    if (opts && opts.salt !== undefined) return U.rng(String(opts.salt) + "|" + salt)();
    return U.rand("patron:" + salt);
  }
  function clampStat(key, dv) {
    var g = window.G; if (!g) return 0;
    g.stats = g.stats || {};
    var b = U.fin(g.stats[key], 50);
    var lo = key === "merit" ? 0 : (key === "conn" ? 0 : 0);
    var hi = key === "merit" ? 3 : (key === "conn" ? 9 : 100);
    var nb = U.clamp(Math.round(b + dv), lo, hi);
    g.stats[key] = nb;
    return nb - b;
  }
  function clampHeat(dv) {
    var g = window.G; if (!g) return 0;
    g.expose = g.expose || { heat: 0, reports: 0, lastMonth: 0, quiet: 0 };
    var b = U.fin(g.expose.heat, 0);
    g.expose.heat = U.clamp(Math.round(b + dv), 0, 100);
    return g.expose.heat - b;
  }
  function addEnergy(dv) {
    var g = window.G; if (!g) return 0;
    g.energy = U.clamp(Math.round(U.fin(g.energy, 50) + dv), 0, 100);
    return g.energy;
  }
  function pairBond(a, b) { return U.call("bondBetween", [a, b], null); }
  function setPairBond(a, b, type, w, src) {
    if (!a || !b || a === b) return null;
    var x = pairBond(a, b);
    if (x) {
      // 亲族/姻亲等基础边不改性质，只更新权重与说明
      if (x.type !== "kin" && x.type !== "sworn" && x.type !== "spouse") x.type = type;
      x.w = U.clamp(U.fin(w, x.w || 0.5), 0.05, 1);
      if (src) x.src = src;
      return x;
    }
    U.call("addBond", [a, b, type, U.clamp(U.fin(w, 0.55), 0.05, 1), src || "共事提携"], null);
    return pairBond(a, b);
  }
  function touchNpc(a, b, d, reason, evId) {
    if (!a || !b || a === b || U.isPcId(a) || U.isPcId(b)) return null;
    try { return U.npcTouchRel(a, b, d, reason, evId); } catch (e) { return null; }
  }
  function touchPcRel(npcId, d, reason, meta) {
    if (!npcId || U.isPcId(npcId)) return null;
    try { return U.touchRel(npcId, d, reason, meta); } catch (e) { return null; }
  }
  function isSeniorToPlayer(n) {
    var pwN = P.powerOf(n), pwP = P.powerOf("pc");
    if (!pwN || !pwP) return false;
    return pwN.rank >= pwP.rank || n.closeTag === "boss" || !!(n.close && n.closeTag === "boss");
  }

  // ---------------- 提携关系与真实事迹 ----------------
  Mentor.getMentorRec = function (mentorId, create) {
    var S = Sroot(); if (!S) return null;
    var id = U.personId(mentorId);
    if (!id || U.isPcId(id)) return null;
    var r = S.patron.mentors[id];
    if (!r && create) {
      r = S.patron.mentors[id] = {
        npcId: id, sinceYm: U.ym(), deeds: [], lastDeedYm: 0, lastCrisisYm: 0,
        silences: 0, warnings: 0, publicSupports: 0, broke: false, exitHistory: []
      };
    }
    return r || null;
  };
  Mentor.deedsOf = function (mentorId) {
    var r = Mentor.getMentorRec(mentorId, false);
    return r ? r.deeds.slice() : [];
  };
  Mentor.isMentor = function (mentorId) {
    var id = U.personId(mentorId);
    if (!id || U.isPcId(id)) return false;
    var n = U.personObj(id); if (!n || n.alive === false) return false;
    var r = Mentor.getMentorRec(id, false);
    if (r && r.deeds.length > 0) return true;
    if (r && !r.broke && r.sinceYm) {
      var b0 = pairBond(U.PC_ID(), id);
      if (b0 && b0.type === "patron") return true;
    }
    var b = pairBond(U.PC_ID(), id);
    if (b && b.type === "patron" && isSeniorToPlayer(n)) return true;
    return false;
  };

  Mentor.ensureMentor = function (mentor, opts) {
    opts = opts || {};
    var n = U.personObj(mentor);
    if (!n || n.alive === false || U.isPcId(n.id)) return null;
    var r = Mentor.getMentorRec(n.id, true);
    if (opts.bond !== false) {
      var b = pairBond(U.PC_ID(), n.id);
      if (!b || b.type === "ally" || b.type === "fellow" || b.type === "colleague") {
        setPairBond(U.PC_ID(), n.id, "patron", opts.w || (b ? Math.max(0.55, b.w || 0) : 0.6), opts.src || (n.name + "提携过你，把你当晚辈/自己人带"));
      } else if (b && b.type === "patron") {
        b.w = Math.max(U.fin(b.w, 0.5), opts.w || 0.55);
      }
    }
    return r;
  };

  var DEED_TEMPLATES = {
    opportunity: [
      function (m) { return m.name + "把一件要独立对外协调的急难差事交给你牵头，还当着班子里几个人的面说「让他放手去试，出了岔子先找我」。"; },
      function (m) { return "今年一块难啃的硬骨头任务分派下来，别人都往后缩，" + m.name + "却点了你的名，把露脸也担责的机会留给了你。"; }
    ],
    solveProblem: [
      function (m) { return "你手头一项工作因为前后衔接的程序毛病被人拿住不放，" + m.name + "把你叫到办公室问清来龙去脉，亲自给相关部门打了电话把卡壳的环节理顺了。"; },
      function (m) { return "有人拿你早先经手的一份材料挑刺，风声传到上头，" + m.name + "托人把原始签批底子调出来核对清楚，替你把这个麻烦压了下去。"; }
    ],
    recommend: [
      function (m) { return "在一次研究后备力量与重点岗位人选的场合，" + m.name + "当面点了你的名，说你「年轻、肯下功夫、交给他的事有回音」，把你正式推荐给了上面。"; },
      function (m) { return "上级来调研座谈，" + m.name + "特意把你排进汇报名单，末了还补了一句「这个年轻人是我看着干起来的，底子实」，让你的名字进了上面几个人的耳朵。"; }
    ],
    guide: [
      function (m) { return m.name + "把你留下吃饭，拿两份写法迥异的汇报材料逐句教你：哪句话是说给外面听的，哪一句才真正决定事情的走向；又在纸上替你改了三处关节。"; },
      function (m) { return "你为一项牵涉好几个部门的复杂工作摸不着头绪，" + m.name + "关起门来给你画了半页纸的人脉与流程图，告诉你先找谁、不能找谁、话到几分。"; }
    ],
    explainFor: [
      function (m) { return "上头因为你主持的一件事收效慢，当众说你「毛躁、沉不住气」，" + m.name + "当场接过话头，把前期客观限制一条条摆出来，替你说清了并非你不尽力。"; },
      function (m) { return "外面误传你把责任推给了别人，" + m.name + "听了没当真，私下把他知道的当时的会议记录和人证提了醒，替你把误会解释开，还叮嘱你以后留好文字底子。"; }
    ]
  };

  // 真实给予玩家提携好处，并写入恩典账/关系史/人生首次
  Mentor.grantDeed = function (mentorId, kind, opts) {
    opts = opts || {};
    var n = U.personObj(mentorId);
    if (!n || n.alive === false) return { ok: false, why: "他已不在世，不能再提携你了" };
    var rec0 = Mentor.getMentorRec(mentorId, false);
    if (rec0 && rec0.broke && !opts.force) return { ok: false, code: "relationshipBroke", why: "那场风波之后你们之间已有解不开的疙瘩，他不会再像从前那样提携你" };
    var mdl = U.personaModel(n);
    // 性格与处境约束：谨慎计较的人提携你的方式偏稳妥，直肠热心的人更愿意给你机会
    if (!kind) {
      var pool = n.status === "active" ? ["opportunity", "solveProblem", "recommend", "guide", "explainFor"] : ["guide", "explainFor"];
      kind = U.pick(pool, "gk:" + n.id + ":" + U.ym()) || "guide";
    }
    var tplArr = DEED_TEMPLATES[kind] || DEED_TEMPLATES.guide;
    var text = opts.text || tplArr[Math.floor(roll("dtpl:" + n.id + kind, opts) * tplArr.length) % tplArr.length](n);
    var r = Mentor.ensureMentor(n, { w: 0.62 });
    if (!r) return { ok: false, why: "无法建立提携关系" };

    var eff = {};
    if (kind === "opportunity") {
      eff.achievement = clampStat("achievement", 4);
      eff.competence = clampStat("competence", 2);
    } else if (kind === "solveProblem") {
      eff.heatDelta = clampHeat(-7);
      eff.trust = clampStat("trust", 2);
    } else if (kind === "recommend") {
      eff.trust = clampStat("trust", 5);
      eff.peers = clampStat("peers", 2);
      if (n.status === "active" && U.chance(0.35, "merit:" + n.id + ":" + U.ym())) eff.merit = clampStat("merit", 1);
    } else if (kind === "guide") {
      eff.competence = clampStat("competence", 3);
      addEnergy(3);
    } else if (kind === "explainFor") {
      eff.trust = clampStat("trust", 4);
      eff.heatDelta = clampHeat(-5);
    }

    var rec = {
      id: "GD" + (++Sroot().patron.seq), k: kind, kind: kind,
      label: (Mentor.GRACE_KINDS.filter(function (x) { return x.k === kind; })[0] || {}).n || "提携帮助",
      text: text, y: U.absY(), m: curM(), ym: U.ym(),
      mentorName: n.name, mentorTitle: n.title || "领导"
    };
    r.deeds.unshift(rec);
    if (r.deeds.length > 40) r.deeds.length = 40;
    r.lastDeedYm = U.ym();
    touchPcRel(n.id, { like: 4, trust: 5, favor: 0, known: 3 }, rec.label + "：" + text, { type: "mentorGrace", title: rec.label, graceDelta: 1 });
    U.logPcFirst("firstGrace", "第一次遇到愿意提携你的前辈", n.name + "（" + (n.title || "领导") + "）：" + text);
    U.logPcFirst("grace_" + kind, "提携经历：" + rec.label, U.absY() + "年，" + n.name + "为你做的事——" + text);

    return { ok: true, deed: rec, effects: eff, arch: mdl.arch };
  };

  // ---------------- 利益冲突与动机计算 ----------------
  Mentor.conflictScore = function (n, m) {
    if (!n || !m || n.id === m.id || n.alive === false || n.status !== "active") return 0;
    var pwN = P.powerOf(n), pwM = P.powerOf(m);
    if (!pwN || !pwM) return 0;
    var sc = 0;
    var nr = U.npcRelGet(n.id, m.id);
    if (nr) sc += U.fin(nr.grudge, 0) * 1.35 - U.fin(nr.like, 0) * 0.55 - U.fin(nr.trust, 0) * 0.25;
    else sc += 8; // 素无深交者之间天然存在位置竞争空间
    // 同一层级/辖区、位次接近 → 争位对手
    if (n.tier === m.tier) sc += 14;
    if (n.jur && m.jur && n.jur === m.jur) sc += 12;
    var dr = Math.abs(U.fin(pwN.rank, 0) - U.fin(pwM.rank, 0));
    if (dr <= 1) sc += 18; else if (dr === 2) sc += 6;
    // 目标相近且想上位
    var gn = U.goalsOf(n, false);
    if (gn && gn.kind === "promote") sc += 14;
    var pm = U.personaModel(n);
    sc += pm.amb * 22 + pm.guile * 10;
    // 同条线争资源或异派系竞争
    if (pwN.deptKey && pwN.deptKey === pwM.deptKey) sc += 9;
    if (n.faction && m.faction && n.faction !== m.faction) sc += 10;
    return Math.max(0, Math.round(sc));
  };

  Mentor.findRivals = function (m, count, opts) {
    var g = window.G; if (!g || !g.world) return [];
    count = count || 4; opts = opts || {};
    var list = g.world.npcs.filter(function (x) {
      return x && x.id !== m.id && !U.isPcId(x.id) && x.alive !== false && x.status === "active" && !x.biz;
    }).map(function (x) { return { n: x, sc: Mentor.conflictScore(x, m) }; });
    list.sort(function (a, b) { return b.sc - a.sc || String(a.n.id).localeCompare(String(b.n.id)); });
    var picked = [];
    var minSc = opts.minScore !== undefined ? opts.minScore : 28;
    for (var i = 0; i < list.length && picked.length < count; i++) {
      if (list[i].sc < minSc && picked.length >= 2) break;
      if (list[i].sc < 15 && picked.length >= 2) break;
      if (!opts.allowClose && list[i].n.closeTag === "boss") continue;
      picked.push(list[i].n);
    }
    return picked;
  };

  function findMotive(initN, m, salt, opts) {
    opts = opts || {};
    if (opts.motiveObj) return opts.motiveObj;
    var rN = U.npcRelGet(initN.id, m.id);
    var sameTier = initN.tier === m.tier;
    var pool = [];
    if (sameTier) pool.push({ code: "position", w: 30, text: initN.name + "与" + m.name + "同在一个层级圈子，下一轮岗位调整里两人对同一个位置都有想法；不把" + m.name + "的势头压下去，他自己的机会就要往后靠" });
    pool.push({ code: "project", w: 24, text: "几个在建项目和资金盘子的安排上，" + m.name + "卡住或改了" + initN.name + "看好的路子，断了后者的进项与人情，结下了实打实的利益冲突" });
    pool.push({ code: "faction", w: 20, text: initN.name + "与" + m.name + "背后各自的圈子在人事和话语权上互相别苗头，" + m.name + "若是再进一步，对方那一摊人都要跟着受挤压" });
    if (rN && U.fin(rN.grudge, 0) >= 20) pool.push({ code: "grudge", w: 18, text: initN.name + "与" + m.name + "早前在一次分工和当众争执里结过梁子，心里一直记着这笔账，等一个能把局面扳过来的时机" });
    var mpw = P.powerOf(m);
    if (mpw && (mpw.isDisc || mpw.isLaw || mpw.formal.investigate >= 40)) pool.push({ code: "cover", w: 22, text: initN.name + "担心" + m.name + "顺着自己分管口子查到的旧线索往下追，宁可先下手把对方的名声和精力拖住，好让那条线查不下去" });
    if (!pool.length) pool.push({ code: "project", w: 1, text: "在一次重点项目分工调整后，" + initN.name + "认为" + m.name + "挡了自己的路，决意找时机给对方制造麻烦" });
    var tot = 0; pool.forEach(function (x) { tot += x.w; });
    var u = U.rng("mot:" + salt + ":" + initN.id + ":" + m.id)() * tot;
    for (var i = 0; i < pool.length; i++) { u -= pool[i].w; if (u <= 0) return { code: pool[i].code, text: pool[i].text }; }
    return { code: pool[0].code, text: pool[0].text };
  }

  // ---------------- 支持者与旧部名单 ----------------
  function buildSupporters(m, excludeIds) {
    var g = window.G; if (!g || !g.world) return { supporters: [], oldGuard: [] };
    var sup = [], old = [];
    var n = g.world.npcs;
    for (var i = 0; i < n.length; i++) {
      var x = n[i];
      if (!x || x.id === m.id || U.isPcId(x.id) || x.alive === false || x.status !== "active") continue;
      if (excludeIds.indexOf(x.id) >= 0) continue;
      var nr = U.npcRelGet(x.id, m.id);
      var b = pairBond(x.id, m.id);
      var warmTie = (b && (b.type === "ally" || b.type === "sworn" || b.type === "patron" || b.type === "fellow") && U.fin(b.w, 0.4) >= 0.35);
      var nrLike = nr ? U.fin(nr.like, 0) : 0;
      if (sup.length < 14 && (nrLike >= 16 || warmTie)) {
        sup.push({ id: x.id, stance: "firm", warmth: U.clamp(nrLike + (warmTie ? 20 : 0), 0, 100) });
      }
      // 旧部：曾受他提携或位置低于他且私交/债务较深的人
      var nrM = U.npcRelGet(m.id, x.id);
      var pwX = P.powerOf(x), pwM = P.powerOf(m);
      if (old.length < 10 && pwX && pwM && pwX.rank < pwM.rank && ((nr && U.fin(nr.debt, 0) <= -1) || (nrM && U.fin(nrM.like, 0) >= 20) || (b && b.type === "patron"))) {
        if (!sup.some(function (s) { return s.id === x.id; })) old.push({ id: x.id, choice: "undecided" });
      }
    }
    // 旧部数量少时补充几位对他评价不错的下属/后辈，仍从真实数据挑选
    if (old.length < 3) {
      for (var j = 0; j < n.length && old.length < 4; j++) {
        var y = n[j];
        if (!y || y.id === m.id || U.isPcId(y.id) || y.alive === false || y.status !== "active" || excludeIds.indexOf(y.id) >= 0) continue;
        if (old.some(function (o) { return o.id === y.id; })) continue;
        var nrY = U.npcRelGet(y.id, m.id);
        var pwy = P.powerOf(y), pwm = P.powerOf(m);
        if (pwy && pwm && pwy.rank <= pwm.rank && nrY && U.fin(nrY.like, 0) >= 5) old.push({ id: y.id, choice: "undecided" });
      }
    }
    return { supporters: sup, oldGuard: old };
  }

  // ---------------- 动态时间轴序列（不固定 10 步） ----------------
  function buildPhaseSeq(ev, opts) {
    opts = opts || {};
    var salt = "seq:" + ev.id + ":" + (opts.salt || "s");
    var openers = U.rng(salt + ":o1")() < 0.55 ? ["rumor"] : ["workAnomaly"];
    if (U.rng(salt + ":o2")() < 0.35) openers.push(openers[0] === "rumor" ? "workAnomaly" : "rumor");
    var mids = [];
    function pushM(k, cond) { if (cond && mids.indexOf(k) < 0) mids.push(k); }
    // 用随机哈希给候选中段排序，挑选 2–5 个符合本局性质的节点
    var cands = [
      { k: "supportersWait", s: U.rng(salt + ":m1")(), ok: true },
      { k: "tiesAdjust", s: U.rng(salt + ":m2")(), ok: true },
      { k: "absentMeeting", s: U.rng(salt + ":m3")(), ok: true },
      { k: "oldGuardChoice", s: U.rng(salt + ":m4")(), ok: true },
      { k: "procedureStart", s: U.rng(salt + ":m5")(), ok: ev.flags.pattern !== "whisperWar" || U.rng(salt + ":mw")() < 0.45 },
      { k: "losePower", s: U.rng(salt + ":m6")(), ok: true },
      { k: "develop", s: U.rng(salt + ":m7")(), ok: U.rng(salt + ":md")() < 0.65 }
    ].filter(function (x) { return x.ok; });
    cands.sort(function (a, b) { return a.s - b.s; });
    var pickN = 2 + Math.floor(U.rng(salt + ":pn")() * 4); // 2–5 个中段
    for (var i = 0; i < cands.length && mids.length < pickN; i++) mids.push(cands[i].k);
    // 因果顺序微调：procedureStart 若存在必须排在 losePower 之前（先启动程序再失权限更常见；少数闪电战可反过来）
    var ip = mids.indexOf("procedureStart"), il = mids.indexOf("losePower");
    if (ip >= 0 && il >= 0 && il < ip && U.rng(salt + ":order")() > 0.22) {
      mids.splice(il, 1); mids.splice(ip, 0, "losePower");
    }
    return openers.concat(mids); // 不含 settle，长度 2–7（settle 落幕时加入 → 总长度 3–8，有时更短/直接收尾）
  }

  // 判断某节点在当前真实局势下是否应当跳过（不是每个危机都要挨这十刀）
  function shouldSkipPhase(ev, m, key) {
    var f = ev.flags, pc = f.patronCrisis;
    if (!m || m.alive === false) return true;
    if (U.isTerminal(ev.status)) return true;
    switch (key) {
      case "procedureStart":
        // 未开案且仍是外围放风路线时，正式程序可能根本没启动 → 跳过该节点
        if (!f.caseOpened && f.pattern === "whisperWar" && ev.stage !== "procedure") return true;
        if (!f.caseOpened && f.intakeAttempts === 0 && ev.stage !== "procedure" && f.whisperHeat < 25) return true;
        return false;
      case "losePower":
        // 权限削减未发生且程序也没实质启动 → 跳过
        if (m.udPowerCutUntil && m.udPowerCutUntil > U.ym()) return false;
        if (f.caseOpened || ev.stage === "pressure") return false;
        return U.chance(0.55, "skipLP:" + ev.id + ":" + pc.phaseIdx);
      case "absentMeeting":
        // 会议缺席节点：若他人还在正常主持会议就不硬写缺席；概率性跳过
        if (m.status === "active" && !f.caseOpened && U.chance(0.35, "skipAM:" + ev.id + ":" + pc.phaseIdx)) return true;
        return false;
      default:
        return false;
    }
  }

  // 玩家在当前位置能否亲自察觉这个节点的发生（会议权限/信息权限/私交亲疏）
  function playerNoticesPhase(ev, m, key) {
    var pc = ev.flags.patronCrisis;
    var pwP = P.powerOf("pc");
    var rel = U.call("getRel", [m.id], null) || { like: 0, trust: 0, known: 0 };
    switch (key) {
      case "absentMeeting":
        // 进得去会场的人亲眼看到座位空着；进不去的人只能听别人会后提一嘴（而且未必听准）
        if (pwP.formal.meeting >= 35) return { noticed: true, precise: true, text: "那天的正式会议上，你亲眼看见" + m.name + "的位置空着——以往这种会他从不缺席。" };
        var hearP = 0.28 + U.fin(rel.known, 0) * 0.005;
        if (U.chance(hearP, "absh:" + ev.id + ":" + U.ym())) return { noticed: true, precise: false, infoType: "heard", src: "会后同事的闲话", text: "散会后听两个同事咬耳朵，说前头开大会的时候好像没见着" + m.name + "露面，到底怎么回事谁也说不准。" };
        return { noticed: false };
      case "procedureStart":
        if (ev.flags.caseOpened || m.status === "investigate") return { noticed: true, precise: true, infoType: "worldFact", src: "单位公开动向与正式通报", text: m.name + "被组织请去谈话核查，正常工作已经停下——这件事瞒不住了。" };
        if (pwP.formal.info >= 40 || U.chance(0.25 + U.fin(rel.trust, 0) * 0.004, "psn:" + ev.id + ":" + U.ym())) return { noticed: true, precise: false, infoType: "heard", src: "机关里传来的口风", text: "有在机关里管事的朋友悄悄跟你递话：关于" + m.name + "的书面材料已经往上走了，有没有下文还要等。" };
        return { noticed: false };
      case "losePower":
        if (pc.powerCutApplied) {
          if (pwP.formal.meeting >= 35 || U.fin(rel.known, 0) >= 15) return { noticed: true, precise: true, text: "最近几项人事与审批单子流转下来，" + m.name + "原来签字算数的几个口子都改了归口，他手里能拍板的权责明显被切走了一块。" };
          return { noticed: true, precise: false, infoType: "heard", src: "日常工作的风声", text: "听办事的同志念叨，" + m.name + "那边不少事现在都推给别人定，不像从前那样说一不二了。" };
        }
        return { noticed: false };
      case "rumor":
        if (U.chance(0.55 + U.fin(rel.like, 0) * 0.004, "rumN:" + ev.id + ":" + pc.phaseIdx)) return { noticed: true, precise: false, infoType: "rumor", src: "同事私下闲聊与风闻", text: "近来单位内外关于" + m.name + "的风言风语多了起来，有人半开玩笑地说他「日子未必有表面上那么顺」，再问是谁说的又都不肯认。" };
        return { noticed: false };
      case "workAnomaly":
        if (pwP.formal.info >= 35 || U.fin(rel.known, 0) >= 8) return { noticed: true, precise: true, infoType: "witnessed", src: "日常公文流转与工作观察", text: "你手头经手的公事里看出些不对：" + m.name + "批过的几件事被上头压着没有回音，另有两位熟悉的骨干最近被临时抽去帮别的口子干活。" };
        return { noticed: true, precise: false, infoType: "heard", src: "办公室里的日常见闻", text: "你发现" + m.name + "最近开会回来脸色总不太好，办公室里送进去的文件退出来时也慢了不少。" };
      default:
        // 支持者观望、关系调整、旧部选择、进一步发展等：只有接触得到相关信息的人才看得到
        if (U.chance(0.22 + pwP.formal.info * 0.004 + U.fin(rel.trust, 0) * 0.003, "genN:" + ev.id + ":" + key + ":" + pc.phaseIdx)) {
          var genTxt = {
            supportersWait: "你留意到从前爱围着" + m.name + "转的几位熟面孔，最近在他面前不如往日热络了，碰上话题都绕着走。",
            tiesAdjust: "圈子里的人情风向变得微妙：平时跟" + m.name + "走得近的个别人，开始有意无意跟别人解释「其实我们也就是一般工作往来」。",
            oldGuardChoice: "跟他多年的几位旧部下最近的态度有了分化，有人照样登门，也有人已经刻意避嫌。",
            develop: "围绕" + m.name + "的这摊子事又有了新动静，外面的议论忽紧忽慢，让人摸不准上头到底是什么意思。"
          }[key] || (m.name + "那边近来似乎有了些新变化。");
          return { noticed: true, precise: false, infoType: "heard", src: "日常来往中的观察", text: genTxt };
        }
        return { noticed: false };
    }
  }

  function recordPhaseEntry(ev, key, extra) {
    var pc = ev.flags.patronCrisis, m = U.personObj(pc.mentorId);
    var def = PHASE_MAP[key] || { n: key, dur: 2 };
    var n = playerNoticesPhase(ev, m, key);
    var item = {
      k: key, n: def.n, ym: U.ym(), y: U.absY(), m: curM(),
      text: extra && extra.fullText ? extra.fullText : (n.text || (m.name + "这边出现了「" + def.n + "」的动向。")),
      playerText: n.text || "", noticed: !!n.noticed, precise: !!n.precise,
      infoType: n.infoType || (n.precise ? "witnessed" : "heard"), src: n.src || "后续整理的事件记录",
      skipped: false
    };
    pc.phaseHistory.push(item);
    if (pc.phaseHistory.length > 40) pc.phaseHistory.shift();
    if (item.noticed && item.playerText) {
      U.evKnow(ev, "ph_" + key + "_" + item.ym, item.playerText, item.src, n.precise ? 82 : (item.infoType === "rumor" ? 38 : 54), { infoType: item.infoType, channel: n.precise ? "workReport" : "coworker" });
    }
    U.evHistory(ev, "mentorPhase", "失势时间轴进入「" + def.n + "」：" + item.text);
    return item;
  }

  function enterPhaseEffects(ev, key) {
    var f = ev.flags, pc = f.patronCrisis, m = U.personObj(pc.mentorId);
    var initN = U.personObj(f.proposerId || ev.roles.proposer[0]);
    if (!m) return;
    var i, s, x, mdl;
    switch (key) {
      case "rumor":
        f.whisperHeat = U.clamp(U.fin(f.whisperHeat, 0) + 5 + Math.floor(U.rand("rumH:" + ev.id + pc.phaseIdx) * 5), 0, 100);
        U.call("pushRumor", ["insider", "近来有些关于" + m.name + "的闲话在水面上漂，说得有鼻子有眼，细问又没个实据。", 1, [m.id]], null);
        // 给玩家打包一条带失真的传播版本到知识网络，供打听接口流转
        seedRumorPacket(ev, "rumor_" + U.ym(), "外面近来在传" + m.name + "的一些事，版本七零八落，有人故意往难处说得不堪。", "关于" + m.name + "的一些风言风语（未经证实）", 2);
        break;
      case "workAnomaly":
        m.udWorkAnomalyUntil = U.ym() + 3;
        m.stress = U.clamp(U.fin(m.stress, 30) + 6, 0, 100);
        break;
      case "supportersWait":
        var watchingCnt = 0, firmCnt = 0;
        for (i = 0; i < pc.supporters.length; i++) {
          s = pc.supporters[i];
          x = U.personObj(s.id); if (!x || x.alive === false) continue;
          mdl = U.personaModel(x);
          if (s.stance === "firm" && U.chance(U.clamp(0.35 + (0.6 - mdl.risk) * 0.6 - pc.supporterBonus * 0.12, 0.08, 0.75), "supW:" + ev.id + ":" + s.id + ":" + pc.phaseIdx)) {
            s.stance = "watching";
            touchNpc(s.id, m.id, { like: -4, trust: -3 }, "风声越来越紧，先收一收与" + m.name + "的公开来往", ev.id);
          }
          if (s.stance === "watching") watchingCnt++; else if (s.stance === "firm") firmCnt++;
        }
        if (firmCnt === 0 && watchingCnt > 0) f.defense.support = Math.max(0, U.fin(f.defense.support, 0) - 3);
        break;
      case "absentMeeting":
        m.stress = U.clamp(U.fin(m.stress, 30) + 4, 0, 100);
        break;
      case "tiesAdjust":
        var touched = 0;
        for (i = 0; i < pc.supporters.length && touched < 2; i++) {
          s = pc.supporters[i];
          if (s.stance === "firm") continue;
          var sn = U.personObj(s.id); if (!sn || sn.alive === false) continue;
          touchNpc(s.id, m.id, { like: -6, trust: -8 }, "为避免受牵连，刻意与" + m.name + "保持一段距离", ev.id);
          if (initN) touchNpc(s.id, initN.id, { like: 7, trust: 5 }, "看清风向，开始主动向" + initN.name + "那边靠拢", ev.id);
          if (s.stance === "watching" && U.chance(0.5, "ta:" + ev.id + ":" + s.id)) s.stance = "distancing";
          touched++;
        }
        break;
      case "procedureStart":
        pc.procedureNotedYm = U.ym();
        break;
      case "losePower":
        // 只有局势真的推到压力/程序阶段或有过半压力时才削减实权，且通过 powerOf 实时生效
        if (f.caseOpened || ev.stage === "pressure" || U.chance(0.4 + U.fin(f.whisperHeat, 0) * 0.004, "lpApply:" + ev.id + ":" + pc.phaseIdx)) {
          m.udPowerCutRatio = 0.4 + U.rand("lpR:" + ev.id + pc.phaseIdx) * 0.2;
          m.udPowerCutUntil = U.ym() + 8 + Math.floor(U.rand("lpD:" + ev.id) * 5);
          pc.powerCutApplied = true;
          m.stress = U.clamp(U.fin(m.stress, 30) + 8, 0, 100);
        }
        break;
      case "oldGuardChoice":
        for (i = 0; i < pc.oldGuard.length; i++) {
          var og = pc.oldGuard[i];
          if (og.choice !== "undecided") continue;
          var ogn = U.personObj(og.id); if (!ogn || ogn.alive === false) continue;
          mdl = U.personaModel(ogn);
          var nrO = U.npcRelGet(og.id, m.id);
          var debtW = nrO ? Math.max(0, -U.fin(nrO.debt, 0)) * 5 : 0;
          var bondO = nrO ? U.fin(nrO.like, 0) * 0.45 + U.fin(nrO.trust, 0) * 0.3 : 15;
          var pressure = (f.caseOpened ? 38 : 12) + (pc.powerCutApplied ? 14 : 0) + f.whisperHeat * 0.5;
          var persuade = og.persuaded ? 22 : 0;
          var standScore = bondO + debtW + persuade + mdl.warm * 25 + mdl.probity * 15 - pressure - mdl.risk * 12;
          if (standScore >= 38) {
            og.choice = "stoodBy";
            touchNpc(og.id, m.id, { like: 8, trust: 10 }, "在他最难的时候仍然照常登门，没有改口", ev.id);
            f.defense.support = U.clamp(U.fin(f.defense.support, 0) + 5, 0, 100);
            if (pc.persuadedAny) pc.highBackerIds.indexOf(og.id) >= 0 && (pc.supportScore += 3);
          } else if (standScore >= 8 || mdl.weights.cautious > 0.45) {
            og.choice = "keptDistance";
            touchNpc(og.id, m.id, { like: -6, trust: -4 }, "家里还有一摊子事要顾，这段时间先少登几次门避避嫌", ev.id);
          } else {
            og.choice = "switched";
            touchNpc(og.id, m.id, { like: -20, trust: -22, grudge: 8 }, "眼看风向不对，迅速改了口风，与他划清界限", ev.id);
            if (initN) touchNpc(og.id, initN.id, { like: 14, trust: 10 }, "改投新靠山，主动把旧主那边的一些底细透了过去", ev.id);
            f.defense.support = Math.max(0, U.fin(f.defense.support, 0) - 6);
            f.distrust = Math.max(0, U.fin(f.distrust, 0) - 3); // 旧部倒戈交出的内情让对手心里更有底
          }
        }
        break;
      case "develop":
        // 三种真实转折之一：对手内部生隙 / 上级压住节奏暂缓 / 对手借势再加一把火
        var uDev = U.rng("dev:" + ev.id + ":" + pc.phaseIdx + ":" + U.ym())();
        if (uDev < 0.34) {
          f.distrust = U.clamp(U.fin(f.distrust, 0) + 12, 0, 100);
          f.cohesion = Math.max(10, U.fin(f.cohesion, 70) - 10);
          U.evHistory(ev, "develop", "参与串联的人见事情迟迟拿不下来，私下开始互相埋怨、各留退路");
        } else if (uDev < 0.62 && ev.status === "active" && !f.caseOpened) {
          U.evPause(ev, "上面一位说话有分量的人打了招呼，要求先把手头正事稳住，有些争议放一放再看");
          pc.pausedUntilYm = U.ym() + 2;
          U.evHistory(ev, "develop", "事件因外力要求暂缓推进，进入为期两个月的观察搁置期");
        } else {
          f.whisperHeat = U.clamp(U.fin(f.whisperHeat, 0) + 9, 0, 100);
          f.monthsInStage = U.fin(f.monthsInStage, 0) + 1;
          U.evHistory(ev, "develop", "对手见外围反应尚可，顺势又把话题热度往上推了一把");
        }
        break;
    }
  }

  function stepTimeline(ev, forceStep) {
    var f = ev.flags, pc = f.patronCrisis, m = U.personObj(pc.mentorId);
    if (!pc || U.isTerminal(ev.status) || ev.status === "paused") return;
    if (!m || m.alive === false) return;
    var now = U.ym();
    // 若序列里本来没包含 procedureStart 但 plot 真开案了 → 动态插入程序节点，保证时间轴忠实于真实程序
    if (f.caseOpened && pc.phaseSeq.indexOf("procedureStart") < 0 && pc.phaseHistory.filter(function (x) { return x.k === "procedureStart" && !x.skipped; }).length === 0) {
      pc.phaseSeq.splice(Math.min(pc.phaseIdx + 1, pc.phaseSeq.length), 0, "procedureStart");
    }

    pc.monthsInPhase = U.fin(pc.monthsInPhase, 0) + 1;
    var guard = 0;
    while (guard++ < 4) {
      var key = pc.phaseSeq[pc.phaseIdx];
      if (!key) { pc.cooling = true; return; } // 中间节点走完但真实 plot 还没出结果：维持僵局继续等真实 plot
      if (shouldSkipPhase(ev, m, key)) {
        pc.skippedCount = U.fin(pc.skippedCount, 0) + 1;
        U.evHistory(ev, "phaseSkip", "「" + PHASE_MAP[key].n + "」这一步在本局条件下未发生，跳过");
        pc.phaseIdx++; pc.monthsInPhase = 0; pc.phaseStartYm = now;
        pc.phaseDur = PHASE_MAP[pc.phaseSeq[pc.phaseIdx] || "develop"].dur;
        continue;
      }
      if (pc.curPhaseEntered !== true || forceStep) {
        pc.curPhaseEntered = true;
        pc.phaseStartYm = now;
        pc.phaseDur = Math.max(1, PHASE_MAP[key].dur + Math.floor(U.rand("pdur:" + ev.id + key + pc.phaseIdx) * 3) - 1);
        enterPhaseEffects(ev, key);
        recordPhaseEntry(ev, key, {});
        return;
      }
      if (pc.monthsInPhase >= pc.phaseDur || forceStep) {
        pc.phaseIdx++; pc.monthsInPhase = 0;
        pc.curPhaseEntered = false;
        continue;
      }
      return;
    }
  }

  // ---------------- 启动/挂接「针对提携领导的危机」 ----------------
  function seedRumorPacket(ev, topicSuffix, factText, publicText, secrecy) {
    if (!Int || !Int.packetCreate) return null;
    var topicKey = (ev.flags.patronCrisis && ev.flags.patronCrisis.infoTopicKey) || ("topic_ev_" + ev.id);
    var pk = Int.packetCreate({
      topicKey: topicKey + "_" + topicSuffix,
      factText: factText, publicText: publicText || factText,
      people: (ev.flags.patronCrisis && ev.flags.patronCrisis.rivalIds || []).slice(),
      secrecy: secrecy === undefined ? 2 : secrecy, cred: 58, infoType: "npcKnown",
      truth: "unverified", evId: ev.id, maxSpread: 80
    });
    return pk;
  }

  function setupIntelPackets(ev, initN, m) {
    if (!Int || !Int.packetCreate) return;
    var pc = ev.flags.patronCrisis;
    pc.infoTopicKey = "mc_" + ev.id;
    // 1) 核心圈内流传的「内情版本」：只发给发起者与核心参与者，版本反映他们各自的动机/认知
    var coreText = "围绕" + m.name + "的这桩事是" + initN.name + "牵头张罗的，材料按「" + ((Pl.materialInfo(ev.flags.materialType) || {}).n || "书面材料") + "」的路子凑出来递上去的，目的就是想让他这次栽个跟头、再也起不来";
    var pktCore = Int.packetCreate({
      topicKey: pc.infoTopicKey, factText: coreText, publicText: m.name + "最近在工作安排上有了些新的变动。",
      people: [initN.id], secrecy: 3, cred: 74, infoType: "npcKnown", truth: "verified", evId: ev.id, maxSpread: 120
    });
    var coreReceivers = [];
    (ev.roles.participant || []).forEach(function (id) { if (id !== pc.mentorId && coreReceivers.indexOf(id) < 0) coreReceivers.push(id); });
    if (coreReceivers.length) {
      Int.transmit(pktCore, "privateTalk", initN.id, coreReceivers, { maxDeliver: 12, nonce: 1 });
      // 对玩家提防心重的人设置刻意隐瞒
      coreReceivers.forEach(function (rid) {
        var rn = U.personObj(rid); if (!rn) return;
        var rm = U.personaModel(rn);
        if (rm.weights.cautious > 0.42 || U.fin(rm.guile, 0.5) > 0.55) Int.setConceal(rid, "pc", pc.infoTopicKey, 18, "不想把自己卷进去，对不相熟的人守口如瓶");
      });
    }
    // 2) 外围放风版本（whisperWar 或 channel 阶段）：经人际网络向外传，带渠道自然失真与对手刻意引导
    var outerFact = "听说" + m.name + "在那几件事上手脚未必干净，上头已经有人看不惯了，只是具体哪一笔还说不准";
    var pktOuter = Int.packetCreate({
      topicKey: pc.infoTopicKey + "_outer", factText: outerFact, publicText: "关于" + m.name + "，近来外面有些议论。",
      people: [m.id], secrecy: 1, cred: 42, infoType: "rumor", truth: "unverified", evId: ev.id, maxSpread: 160, mislead: true
    });
    pc.outerTopicKey = pc.infoTopicKey + "_outer";
    var outerPool = (window.G.world.npcs || []).filter(function (x) {
      return x && x.alive !== false && x.status === "active" && x.id !== m.id && x.id !== initN.id && coreReceivers.indexOf(x.id) < 0;
    }).slice(0, 10).map(function (x) { return x.id; });
    if (outerPool.length) Int.transmit(pktOuter, "network", initN.id, outerPool, { maxDeliver: 10, mislead: true, nonce: 2 });
    pc.knowerIdsHint = outerPool;
  }

  function attachToPlot(ev, opts) {
    opts = opts || {};
    if (!ev || ev.kind !== "plot" || !ev.flags || !ev.flags.targetId) return null;
    var f = ev.flags, m = U.personObj(f.targetId);
    if (!m || m.alive === false) return null;
    var pc0 = f.patronCrisis;
    if (pc0 && !U.isTerminal(ev.status)) {
      if (opts.rivalIds && Array.isArray(opts.rivalIds)) {
        opts.rivalIds.forEach(function (rid) { if (pc0.rivalIds.indexOf(rid) < 0) pc0.rivalIds.push(rid); });
      }
      return ev;
    }
    // 确认目标是玩家的真实提携对象/前辈
    if (!opts.force && !Mentor.isMentor(m.id) && !isPlayerTiedTo(m.id)) return null;
    var rec = Mentor.ensureMentor(m, { bond: !!opts.makeBond });
    if (!rec) return null;
    // 若他在此之前尚未留下真实提携事迹且调用方要求补足（或开局熟人前辈正式结交），现场实际发生 2 次真实帮助
    if (opts.seedGrace !== false && rec.deeds.length < 2 && m.status === "active") {
      var kinds = opts.graceKinds || ["opportunity", "explainFor", "guide"];
      for (var gi = 0; gi < 2 && rec.deeds.length < 2; gi++) Mentor.grantDeed(m.id, kinds[gi % kinds.length], { salt: "seedG:" + m.id + ":" + gi });
    }

    var initN = U.personObj(ev.roles.proposer[0]) || U.personObj(opts.initiatorId);
    if (!initN || initN.id === m.id) return null;
    var initId = initN.id;
    var rivals = [];
    if (opts.rivalIds && Array.isArray(opts.rivalIds)) {
      opts.rivalIds.forEach(function (rid) {
        var rn = U.personObj(rid);
        if (rn && rn.alive !== false && rn.status === "active" && rid !== m.id && rid !== initId && rivals.indexOf(rid) < 0) rivals.push(rid);
      });
    }
    var moreRivals = Mentor.findRivals(m, 4, { minScore: 20 }).map(function (x) { return x.id; });
    for (var ri = 0; moreRivals.length && rivals.length < 2; ri++) {
      var mid = moreRivals[ri];
      if (mid !== initId && rivals.indexOf(mid) < 0) rivals.push(mid);
    }
    var exclude = rivals.concat([initId, m.id]);
    var supO = buildSupporters(m, exclude);

    // 让至少 2 名利益冲突者真实进入角色账并标注各自认知层次（绝不人人全知）
    var rivalMotives = [];
    U.evRole(ev, "participant", initId, ev.motives[initId] || "牵头针对" + m.name);
    f.participantBelief = f.participantBelief || {};
    f.participantBelief[initId] = "full";
    if (rivals.indexOf(initId) < 0) rivals.unshift(initId);
    for (var i = 1; i < rivals.length; i++) {
      var rid = rivals[i], rn = U.personObj(rid); if (!rn) continue;
      var rsc = Mentor.conflictScore(rn, m);
      var rmotive = "因与" + m.name + "存在" + (rsc >= 50 ? "直接的位子与利益冲突" : "圈子与工作上的嫌隙") + "而卷入";
      U.evRole(ev, "participant", rid, rmotive);
      ev.motives[rid] = rmotive;
      rivalMotives.push(rn.name + "：" + rmotive);
      var rr = roll("rbel:" + ev.id + ":" + rid, opts);
      // 若材料本身偏捏造且对方性格谨慎正直，他更可能被蒙在鼓里（lied）；野心大又和发起者近的更可能是 full/partial
      var mt = f.materialType;
      var b = rr < 0.38 ? "partial" : (rr < 0.62 && mt === "fabricated" ? "lied" : (rr < 0.78 ? "lied" : "full"));
      f.participantBelief[rid] = b;
      touchNpc(rid, m.id, { grudge: 6, trust: -4 }, "因为各自的利益盘算，对" + m.name + "渐生敌意", ev.id);
    }
    if (rec.deeds.length && !rec.deeds.some(function (d) { return d.graceAppliedInPlot; })) {
      // 无（只有确定是玩家亲身经历的真实事迹才进快照）
    }
    var graceSnap = rec.deeds.slice(0, 12).map(function (d) { return { k: d.k, label: d.label, text: d.text, y: d.y, m: d.m, ym: d.ym }; });

    f.patronCrisis = {
      mentorId: m.id, initiatorId: initId, rivalIds: rivals.slice(0, 8), rivalMotives: rivalMotives,
      graceSnapshot: graceSnap,
      supporters: supO.supporters, oldGuard: supO.oldGuard,
      phaseSeq: buildPhaseSeq(ev, opts), phaseIdx: 0, monthsInPhase: 0, phaseStartYm: U.ym(),
      phaseDur: 2, curPhaseEntered: false, phaseHistory: [], skippedCount: 0, cooling: false,
      cooldowns: {}, playerActions: [], pendingGather: [], clues: [], docsPreserved: [], highBackerIds: [],
      riskExposure: 0, careerPressure: 0, supportScore: 0, orgAttention: 0, exposeWeight: 0,
      supporterBonus: 0, publicSupportTimes: 0, inquiresDone: 0, warningsGiven: 0, silentTimes: 0,
      gatherCount: 0, reportUpCount: 0, askHelpCount: 0, contactSupCount: 0, preserveCount: 0,
      knowsMore: false, leakSourceExposed: false, powerCutApplied: false, pausedUntilYm: 0,
      closed: false, exit: null, aftermathPlayer: [], firstPerceivedYm: 0, lastSenseYm: 0
    };
    // 9 类行动写进统一事件结构 ev.actions（供第 8 阶段通用界面渲染）
    ev.actions = Mentor.ACTS9.map(function (a) {
      return { id: a.id, label: a.label, perm: a.perm, minScore: a.minScore || 0, cost: Object.assign({}, a.cost), risk: a.risk, kind: a.id, once: false, usedYm: null };
    });
    ev.playerRelated = true;
    rec.lastCrisisYm = U.ym();
    setupIntelPackets(ev, initN, m);
    U.evHistory(ev, "mentorCrisisStart", "这场围绕" + m.name + "的风波与玩家有过提携之恩的前辈有关，玩家在有限权限下将不得不面对自己的选择");

    // 起始立刻给一条非常含蓄的初始体感（不含真凶与材料性质）；若调用方指定 playerKnownText 则用它
    if (opts.playerKnownText) {
      U.evKnow(ev, "mc_init_known", opts.playerKnownText, opts.playerKnownSrc || "你与前辈的日常接触", 68, { infoType: "witnessed", channel: "privateTalk" });
      pc.firstPerceivedYm = U.ym();
    }
    return ev;
  }
  Mentor.attachToPlot = attachToPlot;

  function isPlayerTiedTo(npcId) {
    var rel = U.call("getRel", [npcId], null);
    if (rel && U.fin(rel.like, 0) >= 25 && U.fin(rel.trust, 0) >= 35) return true;
    var b = pairBond(U.PC_ID(), npcId);
    return !!(b && (b.type === "patron" || b.type === "ally" || b.type === "sworn"));
  }

  Mentor.startMentorCrisis = function (opts) {
    opts = opts || {};
    var g = window.G; if (!g || !g.world) return null;
    var m = U.personObj(opts.mentorId || opts.mentor);
    if (!m || m.alive === false || m.status !== "active") {
      // 未指定 mentor 时自动挑一位玩家有真实提携关系且在职的领导
      if (!opts.mentorId && !opts.mentor) m = pickNaturalMentor();
      if (!m || m.alive === false || m.status !== "active") return null;
    }
    if (!Mentor.isMentor(m.id) || opts.ensureMentor !== false) Mentor.ensureMentor(m, { w: 0.6 });

    var initN = opts.initiatorId ? U.personObj(opts.initiatorId) : null;
    var rivalsN = [];
    if (opts.rivalIds && Array.isArray(opts.rivalIds)) {
      opts.rivalIds.forEach(function (rid) { var rn = U.personObj(rid); if (rn && rn.id !== m.id && (!initN || rn.id !== initN.id)) rivalsN.push(rn); });
    }
    if (!initN) {
      var found = Mentor.findRivals(m, 4, { minScore: opts.minConflict || 22 });
      for (var fi = 0; fi < found.length && rivalsN.length < 2; fi++) {
        if (!initN) { initN = found[fi]; continue; }
        if (found[fi].id !== initN.id && rivalsN.indexOf(found[fi]) < 0) rivalsN.push(found[fi]);
      }
      if (opts.initiatorId && !initN) initN = U.personObj(opts.initiatorId);
    }
    if (!initN || initN.id === m.id || initN.alive === false || initN.status !== "active") return null;
    // 确保至少还有 1 名额外冲突者（合计对手阵营 ≥2 人）
    if (rivalsN.length < 1) {
      var extra = Mentor.findRivals(m, 6, { minScore: 10 }).filter(function (x) { return x.id !== initN.id; });
      if (extra.length) rivalsN.push(extra[0]);
    }
    var rivalIds = rivalsN.map(function (x) { return x.id; });
    if (rivalIds.indexOf(initN.id) >= 0) rivalIds = rivalIds.filter(function (id) { return id !== initN.id; });
    var allRivalIds = [initN.id].concat(rivalIds);

    var mot = findMotive(initN, m, "motive:" + m.id + ":" + initN.id, opts);
    var ev = Pl.startPlot(initN, m, {
      pattern: opts.pattern || null,
      materialType: opts.materialType || undefined,
      motiveObj: mot,
      playerRelated: true,
      silent: true,
      allowParallel: !!opts.allowParallel,
      force: !!opts.force,
      maxMonths: opts.maxMonths || 32
    });
    if (!ev) return null;
    ev.motives[initN.id] = mot.text;
    return attachToPlot(ev, {
      rivalIds: allRivalIds.filter(function (id) { return id !== m.id; }),
      makeBond: true, seedGrace: opts.seedGrace !== false, graceKinds: opts.graceKinds,
      playerKnownText: opts.playerKnownText, playerKnownSrc: opts.playerKnownSrc,
      salt: opts.salt || "mc"
    });
  };

  function pickNaturalMentor() {
    var g = window.G; if (!g || !g.world) return null;
    var best = null, bestSc = -1e9;
    for (var i = 0; i < g.world.npcs.length; i++) {
      var x = g.world.npcs[i];
      if (!x || x.alive === false || x.status !== "active" || !Mentor.isMentor(x.id)) continue;
      var r = Mentor.getMentorRec(x.id, false);
      if (!r || r.broke || r.deeds.length < 1) continue;
      var sc = r.deeds.length * 6 + U.fin(U.call("getRel", [x.id], {}).like, 0) - U.fin(x.age, 50) * 0.2;
      if (sc > bestSc) { bestSc = sc; best = x; }
    }
    return best;
  }

  Mentor.activeCrises = function (opts) {
    opts = opts || {};
    return U.evList(function (ev) {
      return ev.flags && ev.flags.patronCrisis && (opts.all ? true : (ev.status === "active" || ev.status === "paused"));
    });
  };
  Mentor.crisisOf = function (evOrId) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (ev && ev.flags && ev.flags.patronCrisis) return ev;
    if (ev) return null;
    var s = String(evOrId || "");
    var list = Mentor.activeCrises({ all: true });
    for (var i = 0; i < list.length; i++) if (list[i].id === s) return list[i];
    return null;
  };
  Mentor.crisesForMentor = function (mentorId) {
    return U.evList(function (ev) { return ev.flags && ev.flags.patronCrisis && ev.flags.patronCrisis.mentorId === mentorId; });
  };

  // ---------------- 权限校验：低职不能直接调查 ----------------
  Mentor.canDirectInvestigate = function (evOrId) {
    var pw = P.powerOf("pc");
    var ev = Mentor.crisisOf(evOrId);
    if (!pw || !pw.alive || pw.status !== "active") {
      return { ok: false, perm: "investigate", have: pw ? pw.formal.investigate : 0, need: 45, why: "你目前不在正常履职状态，更谈不上组织调查。" };
    }
    var minS = 45;
    var chk = P.checkAction({ actor: "pc", target: ev ? ev.flags.targetId : undefined, kind: "openCase", perm: "investigate", minScore: minS, procedure: { needProcedureDone: false } });
    var ok = pw.formal.investigate >= minS && pw.isDisc;
    // 非纪检条线但正式 investigate 分极高且有明确授权时才算能办
    if (!ok && pw.formal.investigate >= 60 && chk && chk.ok) ok = true;
    var why = ok ? "你在纪检监察职责与权限范围内，可按程序申请调阅核查。" :
      ("你没有独立调查这桩事的权限：你的正式调查权限为 " + pw.formal.investigate + "（需 ≥" + minS + " 且在纪检监察办案条线/取得授权），也不能命令纪委立案、进保密会议室或调阅专案组卷宗。你能做的只有私下提醒、打听、找凭证、请人帮忙、向有权限部门反映等有限动作。");
    return { ok: ok, perm: "investigate", have: pw.formal.investigate, need: minS, why: why, explain: chk && !ok ? P.explainBlock(chk) : "" };
  };
  Mentor.directInvestigate = function (evOrId, opts) {
    var chk = Mentor.canDirectInvestigate(evOrId);
    var ev = Mentor.crisisOf(evOrId);
    if (!chk.ok) {
      if (ev) U.evHistory(ev, "playerBlocked", "玩家试图直接调查，因权限不足被挡回（调查权限 " + chk.have + "/" + chk.need + "）");
      return { ok: false, code: "noPower", why: chk.why, perm: "investigate", have: chk.have, need: chk.need, canDo: Mentor.ACTS9.map(function (a) { return a.id; }) };
    }
    // 即便有权限也不能直接开天眼：只能走证据核验与正式程序查询
    var view = Int ? Int.evidenceViewForPlayer(opts && opts.docId) : null;
    return { ok: true, code: "authorizedAccess", why: chk.why, evidence: (view && view.ok) ? view : null };
  };

  // ---------------- 行动可用性预检（供 UI 与测试查询） ----------------
  Mentor.canAct = function (evOrId, actId, opts) {
    opts = opts || {};
    var ev = Mentor.crisisOf(evOrId);
    var a = ACT_MAP[actId];
    if (!ev) return { ok: false, code: "noCrisis", why: "没有找到这起与你有关系的风波事件" };
    if (!a) return { ok: false, code: "unknownAct", why: "未知行动：" + actId };
    var f = ev.flags, pc = f.patronCrisis, m = U.personObj(pc.mentorId);
    var now = U.ym(), g = window.G;
    if (pc.closed || U.isTerminal(ev.status)) return { ok: false, code: "closed", why: "这件事已经有了结果，如今能做的是回看当时的完整记录与留存材料。" };
    if (ev.status === "paused" && actId !== "keepSilent" && actId !== "preserveDocs") return { ok: false, code: "paused", why: "事情眼下暂缓推进，主动出击使不上力（仍可保存手头材料，或静观其变）。" };
    if ((!m || m.alive === false) && actId !== "keepSilent" && actId !== "preserveDocs") return { ok: false, code: "mentorGone", why: "他已经不在了，这些补救动作也递不到他手里了。" };
    var cdUntil = U.fin(pc.cooldowns[actId], 0);
    if (!opts.ignoreCooldown && cdUntil > now) return { ok: false, code: "cooldown", nextYm: cdUntil, why: "这阵子刚做过一次（" + (cdUntil - now) + " 个月后再试更合适），动作太密容易招人注意。" };
    var eCost = U.fin(a.cost.energy, 0);
    if (!opts.ignoreEnergy && U.fin(g.energy, 50) < eCost) return { ok: false, code: "noEnergy", why: "精力不够（需 " + eCost + " 点精力），连着操心这些事你也撑不住。" };
    return { ok: true, act: a, cost: a.cost, risk: a.risk, cooldown: a.cooldown };
  };

  // 收集可随行动一并提交的线索 id 列表
  function selectedClueIds(pc, opts) {
    if (opts && Array.isArray(opts.clueIds)) return opts.clueIds.slice();
    if (opts && opts.useClues === false) return [];
    return pc.clues.filter(function (c) { return c.kind !== "rumorOnly"; }).map(function (c) { return c.id; });
  }
  function getCluesByIds(pc, ids) {
    return pc.clues.filter(function (c) { return ids.indexOf(c.id) >= 0; });
  }
  function cluePlayerDesc(c) { return c.playerDesc || c.label || "一条线索"; }

  function recordPlayerAction(ev, actId, out, costPaid) {
    var pc = ev.flags.patronCrisis;
    var a = ACT_MAP[actId];
    var rec = {
      id: "PA" + (++Sroot().patron.seq), actId: actId, label: a.label, ym: U.ym(), y: U.absY(), m: curM(),
      code: out.code || (out.ok ? "ok" : "fail"), ok: !!out.ok, text: String(out.text || ""),
      cost: costPaid || a.cost, risk: out.riskLevel !== undefined ? out.riskLevel : a.risk,
      clueIdsUsed: out.clueIdsUsed || []
    };
    pc.playerActions.unshift(rec);
    if (pc.playerActions.length > 80) pc.playerActions.length = 80;
    ev.actions.forEach(function (x) { if (x.id === actId) x.usedYm = U.ym(); });
    U.evHistory(ev, "playerAct", "玩家选择「" + a.label + "」：" + rec.text.slice(0, 110) + "（结果走向：" + rec.code + "）");
    pc.cooldowns[actId] = U.ym() + U.fin(a.cooldown, 0);
    U.pushNotice({ kind: "mentorCrisis", evId: ev.id, people: [pc.mentorId], text: "你为" + (U.personObj(pc.mentorId) || { name: "他" }).name + "的事做了「" + a.label + "」：" + String(out.shortText || rec.text).slice(0, 60) });
  }

  // ---------------- 9 类行动具体结算 ----------------
  var ACTIONS_IMPL = {
    // 1. 私下提醒
    warn: function (ev, m, pc, opts) {
      var pwP = P.powerOf("pc"), mdl = U.personaModel(m);
      var trust = U.fin((U.call("getRel", [m.id], null) || {}).trust, 30);
      var pBelieve = U.clamp(0.44 + trust * 0.006 - U.fin(pc.riskExposure, 0) * 0.002, 0.2, 0.9);
      var r1 = roll("warn1:" + ev.id + ":" + pc.playerActions.length, opts);
      var out = { ok: true, riskLevel: 18, effects: {} };
      pc.warningsGiven++;
      if (r1 < pBelieve) {
        var f = ev.flags;
        var noticeGain = 12 + Math.round(mdl.guile * 8);
        f.suspicion = U.clamp(U.fin(f.suspicion, 0) + 16 + noticeGain * 0.4, 0, 100);
        f.defense.notice = U.clamp(U.fin(f.defense.notice, 0) + noticeGain, 0, 100);
        f.defense.evidence = U.clamp(U.fin(f.defense.evidence, 0) + 5, 0, 100);
        touchPcRel(m.id, { like: 5, trust: 8, known: 3 }, "在他察觉风暴之前，你冒险私下给他递了提醒", { type: "warnHelp", graceDelta: 1, evId: ev.id });
        out.code = "warnedPrepared";
        out.text = "你避开旁人把他约到僻静处，把近来察觉的不对劲拣稳妥的话说了。" + m.name + "听完眉头拧紧，半晌才点头：「我心里有数了，这话到此为止，你自己也当心。」回去之后，他手头的账目与经手材料明显开始细查归档（他的警觉与反调查准备已提升）。";
        // 泄露来源风险：说得越细或对手眼线越多，越容易反推出是哪个方向递的话
        var sourceP = U.clamp(0.12 + pc.riskExposure * 0.004 + (ev.flags.whisperHeat > 35 ? 0.08 : 0) + (opts.detailed ? 0.12 : 0), 0.08, 0.62);
        if (U.chance(sourceP, "warnLeak:" + ev.id + ":" + pc.warningsGiven)) {
          pc.leakSourceExposed = true;
          pc.riskExposure = U.clamp(pc.riskExposure + 16, 0, 100);
          pc.careerPressure = U.clamp(pc.careerPressure + 7, 0, 100);
          var initN = U.personObj(pc.initiatorId);
          if (initN) touchPcRel(initN.id, { like: -12, trust: -10, fear: 4 }, "察觉有人在他和" + m.name + "之间递话，怀疑到了你头上", { type: "suspectLink", evId: ev.id });
          out.effects.sourceExposed = true;
          out.text += " 没过几天，就有相熟的人拐弯抹角问你「前两天是不是找过他说过什么」——你提醒他的事，似乎被人从两边的话缝里猜出了出处，你的处境也跟着添了几分风险。";
        }
        if (!U.conscienceTest || true) U.logConscience("protect", m.id, "私下提醒" + m.name + "防范暗中的构陷", ev.id);
      } else {
        f = ev.flags;
        f.suspicion = U.clamp(U.fin(f.suspicion, 0) + 5, 0, 100);
        touchPcRel(m.id, { like: 2, trust: -2 }, "你跟他提了一句外面的风声，他嘴上应着却未全信", { type: "warnUnheard", evId: ev.id });
        out.code = "warnNotBelieved";
        out.text = "你试探着提了提最近的风声，" + m.name + "笑笑摆摆手：「别听外头瞎传，把你自己手头的活干扎实。」他不当回事，该做的准备一点没多做；你的话反倒显得沉不住气。";
        out.effects.prepared = false;
      }
      out.shortText = out.code === "warnedPrepared" ? (out.effects.sourceExposed ? "他警醒起来准备应对，但你的消息来源似乎有了暴露迹象" : "他听进去了你的提醒，开始暗中准备") : "他没把你的提醒太当回事";
      return out;
    },

    // 2. 寻找证据（默认 2 个月延迟结算，期间世界照常推进）
    gather: function (ev, m, pc, opts) {
      var now = U.ym();
      var delay = opts.instant ? 0 : U.fin(ACT_MAP.gather.pendingMonths, 2);
      var task = { id: "GT" + (pc.gatherCount + 1) + "_" + now, startYm: now, dueYm: now + delay, salt: "gt:" + ev.id + ":" + now + ":" + pc.gatherCount, done: false };
      pc.gatherCount++;
      pc.pendingGather.push(task);
      var out = { ok: true, code: delay > 0 ? "gatherStarted" : "gatherDone", pendingMonths: delay, riskLevel: 26 };
      // 翻档查账留下借阅登记或托人痕迹
      if (U.chance(0.24, task.salt + ":trace")) {
        pc.riskExposure = U.clamp(pc.riskExposure + 6, 0, 100);
        out.traceLeft = true;
      }
      if (delay <= 0) { settleOneGather(ev, task, opts); out.resultCode = task.resultCode; }
      out.text = delay > 0
        ? "你托相熟的档案员和内勤去翻当年的原始记录，又跑了两趟资料室抄对数字。这不是三天两天能出结果的事——你跟人家约了大概两个月后来听信儿。而这段时间里，外头的事不会停下来等你。"
        : "你花了大把精力翻找比对原始记录，有了些收获（见下方线索明细）。";
      if (task.playerText) out.text = task.playerText;
      out.shortText = delay > 0 ? "已开始托人查找原始记录（约两个月后听信，期间局势继续变化）" : (task.shortText || "查找线索已结算");
      return out;
    },

    // 3. 向相关人员打听（接第四阶段 NPC 认知与渠道版本）
    inquire: function (ev, m, pc, opts) {
      var now = U.ym();
      var ns = [];
      if (opts.npcId) {
        var forced = U.personObj(opts.npcId);
        if (!forced || forced.alive === false) return { ok: false, code: "badTarget", why: "你要找的人已不在世" };
        ns = [forced];
      } else {
        // 先从未直接参与但可能知道内情的 knower、支持者、外围传过风言的人里找；其次才碰参与者边缘
        var candIds = [];
        (ev.roles.knower || []).forEach(function (id) { if (candIds.indexOf(id) < 0) candIds.push(id); });
        pc.supporters.forEach(function (s) { if (candIds.indexOf(s.id) < 0) candIds.push(s.id); });
        (pc.knowerIdsHint || []).forEach(function (id) { if (candIds.indexOf(id) < 0) candIds.push(id); });
        (ev.roles.participant || []).forEach(function (id) { if (id !== pc.initiatorId && candIds.indexOf(id) < 0) candIds.push(id); });
        var pcRel = {};
        candIds.forEach(function (id) { pcRel[id] = U.call("getRel", [id], null) || {}; });
        candIds.sort(function (a, b) {
          var ra = pcRel[a] || {}, rb = pcRel[b] || {};
          return (U.fin(rb.like, 0) + U.fin(rb.trust, 0)) - (U.fin(ra.like, 0) + U.fin(ra.trust, 0));
        });
        var pickIdx = candIds.length ? Math.floor(roll("inqPick:" + ev.id + ":" + pc.inquiresDone, opts) * Math.min(3, candIds.length)) : 0;
        if (candIds.length) ns = [U.personObj(candIds[pickIdx])].filter(Boolean);
      }
      if (!ns.length) return { ok: false, code: "noOne", why: "一时间竟找不到能搭上话去问的人" };
      var targetN = ns[0];
      pc.inquiresDone++;
      pc.knowsMore = true;
      var rel = U.call("getRel", [targetN.id], null) || { like: 0, trust: 0, known: 0 };
      var out = { ok: true, riskLevel: 18, effects: { askedNpc: targetN.id, askedName: targetN.name } };

      // 对方极不熟且胆小：连情报接口都未必启用就推托（真实人际边界）
      if (U.fin(rel.known, 0) < 5 && U.fin(rel.like, 0) < 0 && !opts.insist) {
        pc.riskExposure = U.clamp(pc.riskExposure + 4, 0, 100);
        out.code = "coldShoulder";
        out.gotInfo = false;
        out.text = "你找了个由头凑到" + targetN.name + "跟前，刚绕了两句就往" + m.name + "身上引。他抬眼打量了你一下，淡淡道：「这话你问我，我问谁去？」随后借故走开，连句实在的都没留。";
        out.shortText = targetN.name + "对你生疏，没肯接话";
        return out;
      }

      // 调用第四阶段真实打听接口：只返回该 NPC 自己脑子里的版本；不知就说不知，设了 conceal 就不说
      var askTopic = opts.topicKey || pc.infoTopicKey;
      if (!opts.topicKey && Int) {
        // 对方手里只有外围版本包时，问他听到的那个版本（绝不拿核心包 key 去套出他根本没听过的东西）
        var SInq = Sroot(), IInq = SInq.intel || (window.G.hxStrife && window.G.hxStrife.intel);
        var held = IInq && IInq.npcIntel ? IInq.npcIntel[targetN.id] : null;
        if (held) {
          var hasInfo = false, hasOuter = false;
          for (var hk in held) {
            if (held[hk] && held[hk].topicKey === pc.infoTopicKey) hasInfo = true;
            if (held[hk] && held[hk].topicKey === pc.outerTopicKey) hasOuter = true;
          }
          if (!hasInfo && hasOuter) askTopic = pc.outerTopicKey;
        }
      }
      var ans = Int ? Int.askNpcAbout(targetN.id, askTopic, { forceTell: !!opts.forceTell }) : null;
      if (!ans) ans = { ok: false, why: "打听渠道未就绪" };
      if (ans.ok && ans.told && ans.item && ans.item.text) {
        // askNpcAbout 已把版本通过 givePlayerFromItem → U.evKnow 写入玩家 playerIntel（带 heard/rumor 标签，不剧透真伪）
        out.code = "inquiredHeard";
        out.gotInfo = true;
        out.text = targetN.name + "左右看了看，压低声音跟你说了一段他听到的说法：「" + ans.item.text + "」（渠道：" + (ans.channel || "私下交谈") + "，他转告你的原话版本，是真是假还得你自己掂量）";
        out.shortText = "从" + targetN.name + "嘴里听到一个版本（真伪未核）";
        // 因为他肯跟你说内幕，你对这条线的了解加深；把后台对应的早期线索阶段一并标记玩家已知
        pc.phaseHistory.forEach(function (ph) {
          if (!ph.noticed && (ph.k === "rumor" || ph.k === "workAnomaly")) ph.noticed = true;
        });
      } else if (ans.ok && !ans.told) {
        out.code = "concealed";
        out.gotInfo = false;
        out.text = ans.why || (targetN.name + "笑而不答，把话题岔开了——他像是知道点什么，但明显不愿意跟你说。");
        out.shortText = targetN.name + "知情但不愿对你说（刻意回避）";
      } else {
        // 他确实没有这条内情：只能听到他脑子里的道听途说（绝不现编内幕）
        out.code = "inquiredUnknown";
        out.gotInfo = true;
        var hearTxt = U.fin(rel.trust, 0) >= 20
          ? targetN.name + "想了一会儿，实话跟你说：「这事儿内情我说不上来，也就是听人饭桌上嘀咕过几句，说" + m.name + "那边好像不太顺，具体怎么个不顺，我真不敢乱传。」"
          : targetN.name + "摇摇头：「具体内情我哪里晓得，外头传的那些话十句里没三句准的。」";
        U.evKnow(ev, "inq_unk_" + targetN.id + "_" + now + "_" + pc.inquiresDone, hearTxt.replace(/[「」]/g, ""), "你私下向" + targetN.name + "打听", 34, { infoType: "rumor", channel: "privateTalk" });
        out.text = hearTxt;
        out.shortText = targetN.name + "自己也不清楚内情，只给了几句传闻";
      }

      // 打听别人的同时，你的话也可能经对方的嘴传回对手耳朵里
      var mdl = U.personaModel(targetN);
      var leakP = U.clamp(0.1 + (1 - U.fin(rel.trust, 0) / 100) * 0.22 + mdl.guile * 0.1 - mdl.warm * 0.08, 0.06, 0.45);
      if (U.chance(leakP, "inqBack:" + ev.id + ":" + targetN.id + ":" + pc.inquiresDone)) {
        pc.riskExposure = U.clamp(pc.riskExposure + 10, 0, 100);
        out.effects.wordGotBack = true; // 仅后台字段，不在当前文本直接剧透是谁出卖
        U.evHistory(ev, "leakBack", "你向" + targetN.name + "打听" + m.name + "的事，这话没过两天经旁人的口传到了牵头一方耳朵里");
      }
      return out;
    },

    // 4. 请求其他领导帮助
    askHelp: function (ev, m, pc, opts) {
      var pcRank = P.powerOf("pc").rank;
      var helper = opts.helperId ? U.personObj(opts.helperId) : null;
      if (opts.helperId && (!helper || helper.alive === false)) return { ok: false, code: "badHelper", why: "你要找的这位领导已不在世" };
      if (!helper) {
        var pool = (window.G.world.npcs || []).filter(function (x) {
          if (!x || x.alive === false || x.status !== "active" || x.id === m.id || x.id === pc.initiatorId) return false;
          var pwx = P.powerOf(x);
          return pwx && (pwx.rank > pcRank || pwx.formal.meeting >= 35);
        }).map(function (x) {
          var r = U.call("getRel", [x.id], null) || {};
          return { n: x, sc: U.fin(r.like, 0) * 0.5 + U.fin(r.trust, 0) * 0.6 + U.fin(r.favor, 0) * 8 };
        });
        pool.sort(function (a, b) { return b.sc - a.sc; });
        if (!pool.length) return { ok: false, code: "noReachable", why: "你翻来覆去想了一遍，够得着的领导里没有谁愿意见你这个面——职位差得太远，你递不上话（人际触达限制）。" };
        helper = pool[0].n;
      }
      pc.askHelpCount++;
      var pwh = P.powerOf(helper), mdl = U.personaModel(helper);
      var relH = U.call("getRel", [helper.id], null) || { like: 0, trust: 0, favor: 0 };
      // 消耗人情：优先消耗对方欠你的 favor，否则消耗自身人脉资源 conn
      var favorBefore = U.fin(relH.favor, 0);
      touchPcRel(helper.id, { favor: -1 }, "为" + m.name + "的事登门求他帮忙，用掉一分情面", { type: "askFavor", evId: ev.id });
      if (favorBefore <= -2) clampStat("conn", -1);

      // 关系结构：他对你的态度 vs 他与 mentor 的私交 vs 他与发起者的关系 vs 性格谨慎度 vs 事件凶险程度
      var nrHM = U.npcRelGet(helper.id, m.id), nrHI = U.npcRelGet(helper.id, pc.initiatorId);
      var hLikeM = nrHM ? U.fin(nrHM.like, 0) : (helper.faction && m.faction && helper.faction === m.faction ? 18 : 4);
      var hLikeI = nrHI ? U.fin(nrHI.like, 0) : 10;
      var affYou = U.fin(relH.like, 0) * 0.4 + U.fin(relH.trust, 0) * 0.45;
      var riskHeat = (ev.flags.caseOpened ? 25 : 0) + U.fin(ev.flags.whisperHeat, 0) * 0.5 + (ev.flags.defense.fight > 15 ? 10 : 0);
      var canInfluence = U.clamp((pwh.rank - pcRank) * 5 + pwh.formal.meeting * 0.5 + pwh.formal.investigate * 0.35, 0, 60);
      var helpScore = affYou + hLikeM * 0.6 + mdl.probity * 22 + canInfluence * 0.5 - riskHeat * (1 - mdl.risk) - mdl.weights.cautious * 24 - Math.max(0, -favorBefore) * 6;
      var rivalTie = (hLikeI - hLikeM) + U.fin(nrHI && nrHI.trust, 0) * 0.3;

      var out = { ok: true, riskLevel: 30, effects: { helperId: helper.id, helperName: helper.name, helperTitle: pwh.title } };
      var u = roll("ah:" + ev.id + ":" + helper.id + ":" + pc.askHelpCount, opts);
      // 1) 对方与对手关系近得多，或你找他纯属交到对头手里：泄露给对手（玩家当下未必知道）
      if (rivalTie > 28 && u < 0.72) {
        var gainDistrust = U.rand("ahD:" + ev.id + pc.askHelpCount) * 8;
        ev.flags.distrust = Math.max(0, U.fin(ev.flags.distrust, 0) - gainDistrust);
        ev.flags.cohesion = U.clamp(100 - ev.flags.distrust, 0, 100);
        ev.flags.whisperHeat = U.clamp(U.fin(ev.flags.whisperHeat, 0) + 5, 0, 100);
        ev.flags.monthsInStage = U.fin(ev.flags.monthsInStage, 0) + 1;
        pc.riskExposure = U.clamp(pc.riskExposure + 16, 0, 100);
        pc.careerPressure = U.clamp(pc.careerPressure + 8, 0, 100);
        out.code = "helpLeakedBack"; out.leakedBack = true;
        U.evHistory(ev, "helpLeak", "你登门求" + helper.name + "帮忙，他转身就把你的来意透给了" + (U.personObj(pc.initiatorId) || {}).name + "那一头，对方反而更确认外部在串联");
        out.text = helper.name + "（" + pwh.title + "）在你登门时听得很耐心，末了端起茶杯说了一句「你们年轻人重感情，这很难得。不过有些情况组织上自有分寸，你安心回去做好本职」。你听不出他是应承了还是推托，只得先回来。";
        out.shortText = "去见了" + helper.name + "，他客客气气地把你送了出来，听不出深浅";
        return out;
      }
      // 2) 真心实意肯帮且帮得上
      if (helpScore >= 48 && (u < 0.78 || canInfluence >= 45) && canInfluence >= 18) {
        var supGain = Math.round(12 + canInfluence * 0.35 + pwh.formal.investigate * 0.15);
        ev.flags.defense.support = U.clamp(U.fin(ev.flags.defense.support, 0) + supGain, 0, 100);
        ev.flags.distrust = U.clamp(U.fin(ev.flags.distrust, 0) + 5, 0, 100);
        pc.supportScore += supGain;
        (pc.highBackerIds = pc.highBackerIds || []).push(helper.id);
        U.evRole(ev, "orgBacker", helper.id, "受晚辈请托且念及公道与旧交，出面了解核实" + m.name + "的情况");
        touchNpc(helper.id, m.id, { like: 6, trust: 5 }, "因为" + pcName() + "登门求情，开始正视并愿意核实" + m.name + "的处境", ev.id);
        touchPcRel(helper.id, { trust: 4, like: 3 }, "你在前辈落难时四处奔走求他出面，他觉得你重情有担待", { type: "askHelpOk", evId: ev.id });
        pc.persuadedAny = true;
        out.code = "helpEffective"; out.supportGain = supGain;
        out.text = "你把所知道的情况一五一十向" + helper.name + "（" + pwh.title + "）说了，又把你手里能拿得出的凭证一并呈上。他沉吟良久，没有当场打包票，但答应以他的名义向相关部门了解核实，并让秘书去调有关原始材料看看。过了些日子，圈子里隐隐传开「有领导在过问这事」，原先一味推压的手脚收敛了几分（领导获得的外部支持 +" + supGain + "）。";
        U.evKnow(ev, "ah_ok_" + nowStr(ev) + "_" + pc.askHelpCount, helper.name + "答应以他的身份了解核实" + m.name + "的情况，圈子里已传出有领导过问的口风。", "你登门求见的实际回应", 82, { infoType: "witnessed", channel: "privateTalk" });
        out.shortText = helper.name + "愿意出面了解核实，外部支持明显增加";
        U.logConscience("seekHelp", m.id, "为救" + m.name + "登门恳求" + helper.name + "出面", ev.id);
        return out;
      }
      // 3) 被视为越级/唐突或对方反感 → 得罪人
      if (helpScore < 8 || u > 0.86) {
        touchPcRel(helper.id, { like: -8, trust: -7 }, "你为一位惹了麻烦的同事越级求到自己门上，让你注意分寸", { type: "askHelpOffend", evId: ev.id });
        pc.careerPressure = U.clamp(pc.careerPressure + 10, 0, 100);
        pc.riskExposure = U.clamp(pc.riskExposure + 8, 0, 100);
        out.code = "helpOffended";
        out.text = "话还没说到一半，" + helper.name + "的脸色就淡了：「你是什么岗位，替他跑这个腿合不合规矩，想过没有？有些关系的深浅不是你看到的那样。」他没让你把材料留下，只叫你守好本分。出了门，你的后背出了一层冷汗（与他关系受损，你的职业压力与被关注度上升）。";
        out.shortText = "被" + helper.name + "以不懂规矩/越级为由训了一顿，没得到支持";
        return out;
      }
      // 4) 口头应付/劝你守本分（少量象征性关注或无实质支持）
      out.code = "helpBrushedOff";
      var tiny = canInfluence >= 30 && helpScore >= 28 ? 3 : 0;
      if (tiny) ev.flags.defense.support = U.clamp(U.fin(ev.flags.defense.support, 0) + tiny, 0, 100);
      out.text = "你在" + helper.name + "办公室坐了不到一刻钟。他没有驳你的面子，耐心听你讲完，末了温言劝道：「你的心情我理解。只是有些事不是咱们这一层一句话能扭转的，先稳住，别把自己也搭进去。」他没有明确答应出面（" + (tiny ? "只答应顺便问一嘴，几乎起不了决定作用" : "没有作出任何实质承诺") + "）。";
      out.shortText = helper.name + "好言相劝但没有真正答应出力";
      return out;
    },

    // 5. 向有权限部门反映（向上级/纪检组织反映，走程序而非命令调查）
    reportUp: function (ev, m, pc, opts) {
      pc.reportUpCount++;
      var now = U.ym();
      // 分支：明确请求反向举报发起者（有证据才稳，无证据走 fileReport 正常受理与反查）
      if (opts.mode === "accuseInitiator" && pc.initiatorId) {
        var ids0 = selectedClueIds(pc, opts);
        var cs0 = getCluesByIds(pc, ids0);
        var str0 = cs0.length ? Math.round(cs0.reduce(function (a, c) { return a + U.fin(c.cred, 40); }, 0) / cs0.length) : 18;
        var rep = Pl.fileReport("pc", pc.initiatorId, { evidenceStrength: str0, motive: "反映有人借组织程序对同志进行不实构陷的问题线索", materialType: cs0.some(function (c) { return c.truthFlag === "real"; }) ? "selective" : "mistakePoliticized" });
        pc.riskExposure = U.clamp(pc.riskExposure + 12, 0, 100);
        pc.careerPressure = U.clamp(pc.careerPressure + 8, 0, 100);
        touchPcRel(pc.initiatorId, { like: -18, trust: -15, fear: 3 }, "你向组织正式反映了他在背后搞构陷的问题", { type: "reportEnemy", evId: ev.id });
        var outR = {
          ok: true, code: rep.accepted ? "accusedAccepted" : "accusedNotAccepted",
          reportResult: rep, riskLevel: 42, clueIdsUsed: ids0,
          text: "你整理好手里的线索，署名向有管辖权的纪检监察机关递交了针对幕后牵头人的书面反映。" + (rep.summary || rep.why || (rep.accepted ? "材料已被按程序接收登记。" : "接待人员收下材料，告知你需要补充更具体的证据再按程序研判。")) + " 检举可以提，立不立案、查到什么程度由组织按程序定；而你的名字也留在了反映材料的落款上。",
          shortText: "你实名反映了幕后牵头人的问题（受理与查处由组织程序决定）"
        };
        return outR;
      }

      var ids = selectedClueIds(pc, opts);
      var clues = getCluesByIds(pc, ids);
      var realClues = clues.filter(function (c) { return c.truthFlag === "real"; });
      var decoyClues = clues.filter(function (c) { return c.truthFlag === "decoy"; });
      var verifiedBonus = clues.reduce(function (acc, c) { var d = Pl.evidenceGet(c.docId); return acc + (d && (d.verified === "verified" || d.verified === true) ? 14 : 0); }, 0);
      var rawPower = clues.length ? clues.reduce(function (a, c) { return a + U.fin(c.cred, 45); }, 0) / clues.length : 22;
      var acceptScore = U.clamp(Math.round(rawPower * 0.65 + realClues.length * 12 - decoyClues.length * 6 + verifiedBonus + (U.fin(P.powerOf("pc").formal.info, 10) - 25) * 0.35 + (roll("ru:" + ev.id + ":" + pc.reportUpCount, opts) - 0.5) * 24), 0, 100);
      var out = { ok: true, riskLevel: 34, clueIdsUsed: ids, acceptScore: acceptScore, effects: {} };
      var orgLabel = P.investOrgName(m.tier || "city", m.jur || m.place || "");

      // 用了对手喂给你的假料/误导料：表面公事公办，背后反成对方的弹药（玩家当下不知）
      if (decoyClues.length > 0 && realClues.length <= decoyClues.length && opts.forceResult !== "positive") {
        ev.flags.whisperHeat = U.clamp(U.fin(ev.flags.whisperHeat, 0) + 7, 0, 100);
        ev.flags.defense.clarity = U.clamp(U.fin(ev.flags.defense.clarity, 0) - 8, 0, 100);
        ev.flags.distrust = U.clamp(U.fin(ev.flags.distrust, 8) - 6, 0, 100);
        ev.flags.intakeAttempts = U.fin(ev.flags.intakeAttempts, 0) + 0; // 不改对手正常次数统计
        pc.riskExposure = U.clamp(pc.riskExposure + 14, 0, 100);
        out.code = "submittedMisled";
        out.usedDecoy = true; // 后台标记
        out.text = "你把整理好的材料装订齐整，亲自送到了" + orgLabel + "的信访/受理窗口，按要求签了字、留了联系方式。接待的同志公事公办地给了你一张收件回执，说「材料会按程序登记研究，请回去等通知」。走出大门，阳光照在回执上，你稍稍松了口气——至于这几页纸接下来会落到谁手里、被怎样解读，你完全无从知晓。";
        out.shortText = "材料已递交受理部门并拿到收件回执（后续作用未明）";
        U.evHistory(ev, "misledSubmit", "玩家把对手放出的误导材料当作证据提交，客观上削弱了" + m.name + "一方的澄清力度并加大了自身暴露");
        return out;
      }

      if (acceptScore >= 50 || realClues.length >= 2 || opts.forceResult === "positive") {
        // 有分量的材料被正式接纳：转化为进入案卷的反证与复核关注
        var attGain = Math.round(14 + realClues.length * 9 + acceptScore * 0.12);
        pc.orgAttention = U.clamp(U.fin(pc.orgAttention, 0) + attGain, 0, 100);
        pc.exposeWeight += realClues.filter(function (c) { return c.kind === "sourceFlaw"; }).length * 10;
        var evBonus = 0, clBonus = 0;
        realClues.forEach(function (c) {
          if (c.kind === "counterProof") { evBonus += 9; clBonus += 8; }
          else if (c.kind === "sourceFlaw") { clBonus += 9; }
          else { clBonus += 3; }
        });
        ev.flags.defense.evidence = U.clamp(U.fin(ev.flags.defense.evidence, 0) + evBonus, 0, 100);
        ev.flags.defense.clarity = U.clamp(U.fin(ev.flags.defense.clarity, 0) + clBonus, 0, 100);
        // 将反证文档正式注入事件卷宗（标记已提交组织参考）
        realClues.forEach(function (c) {
          var d = Pl.evidenceGet(c.docId);
          if (d && ev.evidenceIds.indexOf(d.id) < 0) {
            d.custodyOrg = orgLabel + "（已收转材料）";
            U.evInjectEvidence(ev, d, U.PC_ID(), "由你作为情况反映材料正式提交");
          }
        });
        pc.riskExposure = U.clamp(pc.riskExposure + 10, 0, 100);
        // 领导是否知道是你递的：多半事后从核查组或内线口中听说几分
        if (U.chance(0.65, "ruKnow:" + ev.id + ":" + pc.reportUpCount)) {
          touchPcRel(m.id, { like: 7, trust: 9, known: 3 }, "你在正式渠道里替他递了能说明情况的凭证和材料", { type: "formalHelp", graceDelta: 1, evId: ev.id });
          out.effects.leaderLearned = true;
        }
        out.code = "reportAccepted";
        out.attentionGain = attGain;
        out.text = "你按实名渠道把情况与手头的凭证材料递交给了" + orgLabel + "。因为有具体的时间、名目和可供核对的去向，接待的人没有敷衍，当场作了笔录并让你补充了两处细节（材料被正式纳入参考，组织层面的复核关注 +" + attGain + (evBonus + clBonus > 0 ? "，领导一方的澄清与自证材料得到实质补充" : "") + "）。不过对方也说得很清楚：「我们收材料不等于认定谁对谁错，得按程序逐项核。」";
        out.shortText = "反映材料与凭证被正式部门接纳登记（进入复核视野）";
        return out;
      }

      // 无实据、以传闻为主 → 登记备查，不了了之，你留下名字
      pc.riskExposure = U.clamp(pc.riskExposure + 10, 0, 100);
      pc.careerPressure = U.clamp(pc.careerPressure + 6, 0, 100);
      out.code = "reportFiledOnly";
      out.text = "你把听到的情况向有关部门作了反映。工作人员记下了你说的内容，末了提醒你：「反映问题欢迎，但要有依据，道听途说的话不能当作事实。」材料被登记为一般性线索备查，没有引起专门处置——而你实名跑过这一趟的事，在你这个小圈子里很快也会不是秘密。";
      out.shortText = "部门收下反映只作登记备查，你的实名反映却留下了痕迹";
      return out;
    },

    // 6. 联系领导的支持者
    contactSupporters: function (ev, m, pc, opts) {
      pc.contactSupCount++;
      var pool = [];
      pc.supporters.forEach(function (s) { if (s.stance !== "distancing" || opts.npcId === s.id) pool.push({ kind: "sup", ref: s, id: s.id }); });
      pc.oldGuard.forEach(function (o) { if (o.choice === "undecided" || o.choice === "keptDistance" || opts.npcId === o.id) pool.push({ kind: "old", ref: o, id: o.id }); });
      if (!pool.length) pool = pc.supporters.map(function (s) { return { kind: "sup", ref: s, id: s.id }; });
      if (!pool.length) return { ok: false, code: "noSupporters", why: "他身边一时间找不出你能联系上、又靠得住的支持者了" };
      var targetN = opts.npcId ? U.personObj(opts.npcId) : U.personObj(pool[0].id);
      var entry = pool.filter(function (p) { return p.id === (targetN && targetN.id); })[0] || pool[0];
      if (!opts.npcId) {
        var pickOne = pool[Math.floor(roll("csPick:" + ev.id + ":" + pc.contactSupCount, opts) * pool.length) % pool.length];
        entry = pickOne; targetN = U.personObj(entry.id);
      }
      if (!targetN || targetN.alive === false) return { ok: false, code: "badSup", why: "要找的人已不在世" };
      var mdl = U.personaModel(targetN);
      var nrM = U.npcRelGet(targetN.id, m.id);
      var loy = nrM ? U.fin(nrM.like, 0) * 0.5 + U.fin(nrM.trust, 0) * 0.3 - U.fin(nrM.debt, 0) * -4 : 20;
      var affYou = U.fin((U.call("getRel", [targetN.id], null) || {}).like, 0) * 0.4;
      var heat = (ev.flags.caseOpened ? 30 : 10) + U.fin(ev.flags.whisperHeat, 0) * 0.4;
      var standP = U.clamp((loy + affYou + mdl.probity * 25 + mdl.warm * 18 + (entry.ref.persuaded ? 25 : 0) - heat * (1 - mdl.risk)) / 110, 0.08, 0.88);
      var u = roll("cs:" + ev.id + ":" + targetN.id + ":" + pc.contactSupCount, opts);
      var out = { ok: true, riskLevel: 22, effects: { targetId: targetN.id, targetName: targetN.name } };

      if (entry.kind === "old" && entry.ref.choice === "switched") {
        // 找已经倒戈的人 → 大概率碰钉子甚至暴露你的串联
        pc.riskExposure = U.clamp(pc.riskExposure + 12, 0, 100);
        out.code = "contactTurnedCoat";
        out.text = "你找上" + targetN.name + "，话还没说透，他就急着摆手打断：「行了行了，他现在是什么处境你还看不清吗？我劝你也少跟他往来，别给自己找麻烦！」话说得又急又冷，门也关得快。你觉得他急着把谁打发走似的——或者只是你想多了。";
        out.shortText = "找上了已经打算切割的人，吃了闭门羹";
        U.evHistory(ev, "contactTurned", "玩家试图联络已改投方向的" + targetN.name + "，对方不仅拒绝还可能把你的动向捅出去");
        return out;
      }

      if (u < standP * 0.62) {
        // 公开/半公开力挺并帮你串联动摇的人
        entry.ref.stance = "firm";
        if (entry.ref.choice) { entry.ref.choice = "stoodBy"; entry.ref.persuaded = true; }
        entry.ref.persuaded = true;
        var flipped = [];
        for (var i = 0; i < pc.supporters.length && flipped.length < 2; i++) {
          var s = pc.supporters[i];
          if (s.stance === "watching" && U.chance(0.55, "csFlip:" + ev.id + ":" + s.id + ":" + pc.contactSupCount)) {
            s.stance = "firm"; flipped.push(s.id);
            var fn = U.personObj(s.id); if (!fn) continue;
          }
        }
        pc.supporterBonus = U.fin(pc.supporterBonus, 0) + 1;
        pc.supporterNetworkBonus = U.fin(pc.supporterNetworkBonus, 0) + 1;
        ev.flags.defense.support = U.clamp(U.fin(ev.flags.defense.support, 0) + 11, 0, 100);
        pc.supportScore += 10;
        pc.persuadedAny = true;
        touchNpc(targetN.id, m.id, { like: 6, trust: 8 }, "和你私下商量妥当后，决定在这段关口公开表态支持" + m.name, ev.id);
        out.code = "supporterFirmUp";
        var names = flipped.map(function (id) { var x = U.personObj(id); return x ? x.name : id; });
        out.text = "你和" + targetN.name + "关起门来把话挑明了说。他咬咬牙拍了板：「老领导待我不薄，这时候再装聋作哑，我这辈子都过不去。」他答应自己会去表明态度" + (names.length ? "，还说通了原先有些犹豫的 " + names.join("、") + "，让他们先别跟着躲" : "，也答应再去劝劝别的观望者") + "（坚定支持者增加，领导获得的支持提升）。";
        U.evKnow(ev, "cs_ok_" + targetN.id + "_" + pc.contactSupCount, targetN.name + "答应出面表态" + (names.length ? "，并说动了" + names.join("、") : "") + "，愿意在这阵风声里支持" + m.name + "。", "你们私下商定的结果", 86, { infoType: "witnessed", channel: "privateTalk" });
        out.shortText = targetN.name + "答应力挺" + (names.length ? "，并说动了 " + names.join("、") : "");
        // 串联被对手感知为「抱团」的小概率反噬
        if (U.chance(0.14 + pc.contactSupCount * 0.03, "csExp:" + ev.id + ":" + pc.contactSupCount)) {
          pc.riskExposure = U.clamp(pc.riskExposure + 8, 0, 100);
          out.effects.cliqueRumor = true;
          out.text += " 只是你们几个往来密了，外面也有人开始嘀咕「某某那条线的人又在凑一块儿了」。";
        }
        return out;
      }
      if (u < standP) {
        entry.ref.stance = "quietHelp";
        if (entry.ref.choice) entry.ref.choice = "keptDistance"; // 不公开，但私下帮
        entry.ref.quietHelp = true;
        ev.flags.defense.evidence = U.clamp(U.fin(ev.flags.defense.evidence, 0) + 5, 0, 100);
        ev.flags.defense.support = U.clamp(U.fin(ev.flags.defense.support, 0) + 4, 0, 100);
        out.code = "supporterQuietHelp";
        out.text = targetN.name + "握着杯子想了半天，摇摇头说：「让我现在站出来在会上替他说话，家里那头我交代不了。但私底下我能递的东西，我会递过去。」之后几天，确实有一样能帮" + m.name + "说明情况的材料辗转到了该看的人手里（他暗中提供了一些帮助，但不愿公开站队）。";
        out.shortText = targetN.name + "不肯公开出头，只答应私底下悄悄帮一把";
        return out;
      }
      if (u < standP + 0.22) {
        out.code = "supporterAdviseCaution";
        out.gaveCounsel = true;
        var counselTxt = ev.flags.caseOpened || ev.flags.caseBy || m.status === "investigate"
          ? "「这时候你可别再往上凑了，已经不是几句好话能解开的了。真想留点情分，就把你知道的实底收好，等他平安出来再说。」"
          : "「眼下说话的人不少，肯担责的人没有。你要真替他着想，自己手里干净的底细先理清楚，别轻易替谁作保。」";
        U.evKnow(ev, "cs_counsel_" + targetN.id + "_" + nowStr(ev), targetN.name + "私下劝你：" + counselTxt, "支持者对你的私下交底", 68, { infoType: "heard", channel: "privateTalk" });
        out.text = "你把来意说了，" + targetN.name + "苦笑着摇头，没有接你「一起出面」的话茬，反倒压低声音劝你：" + counselTxt + "你从他的话音里听得出，他对眼下这潭水的深浅也心里没底。";
        out.shortText = targetN.name + "不肯出面，反过来劝你先保全自己";
        return out;
      }
      // 冷淡疏远/把你的来访卖人情
      var sellOut = U.chance(0.55, "csSell:" + ev.id + ":" + targetN.id + ":" + pc.contactSupCount);
      touchPcRel(targetN.id, { like: -6, trust: -4 }, "你来为" + m.name + "的事游说他，他客气却疏离地应付了过去", { type: "supCold", evId: ev.id });
      out.code = sellOut ? "supporterSoldOut" : "supporterRefused";
      if (sellOut) {
        pc.riskExposure = U.clamp(pc.riskExposure + 13, 0, 100);
        ev.flags.whisperHeat = U.clamp(U.fin(ev.flags.whisperHeat, 0) + 4, 0, 100);
        U.evHistory(ev, "contactSold", "你登门找" + targetN.name + "商量，他随后把你的来访与来意向新靠过去的一边递了话");
        out.text = targetN.name + "比从前客气了许多，又是倒茶又是让座，可一说到" + m.name + "，他只看手表，说「这个节骨眼上，咱们都得谨言慎行」，三两句就把你送出了门。你以为他只是胆子小。";
        out.shortText = targetN.name + "客客气气却明显疏离地拒绝了你";
      } else {
        out.text = targetN.name + "叹了口气，很坦白地跟你说：「我跟你说句掏心窝的话，这事我帮不了。我要是搭进去，一家老小怎么办？」话说得绝情，眼神里倒有些不忍。";
        out.shortText = targetN.name + "坦言帮不了，婉拒了你";
      }
      return out;
    },

    // 7. 保存相关材料（生成复制时点快照副本；低权限拿不到原件只能存自己的手记与公开剪报）
    preserveDocs: function (ev, m, pc, opts) {
      pc.preserveCount++;
      var pwP = P.powerOf("pc");
      var now = U.ym();
      var srcDoc = null;
      if (opts.docId) srcDoc = Pl.evidenceGet(opts.docId);
      if (srcDoc && (srcDoc.lost || (!Pl.canAccessEvidence("pc", srcDoc).ok && !srcDoc.preservingCopy))) srcDoc = null; // 没权限/已灭失的原件事后读不到，自然复制不了
      if (!srcDoc) {
        // 从你已掌握且有 docId 的线索里找一份可读原件
        for (var ci = 0; ci < pc.clues.length && !srcDoc; ci++) {
          var cd = pc.clues[ci].docId ? Pl.evidenceGet(pc.clues[ci].docId) : null;
          if (cd && !cd.lost && (cd.custodyOrg === "你手头留存的抄件" || Pl.canAccessEvidence("pc", cd).ok || cd.preservingCopy)) srcDoc = cd;
        }
      }
      // 已知道存在但未读过的证据（若当前 info 权限足够）也可尝试调阅复制
      if (!srcDoc && ev.evidence) {
        for (var ei = 0; ei < ev.evidence.length && !srcDoc; ei++) {
          var ed = Pl.evidenceGet(ev.evidence[ei].id);
          if (ed && !ed.lost && Pl.canAccessEvidence("pc", ed).ok) srcDoc = ed;
        }
      }

      var copyDoc, fromOriginal = false, copyText, copyLabel, copyRaw;
      if (srcDoc) {
        fromOriginal = true;
        Int.ensureDocFields(srcDoc);
        // 在复制时点定格 text/raw 快照：日后原件被篡改或散佚，不影响这份副本
        copyRaw = String(srcDoc.raw || srcDoc.text || "");
        copyText = String(srcDoc.text || srcDoc.raw || "");
        copyLabel = "你留底抄存的「" + String(srcDoc.label || "材料").slice(0, 24) + "」副本";
        copyDoc = Pl.evidenceCreate({
          label: copyLabel, raw: copyRaw, text: copyText,
          people: (srcDoc.people || []).slice(),
          source: "你亲手抄录/留存的副本（原件来源：" + String(srcDoc.source || "材料形成部门") + "）",
          sourceId: srcDoc.sourceId || null, materialType: srcDoc.materialType,
          cred: U.clamp(U.fin(srcDoc.cred, 50), 15, 92), verified: false, disputed: true,
          tampered: !!srcDoc.tampered, custodyOrg: "你私人留存处", accessMin: 0,
          originEv: ev.id, knownToPc: true, playerSeen: true
        });
      } else {
        // 低权限拿不到内部原件：只能整理自己当下真实知道的见闻（含当时听来的传闻，受认知边界限制！）
        var knownList = (ev.playerIntel || []).slice(-6).map(function (it) { return it.y + "年" + it.m + "月听到：" + it.text + "（来源：" + it.src + "）"; });
        var publicLines = (ev.known || []).slice(0, 3).concat(knownList);
        copyText = "你凭自己的笔记本、桌上留的会议通知抄件和手头剪报，把这段时间与" + m.name + "有关的事按时间先后理了一遍：" +
          (publicLines.length ? publicLines.join("；") : "目前你手里只有一些零散的工作记录与日常观察，还没凑齐能说明问题的成段材料") +
          "。（此为你个人凭当时所知整理的手记与剪报，不代表事情全貌）";
        copyRaw = copyText;
        copyLabel = "你私人整理的关于" + m.name + "相关时日的手记与剪报";
        copyDoc = Pl.evidenceCreate({
          label: copyLabel, raw: copyRaw, text: copyText,
          people: [m.id], source: "你个人的手记与公开材料剪贴（非内部原件）", sourceId: U.PC_ID(),
          materialType: "selective", cred: U.clamp(36 + Math.round(pwP.formal.info * 0.25), 30, 55),
          verified: false, disputed: true, tampered: false, custodyOrg: "你私人留存处", accessMin: 0,
          originEv: ev.id, knownToPc: true, playerSeen: true
        });
      }
      copyDoc.preservingCopy = true;
      copyDoc.copiedFrom = srcDoc ? srcDoc.id : null;
      copyDoc.copiedAtYm = now;
      copyDoc.copiedYmLabel = U.absY() + "年" + curM() + "月";
      copyDoc.accessMin = 0;
      Int.ensureDocFields(copyDoc);
      copyDoc.text = copyText; // 确保不被模板覆盖
      copyDoc.history.push({ y: U.absY(), m: curM(), text: "你在「" + (srcDoc ? "有权查阅原件时抄录留底" : "凭个人所知整理公开剪报与手记") + "」下留存了这份副本" });

      pc.docsPreserved.push({ copyDocId: copyDoc.id, srcDocId: srcDoc ? srcDoc.id : null, ym: now, label: copyDoc.label });
      if (pc.docsPreserved.length > 40) pc.docsPreserved.shift();
      // 玩家手里留存的东西越多、接触原件越敏感，私自留存撞见人的风险越真实
      var expP = fromOriginal ? (srcDoc.accessMin >= 45 ? 0.28 : 0.17) : 0.06;
      var out = { ok: true, code: fromOriginal ? "preservedCopy" : "preservedNotes", fromOriginal: fromOriginal, copyDocId: copyDoc.id, doc: Int.evidenceViewForPlayer(copyDoc.id), riskLevel: 22 };
      out.text = fromOriginal
        ? "趁着自己职务范围内还能经手，你把「" + (srcDoc.label || "材料") + "」里要紧的几页逐字抄录/复印了一份，压在自己私人收存的地方。日后就算单位档案改易保管、原件被人动了手脚或者年头久了散佚，你手里这一份记下的仍是今天看到的原貌。"
        : "以你现在的权限，卷宗室里的核心原件你碰不到。你没有硬闯规矩，只把自己当时记下的事项、会议通知抄件和公开通报剪报整理成了一册手记收好——这里面记着的不一定都是后来证明的真相，但至少是你当时实实在在知道和经历过的东西。";
      if (U.chance(expP, "presExp:" + ev.id + ":" + pc.preserveCount)) {
        pc.riskExposure = U.clamp(pc.riskExposure + 12, 0, 100);
        clampHeat(4);
        clampStat("trust", -3);
        out.riskTriggered = true;
        out.text += " 麻烦的是，你倒腾这些纸页的时候被一位同事撞了个正着。他虽没说什么，可没过几天，办公室里就有人半真半假地打趣你爱留底、心思深。你的名字在上头那儿多挂了一分关注（上级信任 -3，暴露热度上升）。";
        U.evHistory(ev, "preserveCaught", "玩家留存材料时被同事撞见，引起了一些议论与上级关注");
      }
      out.shortText = fromOriginal ? "成功抄存了一份当时原件内容的私人副本" : "整理保存了自己的手记与公开剪报（受你当前权限所限）";
      U.logConscience("preserveEvidence", m.id, "为" + m.name + "相关的往事留底保存了一份材料", ev.id);
      return out;
    },

    // 8. 选择沉默
    keepSilent: function (ev, m, pc, opts) {
      pc.silentTimes++;
      var S = Sroot();
      var rec = Mentor.getMentorRec(m.id, true);
      rec.silences = U.fin(rec.silences, 0) + 1;
      var riskDrop = -8, careerDrop = -4, heatDrop = -3;
      pc.riskExposure = U.clamp(pc.riskExposure + riskDrop, 0, 100);
      pc.careerPressure = U.clamp(pc.careerPressure + careerDrop, 0, 100);
      clampHeat(heatDrop);
      addEnergy(4);

      var rel = U.call("getRel", [m.id], null) || { like: 0, trust: 0 };
      var knows = pc.knowsMore || pc.inquiresDone > 0 || pc.warningsGiven > 0 || pc.clues.length > 0;
      var likeLoss = -(3 + (U.fin(rel.like, 0) >= 20 ? 2 : 0) + (pc.silentTimes >= 3 ? 2 : 0));
      var trustLoss = -(4 + (knows ? 5 : 0) + (pc.silentTimes >= 2 ? 3 : 0));
      touchPcRel(m.id, { like: likeLoss, trust: trustLoss }, "在他最需要人伸手的时候，你选择了不出声", { type: "silenceCost", graceDelta: knows ? -1 : 0, evId: ev.id });
      if (U.fin(rel.like, 0) >= 15 || pc.silentTimes >= 3) {
        if (U.chance(0.35, "silPeer:" + ev.id + ":" + pc.silentTimes)) clampStat("peers", -1);
      }
      U.logConscience("silence", m.id, (knows ? "明知" + m.name + "有难却仍" : "在" + m.name + "遭逢风波时") + "选择沉默自保", ev.id);
      var out = {
        ok: true, code: "stayedSilent", riskLevel: 2,
        effects: { riskDrop: riskDrop, careerDrop: careerDrop, likeDelta: likeLoss, trustDelta: trustLoss, energyGain: 4 },
        text: "你把到了嘴边的话又咽了回去。那阵子你绕开那些是非场合走，别人的饭局少去，提到他的名字你也只说「不清楚」。日子确实清净了不少，压在肩上的风险也跟着轻了。只是有一次你在走廊里远远碰见他，他看了你一眼，很淡地笑了笑，没有停步（你的风险与压力下降，但他对你的信任与情分被悄悄磨去了一层" + (knows ? "——你明明打听过、知道些内情，却最终一个字都没提" : "") + "）。"
      };
      out.shortText = "你选择不出头，自身风险降低，但与领导的关系和信任受到了损耗";
      return out;
    },

    // 9. 公开表达支持
    publicSupport: function (ev, m, pc, opts) {
      pc.publicSupportTimes++;
      var pwP = P.powerOf("pc");
      var voice = U.clamp(0.35 + pwP.formal.propose / 100 + pwP.formal.meeting / 150, 0.35, 1.2);
      var supGain = Math.round(5 + 6 * voice);
      ev.flags.defense.support = U.clamp(U.fin(ev.flags.defense.support, 0) + supGain, 0, 100);
      // 公开表态给观望者壮了胆：部分摇摆支持者回稳
      var steadied = [];
      for (var i = 0; i < pc.supporters.length && steadied.length < 2; i++) {
        var s = pc.supporters[i];
        if (s.stance === "watching" && U.chance(0.35 + voice * 0.25, "psS:" + ev.id + ":" + s.id + ":" + pc.publicSupportTimes)) {
          s.stance = "firm"; steadied.push(s.id);
        }
      }
      // 领导当众或公开渠道听到你的表态 → 直接记住你的情谊
      var lg = 6 + Math.round(5 * voice), tg = 10 + Math.round(3 * voice);
      touchPcRel(m.id, { like: lg, trust: tg, known: 2 }, "在他挨议论、人人自危的时候，你公开站出来替他说了话", { type: "publicStand", graceDelta: 2, evId: ev.id });
      // 发起方敌意与自身风险
      touchPcRel(pc.initiatorId, { like: -14, trust: -12, fear: 3 }, "你公开替" + m.name + "说话，彻底站到了他的对立面上", { type: "publicStandRival", evId: ev.id });
      var rDrop = Math.round(14 + 10 * voice);
      pc.riskExposure = U.clamp(pc.riskExposure + rDrop, 0, 100);
      pc.careerPressure = U.clamp(pc.careerPressure + 10, 0, 100);
      clampStat("peers", -2);
      clampStat("trust", -2); // 个别人欣赏，部分上级觉得你沉不住气、搞情绪表态
      if (ev.people.indexOf(U.PC_ID()) < 0) ev.people.push(U.PC_ID());

      U.evHistory(ev, "publicStand", "玩家公开表达了对" + m.name + "的支持（场合表态/公开署名意见），在场的人都听见了");
      U.logConscience("standUp", m.id, "在风波里公开支持" + m.name, ev.id);
      U.logPcFirst("firstPublicStand", "第一次在风波中公开站队", U.absY() + "年，你在公开场合支持了陷入困境的" + m.name + "。");

      var stNames = steadied.map(function (id) { var x = U.personObj(id); return x ? x.name : id; }).join("、");
      var out = {
        ok: true, code: "publicBacked", riskLevel: 46, voice: voice, supportGain: supGain,
        text: "在一次有外单位同事或下级在场的工作碰头/餐后议论里，有人又把" + m.name + "的风闻拿出来说事，你放下筷子，当众把话接了过去，明明白白讲了他平日做事的公道和你亲眼见过的难处，末了说「事情没查清之前，我不信那些风言风语」。屋里一时安静了几秒。话传回" + m.name + "耳朵里，他半天没说话，只让人给你捎了一句「谢谢」（他对你的信任 +" + tg + "、情分 +" + lg + "，部分观望者" + (stNames ? "如 " + stNames + " " : "") + "稳住了一些）。但带头传话的那个人脸色当场就不好看了，你的表态也原原本本传到了牵头的人耳中（你的风险暴露 +" + rDrop + "，同僚关系 -2——后续结局若是他被坐实，你也得跟着担这份站队的代价）。",
        shortText: "你公开替他说了话，他记你的情，你也彻底被对手盯上了"
      };
      return out;
    }
  };

  function nowStr() { return U.ym() + "_" + U.rand("ns"); }

  // 寻找证据延迟结算：真实抽取材料与反证/假线索
  function settleOneGather(ev, task, opts) {
    opts = opts || {};
    if (task.done) return task;
    task.done = true;
    var f = ev.flags, pc = f.patronCrisis, m = U.personObj(pc.mentorId);
    if (!m) return task;
    var pwP = P.powerOf("pc");
    var mt = f.materialType;
    var truthScore = U.fin(ev.secret && ev.secret.truthScore, 40); // 越高底子越有问题（内部参数，不直接给玩家）
    var chan = U.clamp(0.24 + pwP.formal.info * 0.004 + pwP.informal.channels * 0.003 + (task.bonus || 0), 0.15, 0.85);
    var r = U.rng(task.salt + ":r")();
    var r2 = U.rng(task.salt + ":r2")();
    var clue = null;
    var foundText = "";

    if (r < chan * 0.62) {
      // 找到有用的真凭实据或来源疑点（与材料真实性质挂钩，但仍只是玩家手里的复印件/记录，未交出去前不产生作用）
      if (mt === "selective" || mt === "exaggerated" || mt === "mistakePoliticized" || mt === "unfairProcedure" || (mt === "realMalicious" && r2 < 0.5)) {
        var d1 = Pl.evidenceCreate({
          label: m.name + "经手事项的原始凭证摘抄（你去资料室核对所得）",
          raw: m.name + "当年那几笔经手事项在原始台账、会议记录与签批单上的完整记载（你逐项核对后抄录的原文）：时间、议题、参会签字、退回重审的原始批注俱在，能与反映材料里单拎出来的那几句话逐一对照。",
          text: "你翻到的原始记录显示：当时那件事并非反映材料里说的那样由" + m.name + "一个人拍板——原始会议记录上有集体讨论的签字，而且前一份方案被退回修改的批注、后来重新走程序的时间，一项项都写得清清楚楚（材料放在那里，能不能用、交给谁用，得你自己拿主意）。",
          people: [m.id], source: "你托人调阅原始档案后亲手抄录的凭证", sourceId: U.PC_ID(),
          materialType: "selective", cred: U.clamp(58 + Math.round(pwP.formal.info * 0.25), 50, 88), verified: false, disputed: true,
          tampered: false, custodyOrg: "你手头留存的抄件", accessMin: 0, originEv: ev.id, knownToPc: true, playerSeen: true
        });
        clue = { id: "CL" + (++Sroot().patron.seq), kind: "counterProof", label: d1.label, docId: d1.id, cred: d1.cred, foundYm: U.ym(), truthFlag: "real", playerDesc: d1.text };
      } else {
        var flawHint = (mt === "fabricated" || mt === "taintedSource")
          ? "你在核对笔迹与文号时发现一处蹊跷：对方材料里那份要紧的「原始说明」，纸面上的文号年份跟成文日期对不上茬，据说经手提供的人在外单位也是个有名难缠的角色——这更像是一份拼凑出来、来源成疑的东西。"
          : "你把对方流传材料的措辞和当年的真实公文放在一起比对，发现材料虽然有几分真事底子，却刻意把「为什么这么做、当时有什么难处」那段背景整个裁掉了，单留下最难听的几句话让人联想。";
        var d2 = Pl.evidenceCreate({
          label: "关于材料来源与拼接手法的一处核对笔记",
          raw: "你核对文号、笔迹与原始文件上下文留下的笔记（供你日后核查或递交有权机关复核参考）。" + flawHint,
          text: flawHint,
          people: [m.id], source: "你比对原件与传抄件记下的核对笔记", sourceId: U.PC_ID(),
          materialType: "taintedSource", cred: U.clamp(50 + Math.round(pwP.informal.channels * 0.3), 42, 78), verified: false, disputed: true,
          tampered: false, custodyOrg: "你手头留存的笔记", accessMin: 0, originEv: ev.id, knownToPc: true, playerSeen: true
        });
        clue = { id: "CL" + (++Sroot().patron.seq), kind: "sourceFlaw", label: d2.label, docId: d2.id, cred: d2.cred, foundYm: U.ym(), truthFlag: "real", playerDesc: d2.text };
      }
    } else if (r < chan * 0.62 + 0.26) {
      // 找到的是对手故意放出来的烟雾弹/误导材料！玩家端看起来很正经，绝不标注 decoy/forged
      var d3 = Pl.evidenceCreate({
        label: "一份托关系拿到手的情况说明抄件",
        raw: "一位自称知情的中间人辗转塞给你的说明抄件，上面措辞肯定地指认" + m.name + "在某次资金安排上打过招呼——但只影影绰绰提了一个中间人的外号，没有任何正式签批原件佐证。",
        text: "你托了好几层关系才弄到的这份说明里写着：「那笔款子的事，签字放行的就是" + m.name + "本人，当时办公室里好几个人都看见了。」落款处只有一个模糊的姓氏，没有正式文件编号，可对方说得斩钉截铁，还说「不信你可以拿去问」。" ,
        people: [m.id], source: "托熟人辗转弄到的一份情况说明抄件（来历绕了好几手）", sourceId: null,
        materialType: "fabricated", cred: U.clamp(52 + Math.floor(U.rng(task.salt + ":dc")() * 18), 50, 70), verified: false, disputed: true,
        tampered: true, custodyOrg: "你手头收着的抄件", accessMin: 0, originEv: ev.id, knownToPc: true, playerSeen: true
      });
      clue = { id: "CL" + (++Sroot().patron.seq), kind: "suspiciousPaper", label: d3.label, docId: d3.id, cred: d3.cred, foundYm: U.ym(), truthFlag: "decoy", playerDesc: d3.text };
    }

    if (clue) {
      pc.clues.unshift(clue);
      if (pc.clues.length > 24) pc.clues.length = 24;
      U.evKnow(ev, "clue_" + clue.id, clue.playerDesc, "你托人核对原始记录后拿到的材料", clue.cred, { infoType: "npcKnown", channel: "investDoc" });
      task.resultCode = "clueFound";
      task.shortText = "花费时日找到了一份可供参考的书面材料";
      task.playerText = "前后折腾了好一阵子，总算从故纸堆里抄回了一份像样的东西：「" + clue.label + "」。里面写的是——" + clue.playerDesc + " 东西现在压在你手里，你自己不拿出去用，它就不会自动起作用；可你要是看走了眼把来路不明的东西交上去，后果也一样得自己担。";
      task.clueId = clue.id;
    } else {
      var rumorTxt = "你跑了好几趟，正本原件人家根本不让你进库房碰，只听库房里一位快退休的老同志闲聊时念叨了一句：「以前查账没查出啥大毛病的人多了去了，这年头说不清。」";
      U.evKnow(ev, "gt_rum_" + task.id, rumorTxt, "查找过程中的道听途说", 32, { infoType: "rumor", channel: "coworker" });
      task.resultCode = "gatherFailed";
      task.shortText = "耗了精力和时间，没拿到像样的实证";
      task.playerText = "两个来月里你请了好几顿饭、搭了不少人情，正经库房的门却始终进不去。翻来找去只听到一些不咸不淡的闲话：" + rumorTxt + " 更要命的是，等你两手空空回过神来，外头的局面已经又往前走了一截。";
    }
    U.evHistory(ev, "gatherDone", "玩家一次为期数月的查找线索结束，后台结果：" + task.resultCode);
    return task;
  }

  Mentor.settlePending = function (evOrId) {
    var ev = Mentor.crisisOf(evOrId);
    if (!ev) return [];
    var pc = ev.flags.patronCrisis, done = [], now = U.ym();
    pc.pendingGather.forEach(function (t) {
      if (!t.done && now >= t.dueYm) { settleOneGather(ev, t, {}); done.push(t); }
    });
    pc.pendingGather = pc.pendingGather.filter(function (t) { return !t.done; });
    done.forEach(function (t) {
      U.evKnow(ev, "gt_done_" + t.id, t.playerText || t.shortText || "你托人查找的消息有了回信。", "你之前托人查找线索的回信", 60, { infoType: "heard", channel: "privateTalk" });
    });
    return done;
  };

  // ---------------- 统一行动执行入口 ----------------
  Mentor.act = function (evOrId, actId, opts) {
    opts = opts || {};
    var ev = Mentor.crisisOf(evOrId);
    var a = ACT_MAP[actId];
    var chk = Mentor.canAct(evOrId, actId, opts);
    if (!chk.ok) return Object.assign({ actId: actId }, chk);
    var pc = ev.flags.patronCrisis, m = U.personObj(pc.mentorId);
    var g = window.G;
    var eCost = U.fin(a.cost.energy, 0);
    if (!opts.ignoreEnergy) g.energy = U.clamp(U.fin(g.energy, 50) - eCost, 0, 100);
    var fn = ACTIONS_IMPL[actId];
    var out;
    try { out = fn(ev, m, pc, opts); }
    catch (e) { U.noteErr("patronAct:" + actId, e); out = { ok: false, code: "error", text: "这一步没能办成。" }; }
    out.actId = actId; out.label = a.label;
    if (out.ok !== false) {
      out.costPaid = { energy: eCost };
      recordPlayerAction(ev, actId, out, { energy: eCost });
    }
    return out;
  };

  // 通用事件行动入口（第 8 阶段统一 UI 调用）
  if (!U.evAct) {
    U.evAct = function (evOrId, actId, opts) {
      var ev = Mentor.crisisOf(evOrId);
      if (ev) return Mentor.act(ev, actId, opts);
      return { ok: false, code: "unsupported", why: "该事件类型暂不支持通过通用处置入口执行此行动" };
    };
  }

  // ---------------- 案件裁决联动：把玩家的组织关注与复核请求纳入核查强度 ----------------
  if (Pl && Pl.resolveNpcCase && !Pl.resolveNpcCase.__udPatronWrapped) {
    var origResolve = Pl.resolveNpcCase;
    var wrappedResolve = function (p) {
      var ev = p ? U.evGet(p.caseEvId) : null;
      var pc = ev && ev.flags ? ev.flags.patronCrisis : null;
      if (pc) {
        var mt = ev.flags.materialType;
        var doc = ev.flags.materialDocId ? Pl.evidenceGet(ev.flags.materialDocId) : null;
        // 玩家多次向有权限部门反映且积累组织关注 → 正式受理机关对材料来源与原件的独立复核更较真
        var reviewP = U.clamp(U.fin(pc.orgAttention, 0) * 0.0085 + pc.exposeWeight * 0.004, 0, 0.78);
        if (U.chance(reviewP, "patronReview:" + ev.id + ":" + U.ym())) {
          var realMaterialFlaw = (mt === "fabricated" || mt === "taintedSource" || mt === "exaggerated" || mt === "unfairProcedure");
          var rvText = "";
          if (realMaterialFlaw) {
            ev.flags.defense.clarity = U.clamp(U.fin(ev.flags.defense.clarity, 0) + 18, 0, 100);
            ev.flags.defense.evidence = U.clamp(U.fin(ev.flags.defense.evidence, 0) + 12, 0, 100);
            ev.flags.suspicion = U.clamp(U.fin(ev.flags.suspicion, 0) + 25, 0, 100);
            ev.flags.exposed = true;
            if (doc && U.chance(0.72, "patronDocVer:" + ev.id)) { doc.verified = "disproved"; doc.tamperDetected = !!doc.tampered; }
            rvText = "（玩家此前向有权限部门提交的反映引起了复核组的注意：复核中查出关键材料的来源或拼接存在问题，进一步动摇了指控的可信度）";
          } else {
            // 若材料本身有真实底子，认真复核也同样让「真实底子」被查清，不会因玩家庇护就强行洗白真实问题！
            ev.flags.defense.clarity = U.clamp(U.fin(ev.flags.defense.clarity, 0) + 6, 0, 100);
            if (doc && doc.tampered && U.chance(0.5, "patronDocVerR:" + ev.id)) { doc.verified = "partial"; doc.tamperDetected = true; }
            rvText = "（复核组确实认真核查了玩家反映的线索，证实材料中个别环节确有夸大或来源瑕疵，但也核出了部分经得起比对的事实——复核只能去伪，不能凭空抹去真实存在的问题）";
          }
          U.evHistory(ev, "patronReview", rvText);
          pc.reviewTriggered = true;
        }
      }
      return origResolve.apply(this, arguments);
    };
    wrappedResolve.__udPatronWrapped = true;
    Pl.resolveNpcCase = wrappedResolve;
  }

  // 私人留存副本随时可由本人阅读（即使被停职、退休或调离；且不因原件散佚而灭失）
  if (Pl && Pl.canAccessEvidence && !Pl.canAccessEvidence.__udPatronCopy) {
    var origCanAcc = Pl.canAccessEvidence;
    var wrappedCanAcc = function (actor, doc) {
      if (doc && doc.preservingCopy && !doc.lost) {
        var aid = U.personId(actor);
        if (U.isPcId(aid) || doc.people.indexOf(aid) < 0) return { ok: true, why: "这是你自己留存收好的私人副本，你有权翻看" };
      }
      return origCanAcc.apply(this, arguments);
    };
    wrappedCanAcc.__udPatronCopy = true;
    Pl.canAccessEvidence = wrappedCanAcc;
  }

  // 领导职权部分被剥夺时实时反映到 powerOf（不缓存、不影响普通 NPC 与玩家）
  if (P && !P.powerOf.__udPatronWrapped) {
    var origPowerOf = P.powerOf;
    var wrappedPowerOf = function (actor) {
      var pw = origPowerOf.apply(this, arguments);
      if (!pw || pw.isPc) return pw;
      var n = U.personObj(actor); if (!n) return pw;
      var now = U.ym();
      if (n.udPowerCutUntil && n.udPowerCutUntil > now && pw.active) {
        var ratio = U.clamp(1 - U.fin(n.udPowerCutRatio, 0.45), 0.2, 1);
        ["decide", "personnel", "fiscal", "resource", "approve", "manage"].forEach(function (k) { pw.formal[k] = Math.round(pw.formal[k] * ratio); });
        P.FORMAL_KEYS.forEach(function (k) { pw.can[k] = pw.formal[k] >= (P.PERM_MIN[k] || 40); });
        if (pw.situation === "正常履职") pw.situation = "分工与审批权限被调整压缩，部分原先拍板的事现在得看别人脸色";
        if (pw.situationTags.indexOf("powerCut") < 0) pw.situationTags.push("powerCut");
      }
      if (n.udSidelined && pw.active) pw.informal.prestige = Math.max(0, Math.round(pw.informal.prestige * 0.6));
      return pw;
    };
    wrappedPowerOf.__udPatronWrapped = true;
    P.powerOf = wrappedPowerOf;
  }

  // ---------------- 离开方式多样与完整历史 ----------------
  function f_pulledBack(ev) { return !!(ev && ev.flags && ev.flags.pulledBack); }

  function doPoliticalRetire(m, reason) {
    var hadHome = !!m.home;
    if (!hadHome) m.home = m.jur || m.place || "原籍";
    try { U.call("npcRetire", [m, null, []], null); } catch (eR) {}
    if (!hadHome) { try { delete m.home; } catch (eD) {} }
    if (m.status !== "retire") m.status = "retire";
    m.retireYear = m.retireYear || U.absY();
    m.close = false;
    m.note = (m.note || (m.retireYear + "年退休")) + "（" + reason + "）";
  }

  function classifyExit(ev, m) {
    var pc = ev.flags.patronCrisis, res = ev.result || {}, code = res.code || "";
    var rel = U.call("getRel", [m.id], null) || { like: 0, trust: 0 };
    var v = ev.flags.caseVerdict || (res.verdict || null);
    var vOut = v ? v.outcome : "";
    var nowYm = U.ym();

    if (m.alive === false) {
      var cause = String(m.deathCause || m.note || "");
      if (/病|疾|心梗|脑|癌|住院|抢救|健康/.test(cause) || U.fin(m.health, 50) <= 35) return { kind: "healthDeath", label: "因病/健康恶化离世", text: m.name + "在这场风波尚未有最终交代前，因身体垮了下来离世（" + (cause || "长期高压与旧疾恶化") + "）。他答应过改天再教你看看那份复杂账本的事，再也没机会说了。" };
      return { kind: "naturalDeath", label: "在玩家尚未掌权前自然离世", text: "你还没有走到能够左右这桩事情的位置上，" + m.name + "就因年迈与自然的身体衰竭离开了人世（" + (cause || "年迈自然衰老") + "）。往后再遇到解不开的难处，少了一个可以打电话问一问的人。" };
    }

    // 1) 查实去职类：尊重核查裁决已落定的三种去向（撤职 removed / 调离实职 transfer / 提前退休 retire）
    if (vOut === "removed" || m.status === "removed" || code === "plotSuccess") {
      if (m.status === "retire") {
        m.retireYear = m.retireYear || U.absY();
        return { kind: "retire", label: "查实后提前退下来", text: "核查认定" + m.name + "确有责任问题，考虑其过往资历与身体情况，最终让他办了提前退休、离开现职。比起直接免职，这已经是组织上留了情面的处理方式，但这条仕途终究是到头了。" };
      }
      if (m.status === "transfer") {
        return { kind: "transfer", label: "调离实职，改任非领导职务", text: "核查结论下来后，" + m.name + "被调离了原来的领导岗位，改任非领导职务。级别待遇上留了几分余地，但手里的签字权和会场上的位置，一夜之间全没了。" };
      }
      if (m.status !== "removed") { m.status = "removed"; m.note = (m.note ? m.note + "；" : "") + U.absY() + "年因核查结果免去职务"; }
      return { kind: "removed", label: "免职撤职", text: m.name + "最终被免去职务，离开了原来的岗位。任命文件下来那天很平静，连办公室门口那块牌子都是后勤师傅一个人悄悄换的。" };
    }

    // 2) 已退休或裁决提前退休
    if (m.status === "retire" || vOut === "earlyRetire" || vOut === "retire") {
      if (m.status !== "retire") doPoliticalRetire(m, "核查后办理退休");
      return { kind: "retire", label: "退休或提前退下来", text: m.name + "退了下来，离开了一线领导岗位。职务没了，可他在几个老单位的人缘和声望还在，逢年过节旧同事依旧会去他家里坐坐——只是他再也签不了那些决定了你前途的文件。" };
    }

    // 3) 本体已转闲职（status='transfer'）或裁决降职调闲：调闲架空，长期失去影响力
    if (m.status === "transfer" || vOut === "demoted") {
      m.udSidelined = true; m.udPowerCutUntil = nowYm + 36; m.udPowerCutRatio = 0.55;
      return { kind: "longSidelined", label: "调闲架空，长期失去影响力", text: m.name + "被安排到一个听名字体面、实则不管人不管钱的岗位。红头文件上的职务还在，可开会坐哪桌、说话算不算数，所有人都看得明白——这一关没把他打倒，却把他从牌桌边推开了。" };
    }
    // 4) 明确调任他职（仍居实职但离开原权力圈）
    if (vOut === "transfer") {
      m.status = "active"; m.udPowerCutUntil = nowYm + 14; m.udPowerCutRatio = 0.3;
      return { kind: "transfer", label: "调任他职", text: "一纸调令把" + m.name + "调离了原来的地方，改任另一摊职务。人没倒下，官也没丢尽，但那条熟悉的走廊里从此少了一个肯为你说话的人。" };
    }

    // 5) 情分破裂：风波未把他撤掉，但你此前多次弃之不顾，他挺过来后先跟你断了情分
    var trNow = U.fin(rel.trust, 0), lkNow = U.fin(rel.like, 0);
    if (!pc.relationshipBrokeDone && (trNow <= 5 || lkNow <= -18 || (pc.silentTimes >= 4 && trNow <= 34) || (pc.silentTimes >= 3 && trNow <= 26))) {
      pc.relationshipBrokeDone = true;
      return { kind: "relationshipBroke", label: "情分破裂，师徒旧恩难续", text: "事情或许还留着尾巴，但你和" + m.name + "之间那股子情分已经断了。最难熬的那几个月里你连一句公开的宽慰都没有，如今再见面，他只剩公事公办的客气——从前关起门来说的那些掏心窝的话、教过你的那些门道，都成了不能回头再翻的旧事。" };
    }

    // 6) 诫勉/部分坐实：未撤职但留任受挫、职权削减
    if (code === "plotPartial" || vOut === "admonish" || vOut === "warn") {
      if (m.status === "investigate") m.status = "active";
      m.udPowerCutUntil = Math.max(U.fin(m.udPowerCutUntil, 0), nowYm + 8); m.udPowerCutRatio = Math.max(U.fin(m.udPowerCutRatio, 0), 0.3);
      return { kind: "stayedWeakened", label: "诫勉留任，职权受挫", text: m.name + "最终被给予诫勉处理，职务名义上还保留着，可手里的实权与分管事项被收走了一块。单位里再提起他，语气里多了几分「受过处理」的疏远——这一关他没走，却也不复从前了。" };
    }

    // 7) 未定性/未立案的政治压力综合评分：双方权限、人脉支持、旧部人心、传闻热度、已受压程度与证据澄清度共同决定
    var initN = U.personObj(pc.initiatorId);
    var pwm = P.powerOf(m) || { formal: {} }, pwi = initN ? (P.powerOf(initN) || { formal: {} }) : { formal: {} };
    var badPh = 0;
    (pc.phaseHistory || []).forEach(function (p) { if (p.k === "absentMeeting" || p.k === "tiesAdjust" || p.k === "procedureStart" || p.k === "losePower") badPh++; });
    var firmN = 0, supAll = (pc.supporters || []).length;
    (pc.supporters || []).forEach(function (s) { if (s.stance === "firm") firmN++; });
    var shakyRatio = supAll ? (1 - firmN / supAll) : 0.3;
    var ogAll = (pc.oldGuard || []).length, ogStay = 0;
    (pc.oldGuard || []).forEach(function (o) { if (o.choice === "stand" || o.choice === "firm" || o.choice === "help" || o.choice === "stay") ogStay++; });
    var ogDrift = ogAll ? (1 - ogStay / ogAll) : 0.4;
    var rivalAdv = U.clamp((U.fin(pwi.formal.decide, 20) + U.fin(pwi.formal.personnel, 15) * 0.6) - (U.fin(pwm.formal.decide, 20) + U.fin(pwm.formal.personnel, 15) * 0.6), -40, 40) * 0.35;
    var ncHits = U.fin(ev.flags.nonCasePressureHits, 0);
    var ogActive = ogAll ? (1 - ogStay / ogAll) : 0.25;
    var polPressure = U.clamp(Math.round(
      U.fin(ev.flags.whisperHeat, 0) * 0.35 + ncHits * 9 + Math.min(26, badPh * 6) + (pc.powerCutApplied ? 14 : 0) +
      (U.fin(m.udPowerCutUntil, 0) > nowYm ? 11 : 0) + shakyRatio * 12 + ogActive * 8 + rivalAdv +
      U.fin(pc.riskExposure, 0) * 0.12 - U.fin(ev.flags.defense.clarity, 0) * 0.28 -
      ((code === "collapsed" || f_pulledBack(ev)) && ncHits === 0 && badPh === 0 ? 22 : 0) -
      ((ev.flags.exposed || code === "plotBackfire") ? 20 : 0)
    ), 0, 100);

    // 8) 仍挂审查 → 长期悬而未决
    if (m.status === "investigate" && !v) {
      m.udPowerCutUntil = Math.max(U.fin(m.udPowerCutUntil, 0), nowYm + 10); m.udPowerCutRatio = 0.5;
      return { kind: "pending", label: "长期悬而未决", text: "这件事查了许久也没有一个干脆的说法，材料在柜子里搁着，" + m.name + "的工作时断时续，有些会让他列席，有些会又不叫他。谁也不知道下一块石头什么时候落地——包括他自己。" };
    }

    // 9) 未经撤职定罪，却因政治受压走向提前退二线、调闲架空或平调离开核心岗位
    if (polPressure >= 62) {
      if (U.fin(m.age, 45) >= 54) {
        doPoliticalRetire(m, "风波压力下提前退居二线");
        return { kind: "retire", label: "提前退居二线", text: "核查最终没能把" + m.name + "怎么样，可几个月的折腾下来，班子里的格局已经变了。上面找他谈了一次话，话里话外都是「年纪也不小了，给年轻人腾腾位置」——他顺坡下驴办了提前退休。人走茶未凉，只是他再不能坐在那张桌子前替你拍板了。" };
      }
      if (polPressure >= 74 || pc.powerCutApplied) {
        if (m.status !== "active") m.status = "active";
        m.udSidelined = true; m.udPowerCutUntil = nowYm + 30; m.udPowerCutRatio = 0.55;
        m.note = (m.note ? m.note + "；" : "") + U.absY() + "年起实权被架空";
        return { kind: "longSidelined", label: "留任架空，长期失势", text: "案子最后不了了之，" + m.name + "的职务也保留着，可原来归他管的摊子悄悄换到了别人名下。大会小会他还坐着，轮到拍板时话头却总绕开他——熟悉内情的人都知道，这位老领导一时半会儿是翻不过身来了。" };
      }
      if (m.status !== "active") m.status = "active";
      m.udPowerCutUntil = nowYm + 14; m.udPowerCutRatio = 0.32;
      m.note = (m.note ? m.note + "；" : "") + U.absY() + "年平调他职";
      return { kind: "transfer", label: "平调离开核心岗位", text: "组织上以「优化班子分工」的名义把" + m.name + "平调到了另一摊相对清冷的差事。级别没变，处分也没有，可他原来经营多年的地盘和人手一夜之间都不再归他管——明眼人都看得出，这是不动声色的边缘化。" };
    }

    // 10) 中度余波：风波平息但处境留暗痕（轻度短期职权受限）
    if (polPressure >= 40 || ((code === "stalemate" || code === "expired") && (ncHits > 0 || badPh > 0 || U.fin(ev.flags.whisperHeat, 0) >= 15))) {
      if (m.status !== "active" && m.status !== "retire") m.status = "active";
      if (m.status !== "retire") { m.udPowerCutUntil = Math.max(U.fin(m.udPowerCutUntil, 0), nowYm + 6); m.udPowerCutRatio = Math.max(U.fin(m.udPowerCutRatio, 0), 0.2); }
      return { kind: "stayedWeakened", label: "风波不了了之，处境留下暗痕", text: "闹了一阵的事慢慢没人再提了，" + m.name + "的位置总算没动，可经此一遭，有些场合大家看他会多留一分心思，原来痛快答应他的事现在也要「再研究研究」。从前那种干脆的局面回不来了。" };
    }

    // 11) 查无实据 / 反查构陷 / 风波平息 → 看是否曾正式立案分别表述
    m.status = "active";
    if (!ev.flags.caseOpened && !v) {
      return { kind: "cleared", label: "风声渐息，未再追究", text: "风声刮了几个月，到底没凑出能摆上桌面的实据，渐渐地没人再在明面上提了。" + m.name + "照常上班签文件，位置没动。只是那几个月里谁给他打过电话、谁绕着他走，他心里都有一本账。" };
    }
    if (code === "plotBackfire" || ev.flags.exposed) {
      return { kind: "cleared", label: "查无实据，反查出构陷源头", text: "核查有了明白结论：反映给" + m.name + "安的那些事查无实据，反倒顺着材料的来路摸到了背后动手脚的人。" + m.name + "重新坐回原来的位置，只是围在他身边的人，经历过这一遭，有的更亲了，有的却再也回不到从前。" };
    }
    return { kind: "cleared", label: "查无实据，官复原职", text: "核查结论下来了：那些传得有鼻子有眼的问题不成立，" + m.name + "恢复原来的工作。可他自己心里清楚，几个月的茶饭不思和人情冷暖是实实在在的，有些曾经躲着他走的人，后来再凑上来敬酒，他也只淡淡碰一下杯。" };
  }

  Mentor.finalizeCrisis = function (evOrId, opts) {
    opts = opts || {};
    var ev = Mentor.crisisOf(evOrId);
    if (!ev) return null;
    var f = ev.flags, pc = f.patronCrisis, m = U.personObj(pc.mentorId);
    if (pc.closed && !opts.force) return pc.exit;
    if (!m) { pc.closed = true; return null; }
    var ex = classifyExit(ev, m);
    // 玩家多次沉默且结果不好但未达破裂线 → 也计入关系史连续性
    pc.exit = { kind: ex.kind, label: ex.label, text: ex.text, ym: U.ym(), y: U.absY(), m: curM() };
    pc.closed = true;

    // 记录 settle 时间轴终局节点（此后时间轴完全闭合）
    pc.phaseHistory.push({ k: "settle", n: PHASE_MAP.settle.n, ym: U.ym(), y: U.absY(), m: curM(), text: ex.text, playerText: ex.text, noticed: true, precise: true, infoType: "worldFact", src: "单位通报与事后确认" });
    if (pc.phaseHistory.length > 40) pc.phaseHistory.shift();

    // 情分破裂落地：旧 patron 关系降级、停止自然提携、写破关系记录
    var rec = Mentor.getMentorRec(m.id, true);
    rec.exitHistory = rec.exitHistory || [];
    rec.exitHistory.push(pc.exit);
    if (rec.exitHistory.length > 10) rec.exitHistory.shift();

    // 玩家公开站队的职业连带兑现
    var aftermathPlayer = [];
    if (pc.publicSupportTimes > 0) {
      if (ex.kind === "cleared" || ex.kind === "transfer") {
        var tGain = clampStat("trust", 7), pGain = clampStat("peers", 3);
        aftermathPlayer.push("因为当初风波里你敢于公开说句公道话，事后" + m.name + "逢人便提你的好（上级信任 +" + tGain + "、同僚口碑 +" + pGain + "）");
        touchPcRel(m.id, { like: 8, trust: 10 }, "风波过后他更认定你是能共患难的人", { type: "aftermathReward", graceDelta: 1, evId: ev.id });
      } else if (ex.kind === "removed" || ex.kind === "retire" || ex.kind === "longSidelined") {
        var tLoss = clampStat("trust", -8), pLoss = clampStat("peers", -3);
        clampHeat(8);
        aftermathPlayer.push("你在风波期间公开替被处理的对象说过话，事后考察评议里有人拿这件事点你的「政治敏锐性」——你被分管领导叫去谈了一次话（上级信任 " + tLoss + "、同僚观感 " + pLoss + "、被关注度上升）");
        U.logConscience("backedWrong", m.id, "因公开支持后来被处理的" + m.name + "而在考核中受到牵连", ev.id);
      }
    }
    if (pc.riskExposure >= 45 || pc.careerPressure >= 40) {
      var extraLoss = clampStat("trust", -4);
      clampHeat(5);
      aftermathPlayer.push("你在这件事里跑前跑后留下的动静不小，虽没人拿到你违规的硬把柄，但分管这块的领导觉得你「太爱掺和人事是非」，在有名额变动的机会面前让你先往后靠了靠（上级信任 " + extraLoss + "）");
    }
    if (pc.leakSourceExposed && ex.kind !== "cleared") {
      touchPcRel(pc.initiatorId, { like: -8, fear: 4 }, "风波之后对方仍把你当作当初坏他事的那条线的人", { type: "grudgeKeep", evId: ev.id });
      aftermathPlayer.push("牵头一方虽然得了手，却记下了你当初递话的样子——日后你的位置若跟他有交集，这笔账他未必忘掉");
    }
    pc.aftermathPlayer = aftermathPlayer;
    rec.broke = (ex.kind === "relationshipBroke");
    if (rec.broke) {
      var bb = pairBond(U.PC_ID(), m.id);
      if (bb && bb.type === "patron") { bb.w = 0.15; bb.src = "昔日提携之恩已断：风波里结下的疙瘩再也解不开"; }
    }

    // 对立阵营后续影响（真实关系与声望消长）
    var initN = U.personObj(pc.initiatorId);
    if (initN && m.alive !== false) {
      if (ex.kind === "removed" || ex.kind === "longSidelined") {
        touchNpc(initN.id, m.id, { like: 5, grudge: -10 }, "压了多年的对手终于让出位置，" + initN.name + "松了一口气，在班子里的腰杆也更硬了些", ev.id);
        initN.prestige = U.clamp(U.fin(initN.prestige, 40) + 4, 0, 100);
      } else if (ex.kind === "cleared" && f.exposed) {
        initN.plotRisk = U.clamp(U.fin(initN.plotRisk, 0) + 10, 0, 30);
        touchPcRel(initN.id, { trust: -8 }, "构陷失利反被疑心，他在圈里的信誉受了损", { type: "plotBackfire", evId: ev.id });
      }
    }

    ev.aftermath = (ev.aftermath || []).concat(aftermathPlayer, [ex.text]).slice(-12);
    U.evKnow(ev, "exit_final_" + pc.closed, ex.text, "事情落地后的结论与消息", 88, { infoType: "worldFact", channel: "publicNotice" });
    U.evHistory(ev, "mentorExit", "风波落幕走向「" + ex.label + "」：" + ex.text);
    if (aftermathPlayer.length) {
      U.pushNotice({ kind: "mentorCrisisEnd", evId: ev.id, people: [m.id], text: "围绕" + m.name + "的风波有了结果（" + ex.label + "）：" + aftermathPlayer[0] });
    } else {
      U.pushNotice({ kind: "mentorCrisisEnd", evId: ev.id, people: [m.id], text: "围绕" + m.name + "的风波有了结果：" + ex.label });
    }
    return pc.exit;
  };

  // 玩家可见的时间轴与完整经历历史（严格信息边界）
  Mentor.timelineForPlayer = function (evOrId) {
    var ev = Mentor.crisisOf(evOrId);
    if (!ev) return { ok: false, why: "事件不存在", items: [] };
    var pc = ev.flags.patronCrisis;
    var items = pc.phaseHistory.filter(function (x) { return x.noticed; }).map(function (x) {
      return { k: x.k, n: x.n, y: x.y, m: x.m, ym: x.ym, text: x.playerText || x.text, infoType: x.infoType, src: x.src };
    });
    return { ok: true, evId: ev.id, status: ev.status, stage: ev.stage, partial: !U.isTerminal(ev.status) && !pc.closed, items: items };
  };

  // 完整经历历史：未落幕且权限不足只给玩家已知部分；落幕后给整理成叙事文字的完整来龙去脉（绝不直接暴露内部对象/secret）
  Mentor.historyOf = function (evOrMentorId, opts) {
    opts = opts || {};
    var ev = Mentor.crisisOf(evOrMentorId);
    if (ev && U.isTerminal(ev.status) && ev.flags.patronCrisis && !ev.flags.patronCrisis.closed) {
      try { Mentor.finalizeCrisis(ev, {}); } catch (eF) { U.noteErr("patronHistFinal", eF); }
    }
    var mentorId = ev ? ev.flags.patronCrisis.mentorId : U.personId(evOrMentorId);
    var m = U.personObj(mentorId);
    var rec = Mentor.getMentorRec(mentorId, false);
    var deeds = rec ? rec.deeds.map(function (d) { return { y: d.y, m: d.m, label: d.label, text: d.text }; }) : [];
    var base = {
      ok: !!m, mentor: m ? { id: m.id, name: m.name, title: m.title || "", status: m.status || "", statusText: (P.powerOf(m) || {}).situation || "", alive: m.alive !== false, health: m.health, age: m.age, retireYear: m.retireYear || null } : { id: mentorId, name: "那位前辈" },
      graceDeeds: deeds
    };
    if (!ev) {
      base.events = rec && rec.exitHistory ? rec.exitHistory.slice() : [];
      return base;
    }
    var pc = ev.flags.patronCrisis;
    var knownTimeline = Mentor.timelineForPlayer(ev).items;
    var playerChoices = pc.playerActions.map(function (a) {
      return { y: a.y, m: a.m, ym: a.ym, actId: a.actId, label: a.label, code: a.code, text: a.text, cost: a.cost, risk: a.risk };
    });
    var preserved = pc.docsPreserved.map(function (p) {
      var v = Int ? Int.evidenceViewForPlayer(p.copyDocId) : null;
      return { copyDocId: p.copyDocId, y: (Math.floor(p.ym / 12)), label: p.label, view: v };
    });

    base.evId = ev.id;
    base.title = ev.title;
    base.at = ev.at;
    base.closed = pc.closed || U.isTerminal(ev.status);
    base.yourKnownTimeline = knownTimeline;
    base.playerIntel = (ev.playerIntel || []).map(function (x) {
      return { y: x.y, m: x.m, text: x.text, src: x.src, cred: x.cred, infoType: x.infoType || "heard" };
    });
    base.yourChoices = playerChoices;
    base.preservedMaterials = preserved;
    base.exit = pc.exit ? Object.assign({}, pc.exit) : null;

    // 完整来龙去脉：事件落幕/退出后玩家可以回看；未落幕时需玩家拥有足够正式信息权限（或调用方用于后台复盘 fullAccess）
    var pwP = P.powerOf("pc");
    var canFull = base.closed || opts.fullAccess === true || (pwP.formal.info >= 60 && pwP.formal.meeting >= 45);
    base.canViewFull = canFull;
    if (!canFull) {
      base.fullPartial = true;
      base.whyPartial = "这件事眼下还没有水落石出，以你现在的位置与权限，只能看到自己当时亲眼所见、亲耳所闻的部分；更多内情（谁起的头、材料从哪来、哪些人中间反了水）你无从核实。";
      return base;
    }
    // 生成叙事型完整来龙去脉（只用文字结论，不吐 unknown 原文或 secret 字段名）
    var initN = U.personObj(pc.initiatorId);
    var story = [];
    var startYearStr = ev.at.y + "年" + ev.at.m + "月";
    story.push(startYearStr + "前后，" + (initN ? initN.name + "（" + (initN.title || "同级干部") + "）" : "有人") + "因「" + (ev.motives[pc.initiatorId] || ev.cause || "利益冲突") + "」起意针对" + m.name + "，私下联络了与" + m.name + "存在利益冲突的几个人（" + (pc.rivalMotives.length ? pc.rivalMotives.join("；") : "其他参与者各有盘算") + "）。");
    var mtInfo = Pl.materialInfo(ev.flags.materialType) || { n: ev.flags.materialType };
    var mtTruth = { fabricated: "材料底子属于完全捏造拼凑", taintedSource: "材料来源本身有问题（经手人或出处不干净）", exaggerated: "材料属于夸大事实、把小事往大里说", selective: "材料属于选择性披露、只挑不利片段而隐去背景", mistakePoliticized: "材料是把正常工作失误往政治上靠", unfairProcedure: "材料反映的事有几分影子，但取证与推进程序不公", realMalicious: "材料反映的问题有真实底子，但被对方恶意利用来扩大打击" }[ev.flags.materialType] || "材料性质复杂、真伪交杂";
    story.push("对方递上去的核心材料，事后查明：" + mtTruth + "（类型：" + mtInfo.n + "）。并非每个跟着参与的人都清楚这一点——" + describeBeliefs(pc, ev) + "。");
    pc.phaseHistory.forEach(function (ph) {
      story.push(ph.y + "年" + ph.m + "月「" + ph.n + "」：" + ph.text);
    });
    if (pc.skippedCount > 0) story.push("在这起事件的发展中，另有 " + pc.skippedCount + " 个曾预想或旁人猜测的环节因局势变化并没有真正发生（例如正式程序未走到那一步，或某个打压动作中途被压下）。");
    if (pc.exit) story.push("最终走向：" + pc.exit.label + "——" + pc.exit.text);
    if (pc.aftermathPlayer && pc.aftermathPlayer.length) story.push("对你自身的影响：" + pc.aftermathPlayer.join("；") + "。");
    base.fullTimeline = story;
    base.aftermath = (ev.aftermath || []).slice();
    return base;
  };

  function describeBeliefs(pc, ev) {
    var f = ev.flags, parts = [];
    Object.keys(f.participantBelief || {}).forEach(function (id) {
      if (U.isPcId(id)) return;
      var n = U.personObj(id); if (!n) return;
      var b = f.participantBelief[id];
      var txt = b === "lied" ? "只知道别人让他看的那部分，以为材料是实的（事后才知被蒙在鼓里）" : (b === "partial" ? "只了解一部分内情，说不清全貌" : (b === "unaware" ? "完全不知内情" : "清楚内情与材料底细"));
      if (f.exitedMembers && f.exitedMembers.indexOf(id) >= 0) txt += "，后来中途退出不再掺和";
      parts.push(n.name + "属于「" + txt + "」");
    });
    return parts.length ? parts.slice(0, 8).join("；") : "参与者各自掌握的情况深浅不一";
  }

  Mentor.reviewFullHistory = function (evOrId, opts) {
    var h = Mentor.historyOf(evOrId, opts);
    if (h.ok) {
      U.logPcFirst("firstHistoryReview", "第一次完整回看那段风波的始末", "多年后你终于把当年" + (h.mentor && h.mentor.name || "那位前辈") + "那件事的来龙去脉看全了。");
    }
    return h;
  };

  // ---------------- 月度 tick：自然提携、自然危机、异常感知、玩家风险与暂停恢复 ----------------
  Mentor.monthlyPlayerPerception = function (ev) {
    var pc = ev.flags.patronCrisis, m = U.personObj(pc.mentorId);
    if (!pc || !m || m.alive === false || ev.status !== "active") return;
    var pwP = P.powerOf("pc"), rel = U.call("getRel", [m.id], null) || { like: 0, trust: 0, known: 0 };
    var now = U.ym();
    if (now - U.fin(pc.lastSenseYm, -10) < 2) return; // 最多两月一条自然新感知，避免刷屏
    pc.lastSenseYm = now;
    var senseP = U.clamp(0.34 + pwP.formal.info * 0.0025 + (pwP.formal.meeting >= 35 ? 0.12 : 0) + U.fin(rel.known, 0) * 0.004, 0.2, 0.8);
    if (!U.chance(senseP, "sense:" + ev.id + ":" + now)) return;
    if (!pc.firstPerceivedYm) pc.firstPerceivedYm = now;

    // 按当前真实 stage 与 phase 给玩家一条有来源、带不确定性的线索（绝不泄露 unknown 与真凶名）
    var sensPool = [];
    if (ev.stage === "sounding" || ev.stage === "channel" || ev.flags.whisperHeat > 15) {
      sensPool.push({ text: "这两天在食堂和走廊里，有人压低声音议论" + m.name + "，见他来了就停住。你要问说了什么，对方只摆摆手说「没影儿的事，听岔了」。", infoType: "heard", src: "机关日常相处中的察觉", cred: 52 });
      sensPool.push({ text: "你从一个消息灵通的熟人嘴里听到半句没头没尾的话：「" + m.name + "最近最好别接别人递过来的局，有些饭局是去探他底细的。」", infoType: "heard", src: "熟人的私下提醒", cred: 58 });
    }
    if (ev.stage === "material" || ev.stage === "timing") {
      sensPool.push({ text: "你注意到有外单位的人这阵子往" + m.name + "以前分管过的科室跑得勤，找老员工翻前两年的报表。问起来只说「例行核对数据」。", infoType: "witnessed", src: "你亲眼看到的工作动向", cred: 64 });
      sensPool.push({ text: "一个平时爱传闲话的同事神神秘秘跟你说：「听说了吗，有人已经把材料写好递上去了，这回" + m.name + "怕是不好过关。」（他也就那么一说，没拿出任何凭据）", infoType: "rumor", src: "办公室私下传闻", cred: 36 });
    }
    if (ev.stage === "pressure" || pc.powerCutApplied) {
      sensPool.push({ text: "上面开会研究几项工作时，原先一向由" + m.name + "拍板的议题被临时改成了「再研究、先放放」。明面上没事，底下办事的人都看得出风向不对。", infoType: "witnessed", src: "日常公务观察", cred: 70 });
    }
    // 对手放风抹黑领导的说法也可能传到玩家耳朵里（玩家不知道是对手故意误导！）
    if (U.chance(0.28, "sensSmear:" + ev.id + ":" + now)) {
      sensPool.push({ text: "外面传得有鼻子有眼，说" + m.name + "当年在某个项目资金审批里「打过招呼、收了人家的情」，说得连具体环节都像真的一样。可你只听过这一段话，见不到纸面上的东西。", infoType: "rumor", src: "饭局与街谈巷议上传开的风闻", cred: 34 });
    }
    if (!sensPool.length) sensPool.push({ text: "你总觉得最近跟" + m.name + "有关的几件小事透着别扭，可单拎哪一件出来又都说不上什么大问题，这种说不上来的紧绷感让你心里不踏实。", infoType: "witnessed", src: "你自身的处境直觉", cred: 48 });
    var chosen = sensPool[Math.floor(U.rand("spk:" + ev.id + now) * sensPool.length) % sensPool.length];
    var key = "sense_" + now + "_" + U.hash(chosen.text.slice(0, 14)).toString(36);
    U.evKnow(ev, key, chosen.text, chosen.src, chosen.cred, { infoType: chosen.infoType, channel: chosen.infoType === "rumor" ? "coworker" : "workReport" });
    if (!U.isTerminal(ev.status) && (now - U.fin(pc.firstPerceivedYm, now) >= 0)) {
      // 只有第一次关键异常才推一条轻量提醒到通知中心（不弹窗打断）
      if (!pc.notifiedFirstHint) {
        pc.notifiedFirstHint = true;
        U.pushNotice({ kind: "mentorCrisisHint", evId: ev.id, people: [m.id], text: "你隐约察觉" + m.name + "那边近来有些不对劲的地方（可在风波档案里继续打听、查看已知线索）。" });
      }
    }
  };

  Mentor.monthTick = function () {
    var g = window.G; if (!g || !g.world || !Array.isArray(g.world.npcs)) return;
    var S = Sroot(); if (!S) return;
    var now = U.ym();
    // 兜底：凡已终局但尚未完成 mentorExit 结算的 patronCrisis（含自然过期、外部 collapse/resolve）立即补齐
    U.evList(function (ev) { return ev.flags && ev.flags.patronCrisis && !ev.flags.patronCrisis.closed && (U.isTerminal(ev.status) || ev.stage === "closed"); }).forEach(function (ev) {
      try { Mentor.finalizeCrisis(ev, {}); } catch (e) { U.noteErr("patronLateFinal", e); }
    });
    var activeMentorCrises = Mentor.activeCrises({ all: false });
    var activeCount = activeMentorCrises.length;

    // 1) 自然提携事迹：玩家已有真实 patron 关系且关系不错的前辈/老领导，每隔数月给一次真实帮助
    if (now - U.fin(S.patron.autoGraceYm, 0) >= 3) {
      var graceCands = [];
      for (var i = 0; i < g.world.npcs.length; i++) {
        var x = g.world.npcs[i];
        if (!x || x.alive === false || U.isPcId(x.id)) continue;
        var b = pairBond(U.PC_ID(), x.id);
        var isP = (b && b.type === "patron") || (x.closeTag === "boss" && Mentor.isMentor(x.id));
        if (!isP) continue;
        var recM = Mentor.getMentorRec(x.id, false);
        if (recM && recM.broke) continue;
        var relX = U.call("getRel", [x.id], null) || {};
        if (U.fin(relX.like, 0) < 8 && !(x.closeTag === "boss")) continue;
        if (x.status !== "active" && x.status !== "retire") continue;
        var lastD = recM ? U.fin(recM.lastDeedYm, 0) : 0;
        if (now - lastD < (x.status === "retire" ? 8 : 5)) continue;
        if (x.udWorkAnomalyUntil && x.udWorkAnomalyUntil > now) continue; // 自顾不暇时不提携
        graceCands.push(x);
      }
      if (graceCands.length && U.chance(0.42, "autoGrace:" + now)) {
        var chosenM = graceCands[Math.floor(U.rand("agm:" + now) * graceCands.length) % graceCands.length];
        Mentor.grantDeed(chosenM.id, null, {});
        S.patron.autoGraceYm = now;
      }
    }

    // 2) 玩家权限检查：动态削减的职权到期恢复说明（powerOf 实时推导已自动恢复，无需改 NPC 字段）；压力对健康的温和损耗
    g.world.npcs.forEach(function (n) {
      if (!n || n.alive === false) return;
      if (n.status === "investigate" || n.udPowerCutUntil > now || n.udWorkAnomalyUntil > now) {
        n.stress = U.clamp(U.fin(n.stress, 30) + 3, 0, 100);
        // 长期高压对健康的真实消耗（不直接秒杀，只降低健康，死亡与否交给既有健康/寿命机制或极低健康触发）
        if (U.fin(n.health, 70) > 20 && U.chance(0.55, "hStress:" + n.id + ":" + now)) n.health = U.clamp(Math.round(n.health - (1 + U.rand("hD:" + n.id + now) * 2)), 10, 100);
      }
    });

    // 3) 推进所有活跃 mentorCrisis：延迟线索结算、暂停恢复、时间轴节点推进、玩家异常感知
    activeMentorCrises.forEach(function (ev) {
      try {
        var pc = ev.flags.patronCrisis;
        if (ev.status === "paused") {
          if (pc.pausedUntilYm && now >= pc.pausedUntilYm) {
            U.evResume(ev);
            pc.pausedUntilYm = 0;
            U.evHistory(ev, "resumeNote", "搁置了两个月后，围绕此事的动静重新有了变化");
          } else {
            Mentor.settlePending(ev);
            return; // 暂停期间时间轴与感知冻结
          }
        }
        Mentor.settlePending(ev);
        // 感知放在时间轴之前：新进入的节点再由 recordPhaseEntry 写入玩家已知
        monthlyPerceptionSafe(ev);
        stepTimeline(ev, false);
        // 节点停留在中段超过 4 个月且 plot 已明显推进时，检查跳步推进（即使 phaseDur 没到）
        if (!pc.closed && U.isTerminal(ev.status)) Mentor.finalizeCrisis(ev, {});
      } catch (e) { U.noteErr("patronMonthEv", e); }
    });

    // 4) 对手热度或风险外溢对玩家的小额持续影响：被对手记恨太深时，工作评议上给你使绊子（低概率，绝不强制失败）
    activeMentorCrises.forEach(function (ev) {
      var pc = ev.flags.patronCrisis;
      if (pc.riskExposure >= 50 && U.chance(0.18, "spillWork:" + ev.id + ":" + now)) {
        pc.riskExposure = U.clamp(pc.riskExposure - 4, 0, 100);
      }
    });

    // 5) 自然触发：针对玩家真实提携领导的自主针对行动（低概率、有冷却、需存在 ≥2 名利益冲突者）
    if (activeCount < 2 && now - U.fin(S.patron.lastAutoCrisisYm, 0) >= 14) {
      var candidates = [];
      for (var k = 0; k < g.world.npcs.length; k++) {
        var mn = g.world.npcs[k];
        if (!mn || mn.alive === false || mn.status !== "active" || mn.biz) continue;
        var rec = Mentor.getMentorRec(mn.id, false);
        var isPatron = (pairBond(U.PC_ID(), mn.id) || {}).type === "patron";
        if (!rec && !isPatron) continue;
        if (rec && (rec.broke || rec.deeds.length < 2 || now - U.fin(rec.lastCrisisYm, -999) < 24)) continue;
        if (Pl.activeForTarget(mn.id)) continue;
        var conflicts = Mentor.findRivals(mn, 3, { minScore: 32 });
        if (conflicts.length < 2) continue;
        candidates.push(mn);
      }
      if (candidates.length && U.chance(0.11, "autoMC:" + now)) {
        var targetM = candidates[Math.floor(U.rand("amct:" + now) * candidates.length) % candidates.length];
        var created = Mentor.startMentorCrisis({ mentorId: targetM.id, seedGrace: false, salt: "autoMC:" + now });
        if (created) {
          S.patron.lastAutoCrisisYm = now;
          S.patron.autoCount = U.fin(S.patron.autoCount, 0) + 1;
        }
      }
    }

    // 6) 有界维护：mentors 字典不随 300 年无限增长
    var mKeys = Object.keys(S.patron.mentors);
    if (mKeys.length > 240) {
      var removable = mKeys.filter(function (id) {
        var r = S.patron.mentors[id];
        return !Mentor.activeCrises({ all: false }).some(function (ev) { return ev.flags.patronCrisis.mentorId === id; }) && (now - U.fin(r.lastCrisisYm, r.sinceYm || 0) > 900);
      });
      for (var di = 0; di < removable.length && mKeys.length - di > 240; di++) delete S.patron.mentors[removable[di]];
    }
  };
  function monthlyPerceptionSafe(ev) { try { Mentor.monthlyPlayerPerception(ev); } catch (e) { U.noteErr("patronSense", e); } }
  U.onMonth(function () { Mentor.monthTick(); });

  // 与真实 plot 引擎同步：在 31_plot 的 plot ticker 之后运行（onEventTick 累加注册）
  U.onEventTick("plot", function (ev) {
    if (!ev || !ev.flags || ev.kind !== "plot") return;
    try {
      var m = U.personObj(ev.flags.targetId);
      var f = ev.flags;
      // 任何针对玩家提携领导的自主 plot（第 3 阶段 NPC 自己在世界博弈里发起的）自动挂接 mentorCrisis 子状态
      if (!f.patronCrisis && m && m.alive !== false && !U.isTerminal(ev.status)) {
        if (Mentor.isMentor(m.id) && isPlayerTiedTo(m.id)) {
          attachToPlot(ev, { seedGrace: false });
          U.evKnow(ev, "mc_auto_sense", "后来你才发现，那段时间缠上" + m.name + "的这场风波，从一开始就不是寻常的工作摩擦。", "事后串起的种种迹象", 60, { infoType: "heard", channel: "coworker" });
        }
      }
      if (!f.patronCrisis) return;
      var pc = f.patronCrisis;
      // plot 进入了收尾阶段或落幕 → 结算玩家离场方式与职业后果
      if (U.isTerminal(ev.status) || ev.stage === "closed" || ev.stage === "fallout" && f.caseVerdict) {
        if (U.isTerminal(ev.status) || ev.stage === "closed") Mentor.finalizeCrisis(ev, {});
      }
      // 玩家权势已足够高且经历过此案时，时间轴对玩家完全可见（但历史文本与 pc 存证分开）
      void pc;
    } catch (e) { U.noteErr("patronPlotTick", e); }
  });
})();
