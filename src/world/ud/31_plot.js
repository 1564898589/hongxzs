/* 《红线之上》终极深度扩展 · 栽赃/打击完整因果链与受害者反调查（UD plots）
   对应指令 4.2（10 步因果链与 10 类角色、猜疑瓦解）、4.3（7 类材料性质）、4.4（反调查 10 行动受权限/信息/资源约束）。
   修 BUG-14：NPC 构陷一律经正式线索/举报/立案权限程序，不再直写 status="investigate"。 */
(function () {
  "use strict";
  var U = window.HX && window.HX.ud;
  if (!U || !U.power) return;
  var P = U.power;
  var Plots = U.plots = U.plots || {};

  // 4.3 七类材料性质：查实维持力 sustain（0–100 基础）、可反驳度、说明
  U.MATERIAL_TYPES = [
    { k: "fabricated", n: "完全捏造", sustain: 10, desc: "根本没有发生过的事，凭空虚构出来的指控" },
    { k: "exaggerated", n: "夸大事实", sustain: 26, desc: "事情有一点影子，但被添油加醋放大成了严重问题" },
    { k: "selective", n: "选择性披露", sustain: 40, desc: "只挑出对某人不利的一段说，隐瞒了当时的背景与前因后果" },
    { k: "realMalicious", n: "真实问题被恶意利用", sustain: 66, desc: "对方确实存在的问题，被人抓住拿来当成打击的武器" },
    { k: "mistakePoliticized", n: "正常工作失误被政治化", sustain: 36, desc: "本是推进工作里的偏差失误，被上纲上线成了立场与品德问题" },
    { k: "taintedSource", n: "证据来源存在问题", sustain: 22, desc: "材料出自利益相关方或非法渠道，真伪难辨、取证本身站不住脚" },
    { k: "unfairProcedure", n: "事实真实但程序不公", sustain: 48, desc: "说的事有事实底子，但核查、定性或处理程序违背了组织程序" }
  ];
  Plots.materialInfo = function (k) {
    for (var i = 0; i < U.MATERIAL_TYPES.length; i++) if (U.MATERIAL_TYPES[i].k === k) return U.MATERIAL_TYPES[i];
    return U.MATERIAL_TYPES[0];
  };

  // 6.3 档案与证据对象（阶段 4 进一步扩展流转/核验/权限 UI，底层字段在此一次建齐）
  Plots.evidenceCreate = function (opts) {
    var S = U.ensure(); if (!S) return null;
    S.evidence = S.evidence || {};
    opts = opts || {};
    var id = "EVD" + (++S.seq);
    var doc = {
      id: id,
      label: String(opts.label || "一份书面材料"),
      raw: String(opts.raw || opts.label || "材料原件"),
      people: (opts.people || []).slice(),
      at: { y: U.absY(), m: (window.G || {}).month || 1, ym: U.ym() },
      source: String(opts.source || "未注明来源"),
      sourceId: opts.sourceId || null,
      materialType: opts.materialType || "selective",
      cred: U.clamp(U.fin(opts.cred, 50), 0, 100),
      verified: opts.verified !== undefined ? opts.verified : false, // false | "partial" | "verified" | "disproved"
      disputed: !!opts.disputed,
      tampered: !!opts.tampered,   // 是否经过篡改/伪造加工
      custodyOrg: String(opts.custodyOrg || "材料形成部门"),
      accessMin: opts.accessMin !== undefined ? opts.accessMin : 50, // 查阅所需的正式 info 权限分
      playerSeen: !!opts.playerSeen,
      originEv: opts.originEv || null,
      history: [{ y: U.absY(), m: (window.G || {}).month || 1, text: "材料形成并归档于「" + (opts.custodyOrg || "材料形成部门") + "」" }]
    };
    S.evidence[id] = doc;
    return doc;
  };
  Plots.evidenceGet = function (id) { var S = U.ensure(); return (S && S.evidence && S.evidence[id]) || null; };
  // 访问权限判断：NPC/玩家没有足够 info 权限或保管组织不放行时不能随意查阅原件（6.3「不因职位高就自动拥有全部档案」）
  Plots.canAccessEvidence = function (actor, doc) {
    if (!doc) return { ok: false, why: "档案不存在或已灭失" };
    var pw = P.powerOf(actor);
    if (!pw || !pw.alive) return { ok: false, why: "本人不在可查阅状态" };
    if (pw.investigate >= 55 && pw.isDisc) return { ok: true, why: "纪检监察办案权限内可调阅卷宗" };
    if (pw.formal.info >= U.fin(doc.accessMin, 50) && pw.active) return { ok: true, why: "在本人信息访问权限范围内，按手续登记查阅" };
    return { ok: false, why: "这份材料保管在「" + doc.custodyOrg + "」，密级与知悉范围超出你目前的权限（需信息访问权限 " + doc.accessMin + "，你当前为 " + pw.formal.info + "）" };
  };

  // ---------------- 建立一桩打击/构陷计划（完整因果链起点） ----------------
  var STAGE_SEQS = {
    fullFrame: ["sounding", "material", "channel", "timing", "procedure", "pressure", "fallout"],
    quickStrike: ["material", "timing", "procedure", "fallout"],
    whisperWar: ["channel", "timing", "pressure", "procedure", "fallout"],
    backroomPush: ["sounding", "procedure", "pressure", "fallout"]
  };
  Plots.STAGE_SEQS = STAGE_SEQS;

  function pickMaterialType(initiator, target, belief, salt) {
    var u = U.rand(salt) * 100;
    var realScore = U.clamp(Math.round((1 - U.fin(target.probity, 0.5)) * 75 + U.fin(target.risk, 30) * 0.22), 0, 100); // 仅世界事实层用
    var m = U.personaModel(initiator);
    // 低清正者更倾向凭空造料，正直或胆小者走选择性披露/失误政治化，实际有底子时多用真实问题恶意利用
    if (realScore >= 55) {
      if (u < 48) return "realMalicious";
      if (u < 72) return "selective";
      if (u < 86) return "exaggerated";
      return "unfairProcedure";
    }
    if (realScore >= 30) {
      if (u < 24) return "exaggerated";
      if (u < 44) return "selective";
      if (u < 64) return "mistakePoliticized";
      if (u < 80) return "unfairProcedure";
      if (u < 90) return "taintedSource";
      return m.guile > 0.6 ? "fabricated" : "exaggerated";
    }
    // 目标底子干净：多数不能直接硬编，只能夸大失误/选择性拼凑/来源有问题；心术不正且爱冒险者更可能完全捏造
    var fabCut = U.clamp(18 + m.guile * 35 - m.probity * 25 + (initiator.villain ? 20 : 0), 10, 68);
    if (u < fabCut) return "fabricated";
    if (u < fabCut + 18) return "taintedSource";
    if (u < fabCut + 42) return "mistakePoliticized";
    if (u < fabCut + 72) return "exaggerated";
    return "selective";
  }

  function motiveOf(initiator, target, salt) {
    var nRel = U.npcRelGet(initiator.id, target.id);
    var grudge = nRel ? U.fin(nRel.grudge, 0) : 0;
    var bond = U.call("bondBetween", [initiator.id, target.id], null);
    var isRivalBond = bond && bond.type === "rival";
    var ip = P.powerOf(initiator), tp = P.powerOf(target);
    if (grudge >= 35 || isRivalBond) return { code: "grudge", text: "旧怨未解：两人积下的矛盾一直没解开，发起者想借机会彻底压过对方" };
    if (tp && ip && Math.abs(tp.rank - ip.rank) <= 1 && Math.abs(tp.informal.total - ip.informal.total) < 22) {
      return { code: "seat", text: "职位竞争：两人处在同一层级的竞争线上，对方挡了发起者往上走或分管扩张的路" };
    }
    if (initiator.faction && target.faction && initiator.faction !== target.faction) {
      return { code: "faction", text: "阵营与路线冲突：对方是另一派系的骨干，压下他有利于自己一方的话语权" };
    }
    if (U.rand(salt + ":m") < 0.45) return { code: "allyConflict", text: "利益与盟友冲突：对方动了发起者亲近人的利益，替身边人出头" };
    return { code: "ambition", text: "排除障碍：发起者想推动自己的一套主张，对方成了最碍事的那一个" };
  }

  Plots.activeForTarget = function (targetId) {
    return U.evList(function (ev) {
      return ev.kind === "plot" && (ev.status === "active" || ev.status === "paused") && ev.flags.targetId === targetId;
    })[0] || null;
  };

  Plots.startPlot = function (initiator, target, opts) {
    var g = window.G; if (!g || !g.world) return null;
    opts = opts || {};
    var initN = U.personObj(initiator), tgN = U.personObj(target);
    if (!initN || !tgN || initN.id === tgN.id || tgN.alive === false || tgN.id === U.PC_ID()) return null;
    // 目标已有进行中的打击主线时不重复叠加平行阴谋（可改为向既有事件注入材料，走事件接口）
    var existing = Plots.activeForTarget(tgN.id);
    if (existing && !opts.allowParallel) {
      if (opts.materialType && !existing.flags.materialTypeOverride) {
        existing.flags.secondaryMaterial = opts.materialType;
      }
      return existing;
    }
    var activeCount = U.evList(function (e) { return e.kind === "plot" && e.status === "active"; }).length;
    if (activeCount >= U.fin(opts.maxActive, 20) && !opts.force) return null;

    var salt = "plotStart:" + initN.id + ":" + tgN.id + ":" + U.ym() + ":" + (S_seqPeek());
    function S_seqPeek() { var S = U.ensure(); return S ? S.seq + 1 : 1; }
    var mot = opts.motiveObj || motiveOf(initN, tgN, salt);
    var belief = U.beliefOf(initN.id, tgN.id);
    var mtype = opts.materialType || pickMaterialType(initN, tgN, belief, salt + ":mt");
    var mInfo = Plots.materialInfo(mtype);

    var pattern = opts.pattern || pickByWeights([
      { k: "fullFrame", w: 34 }, { k: "quickStrike", w: 24 }, { k: "whisperWar", w: 24 }, { k: "backroomPush", w: 18 }
    ], salt + ":pat");
    var seq = (STAGE_SEQS[pattern] || STAGE_SEQS.fullFrame).slice();
    var initStage = opts.initialStage || seq[0];

    var beneficiaryId = opts.beneficiary || initN.id;
    if (!opts.beneficiary && U.rand(salt + ":ben") < 0.3) {
      // 部分计划是为第三方铺路（发起者不一定是最大获益者）
      var benefPool = (g.world.npcs || []).filter(function (x) { return x && x.id !== initN.id && x.id !== tgN.id && x.alive !== false && x.status === "active" && U.power.powerOf(x) && U.power.powerOf(x).rank <= U.power.powerOf(tgN).rank; });
      if (benefPool.length) {
        var bp = U.pick(benefPool, salt + ":b2");
        var bRel = U.npcRelGet(initN.id, bp.id);
        if (bRel && bRel.like >= 25) beneficiaryId = bp.id;
      }
    }

    var ev = U.evNew({
      kind: "plot",
      title: "围绕" + tgN.name + "的一场政治风波",
      cause: mot.text,
      orgs: [tgN.jur || tgN.place || "所在单位"],
      people: [tgN.id, initN.id, beneficiaryId].filter(function (v, i, a) { return v && a.indexOf(v) === i; }),
      roles: { proposer: [initN.id], beneficiary: [beneficiaryId] },
      motives: {},
      known: [tgN.name + "近来在工作上推进了若干举措，也触动了一些人的利益"],
      unknown: [
        { k: "k_init", text: "最初在背后起意推动这件事的人是谁" },
        { k: "k_material", text: "流传与递上去的材料属于哪种性质（真实底子如何）" },
        { k: "k_circle", text: "有哪些人参与了串联、供料与放风" }
      ],
      playerIntel: [],
      secret: { truthScore: U.clamp(Math.round((1 - U.fin(tgN.probity, 0.5)) * 75 + U.fin(tgN.risk, 30) * 0.22), 0, 100), initName: initN.name },
      stage: initStage,
      sched: { expiresAt: U.ym() + U.fin(opts.maxMonths, 34), nextAt: U.ym() + 1 },
      actions: [
        { id: "warn", label: "私下提醒", perm: null, cost: { energy: 6 }, risk: 15 },
        { id: "gather", label: "寻找证据", perm: null, cost: { energy: 10 }, risk: 25 },
        { id: "reportUp", label: "向上级反映", perm: null, cost: { energy: 8 }, risk: 35 },
        { id: "askHelp", label: "请求其他领导帮助", perm: null, cost: { energy: 8 }, risk: 25 },
        { id: "keepSilent", label: "保持沉默", perm: null, cost: { energy: 0 }, risk: 0 }
      ],
      playerRelated: !!opts.playerRelated,
      flags: {
        targetId: tgN.id, materialType: mtype, pattern: pattern,
        stageSeq: seq, stageIdx: Math.max(0, seq.indexOf(initStage)),
        monthsInStage: 0, stageDurs: {}, attempts: 0, triedRecruit: 0,
        distrust: U.fin(opts.distrust, 8), cohesion: U.fin(opts.cohesion, 72),
        defense: { notice: 0, evidence: 0, support: 0, clarity: 0, fight: 0 },
        suspicion: 0, motiveCode: mot.code, beneficiary: beneficiaryId,
        backerKnows: true, participantBelief: {}, exitedMembers: [], leakCount: 0, confessCount: 0,
        whisperHeat: 0, intakeAttempts: 0, caseOpened: false
      }
    });
    if (!ev) return null;
    ev.motives[initN.id] = mot.text;
    U.evRole(ev, "participant", initN.id);
    // 目标本人是相关人物
    if (ev.people.indexOf(tgN.id) < 0) ev.people.push(tgN.id);
    // 预先注入「目标原本知道的公开异常」（若 opts 指定玩家起始已知则写 playerIntel）
    if (opts.playerKnownText) U.evKnow(ev, "pk_init", opts.playerKnownText, opts.playerKnownSrc || "切身察觉", 70);
    ev.flags.stageStartYm = U.ym();
    if (!opts.silent) U.pushNotice({ kind: "plot", evId: ev.id, people: [tgN.id], text: "关于" + tgN.name + "的一些动向开始在水面下流动（事件 " + ev.id + "）" });
    return ev;
  };

  function pickByWeights(list, salt) {
    var tot = 0; list.forEach(function (x) { tot += x.w; });
    var u = U.rand(salt) * tot;
    for (var i = 0; i < list.length; i++) { u -= list[i].w; if (u <= 0) return list[i].k; }
    return list[list.length - 1].k;
  }

  function stageDuration(ev, st) {
    var d = ev.flags.stageDurs;
    if (d[st] === undefined) {
      var base = { sounding: 2, material: 2, channel: 1, timing: 1, procedure: 2, pressure: 2, fallout: 2 }[st] || 2;
      d[st] = Math.max(1, base + Math.floor(U.rand("dur:" + ev.id + ":" + st) * 3) - 1); // 1–3 个月不等，按事而定
    }
    return d[st];
  }

  // 记录传闻并补齐来源/真值元数据（兼容旧 pushRumor 字段；阶段 4 继续深化传播失真）
  function pushTaggedRumor(text, relatedIds, ev, cred, versionKind) {
    var beforeLen = (window.G.world && window.G.world.rumors) ? window.G.world.rumors.length : 0;
    U.call("pushRumor", ["insider", text, 1, relatedIds || []], null);
    var rs = window.G && window.G.world && window.G.world.rumors;
    if (rs && rs.length > beforeLen || (rs && rs.length && rs[0] && !rs[0].evId)) {
      var r0 = rs[0];
      if (r0 && String(r0.text) === text) {
        r0.evId = ev ? ev.id : null;
        r0.cred = U.clamp(cred !== undefined ? cred : 55, 5, 95);
        r0.truth = versionKind || "unverified"; // verified / distorted / fabricated / unverified
        r0.channel = "同事交流";
        r0.sourceNpc = ev && ev.roles.spreader.length ? ev.roles.spreader[0] : null;
        r0.version = (r0.version || 1) + 0;
      }
    }
  }

  // ---------------- 猜疑、退出、泄密与坦白（4.2 参与者互相猜疑而提前瓦解） ----------------
  function tickCohesionAndDistrust(ev, tg) {
    var f = ev.flags;
    var mt = f.materialType;
    var baseAnxiety = { fabricated: 5, taintedSource: 4.5, exaggerated: 2.5, mistakePoliticized: 2.4, selective: 1.8, unfairProcedure: 1.6, realMalicious: 1.2 }[mt] || 2;
    f.distrust = U.clamp(U.fin(f.distrust, 8) + baseAnxiety * (0.6 + U.rand("dist:" + ev.id + ":" + U.ym()) * 0.8) + U.fin(f.defense.fight, 0) * 0.05, 0, 100);
    f.cohesion = U.clamp(100 - f.distrust - f.exitedMembers.length * 12, 0, 100);

    // 逐个核查未退出的核心成员：被蒙在鼓里的参与者（lied）发现材料不对劲时更容易反水
    var checkIds = [];
    ["participant", "evidenceProvider", "riskBearer", "spreader"].forEach(function (rk) {
      (ev.roles[rk] || []).forEach(function (id) { if (checkIds.indexOf(id) < 0 && id !== ev.roles.proposer[0] && f.exitedMembers.indexOf(id) < 0) checkIds.push(id); });
    });
    for (var i = 0; i < checkIds.length; i++) {
      var mid = checkIds[i];
      var mn = U.personObj(mid); if (!mn || mn.alive === false) continue;
      var mm = U.personaModel(mn);
      var belief = f.participantBelief[mid] || "partial";
      var stress = f.distrust * (0.6 + (1 - mm.risk) * 0.6) + (belief === "lied" ? 18 : 0) + (f.defense.fight > 15 ? 12 : 0);
      // 对发起者的私人感情与恩情能压住一些反水冲动
      var nr = U.npcRelGet(ev.roles.proposer[0], mid);
      var loyalty = nr ? U.fin(nr.like, 0) * 0.4 + U.fin(nr.trust, 0) * 0.3 : 20;
      var flipP = U.clamp((stress - 42 - loyalty) / 100, 0, 0.42);
      if (U.chance(flipP, "flip:" + ev.id + ":" + mid + ":" + U.ym())) {
        var u = U.rand("flipKind:" + ev.id + ":" + mid + ":" + U.ym());
        if (u < 0.45) {
          f.exitedMembers.push(mid);
          U.npcTouchRel(mid, ev.roles.proposer[0], { trust: -14, like: -8 }, "觉得这事太险，悄悄抽身不再掺和");
          U.evHistory(ev, "withdraw", mn.name + "担心惹火烧身，找借口退出了原先的串联");
        } else if (u < 0.88) {
          f.leakCount++;
          f.suspicion = U.clamp(U.fin(f.suspicion, 0) + 24, 0, 100);
          f.defense.evidence = U.clamp(U.fin(f.defense.evidence, 0) + 9, 0, 100);
          U.evHistory(ev, "leak", "有内部人心里不踏实，悄悄透出了一点风声给" + tg.name + "身边的人");
          if (tg && isPlayerCloseTo(tg.id)) {
            U.evKnow(ev, "leak_" + U.ym(), "你听到相熟的同僚私下提醒：「" + tg.name + "近来要留个心眼，背后有人递材料了。」", "内线同僚的私下提醒", 62);
            ev.playerRelated = true;
          }
        } else {
          f.confessCount++;
          f.distrust = U.clamp(f.distrust + 16, 0, 100);
          if (f.exitedMembers.indexOf(mid) < 0) f.exitedMembers.push(mid);
          f.defense.clarity = U.clamp(U.fin(f.defense.clarity, 0) + 14, 0, 100);
          f.defense.evidence = U.clamp(U.fin(f.defense.evidence, 0) + 10, 0, 100);
          U.evHistory(ev, "confess", mn.name + "顶不住压力，向组织说明了自己参与递交的情况（其中提到「" + mBeliefText(belief) + "」）");
          if (f.confessCount >= 2 || f.cohesion <= 22 || f.exitedMembers.length >= 3) {
            collapsePlot(ev, mn.name + "等人先后向组织作了说明，参与者之间的口径随之崩开，这件事提前瓦解了", "collapsed");
            return;
          }
        }
      }
    }
    if (f.cohesion <= 22 || f.exitedMembers.length >= 3) {
      collapsePlot(ev, "串联的各人各怀心思、接二连三抽身，没人肯再把事情往下推，计划不了了之", "collapsed");
    }
  }
  function mBeliefText(b) { return b === "lied" ? "原以为材料是实的" : b === "partial" ? "只知道一部分情况" : "知悉内情"; }

  function collapsePlot(ev, text, code) {
    U.evStage(ev, "closed", text);
    U.evResolve(ev, { code: code || "collapsed", label: "计划瓦解", text: text, materialType: ev.flags.materialType }, ["涉及此事的人渐渐不再公开提及此事"]);
  }

  // ---------------- 4.4 受害者反调查（受权限、信息、资源约束的 10 种行动） ----------------
  U.DEFENSE_ACTS = [
    { k: "notice", n: "察觉异常" }, { k: "findEv", n: "寻找证据" }, { k: "seekSupport", n: "寻求支持" },
    { k: "explain", n: "解释事实" }, { k: "reflect", n: "反映问题" }, { k: "protectCircle", n: "保护身边的人" },
    { k: "identifyLeak", n: "识别内部泄密者" }, { k: "adjustWork", n: "调整工作安排" },
    { k: "exitTies", n: "主动退出某些利益关系" }, { k: "fightBack", n: "必要时进行反击" }
  ];

  function isPlayerCloseTo(npcId) {
    // 玩家与目标有靠山/门生/盟友等深厚关系时才可能同步收到提醒
    var edges = U.call("bondsOf", [npcId], []) || [];
    for (var i = 0; i < edges.length; i++) {
      var b = edges[i];
      if ((b.a === U.PC_ID() || b.b === U.PC_ID()) && (b.type === "patron" || b.type === "ally" || b.type === "sworn") && U.fin(b.w, 0.5) >= 0.45) return true;
    }
    var r = U.call("getRel", [npcId], null);
    return !!(r && U.fin(r.trust, 0) >= 55);
  }

  Plots.runDefenseAct = function (tg, actKey, ev) {
    var pw = P.powerOf(tg); if (!pw || !pw.alive || tg.alive === false) return { ok: false, why: "本人已不在世，无法行动" };
    if (!pw.active && ["notice", "seekSupport", "explain", "protectCircle"].indexOf(actKey) < 0) return { ok: false, why: "本人已离岗，可做的反制手段有限" };
    var f = ev.flags, def = f.defense;
    var m = U.personaModel(tg), salt = "def:" + ev.id + ":" + actKey + ":" + U.ym();
    var out = { ok: true, act: actKey };
    switch (actKey) {
      case "notice":
        f.suspicion = U.clamp(U.fin(f.suspicion, 0) + 10 + m.guile * 10, 0, 100);
        def.notice = U.clamp(U.fin(def.notice, 0) + 12, 0, 100);
        out.text = tg.name + "留意到身边的一些反常苗头，开始多留一个心眼";
        break;
      case "findEv": {
        // 权限与渠道约束：有信息访问权能调本职材料；无权限只能找关系要原始记录
        var pFind = pw.formal.info >= 35 ? 0.62 : (0.3 + pw.informal.channels * 0.0025);
        out.ok = U.chance(pFind, salt);
        if (out.ok) { def.evidence = U.clamp(U.fin(def.evidence, 0) + (pw.formal.info >= 35 ? 11 : 6), 0, 100); out.text = tg.name + (pw.formal.info >= 35 ? "从职责范围内的原始记录里找出了一份能说明情况凭证" : "托老同事帮忙找到了一份当年的原始凭证"); }
        else out.text = tg.name + "想找能自证清白的材料，翻了一阵没找到够分量的原件";
        break;
      }
      case "seekSupport": {
        var pSup = U.clamp(0.42 + pw.informal.network * 0.004 + pw.formal.meeting * 0.002, 0.2, 0.9);
        out.ok = U.chance(pSup, salt);
        if (out.ok) { def.support = U.clamp(U.fin(def.support, 0) + 11, 0, 100); out.text = tg.name + "上门拜访了两位信得过的老领导与老同事，把情况如实说了，得到他们愿意了解核实的承诺"; }
        else out.text = tg.name + "想请相熟的领导帮着了解内情，对方只劝他「安心工作，不要多想」";
        break;
      }
      case "explain":
        // 解释事实的效果取决于真实底子：底子干净时越解释越清楚
        var cleanFactor = U.clamp((U.fin(tg.probity, 0.5) - 0.2) / 0.75, 0.1, 1);
        var dim = U.clamp(1 - U.fin(def.clarity, 0) / 78, 0.12, 1);
        var repeatCut = (U.ym() - U.fin(def.lastExplainYm, -99) <= 1) ? 0.55 : 1;
        def.lastExplainYm = U.ym();
        def.clarity = U.clamp(U.fin(def.clarity, 0) + Math.max(2, Math.round((7 + cleanFactor * 12) * dim * repeatCut)), 0, 100);
        out.text = tg.name + "向分管领导递交了书面情况说明，把当时的时间、决策背景与经办人一一写清";
        break;
      case "reflect":
        // 反映有人恶意举报：必须手头有一定察觉与材料，否则被视为情绪化辩解
        if (f.suspicion < 30 && def.evidence < 20) {
          out.ok = false;
          def.clarity = U.clamp(U.fin(def.clarity, 0) + 2, 0, 100);
          out.text = tg.name + "向上级反映自己「被人整了」，可手头拿不出实证，上头只让他别多心";
        } else {
          def.clarity = U.clamp(U.fin(def.clarity, 0) + 10, 0, 100);
          f.flagsReflect = true;
          out.text = tg.name + "通过组织渠道正式反映了有人幕后串联的不正常动向";
        }
        break;
      case "protectCircle":
        // 保护身边人：清白时是安排稳妥交接避免误伤；若本人底子不干净且做法过当，反而可能添疑
        def.support = U.clamp(U.fin(def.support, 0) + 6, 0, 100);
        def.clarity = U.clamp(U.fin(def.clarity, 0) + 3, 0, 100);
        out.text = tg.name + "把身边几个年轻下属手头的工作理顺交接好，叮嘱他们只管按规矩做事，不要掺和外面的风言风语";
        break;
      case "identifyLeak":
        // 识别内部泄密者：检查核心成员里低忠诚/高不满者
        var parts = ev.roles.participant || [];
        var found = null;
        for (var i = 0; i < parts.length; i++) {
          if (parts[i] === tg.id) continue;
          var nr = U.npcRelGet(tg.id, parts[i]);
          var nr2 = U.npcRelGet(parts[i], ev.roles.proposer[0]);
          if ((nr && nr.trust < 20) || (nr2 && nr2.like > 45)) { found = parts[i]; break; }
        }
        if (found && U.chance(0.42 + pw.informal.channels * 0.003, salt)) {
          def.evidence = U.clamp(U.fin(def.evidence, 0) + 12, 0, 100);
          f.suspicion = U.clamp(f.suspicion + 15, 0, 100);
          out.text = tg.name + "顺着自己身边几笔不寻常的走动，察觉到了内部传递消息的一个环节";
          U.evHistory(ev, "identify", tg.name + "的圈子里有人察觉了串联的蛛丝马迹");
        } else out.text = tg.name + "想弄清楚内部是谁在递话，明里暗里问了几处，暂时没有实据";
        break;
      case "adjustWork":
        // 调整工作安排：清理容易授人以柄的管理漏洞，降低对手继续抓新材料的速度
        def.evidence = U.clamp(U.fin(def.evidence, 0) + 5, 0, 100);
        def.clarity = U.clamp(U.fin(def.clarity, 0) + 6, 0, 100);
        tg.risk = U.clamp(U.fin(tg.risk, 20) - 3, 0, 100);
        out.text = tg.name + "主动把分管口子上容易引发争议的几项流程重新规范了一遍，避开了利益冲突环节";
        break;
      case "exitTies":
        // 主动退出某些利益关系：退出高风险应酬圈子（可能疏远一些熟人，但断掉对手利用的桥梁）
        def.clarity = U.clamp(U.fin(def.clarity, 0) + 9, 0, 100);
        def.support = U.clamp(U.fin(def.support, 0) - 3, 0, 100);
        out.text = tg.name + "推掉了几桌是非多的应酬，刻意淡出了那个经常惹闲话的圈子，把精力收回到本职工作上";
        break;
      case "fightBack": {
        // 必要时反击：只有掌握相当证据与察觉后才走正式渠道反举报对手（否则不予受理）
        if (U.ym() - U.fin(def.lastFightYm, -99) < 3) {
          out.ok = false;
          out.text = tg.name + "斟酌了一下反击的时机，这阵子先按下不表，免得落个缠斗不清的印象";
        } else if (f.suspicion >= 45 && (def.evidence >= 25 || (def.clarity >= 45 && def.evidence >= 15))) {
          out.ok = true;
          def.lastFightYm = U.ym();
          def.fight = U.clamp(U.fin(def.fight, 0) + 15, 0, 100);
          var perpId = ev.roles.proposer[0];
          var perp = U.personObj(perpId);
          if (perp && perp.alive !== false) {
            // 反向正式线索：增加对手自身的风险暴露，并由其上级/组织看到异常
            perp.plotRisk = U.clamp(U.fin(perp.plotRisk, 0) + 8, 0, 20);
            perp.risk = U.clamp(U.fin(perp.risk, 30) + 4, 0, 100);
            out.text = tg.name + "掌握了对方背后串联动向的实证，通过正式组织渠道把情况反映到了有管辖权限的部门";
            U.npcTouchRel(tg.id, perpId, { like: -20, trust: -20, grudge: 40 }, "查明对方在背后对自己下黑手，开始正面反击");
          }
        } else {
          out.ok = false;
          out.text = tg.name + "想奋起反击，但手里还没有足够的证据支撑";
        }
        break;
      }
      default: out.ok = false;
    }
    if (out.text) {
      def.lastActs = def.lastActs || [];
      def.lastActs.unshift({ k: actKey, y: U.absY(), m: (window.G || {}).month || 1, ok: out.ok, text: out.text });
      if (def.lastActs.length > 30) def.lastActs.length = 30;
      U.evHistory(ev, "defense", out.text);
    }
    return out;
  };

  function tickDefense(ev, tg) {
    var f = ev.flags, m = U.personaModel(tg), pw = P.powerOf(tg);
    // 被动察觉增长：来自对手放风强度与自身敏锐度；目标绝不自动全知阴谋全貌
    var naturalNotice = (f.whisperHeat * 0.42) + (f.caseOpened ? 14 : 0.8) + m.guile * 3;
    f.suspicion = U.clamp(U.fin(f.suspicion, 0) + naturalNotice * (tg.status === "investigate" ? 1.35 : 0.6), 0, 100);

    if (f.suspicion < 18) return; // 还没察觉异常，不做针对性反调查
    var d = f.defense;
    var cands = [];
    function add(k, w) { cands.push({ k: k, w: w * (0.75 + U.rand("dw:" + ev.id + k + U.ym()) * 0.5) }); }
    add("notice", Math.max(4, 30 - U.fin(d.notice, 0) * 0.5) * (0.6 + m.weights.cautious));
    if (f.suspicion >= 25) {
      add("findEv", 18 + m.weights.cautious * 40 + (pw.formal.info >= 35 ? 12 : 0));
      add("seekSupport", 16 + m.warm * 25 + pw.informal.network * 0.3);
      add("explain", 14 + m.probity * 35 + (d.clarity < 20 ? 18 : 0));
      add("adjustWork", 12 + m.weights.cautious * 35);
    }
    if (f.suspicion >= 40) {
      add("reflect", 10 + m.probity * 28 - m.weights.cautious * 10);
      add("protectCircle", 12 + m.warm * 22);
      add("identifyLeak", 12 + m.guile * 30);
      add("exitTies", 8 + m.weights.cautious * 25);
    }
    if (f.suspicion >= 52 && d.evidence >= 28 && U.ym() - U.fin(d.lastFightYm, -99) >= 3) add("fightBack", 8 + m.amb * 18 + (1 - m.weights.cautious) * 12);
    cands.sort(function (a, b) { return b.w - a.w; });
    if (cands.length) Plots.runDefenseAct(tg, cands[0].k, ev);

    // 若玩家与目标是深厚靠山/门生关系，且事件已形成实质线索，玩家才逐步得知「有人在针对他」（不泄露真凶身份）
    if (f.suspicion >= 30 && isPlayerCloseTo(tg.id) && !f.playerWarnedBasic) {
      f.playerWarnedBasic = true; ev.playerRelated = true;
      U.evKnow(ev, "pk_warn", "你从熟人的口气里听出来：" + tg.name + "那边最近似乎有人在背后做文章，但具体是谁、递了些什么还不清楚。", "熟悉的同事话里有话", 58);
      U.pushNotice({ kind: "plot", evId: ev.id, people: [tg.id], text: tg.name + "那边有些反常风声，和你有些关系，值得留意。" });
    }
  }

  // ---------------- 各因果链阶段推进 ----------------
  function stageEnter(ev, st) {
    var tg = U.personObj(ev.flags.targetId);
    var init = U.personObj(ev.roles.proposer[0]);
    if (!tg) return;
    var f = ev.flags, salt = "st:" + ev.id + ":" + st;
    switch (st) {
      case "sounding": {
        // 联系其他利益相关者（4.2 步骤 3）
        U.evHistory(ev, "stageNote", (init ? init.name : "发起人") + "开始私下联络几个与" + tg.name + "有利益纠葛、或对位子安排有想法的人试探口风");
        break;
      }
      case "material": {
        // 收集或制造材料（4.2 步骤 4）——建立证据档案
        if (!f.materialDocId) {
          var provId = pickMaterialProvider(ev, init);
          var provN = provId ? U.personObj(provId) : init;
          var mt = f.materialType;
          var tampered = (mt === "fabricated" || mt === "taintedSource" || mt === "exaggerated");
          var baseCred = (mt === "fabricated" ? 38 : mt === "taintedSource" ? 42 : mt === "exaggerated" ? 52 : mt === "selective" ? 62 : 70);
          if (provN) baseCred += Math.round((U.personaModel(provN).guile - 0.5) * 12);
          // 风险承担者：发起者若胆小怕事，常把名字挂在别人身上当递件人
          var rbId = (init && U.personaModel(init).risk < 0.4) && provN ? provN.id : (init ? init.id : provId);
          var doc = Plots.evidenceCreate({
            label: tg.name + "有关问题的反映材料（初稿）",
            raw: Plots.materialInfo(mt).n + "：材料围绕" + tg.name + "若干经手事项写成（材料真实性质仅供内部判定，玩家需核实后才能确认）",
            people: [tg.id, provId || (init && init.id)].filter(Boolean),
            source: provN ? (provN.name + "提供并整理") : "匿名投递",
            sourceId: provId,
            materialType: mt,
            cred: U.clamp(baseCred, 15, 92),
            verified: false,
            disputed: (mt !== "fabricated"),
            tampered: tampered,
            custodyOrg: "拟报送监察/组织部门的材料稿",
            accessMin: 45,
            originEv: ev.id
          });
          f.materialDocId = doc.id;
          if (provId) {
            U.evRole(ev, "evidenceProvider", provId);
            f.participantBelief[provId] = (mt === "fabricated" && provId !== initNId(ev)) ? "lied" : (provId === initNId(ev) ? "full" : "partial");
          }
          if (rbId) U.evRole(ev, "riskBearer", rbId);
          U.evInjectEvidence(ev, doc, provId, "材料初步成形");
          // 被利用者：借来名义或不知情提供某个边角事实的人
          var expPool = (window.G.world.npcs || []).filter(function (x) { return x && x.id !== tg.id && x.id !== initNId(ev) && x.alive !== false && x.status === "active" && f.exitedMembers.indexOf(x.id) < 0; });
          if (expPool.length) {
            var ex = U.pick(expPool, salt + ":exp");
            U.evRole(ev, "exploited", ex.id, "他以为只是就事论事说几句公道话，不知道自己的话被裁进了整人的材料里");
            f.participantBelief[ex.id] = "unaware";
          }
        }
        U.evHistory(ev, "material", "材料初步整理完毕（材料性质属于七类材料之一，尚待后续程序核验）");
        break;
      }
      case "channel": {
        // 寻找传播/递送渠道（4.2 步骤 5）
        var spId = pickSpreader(ev, init);
        if (spId) U.evRole(ev, "spreader", spId, "帮着把风声递出去、把材料送到该看的人手里");
        var rText = tg.name + "最近在外面被人说了几句不太好听的话，有人说他办事不太干净，也有人说是闲话不可信。";
        pushTaggedRumor(rText, [tg.id], ev, 40, "distorted");
        f.whisperHeat = U.clamp(U.fin(f.whisperHeat, 0) + 12, 0, 40);
        f.suspicion = U.clamp(U.fin(f.suspicion, 0) + 10, 0, 100);
        U.evHistory(ev, "channel", "开始有人在外围饭局与同事之间放风试探，关于" + tg.name + "的闲话渐渐多了几句");
        break;
      }
      case "timing": {
        U.evHistory(ev, "timing", "发起一方没有急着马上出手，在观察班子分工、上级态度与" + tg.name + "最近的处境，挑选更容易推动的窗口");
        break;
      }
      case "procedure": {
        // 推动正式程序（4.2 步骤 7）——权限与证据硬约束
        doProcedurePush(ev, tg, init);
        break;
      }
      case "investigating": {
        U.evHistory(ev, "investigating", tg.name + "正在接受正式调查了解，各方都在看核查结果");
        // 让事件在核查期间不因默认过期时间提前消失
        if (tg.caseUntil) ev.sched.expiresAt = Math.max(ev.sched.expiresAt, tg.caseUntil + 6);
        break;
      }
      case "pressure": {
        f.nonCasePressureDone = true;
        U.evHistory(ev, "pressureEnter", f.caseOpened ? "核查程序推进的同时，各方都在看风向与说情的分量" : "正式立案未走通，发起一方转入分工、舆论与人事层面的持续施压");
        break;
      }
      case "fallout": {
        // 暴露风险与切割（4.2 步骤 10）
        U.evHistory(ev, "fallout", "事情到了收尾或摊牌的关口，各参与人开始考虑自身的退路");
        break;
      }
    }
  }
  function initNId(ev) { return (ev.roles.proposer && ev.roles.proposer[0]) || null; }

  function pickMaterialProvider(ev, init) {
    // 优先找与目标同部门/有工作接触的人供料（这样材料才可能有细节，而非凭空）
    var tgId = ev.flags.targetId;
    var pool = (window.G.world.npcs || []).filter(function (x) {
      return x && x.id !== tgId && x.id !== (init && init.id) && x.alive !== false && x.status === "active" &&
        (ev.roles.participant.indexOf(x.id) >= 0 || U.hash(ev.id + x.id) % 7 === 0);
    });
    if (!pool.length) return init ? init.id : null;
    // 优先选择亲近发起者、或本身也有利可图的人
    pool.sort(function (a, b) {
      var ra = U.npcRelGet(init.id, a.id), rb = U.npcRelGet(init.id, b.id);
      return U.fin(rb && rb.like, 0) - U.fin(ra && ra.like, 0);
    });
    var chosen = pool[0];
    if (init && U.personaModel(init).guile < 0.45 && chosen && chosen.id !== init.id) {
      // 谨慎发起者不一定自己出面，也不一定让不熟的人知道核心
    }
    return chosen ? chosen.id : (init && init.id);
  }

  function pickSpreader(ev, init) {
    var pool = ev.roles.participant.filter(function (id) { return id !== initNId(ev) && ev.flags.exitedMembers.indexOf(id) < 0; });
    if (pool.length) return pool[0];
    var tgId = ev.flags.targetId;
    var cands = (window.G.world.npcs || []).filter(function (x) { return x && x.id !== tgId && x.id !== initNId(ev) && x.alive !== false && x.status === "active"; });
    if (!cands.length) return initNId(ev);
    var c = U.pick(cands, "spr:" + ev.id);
    return c ? c.id : initNId(ev);
  }

  // 阶段推进中持续发生的小幅行动（每个月在 stage 内推进时调用）
  function stageProgressTick(ev, tg) {
    var f = ev.flags, st = ev.stage;
    if (st === "sounding" && f.triedRecruit < 4) {
      f.triedRecruit++;
      var init = U.personObj(initNId(ev));
      if (init) {
        // 从有利益动机的人里拉人（同 tier 竞争者、与对方有怨的人、同派系战友）
        var pool = (window.G.world.npcs || []).filter(function (x) {
          return x && x.id !== tg.id && x.id !== init.id && x.alive !== false && x.status === "active" &&
            f.exitedMembers.indexOf(x.id) < 0 && ev.roles.participant.indexOf(x.id) < 0 &&
            (x.faction === init.faction || Math.abs(P.powerOf(x).rank - P.powerOf(init).rank) <= 2 || U.call("bondBetween", [x.id, tg.id, "rival"], null));
        });
        if (pool.length) {
          var cand = U.pick(pool, "rec:" + ev.id + ":" + f.triedRecruit);
          var cm = cand ? U.personaModel(cand) : null;
          var pJoin = U.clamp(0.38 + P.powerOf(init).informal.total * 0.003 - (cm ? cm.weights.cautious * 0.35 : 0) + (f.materialType === "realMalicious" ? 0.12 : 0), 0.12, 0.8);
          if (cand && U.chance(pJoin, "j:" + ev.id + ":" + cand.id + ":" + f.triedRecruit)) {
            U.evRole(ev, "participant", cand.id, "与发起人目标相近，愿意搭把手");
            // 参与者不同认知：核心亲信知内情(full)，普通参与者只知一部分(partial)，被话术打动者以为材料属实(lied)
            var bRoll = U.rand("pb:" + ev.id + ":" + cand.id);
            f.participantBelief[cand.id] = bRoll < 0.28 ? "full" : (bRoll < 0.72 ? "partial" : "lied");
            U.evHistory(ev, "join", cand.name + "答应参与进来，但他了解到的内情深浅不一（认知层次：「" + mBeliefText(f.participantBelief[cand.id]) + "」）");
          } else if (cand) {
            U.evHistory(ev, "sound", cand.name + "听明白了话里的意思，却含糊其辞没肯上船");
            if (U.rand("sus:" + ev.id + ":" + f.triedRecruit) < 0.35) f.suspicion = U.clamp(f.suspicion + 8, 0, 100); // 试探口风本身会走漏风声
          }
        }
      }
    } else if (st === "procedure" && !f.caseOpened) {
      var maxTries = f.isReport ? 1 : 3;
      if (U.fin(f.intakeAttempts, 0) < maxTries) {
        doProcedurePush(ev, tg, U.personObj(initNId(ev)));
      }
    } else if (st === "pressure" && !f.pulledBack) {
      var saltP = "sp:" + ev.id + ":" + U.ym();
      if (f.caseOpened && tg.status === "investigate") {
        if (f.defense.support >= 35 && U.rand(saltP + ":back") < 0.4) {
          f.pressureHold = true;
          U.evHistory(ev, "pressure", "见对方背后还有老同志愿意为他说话，发起一方暂时收敛了加码的动作，等待核查结论");
        } else {
          f.whisperHeat = U.clamp(U.fin(f.whisperHeat, 0) + 8, 0, 60);
          U.evHistory(ev, "pressure", "外围仍有人在议论核查中的风声，给当事人的处境继续施压");
        }
      } else {
        // 未立案（舆论/程序排挤）：按月评估继续施压还是收手；防守方的支持者、玩家请来的高官都能让对方投鼠忌器
        var pcHigh = (ev.flags.patronCrisis && ev.flags.patronCrisis.highBackerIds && ev.flags.patronCrisis.highBackerIds.length) ? 8 : 0;
        var pushP = U.clamp(0.52 + f.cohesion * 0.003 - f.defense.support * 0.004 - pcHigh * 0.01 - (tg.udProtectedYm === U.ym() ? 0.15 : 0), 0.2, 0.85);
        if (U.chance(pushP, saltP + ":press")) {
          f.pressFrustration = 0;
          tg.plotRisk = U.clamp(U.fin(tg.plotRisk, 0) + 3, 0, 20);
          pushTaggedRumor("又有人提起" + tg.name + "那桩旧事，说得比先前有鼻子有眼，但也有人觉得蹊跷。", [tg.id], ev, 45, "distorted");
          f.whisperHeat = U.clamp(U.fin(f.whisperHeat, 0) + 8, 0, 65);
          f.suspicion = U.clamp(U.fin(f.suspicion, 0) + 10, 0, 100);
          f.nonCasePressureHits = U.fin(f.nonCasePressureHits, 0) + 1;
          if (U.chance(0.45 - pcHigh * 0.02, "ncCut:" + ev.id + ":" + U.ym())) {
            tg.udPowerCutUntil = Math.max(U.fin(tg.udPowerCutUntil, 0), U.ym() + 3);
            tg.udPowerCutRatio = Math.max(U.fin(tg.udPowerCutRatio, 0), 0.28);
          }
          U.evHistory(ev, "pressure", "发起一方看对方还未完全站稳，选择继续在外围施压，一些原本归他拍板的事开始被拿去「再研究研究」");
        } else {
          f.pressFrustration = U.fin(f.pressFrustration, 0) + 1;
          f.whisperHeat = U.clamp(U.fin(f.whisperHeat, 0) + 4, 0, 60);
          var foldNow = (f.pressFrustration >= 2 && f.defense.support >= 20) || f.pressFrustration >= 3 || f.defense.support >= 55 || pcHigh >= 8 && f.pressFrustration >= 2;
          if (foldNow) {
            U.evHistory(ev, "pressure", "连续几轮施压都撞上对方托人说情与上面打招呼，发起一方决定暂时收手，先不打草惊蛇");
            f.pulledBack = true;
          } else {
            f.nonCasePressureHits = U.fin(f.nonCasePressureHits, 0) + 1;
            U.evHistory(ev, "pressure", "发起一方的几次试探被软软挡了回来，虽未收手，风头却明显不如先前那么顺");
          }
        }
      }
    }
  }

  // 推动正式程序：检查谁有权限、证据够不够、组织程序怎么走
  function doProcedurePush(ev, tg, init) {
    var f = ev.flags;
    f.intakeAttempts++;
    var mt = f.materialType;
    var mInfo = Plots.materialInfo(mt);
    var doc = Plots.evidenceGet(f.materialDocId);

    if (f.pattern === "whisperWar") {
      // 舆论构陷路径：只有当吹风口很强且有正式职位靠山愿推动时才升级为核查，否则停留在声誉/边缘化层面
      var upgP = U.clamp(0.3 + f.whisperHeat * 0.012 + (f.intakeAttempts - 1) * 0.14, 0.2, 0.75);
      if (!U.chance(upgP, "wwUp:" + ev.id + ":" + f.intakeAttempts)) {
        tg.plotRisk = U.clamp(U.fin(tg.plotRisk, 0) + 4, 0, 20);
        U.evHistory(ev, "procedureSkip", "这件事主要在外围舆论层面发酵，尚未达到启动正式核查的条件（声誉与分工压力仍在持续）");
        return;
      }
    }

    // 寻找能推动程序的组织支持者（orgBacker）：必须有相应层级/权限，不能越级私了
    var backerId = findOrgBacker(ev, tg, init);
    var backer = backerId ? U.personObj(backerId) : null;
    var actorForChk = backer || init;
    var actorPw = actorForChk ? P.powerOf(actorForChk) : null;
    // 权限校验（12 项）：内部人直接以职权推动立案必须有正式 investigate 权限且管辖成立；
    // 若不具内部调查权，只能以「向有管辖权的监察委员会递交检举材料」走外部受理程序（受理机关自身的程序权限独立核算）
    var chkInternal = null;
    if (actorPw && actorPw.formal.investigate >= 45 && actorPw.rank >= P.powerOf(tg).rank) {
      chkInternal = P.checkAction({ actor: actorForChk, target: tg, kind: "openCase", perm: "investigate", minScore: 45, procedure: { needProcedureDone: false } });
    }

    // 组织支持者入角色（区分他是否知情：backerKnows）
    if (backerId) {
      U.evRole(ev, "orgBacker", backerId, chkInternal ? "在职责与管辖范围内推动程序启动" : "按正常工作关系收到并转递了相关材料");
      U.evRole(ev, "executor", init ? init.id : backerId);
      if (!f.backerKnows) f.participantBelief[backerId] = "lied"; // 被借名推动的上级并不完全知情
    } else if (init) {
      U.evRole(ev, "executor", init.id);
    }

    // 受理审查评分：证据可信 + 材料性质维持力 + 外部支持 - 反调查澄清与反证
    var cred = doc ? U.fin(doc.cred, 50) : 45;
    var sustain = mInfo.sustain;
    var initPw = init ? P.powerOf(init) : null;
    var pushPower = initPw ? (U.fin(initPw.formal.decide, 20) * 0.16 + U.fin(initPw.formal.investigate, 20) * 0.08 + U.fin(initPw.informal.network, 30) * 0.08 + U.fin(initPw.informal.prestige, 30) * 0.05) : 10;
    var defenseSup = U.fin(f.defense.support, 0);
    var evidenceScore = cred * 0.34 + sustain * 0.36 + pushPower + U.fin(f.whisperHeat, 0) * 0.25 + Math.min(14, Math.max(0, f.intakeAttempts - 1) * 5) + (U.rand("intakeJ:" + ev.id + ":" + f.intakeAttempts) - 0.5) * 10 - U.fin(f.defense.clarity, 0) * 0.24 - U.fin(f.defense.evidence, 0) * 0.2 - defenseSup * 0.12;
    if (chkInternal && chkInternal.ok) evidenceScore += 8; // 正式职权内核查推动更顺畅
    if (backer && backerPwInfo(backer).rank >= P.powerOf(tg).rank + 2) evidenceScore += 6; // 上级重视容易推动受理

    var threshold = 42 + (U.hash("th:" + ev.id) % 12); // 42–53 按个案差异
    U.evHistory(ev, "intake", "材料被递往「" + P.investOrgName(tg.tier, tg.jur) + "」或有管辖权的组织渠道审查（受理评估分 " + Math.round(evidenceScore) + " / 门槛 " + threshold + "）");

    if (evidenceScore >= threshold && !f.intakeRejectedHard) {
      openFormalCase(ev, tg, init, backerId);
    } else {
      // 程序被退回/暂不受理：不直写 status！对手未被立案。NPC 谋划可在 procedure 有效期内补手续重递，到期再转未立案施压或收尾
      tg.plotRisk = U.clamp(U.fin(tg.plotRisk, 0) + 2, 0, 20);
      if (f.isReport) f.intakeReturned = true;
      // 若材料捏造痕迹极重，受理部门可能倒查材料来源（由 fallout 阶段结算反噬）
      f.fakeTraceRisk = (mt === "fabricated" || mt === "taintedSource") ? (mt === "fabricated" ? 0.55 : 0.4) : 0.12;
      U.evHistory(ev, "returned", f.isReport || f.intakeAttempts >= 3
        ? "监察/组织部门审查后认为现有材料不足以启动正式调查，暂不予立案，仅作一般性留存或函询提醒"
        : "初审认为现有材料分量还不够，把材料退回让补充说明——发起一方没有死心，准备补手续、找人说项再递一次");
    }
  }
  function backerPwInfo(n) { return P.powerOf(n) || { rank: 0 }; }

  function findOrgBacker(ev, tg, init) {
    if (ev.roles.orgBacker && ev.roles.orgBacker.length) {
      var cur = U.personObj(ev.roles.orgBacker[0]);
      if (cur && cur.alive !== false && cur.status === "active") return cur.id;
    }
    if (!init) return null;
    var tPw = P.powerOf(tg);
    // 优先：发起者的靠山或同盟里职级不低于目标、且有一定职权或会议权的人
    var edges = U.call("bondsOf", [init.id], []) || [];
    var best = null, bestScore = -1;
    edges.forEach(function (b) {
      var oid = b.a === init.id ? b.b : b.a;
      var o = U.personObj(oid);
      if (!o || o.alive === false || o.status !== "active" || oid === tg.id) return;
      var op = P.powerOf(o);
      if (op.rank < tPw.rank) return; // 管辖层级低于目标，撑不起正式推动
      var score = op.formal.investigate * 0.6 + op.formal.personnel * 0.25 + op.informal.total * 0.2 + (b.type === "patron" ? 15 : 0);
      if (score > bestScore) { bestScore = score; best = o.id; }
    });
    return best; // 没有合适的内部上级支持时返回 null：走普通公民/干部书面检举渠道，由监察机关独立决定是否受理
  }

  function openFormalCase(ev, tg, init, backerId) {
    var f = ev.flags;
    var dur = 4 + (U.hash("caseDur:" + ev.id) % 6); // 4–9 个月核查期，按复杂程度不等
    U.call("startInvestigation", [tg, { chance: function () { return true; } }, []], null);
    tg.status = "investigate";
    tg.caseBy = "npc_report"; // 明确区别于玩家 frame 的 fabricate/power，避免触发扣玩家声望的旧分支
    tg.caseUntil = U.ym() + dur;
    tg.caseEvId = ev.id;
    tg.note = U.absY() + "年因收到反映材料接受组织核查";
    f.caseOpened = true;
    f.caseOpenedYm = U.ym();
    U.evRole(ev, "executor", init ? init.id : backerId);
    U.evKnow(ev, "caseOpened_" + ev.id, tg.name + "被正式请去谈话核查，这些天没怎么在单位露面（消息来源：单位工作异常）", "单位公开动向", 88);
    if (isPlayerCloseTo(tg.id)) {
      ev.playerRelated = true;
      U.evKnow(ev, "casePlayerClose", tg.name + "突然接受组织核查的消息传来，你心里一沉——这阵子发生的种种反常仿佛有了着落。", "亲信/旧部传来的消息", 85);
    }
    // 推进到 investigating 阶段
    U.evStage(ev, "investigating", tg.name + "被请去了解情况，正式调查程序启动");
    ev.flags.inInvestStage = true;
    ev.sched.expiresAt = tg.caseUntil + 8;
  }

  function enterInsertedPressure(ev) {
    ev.flags.inInsertedPressure = true;
    ev.flags.nonCasePressureDone = true;
    ev.flags.monthsInStage = 0;
    U.evStage(ev, "pressure", "正式立案未走通，转入未立案层面的舆论与分工施压");
    stageEnter(ev, "pressure");
  }

  function advanceStageManual(ev, tg, init) {
    var f = ev.flags;
    // 插入的未立案政治施压阶段结束后，直接进入收尾阶段（避免 seq 下标错位或倒退回 procedure）
    if (f.inInsertedPressure) {
      f.inInsertedPressure = false;
      f.nonCasePressureDone = true;
      f.monthsInStage = 0;
      U.evStage(ev, "fallout", "未立案施压阶段结束，转入收尾");
      stageEnter(ev, "fallout");
      return;
    }
    var prevSt = ev.stage;
    var seq = f.stageSeq || STAGE_SEQS.fullFrame;
    f.stageIdx = U.fin(f.stageIdx, 0) + 1;
    f.monthsInStage = 0;
    if (prevSt === "procedure" && !f.caseOpened) f.intakeReturned = true;
    if (f.stageIdx >= seq.length) {
      if (!f.caseOpened && !f.nonCasePressureDone && !f.pulledBack && !f.isReport) {
        enterInsertedPressure(ev);
        return;
      }
      finishPlot(ev, tg);
      return;
    }
    // 已开过正式案且在调查中的，不重复开案
    var nextSt = seq[f.stageIdx];
    if (nextSt === "procedure" && f.caseOpened) nextSt = "pressure";
    if (nextSt === "fallout" && !f.caseOpened && !f.nonCasePressureDone && !f.pulledBack && !f.isReport) {
      enterInsertedPressure(ev);
      return;
    }
    U.evStage(ev, nextSt, "阶段转入：" + nextSt);
    stageEnter(ev, nextSt);
  }

  function finishPlot(ev, tg) {
    var f = ev.flags;
    var code, label, text;
    if (!tg || tg.alive === false) {
      code = "targetDied"; label = "当事人离世"; text = tg ? (tg.name + "在这场风波彻底了结前因自身原因离世，许多事情随之成了再无人能够完全还原的旧事。") : "当事人已不在世，事情就此搁置。";
    } else if (f.caseOpened) {
      var v = f.caseVerdict;
      if (v && v.outcome === "removed") { code = "plotSuccess"; label = "对手被查实去职"; text = "核查有了结论，" + tg.name + "被免去现职（" + (v.label || "查实处理") + "）。风波暂时压了下去，但圈子里对当初递材料的来历也留了几句议论。"; }
      else if (v && v.outcome === "admonish") { code = "plotPartial"; label = "对手受挫但留任"; text = "核查没有完全坐实最严重的指控，但" + tg.name + "还是受了诫勉、调整了部分分工，元气伤了一截。"; }
      else if (v && v.outcome === "clean") {
        if (f.exposed) { code = "plotBackfire"; label = "查无实据，反噬来源"; text = "核查认定" + tg.name + "的问题查无实据，反而顺着材料来源查到了有人借题发挥。" + (f.exposedText || ""); }
        else { code = "plotFailed"; label = "查无实据"; text = "折腾了一番，核查最终认定" + tg.name + "没有材料里说的那些问题，官复原职。只是这一遭下来，他的处境与心境已和从前不同。"; }
      } else { code = "plotPartial"; label = "长期悬而未决"; text = "这件事查了好一阵也没完全查透，" + tg.name + "被调整安排，事情成了一桩没彻底说清的悬案。"; }
    } else if (f.intakeReturned) {
      code = "plotFailed"; label = "材料未获立案"; text = "递上去的材料因证据不足或来源问题没有立起案来，" + tg.name + "虽受了些风言风语的困扰，位置总算保住了。";
    } else if (f.pulledBack) {
      code = "stalemate"; label = "暂时收手"; text = "发起一方见时机不对主动收了手，风波表面上平了下去，可梁子算是彻底结下了。";
    } else {
      code = "expired"; label = "不了了之"; text = "这件事拖到后面没了下文，外面的人渐渐不再提起。";
    }
    U.evStage(ev, "closed", label);
    U.evResolve(ev, { code: code, label: label, text: text, materialType: f.materialType, verdict: f.caseVerdict || null, involved: ev.people.slice() }, [text]);
    // 记入参与者与目标的关系史（真实因果）
    if (tg) {
      var initN = U.personObj(initNId(ev));
      if (initN && U.rand("grudgeEnd:" + ev.id) < 0.5) {
        U.npcTouchRel(tg.id, initN.id, { grudge: 25, trust: -30, like: -25 }, "虽没有十足证据，但心里认定" + initN.name + "在这场风波里没安好心");
      }
      U.logRel(tg.id, { type: "plotResolved", title: "风波告一段落", detail: text, evId: ev.id });
      if (isPlayerCloseTo(tg.id) || ev.playerRelated) {
        ev.playerRelated = true;
        U.evKnow(ev, "final_public", text, "单位通报与圈内流传的结论", code === "plotBackfire" || code === "plotSuccess" ? 85 : 68);
      }
    }
  }

  Plots.collapse = function (evOrId, reason) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (ev && !U.isTerminal(ev.status)) collapsePlot(ev, reason || "因内部出现重大变故，计划被迫中止", "collapsed");
  };

  // 到期正式案件的裁决（在 investigateTick 之前执行，避免原版按 probity 一刀切与误扣玩家声望）
  Plots.settleCasesDue = function () {
    var g = window.G; if (!g || !g.world || !Array.isArray(g.world.npcs)) return;
    var now = U.ym();
    g.world.npcs.forEach(function (p) {
      if (!p || p.alive === false || p.status !== "investigate" || p.caseBy !== "npc_report") return;
      if (p.caseUntil === undefined || now < p.caseUntil) return;
      Plots.resolveNpcCase(p);
    });
  };

  Plots.resolveNpcCase = function (p) {
    var ev = U.evGet(p.caseEvId);
    var f = ev ? ev.flags : null;
    var mt = f ? f.materialType : "selective";
    var mInfo = Plots.materialInfo(mt);
    var doc = (ev && f && f.materialDocId) ? Plots.evidenceGet(f.materialDocId) : null;
    var truthScore = f && ev.secret ? U.fin(ev.secret.truthScore, 40) : U.clamp(Math.round((1 - U.fin(p.probity, 0.5)) * 75), 0, 100);
    var d = f ? f.defense : { evidence: 0, clarity: 0, support: 0 };
    var docCred = doc ? U.fin(doc.cred, 50) : 50;
    var verBonus = doc && doc.verified === "verified" ? 12 : (doc && doc.verified === "disproved" ? -25 : 0);
    var substantiation = U.clamp(Math.round(
      truthScore * 0.25 + mInfo.sustain * 0.62 + docCred * 0.2 + verBonus +
      (U.rand("verdict:" + p.id + ":" + p.caseUntil) - 0.5) * 10 -
      U.fin(d.clarity, 0) * 0.26 - U.fin(d.evidence, 0) * 0.28 - U.fin(d.support, 0) * 0.12
    ), 0, 100);

    var oldOut = [];
    var outcome, label, text;
    p.caseBy = null; p.caseEvId = null;
    // 多样性结局：撤职、调离实权转闲职/提前退休、诫勉调整分工、查无实据恢复工作
    if (substantiation >= 64) {
      outcome = "removed";
      var u = U.rand("dispo:" + p.id + ":" + (U.ym() + U.hash(p.id)));
      if (u < 0.52) {
        p.status = "removed"; p.note = U.absY() + "年因查实问题被撤职";
        label = "查实撤职";
      } else if (u < 0.82) {
        p.status = "transfer"; p.note = U.absY() + "年核查后调离现岗位，改任非领导职务";
        label = "调离实职";
      } else {
        U.call("npcRetire", [p, null, []], null);
        p.retireYear = p.retireYear || U.absY();
        label = "提前退下来";
      }
      text = p.name + "经组织核查，所反映的部分问题属实（属实程度受材料与证据核验约束），被作出「" + label + "」处理。";
      U.call("closeCircleRefill", [p, "因案去职"], null);
      U.call("safeBuildLeadership", [], null);
      U.call("lifeEvAdd", [p, "misstep", "因案去职", text, "bad"], null);
      U.reassessGoal && U.reassessGoal(p, "受到组织处理后，原来的进取打算已不现实", "defeat");
    } else if (substantiation >= 44) {
      outcome = "admonish";
      p.status = "active"; p.note = U.absY() + "年核查后受诫勉谈话，分工有所调整";
      U.call("safeBuildLeadership", [], null);
      label = "诫勉调分工";
      text = p.name + "经核查，部分说法被夸大，但工作中确有不够严谨之处，受了诫勉谈话、调整了几项分工后回到岗位。";
      U.call("lifeEvAdd", [p, "misstep", "诫勉谈话", text, ""], null);
      p.risk = U.clamp(U.fin(p.risk, 20) - 4, 0, 100);
    } else {
      outcome = "clean";
      p.status = "active"; p.note = U.absY() + "年核查未发现所反映问题，恢复履职";
      U.call("safeBuildLeadership", [], null);
      label = "查无实据";
      text = p.name + "经过几个月的核查，监察机关认定材料所反映的问题不能成立，恢复了正常工作。";
      U.call("lifeEvAdd", [p, "fork", "澄清正名", text, "good"], null);
      // 反查诬告来源
      if (f) {
        var exposeBase = (mt === "fabricated" ? 0.5 : mt === "taintedSource" ? 0.38 : mt === "exaggerated" ? 0.22 : 0.1) +
          U.fin(f.defense.fight, 0) * 0.004 + (f.confessCount > 0 ? 0.3 : 0) + (d.evidence >= 40 ? 0.15 : 0);
        if (U.chance(U.clamp(exposeBase, 0.05, 0.9), "expo:" + ev.id)) {
          f.exposed = true;
          var perpId = initNId(ev);
          var perp = U.personObj(perpId);
          f.exposedText = perp ? (perp.name + "等人因提供失实材料、串联反映不实情况受到了组织的批评教育与诫勉，在班子里的信用大打折扣。") : "";
          if (perp) {
            perp.risk = U.clamp(U.fin(perp.risk, 30) + 12, 0, 100);
            perp.plotRisk = U.clamp(U.fin(perp.plotRisk, 0) + 8, 0, 20);
            // 反查后果也按程序与性格，不秒杀
            perp.status = perp.status === "active" && U.chance(0.28, "perpCase:" + ev.id) ? "investigate" : perp.status;
            if (perp.status === "investigate" && perp.caseBy !== "npc_report") { perp.caseBy = null; perp.caseUntil = U.ym() + 5; }
            (ev.roles.proposer || []).forEach(function (pid) {
              (window.G.world.npcs || []).forEach(function (o) {
                if (o && o.id !== pid && o.alive !== false && U.hash(o.id + perpId) % 3 === 0) U.npcTouchRel(o.id, pid, { trust: -10, like: -8 }, "听说" + perp.name + "为了整人编造材料，心里对他多了几分提防");
              });
            });
          }
        }
      }
    }
    p.plotRisk = 0;
    pushTaggedRumor(text, [p.id], ev, outcome === "clean" ? 82 : 78, "verified");
    if (ev) {
      ev.flags.caseVerdict = { outcome: outcome, label: label, substantiation: substantiation, text: text, proceduralFlaw: (mt === "unfairProcedure" || mt === "fabricated") };
      // 标注证据核验状态（档案真实记录后续追溯用）
      if (doc) {
        doc.verified = (outcome === "removed" ? "verified" : (outcome === "clean" ? "disproved" : "partial"));
        doc.disputed = (mt === "selective" || mt === "exaggerated" || mt === "unfairProcedure" || outcome === "admonish");
        doc.history.push({ y: U.absY(), m: (window.G || {}).month || 1, text: "核查结论：" + label + "（核验状态更新）" });
        if (f.caseOpened && (outcome === "clean" || f.exposed)) {
          doc.custodyOrg = "监察机关案卷室（已结案归档）";
        }
      }
      U.evHistory(ev, "verdict", text);
      // 结案后直接定位到 fallout 末尾，收尾一个月即终局，绝不倒退回 pressure 阶段
      var foIdx = (f.stageSeq || []).lastIndexOf("fallout");
      f.stageIdx = foIdx >= 0 ? foIdx : Math.max(0, (f.stageSeq || ["fallout"]).length - 1);
      f.monthsInStage = 0;
      f.stageDurs = f.stageDurs || {};
      f.stageDurs.fallout = 1;
      U.evStage(ev, "fallout", "正式核查已有结论：" + label);
      if (isPlayerCloseTo(p.id) || ev.playerRelated) {
        ev.playerRelated = true;
        U.evKnow(ev, "verdict_" + ev.id, text, "组织通报/亲近人告知", 90);
      }
    }
    return { outcome: outcome, substantiation: substantiation, text: text };
  };

  // 正式具名/署名举报入口（NPC 主动行为 report 与玩家向部门反映共用；反映是权利，立案须权限与门槛）
  Plots.fileReport = function (reporter, target, opts) {
    var repN = U.personObj(reporter), tgN = U.personObj(target);
    if (!repN || !tgN || tgN.alive === false) return { accepted: false, summary: "举报对象不在世或无效" };
    var repId = U.personId(reporter) || U.PC_ID();
    var repIsPc = U.isPcId(repId);
    var repName = repIsPc ? ((window.G && window.G.pcName) || "你") : (repN.name || "反映人");
    var repRef = repIsPc ? { id: repId, name: repName } : repN;
    opts = opts || {};
    var salt = "report:" + repId + ":" + tgN.id + ":" + U.ym();
    var pwR = P.powerOf(repIsPc ? U.PC_ID() : repN);
    // 认知信息：举报人只能基于自己掌握的情况举报（不能凭空知道他不知道的真实 probity）
    var bel = U.beliefOf(repId, tgN.id);
    var evStrength = Math.round(U.fin(bel && bel.issueRumor, 0) * 0.6 + (opts.evidenceStrength !== undefined ? opts.evidenceStrength : 20) + pwR.informal.channels * 0.2);
    var mt = opts.materialType || (evStrength >= 50 ? "selective" : "mistakePoliticized");

    var ev = U.evNew({
      kind: "plot", // 统一归入政治风波事件族便于管理（flags.isReport=true 区分纯举报）
      title: repName + "向组织反映" + tgN.name + "的问题",
      cause: opts.motive || "通过正式渠道反映问题",
      orgs: [P.investOrgName(tgN.tier, tgN.jur)],
      people: [tgN.id, repId],
      roles: { proposer: [repId], participant: [repId], evidenceProvider: [repId], riskBearer: [repId], executor: [repId] },
      stage: "procedure",
      unknown: [{ k: "k_material", text: "反映内容里哪些属实、哪些是误听误信" }],
      sched: { expiresAt: U.ym() + 24 },
      playerRelated: repIsPc || isPlayerCloseTo(tgN.id),
      flags: {
        targetId: tgN.id, isReport: true, materialType: mt, pattern: opts.pattern || "backroomPush",
        stageSeq: STAGE_SEQS.backroomPush, stageIdx: 1, monthsInStage: 0, stageDurs: { procedure: 1, pressure: 1, fallout: 1 },
        distrust: 5, cohesion: 85, defense: { notice: 10, evidence: 0, support: 0, clarity: 0, fight: 0 },
        suspicion: 15, participantBelief: {}, exitedMembers: [], leakCount: 0, confessCount: 0,
        whisperHeat: 0, intakeAttempts: 0, caseOpened: false
      }
    });
    var doc = Plots.evidenceCreate({
      label: repName + "反映" + tgN.name + "问题的书面材料",
      raw: opts.motive || "书面情况反映", people: [tgN.id, repId],
      source: "具名/署名反映", sourceId: repId, materialType: mt,
      cred: U.clamp(evStrength, 15, 88), verified: false, disputed: true,
      tampered: false, custodyOrg: P.investOrgName(tgN.tier, tgN.jur), accessMin: 50, originEv: ev.id
    });
    ev.flags.materialDocId = doc.id;
    U.evInjectEvidence(ev, doc, repId, "正式提交反映材料");
    var reportEv = ev;
    // 立即做一次受理审查（不直接改 status，走受理审查与程序权限）
    doProcedurePush(ev, tgN, repRef);
    var accepted = !!ev.flags.caseOpened;
    var summary = accepted
      ? ("材料已移交" + P.investOrgName(tgN.tier, tgN.jur) + "受理，" + tgN.name + "被按规定启动核查程序（结果需经调查得出）")
      : ("监察/组织信访部门登记了你的反映，但认为现有线索过于笼统或证据不足，暂不具备立案核查条件（可向有管辖权的部门补充实证材料后再反映）");
    U.evHistory(reportEv, "reportResult", summary);
    if (!accepted && ev.flags.intakeReturned) {
      U.evResolve(reportEv, { code: "reportInsufficient", label: "暂未立案", text: summary, materialType: mt }, []);
    }
    return { accepted: accepted, summary: summary, evId: reportEv.id, evidenceId: doc.id };
  };

  // 月度主推进器（由 U.onEventTick("plot") 驱动）
  U.onEventTick("plot", function (ev) {
    if (!ev || ev.status !== "active") return;
    var f = ev.flags;
    var tg = U.personObj(f.targetId);
    var init = U.personObj(initNId(ev));
    if (!tg || tg.alive === false) {
      finishPlot(ev, null);
      return;
    }
    if (!init || init.alive === false || (init.status !== "active" && ev.stage !== "investigating" && ev.stage !== "pressure")) {
      f.distrust = U.fin(f.distrust, 0) + 15;
      if (f.distrust >= 60 && ev.stage !== "investigating") {
        collapsePlot(ev, "起初牵头的人自身难保或渐渐收手，底下串联起来的人也就散了", "collapsed");
        return;
      }
    }

    // 反调查与内部猜疑每月持续发生
    tickDefense(ev, tg);
    tickCohesionAndDistrust(ev, tg);
    if (U.isTerminal(ev.status)) return;

    // 若目标已因正式案件处在 investigate，推进调查中的事件保持在 investigating
    if (tg.status === "investigate" && tg.caseBy === "npc_report" && tg.caseEvId === ev.id) {
      if (ev.stage !== "investigating" && ev.stage !== "fallout") {
        f.caseOpened = true;
        ev.sched.expiresAt = Math.max(ev.sched.expiresAt || 0, U.fin(tg.caseUntil, U.ym()) + 8);
        U.evStage(ev, "investigating", tg.name + "正在接受组织正式核查");
        stageEnter(ev, "investigating");
      } else {
        ev.sched.expiresAt = Math.max(ev.sched.expiresAt || 0, U.fin(tg.caseUntil, U.ym()) + 8);
        stageEnter(ev, "investigating");
      }
      return;
    }
    if (ev.stage === "investigating" && f.caseVerdict) {
      // 案件已裁决，进入收尾阶段
      ev.flags.inInvestStage = false;
      advanceStageManual(ev, tg, init);
      if (!U.isTerminal(ev.status) && ev.stage === "fallout") {
        // 收尾当月在下一周期关闭，给反查/切割留一个月的时间窗口
        f.monthsInStage = 0;
      }
      return;
    }

    f.monthsInStage = U.fin(f.monthsInStage, 0) + 1;
    stageProgressTick(ev, tg);
    var dur = stageDuration(ev, ev.stage);
    // 时机因素：whisperHeat 高或目标处低谷时推动更快
    if (ev.stage === "timing" && f.whisperHeat >= 18) f.monthsInStage += 1;
    if (f.monthsInStage >= dur) advanceStageManual(ev, tg, init);
  });

  // 在 investigateTick 运行前结算到期的 npc_report 案件，避免旧逻辑一刀切
  U.wrap("investigateTick", function () { Plots.settleCasesDue(); }, null);

  // ---------------- BUG-14 修复：旧 hxPlotResolve 的 frame 分支不再直写 status ----------------
  U.wrap("hxPlotResolve", function (s, by, tg, out) {
    if (!s || s.key !== "frame" || !by || !tg) return undefined;
    // 走我们的正式因果链与监察受理程序，s 本身交接出去并停止原数组循环
    var ev = Plots.startPlot(by, tg, {
      source: "legacyFrame",
      allowParallel: false,
      pattern: U.rand("legacyFramePat:" + s.id) < 0.6 ? "quickStrike" : "fullFrame",
      initialStage: "material"
    });
    if (ev) {
      s.udEvId = ev.id;
      s.status = "rest";
      s.retarget = 99;
      // 通知目标若与玩家有深度关系：玩家只听到「有人在收集材料」的风声，不知道能否立案
      if (out && out.push) {
        out.push({ kind: "insider", depth: 1, related: [by.id, tg.id], evId: ev.id,
          text: "私底下有人在收拢" + tg.name + "的材料，究竟想递到哪里、会不会有人受理，眼下还说不准。" });
      }
      U.evHistory(ev, "legacy", "由旧有构陷谋划（" + s.id + "）转入正式因果链与程序渠道");
    } else {
      s.status = "rest";
      s.retarget = 99;
    }
    return { __udStop: true, ret: undefined };
  }, function (ret, args) {
    // 旧有的 sow/margin/dig 保留原效果，补充关系史原因记录（7.1 关系历史连续性）
    var s = args && args[0];
    if (!s || s.key === "frame") return;
    var tg = U.personObj(s.target);
    if (!tg || U.isPcId(tg.id)) return;
    var label = { sow: "有人在中间传了闲话", margin: "手头差事被分走", dig: "有人翻查旧账" }[s.key] || "暗处受到动作";
    U.logRel(tg.id, { type: "npcPlot:" + s.key, title: "暗处受影响", detail: label });
  });

  // 玩家敲打旧谋划时，若已交接给 UD 事件，同步提高内部猜疑与瓦解概率
  U.wrap("hxPlotCountered", null, function (ret, args) {
    var s = args && args[0];
    if (s && s.udEvId) {
      var ev = U.evGet(s.udEvId);
      if (ev && !U.isTerminal(ev.status)) {
        ev.flags.distrust = U.clamp(U.fin(ev.flags.distrust, 0) + 22, 0, 100);
        ev.flags.defense.fight = U.clamp(U.fin(ev.flags.defense.fight, 0) + 15, 0, 100);
        U.evHistory(ev, "countered", "事情被人点破敲打了一回，参与者里开始有人打退堂鼓");
      }
    }
    return undefined;
  });

  // 同步一次性补齐启动时已存在的退休者 retireYear（若缺）——不改变状态本身，避免权限侧空缺
  U.onMonth(function () {
    var g = window.G; if (!g || !g.world) return;
    // 保证每桩进行中的 plot 事件 roles 里 orgBacker/knower 在事件推进后自然补齐的边界完整
    U.evList(function (e) { return e.kind === "plot" && e.status === "active"; }).forEach(function (ev) {
      // knower（知情者）：在 sounding/material/channel 后把外围知情者记入 knower 角色，与参与者区分
      if ((ev.stage === "material" || ev.stage === "channel" || ev.stage === "timing") && !ev.flags.knowerSeeded) {
        ev.flags.knowerSeeded = true;
        var f = ev.flags;
        var cands = (window.G.world.npcs || []).filter(function (x) {
          return x && x.id !== f.targetId && ev.people.indexOf(x.id) < 0 && x.alive !== false && x.status === "active";
        });
        if (cands.length) {
          var k1 = cands[Math.floor(U.rand("know1:" + ev.id) * cands.length) % cands.length];
          U.evRole(ev, "knower", k1.id, "无意间听到过只言片语，知道一些内情但没有参与");
        }
      }
    });
  });
})();
