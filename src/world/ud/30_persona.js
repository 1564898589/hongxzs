/* 《红线之上》终极深度扩展 · 人物原型、三层目标、认知账与 NPC 自主政治博弈（UD persona & politics）
   对应指令第三部分（3.1–3.3）、第四部分 4.1（NPC 主动行动清单）。
   原则：性格影响选择但不锁死；目标随重大经历有因改变；NPC 只根据自己知道的信息与正式权限行动。 */
(function () {
  "use strict";
  var U = window.HX && window.HX.ud;
  if (!U || !U.power) return;
  var P = U.power;

  // 五大性格原型（由现有 16 种 TRAITS + 清正度/persona 映射，保留原 trait 字段不动）
  var ARCH_MAP = {
    "求稳务实": "cautious", "谨小慎微": "cautious", "明哲保身": "cautious", "老成持重": "cautious", "爱惜羽毛": "cautious",
    "作风强硬": "ambitious", "雷厉风行": "ambitious", "敢闯敢干": "ambitious", "锋芒毕露": "ambitious", "看重政绩": "ambitious",
    "讲人情": "affectionate",
    "喜怒不形于色": "realistic", "长袖善舞": "realistic", "城府极深": "realistic", "绵里藏针": "realistic",
    "书生气重": "principled"
  };
  var ARCH_NAME = { cautious: "谨慎守成", ambitious: "进取好胜", affectionate: "重情念旧", realistic: "现实权衡", principled: "正直重诺" };
  U.ARCH_NAME = ARCH_NAME;

  // 人物完整画像与五维性格权重（3.1/3.2）
  U.personaModel = function (n) {
    if (!n) return null;
    var pr = n.persona || {}, amb = U.fin(pr.amb, 0.5), guile = U.fin(pr.guile, 0.5), warm = U.fin(pr.warm, 0.5), risk = U.fin(pr.risk, 0.5);
    var prob = U.clamp(U.fin(n.probity, 0.5), 0, 1);
    var arch = ARCH_MAP[n.trait] || (prob > 0.74 && warm > 0.45 ? "principled" : (amb > 0.62 ? "ambitious" : (warm > 0.62 ? "affectionate" : "realistic")));
    var w = {
      cautious: 0.15 + (1 - risk) * 0.4,
      ambitious: amb * 0.75 + (n.age < 45 ? 0.12 : 0),
      affectionate: warm * 0.7,
      realistic: guile * 0.55 + 0.12,
      principled: prob * 0.75
    };
    var boost = { cautious: 0.42, ambitious: 0.42, affectionate: 0.42, realistic: 0.42, principled: 0.42 };
    w[arch] += boost[arch] || 0;
    // 重大经历留下的性格修正（长期累积、缓慢变化，不随单事件随机翻转）
    var adj = n.udCharShift || null;
    if (adj) { for (var ak in adj) if (w[ak] !== undefined) w[ak] = Math.max(0.03, w[ak] + U.fin(adj[ak], 0)); }
    var tot = 0, k;
    for (k in w) tot += w[k];
    var norm = {};
    for (k in w) norm[k] = +(w[k] / (tot || 1)).toFixed(3);
    // 3.1 综合人生状态摘要（供 UI 与行为计算使用）
    var pw = P.powerOf(n);
    return {
      arch: arch, archName: ARCH_NAME[arch] || "现实权衡", weights: norm,
      amb: amb, guile: guile, warm: warm, risk: risk, probity: prob,
      birthYear: U.absY() - U.fin(n.age, 40), age: U.fin(n.age, 40), home: n.home || "", edu: n.edu || "",
      bg: n.bg || "", health: U.fin(n.health, 70), stress: U.fin(n.stress, 0),
      faction: n.faction || null, economicNote: n.econPressure ? "家庭经济负担偏重" : "家境大体平稳",
      position: pw ? { title: pw.title, tier: pw.tier, status: pw.status, formal: pw.formal, informal: pw.informal } : null,
      familyState: n.udFamilyNote || (n.life && n.life.b !== undefined ? "家庭关系已建档" : "家庭关系按名册记录"),
      valuesNote: arch === "principled" ? "看重规矩与承诺，不愿做违心交易" : arch === "cautious" ? "平安落地比什么都重要" : arch === "ambitious" ? "想往上走一步，不愿一辈子原地踏步" : arch === "affectionate" ? "欠过的人情要还，老交情不能丢" : "先看利弊与退路，不做亏本买卖"
    };
  };

  // 目标系统（3.3）：人生长期目标、职业长期目标、当前阶段目标、近期计划、待解决问题、不能公开的顾虑、对未来的预期
  var GOAL_TEXT = {
    promote: { career: "争取更进一步的职级与平台", stage: "在当前岗位上攒政绩、经营上级与班子口碑", short: "把分管领域的亮点工作做实，适时向上级汇报", problem: "缺少过硬的展示机会与关键位置的推荐", worry: "怕被人看成野心太露、树大招风", expect: "若能保持稳步积累，未来几年有望再进一步" },
    keep: { career: "安稳履职，守住现有位置体面到龄", stage: "把分内事务办稳妥，不惹是非、不踩红线", short: "梳理手头风险点，减少不必要的锋芒", problem: "班子内部微妙关系与潜在责任风险", worry: "怕站错队或被别人的旧账牵连", expect: "只要不作大动作，大体可以平稳过渡" },
    retreat: { career: "逐渐退居幕后，转向顾问与带后辈的角色", stage: "把手中要紧的事务交接清楚，维系旧部情分", short: "减少非必要应酬与争锋，多提点年轻晚辈", problem: "离岗后影响力递减的心理落差", worry: "担心人走茶凉、往日的布置被推翻", expect: "往后更看重身后评价与晚辈出息" },
    survive: { career: "平安度过眼下这段关口，避免被清算", stage: "稳住局面、澄清疑点、保护身边可靠的人", short: "核查针对自己的风声来源，补齐履职留痕", problem: "外部压力与不明动向", worry: "怕某些旧材料或熟人供述对自己不利", expect: "局势未明朗前不敢抱有侥幸" },
    cover: { career: "压住旧账与风险点，维持表面无事", stage: "化解外界对旧事的注意，维持必要场面关系", short: "处理敏感账目与往来痕迹，试探各方口风", problem: "某些经不起细查的历史往来", worry: "怕有心人顺藤摸瓜翻出旧事", expect: "风头过去就能松一口气，但不敢声张" },
    strike: { career: "扫除挡路的竞争者，为自己或同阵营开路", stage: "寻找对手破绽与盟友，等待合适时机", short: "摸清对手近期动向与可用材料", problem: "对手根基未损、直接硬碰胜算不大", worry: "怕动手不成反被对方抓住把柄", expect: "若能找准时机，有望改变目前的竞争格局" }
  };

  U.goalsOf = function (n, create) {
    if (!n || n.alive === false) return null;
    var S = U.ensure(); if (!S) return null;
    S.goals = S.goals || {};
    var g = S.goals[n.id];
    if (g) return g;
    if (create === false) return null;
    var m = U.personaModel(n);
    var firstKind = m.weights.ambitious > 0.28 && n.age < 54 ? "promote" : (m.arch === "cautious" ? "keep" : (m.probity < 0.38 ? "cover" : "keep"));
    var t = GOAL_TEXT[firstKind];
    g = S.goals[n.id] = {
      lifeGoal: m.arch === "affectionate" ? "让家人安稳、朋友不负，自己也不白活一场" : m.arch === "principled" ? "做点对得起良心与百姓的事，走得正站得直" : m.arch === "ambitious" ? "在仕途上走到力所能及的高处，证明自己的本事" : m.arch === "cautious" ? "平平安安履职退休，不给家里留祸根" : "在这复杂的人情世故里保住位置、过得体面",
      careerGoal: t.career, stageGoal: t.stage, shortPlan: t.short, problem: t.problem, privateWorry: t.worry, expectation: t.expect,
      kind: firstKind, sinceYm: U.ym(), revision: 0,
      history: [{ y: U.absY(), m: (window.G || {}).month || 1, field: "init", to: firstKind, reason: "按其出身性格与当前处境定下的阶段性方向" }]
    };
    return g;
  };

  // 重大经历触发目标重估（有因更新；写历史；性格只有重大经历才微调 udCharShift）
  U.reassessGoal = function (n, reason, triggerKind, forceKind) {
    var g = U.goalsOf(n); if (!g || !n) return null;
    var m = U.personaModel(n);
    var kind = forceKind || g.kind;
    if (!forceKind) {
      if (triggerKind === "investigated" || triggerKind === "patronFall") kind = m.weights.cautious > 0.2 ? "survive" : "cover";
      else if (triggerKind === "promoted") kind = (m.amb > 0.55 && n.age < 56) ? "promote" : (m.warm > 0.6 ? "keep" : "keep");
      else if (triggerKind === "failedBid" || triggerKind === "defeat") {
        if (m.weights.ambitious > 0.28 && m.risk > 0.45 && U.fin(g.failCount, 0) < 1) kind = "promote";
        else if (n.age >= 50 || m.weights.cautious > 0.25) kind = "retreat";
        else kind = "keep";
      } else if (triggerKind === "healthDecline" || n.age >= 58) kind = m.amb < 0.4 || n.age >= 60 ? "retreat" : "keep";
      else if (triggerKind === "betrayed") kind = m.arch === "realistic" ? "keep" : (m.warm < 0.5 ? "strike" : "keep");
    }
    n.udFailStreak = triggerKind === "defeat" || triggerKind === "failedBid" ? U.fin(n.udFailStreak, 0) + 1 : (triggerKind === "promoted" ? 0 : U.fin(n.udFailStreak, 0));
    if (kind !== g.kind || (triggerKind === "failedBid")) {
      var oldKind = g.kind;
      var t = GOAL_TEXT[kind] || GOAL_TEXT.keep;
      var changed = kind !== g.kind;
      g.careerGoal = t.career; g.stageGoal = t.stage; g.shortPlan = t.short; g.problem = t.problem; g.privateWorry = t.worry; g.expectation = t.expect;
      g.kind = kind; g.sinceYm = U.ym(); g.revision = U.fin(g.revision, 0) + 1;
      g.failCount = kind === "promote" && triggerKind === "failedBid" ? U.fin(g.failCount, 0) + 1 : U.fin(g.failCount, 0);
      g.history.push({ y: U.absY(), m: (window.G || {}).month || 1, field: "goal", from: oldKind, to: kind, reason: String(reason || "因局势变化调整目标") });
      if (g.history.length > 24) g.history.splice(0, g.history.length - 24);
      // 性格长期微调：每次重大经历只偏移 0.03–0.06，绝不随机重写性格
      n.udCharShift = n.udCharShift || {};
      if (triggerKind === "betrayed") { n.udCharShift.affectionate = U.fin(n.udCharShift.affectionate, 0) - 0.04; n.udCharShift.realistic = U.fin(n.udCharShift.realistic, 0) + 0.04; }
      else if (triggerKind === "promoted" && m.weights.cautious < 0.25) { n.udCharShift.ambitious = U.fin(n.udCharShift.ambitious, 0) + 0.03; }
      else if (triggerKind === "investigated") { n.udCharShift.cautious = U.fin(n.udCharShift.cautious, 0) + 0.05; }
    }
    return g;
  };

  // ---------------- NPC 之间的人际与关系账（真实经历驱动） ----------------
  function ensureNpcRel(S, aId, bId) {
    S.npcRel = S.npcRel || {};
    S.npcRel[aId] = S.npcRel[aId] || {};
    if (!S.npcRel[aId][bId]) {
      var w = 0, like = 0, trust = 0;
      var edge = U.call("bondBetween", [aId, bId], null);
      if (edge) {
        w = U.fin(edge.w, 0.5);
        like = edge.type === "rival" ? -30 : Math.round(w * 55);
        trust = edge.type === "rival" ? -10 : Math.round(w * 45);
      }
      S.npcRel[aId][bId] = { like: like, trust: trust, debt: 0, grudge: edge && edge.type === "rival" ? 25 : 0, lastYm: U.ym(), reason: edge ? ("因" + (edge.src || "既有来往") + "结下的关系") : "点头之交" };
    }
    return S.npcRel[aId][bId];
  }
  U.npcRelGet = function (aId, bId) { var S = U.ensure(); return (S ? ensureNpcRel(S, aId, bId) : null); };
  U.npcTouchRel = function (aId, bId, d, reason, evId) {
    if (!aId || !bId || aId === bId || U.isPcId(aId) || U.isPcId(bId)) return null;
    var S = U.ensure(); if (!S) return null;
    var r = ensureNpcRel(S, aId, bId);
    d = d || {};
    r.like = U.clamp(U.fin(r.like, 0) + U.fin(d.like, 0), -100, 100);
    r.trust = U.clamp(U.fin(r.trust, 0) + U.fin(d.trust, 0), -50, 100);
    r.debt = U.clamp(U.fin(r.debt, 0) + U.fin(d.debt, 0), -10, 10); // >0 b 欠 a；<0 a 欠 b
    r.grudge = U.clamp(U.fin(r.grudge, 0) + U.fin(d.grudge, 0), 0, 100);
    r.lastYm = U.ym(); r.reason = String(reason || r.reason || "日常往来");
    r.history = r.history || [];
    r.history.unshift({ y: U.absY(), m: (window.G || {}).month || 1, text: r.reason, d: { like: U.fin(d.like, 0), trust: U.fin(d.trust, 0), debt: U.fin(d.debt, 0), grudge: U.fin(d.grudge, 0) } });
    if (r.history.length > 24) r.history.length = 24;
    // 同步有界窗口内的 NPC-NPC 边权，避免两套数据各说各话
    var edge = U.call("bondBetween", [aId, bId], null);
    if (edge && d.wDelta) edge.w = U.clamp(U.fin(edge.w, 0.5) + U.fin(d.wDelta, 0), 0.05, 1);
    // 关系有界维护：每人最多记 60 人的细账，超出时按最后往来时间淘汰最久不往来且无恩仇的
    var keys = Object.keys(S.npcRel[aId]);
    if (keys.length > 60) {
      keys.sort(function (x, y) { return U.fin(S.npcRel[aId][y].lastYm, 0) - U.fin(S.npcRel[aId][x].lastYm, 0); });
      for (var i = 60; i < keys.length; i++) delete S.npcRel[aId][keys[i]];
    }
    return r;
  };

  // NPC-NPC 政治边建立/升级（与 ensurePlayerTie 同规则：同型加深、亲眷不覆盖、政治边升级）
  U.npcTie = function (fromId, toId, type, w, src, evId) {
    var g = window.G; if (!g || !g.world) return false;
    var a = fromId, b = toId;
    if (type === "patron") { a = fromId; b = toId; } // from 是对方（a 靠山，b 门生）由调用方按方向传：约定 patron 时 fromId=靠山, toId=门生
    var list = g.world.bonds || [], exist = null, upgrade = null;
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      if (!((x.a === fromId && x.b === toId) || (x.a === toId && x.b === fromId))) continue;
      if (type === "rival" && x.type === "rival") { exist = x; break; }
      if (x.type === type) {
        if (type === "patron" && x.a === fromId) exist = x;
        else if (type !== "patron") exist = x;
        break;
      }
      if (x.type === "kin" || x.type === "inlaw") continue;
      if (!upgrade && (x.type === "fellow" || x.type === "school" || x.type === "ally" || x.type === "sworn" || x.type === "rival" || x.type === "patron")) upgrade = x;
    }
    if (type === "rival") {
      // 政敌边方向统一存对称（bondBetween 不区分方向）
      if (exist) exist.w = U.clamp(U.fin(exist.w, 0.5) + 0.08, 0.1, 1);
      else if (upgrade) { upgrade.type = "rival"; upgrade.a = fromId; upgrade.b = toId; upgrade.w = U.clamp(w || 0.45, 0.1, 1); upgrade.src = src || upgrade.src; }
      else U.call("addBond", [fromId, toId, "rival", w || 0.45, src || "政见或利益相左"], null);
      return true;
    }
    if (exist) {
      exist.w = U.clamp(U.fin(exist.w, 0.5) + 0.08, 0.1, 1);
      if (src) exist.src = exist.src ? (exist.src + "；" + src) : src;
    } else if (upgrade && type !== "patron") {
      upgrade.type = type; upgrade.w = U.clamp(w || 0.55, 0.1, 1); upgrade.src = src || upgrade.src;
    } else if (upgrade && type === "patron" && upgrade.type !== "patron") {
      upgrade.type = "patron"; upgrade.a = fromId; upgrade.b = toId; upgrade.w = U.clamp(w || 0.55, 0.1, 1); upgrade.src = src || upgrade.src;
    } else {
      U.call("addBond", [a, b, type, w || 0.55, src || "往来渐密"], null);
    }
    U.call("bondLog", [a, b, type, 0, w || 0.55, src || "关系变化"], null);
    return true;
  };

  U.breakTie = function (fromId, toId, newType, reason) {
    var g = window.G; if (!g || !g.world || !Array.isArray(g.world.bonds)) return false;
    for (var i = 0; i < g.world.bonds.length; i++) {
      var x = g.world.bonds[i];
      if ((x.a === fromId && x.b === toId) || (x.a === toId && x.b === fromId)) {
        if (x.type === "kin" || x.type === "inlaw") return false;
        x.type = newType || "rival"; x.w = U.clamp(1 - U.fin(x.w, 0.5) * 0.5, 0.2, 0.8); x.src = reason || x.src;
        return true;
      }
    }
    return false;
  };

  // ---------------- NPC 认知账（NPC 只根据他知道/误信的事判断对手） ----------------
  U.beliefOf = function (actorId, targetId, create) {
    var S = U.ensure(); if (!S || !targetId) return null;
    S.knownBy = S.knownBy || {}; S.knownBy[actorId] = S.knownBy[actorId] || {};
    var b = S.knownBy[actorId][targetId];
    if (!b && create !== false) {
      // 初始认知：公开场合的印象 + 一点主观偏差，绝非直接读取真实 probity
      b = S.knownBy[actorId][targetId] = { issueRumor: 0, probityBelief: 0.5, hostility: 0, lastYm: U.ym(), source: "公开印象" };
      S.knownByOrder = S.knownByOrder || {};
    }
    return b || null;
  };
  U.learnAbout = function (actorId, targetId, info, credWeight) {
    var b = U.beliefOf(actorId, targetId); if (!b) return null;
    var w = U.clamp(U.fin(credWeight, 0.5), 0.05, 1);
    if (info.issueStrength !== undefined) b.issueRumor = U.clamp(U.fin(b.issueRumor, 0) * (1 - w) + U.fin(info.issueStrength, 0) * w, 0, 100);
    if (info.probity !== undefined) b.probityBelief = U.clamp(U.fin(b.probityBelief, 0.5) * (1 - w) + U.fin(info.probity, 0.5) * w, 0, 1);
    if (info.hostility !== undefined) b.hostility = U.clamp(U.fin(b.hostility, 0) + U.fin(info.hostility, 0), -100, 100);
    if (info.source) b.source = String(info.source);
    b.lastYm = U.ym();
    return b;
  };

  // ---------------- 第四部分 4.1：NPC 主动政治行为（20 类） ----------------
  U.POL_ACT_TYPES = [
    { k: "court", n: "拉拢", formal: null },
    { k: "ally", n: "建立联盟", formal: null },
    { k: "swapFavor", n: "交换利益", formal: null },
    { k: "benefitDeal", n: "利益交换", formal: null },
    { k: "contest", n: "争夺职位", formal: null },
    { k: "courtSuperior", n: "争取上级支持", formal: null },
    { k: "developTie", n: "发展人际关系", formal: null },
    { k: "marginalize", n: "排挤竞争者", formal: "coordinate" },
    { k: "report", n: "举报他人", formal: null },       // 正式具名举报走检举程序；非纪检岗位无调查权但可具名反映
    { k: "protect", n: "保护支持者", formal: null },
    { k: "probe", n: "暗中调查", formal: null },         // 权限低只能走熟人打听，权限高可调阅本职责内材料
    { k: "procedure", n: "利用组织程序", formal: "propose" },
    { k: "spread", n: "传播消息", formal: null },
    { k: "conceal", n: "隐瞒信息", formal: null },
    { k: "silence", n: "选择沉默", formal: null },
    { k: "betray", n: "背叛盟友", formal: null },
    { k: "switchSide", n: "重新站队", formal: null },
    { k: "compromise", n: "进行妥协", formal: null },
    { k: "reconcile", n: "寻求和解", formal: null },
    { k: "retaliate", n: "进行报复", formal: null },
    { k: "recover", n: "试图恢复影响力", formal: null }
  ];
  U.POL_ACT_MAP = {};
  U.POL_ACT_TYPES.forEach(function (a) { U.POL_ACT_MAP[a.k] = a; });

  function relOther(b, id) { return b.a === id ? b.b : b.a; }
  function aliveActiveNpc(id) { var n = U.personObj(id); return (n && n.alive !== false && n.status === "active") ? n : null; }

  // 生成候选行动并打分（动机 × 能力/权限 × 资源 × 关系 × 风险 × 成功条件）
  U.polCandidateScore = function (n, typeKey, tObj) {
    var pw = P.powerOf(n); if (!pw || !pw.active) return 0;
    var m = U.personaModel(n);
    var g = U.goalsOf(n);
    var def = U.POL_ACT_MAP[typeKey]; if (!def) return 0;
    var kind = g ? g.kind : "keep";
    var isPcT = tObj ? U.isPcId(U.personId(tObj)) : false;
    var tId = tObj ? U.personId(tObj) : null;
    var rel = tId ? U.npcRelGet(n.id, tId) : null;
    var like = rel ? U.fin(rel.like, 0) : 0, trust = rel ? U.fin(rel.trust, 0) : 0, debt = rel ? U.fin(rel.debt, 0) : 0, grudge = rel ? U.fin(rel.grudge, 0) : 0;
    var rnkDiff = tObj && tObj.rank !== undefined ? tObj.rank - pw.rank : 0;
    if (tObj && !isPcT && tObj.id) {
      var tNpc = U.personObj(tId);
      if (tNpc) {
        var pwT = P.powerOf(tNpc);
        if (pwT) rnkDiff = pwT.rank - pw.rank;
      }
    }
    var w = 0;
    switch (typeKey) {
      case "court": w = (like > -10 ? 20 : 5) + m.warm * 20 + (kind === "promote" ? 18 : 0) + (rnkDiff > 0 ? 10 : 0); break;
      case "ally": w = (like - 15) * 0.8 + (trust - 15) * 0.8 + m.warm * 25 + (kind === "strike" ? 12 : 0); break;
      case "swapFavor":
      case "benefitDeal": w = 18 + m.weights.realistic * 45 + (like > 10 ? 10 : 0); break;
      case "contest": w = m.amb * 42 + (kind === "promote" ? 25 : 0) + (n.age >= 56 ? -30 : 0); break;
      case "courtSuperior": w = (rnkDiff >= 1 ? 22 : -60) + m.amb * 28 + (kind === "promote" ? 18 : 0); break;
      case "developTie": w = 14 + (pw.informal.network < 30 ? 18 : 0) + m.warm * 20; break;
      case "marginalize": w = (grudge * 0.5) + m.amb * 20 + (kind === "strike" ? 22 : 0) - m.weights.cautious * 20; break;
      case "report": w = (grudge * 0.45) + m.probity * 20 + m.guile * 12 - m.weights.cautious * 12; break;
      case "protect": w = (tId && U.npcRelGet(n.id, tId) ? 18 + like * 0.4 + debt * 5 : 0) + m.warm * 24 + (kind === "survive" ? 10 : 0); break;
      case "probe": w = 16 + m.guile * 25 + (grudge * 0.3) + (m.probity > 0.65 ? 10 : 0); break;
      case "procedure": w = 12 + pw.formal.propose * 0.3 + (m.probity > 0.6 ? 12 : 0) + (m.amb * 12); break;
      case "spread": w = 12 + m.guile * 25 + (grudge > 25 ? 14 : 0) - m.weights.cautious * 10; break;
      case "conceal": w = (kind === "survive" || kind === "cover" ? 24 : 6) + m.guile * 20; break;
      case "silence": w = (kind === "survive" || kind === "keep" ? 18 : 4) + m.weights.cautious * 55; break;
      case "betray": w = (trust < 10 ? 20 : -40) + m.weights.realistic * 25 + (kind === "survive" ? 22 : 0) + (n.udLoyaltyStress || 0) * 0.5 - m.warm * 25 - m.probity * 20; break;
      case "switchSide": w = (n.udPatronWeak ? 32 : 0) + m.weights.realistic * 35 + (kind === "promote" ? 12 : 0) - m.warm * 15; break;
      case "compromise": w = (grudge > 20 ? 22 : 8) + m.weights.realistic * 35 + m.weights.cautious * 25; break;
      case "reconcile": w = (like < 20 && grudge < 50 ? 20 : -10) + m.warm * 30; break;
      case "retaliate": w = (grudge > 40 ? 35 : -20) + m.amb * 20 - m.weights.cautious * 15; break;
      case "recover": w = (pw.active ? -50 : 35) + m.amb * 20 + pw.informal.prestige * 0.2; break;
    }
    return isFinite(w) ? Math.max(0, w) : 0;
  };

  // 执行一种具体 NPC 自主行为（可被探针直接调用；内部仍过权限与成功概率）
  U.runNpcAction = function (actor, typeKey, target) {
    var n = U.personObj(actor);
    if (!n || n.alive === false) return { ok: false, why: "本人已不在世" };
    var def = U.POL_ACT_MAP[typeKey];
    if (!def) return { ok: false, why: "未知行动类型" };
    var pw = P.powerOf(n), m = U.personaModel(n);
    var S = U.ensure(); if (!S) return { ok: false, why: "世界未就绪" };
    var targetId = target ? U.personId(target) : null;
    var tNpc = targetId && !U.isPcId(targetId) ? U.personObj(targetId) : null;

    // 非 active 只允许 recover / silence / developTie / protect（退休者保留社交往来，不行使职权）
    if (!pw.active && ["recover", "silence", "developTie", "protect", "court", "reconcile"].indexOf(typeKey) < 0) {
      return { ok: false, why: "本人当前不在领导岗位（" + pw.situation + "），不能行使该项正式职权" };
    }

    // 正式权限校验（NPC 与玩家同规则 checkAction）
    if (def.formal) {
      var chk = P.checkAction({ actor: n, target: tNpc || null, kind: "npc:" + typeKey, perm: def.formal, risk: 20 });
      if (!chk.ok) return { ok: false, why: chk.reason, chk: chk, missingPerm: chk.missingPerm };
    }

    var salt = "npcAct:" + n.id + ":" + typeKey + ":" + (targetId || "none");
    var rollOk = true, summary = "", logDelta = null;

    function successP(base) { return U.clamp(base, 0.08, 0.95); }

    switch (typeKey) {
      case "court": {
        if (!tNpc || U.isPcId(targetId)) {
          // 拉拢玩家则由玩家关系接口体现（不对玩家自动改数值，留 notice 供 UI/事件）
          if (!tNpc) return { ok: false, why: "缺少拉拢对象" };
        }
        var pC = successP(0.45 + m.warm * 0.25 - U.fin(tNpc.probity, 0.5) * 0.1);
        rollOk = U.chance(pC, salt);
        if (rollOk && !U.isPcId(targetId)) {
          U.npcTouchRel(n.id, targetId, { like: 9, trust: 5, wDelta: 0.04 }, n.name + "主动示好联络" + tNpc.name);
          U.npcTouchRel(targetId, n.id, { like: 7, trust: 4, wDelta: 0.04 }, n.name + "前番主动来往，" + tNpc.name + "记了这份情");
          summary = n.name + "主动示好，与" + tNpc.name + "拉近了距离";
        } else if (!U.isPcId(targetId)) {
          summary = n.name + "想拉拢" + tNpc.name + "，对方客气地应了场面话，没深接";
        } else {
          summary = n.name + "想拉近与你的关系，话里透着热络";
        }
        break;
      }
      case "ally": {
        if (!tNpc || U.isPcId(targetId)) return { ok: false, why: "需要非玩家的具体结盟对象" };
        if (U.call("bondBetween", [n.id, targetId], null) && U.call("bondBetween", [n.id, targetId, "ally"], null)) return { ok: false, why: "双方已是盟友" };
        var pA = successP(0.35 + m.warm * 0.25 + U.fin(U.npcRelGet(n.id, targetId) && U.npcRelGet(n.id, targetId).like, 0) * 0.004);
        rollOk = U.chance(pA, salt);
        if (rollOk) {
          U.npcTie(n.id, targetId, "ally", 0.55, "彼此照应结成的盟友", null);
          U.npcTouchRel(n.id, targetId, { like: 10, trust: 12 }, "结为政治上的盟友");
          U.npcTouchRel(targetId, n.id, { like: 10, trust: 12 }, "结为政治上的盟友");
          summary = n.name + "与" + tNpc.name + "结成盟友，往后在评议与票向上互相照应";
          U.logRel(targetId, { type: "npcAlly", title: "政治结盟", detail: summary });
        } else summary = n.name + "试探着向" + tNpc.name + "递了结盟的意思，对方没有接茬";
        break;
      }
      case "swapFavor":
      case "benefitDeal": {
        if (!tNpc || U.isPcId(targetId)) return { ok: false, why: "需要具体交换对象" };
        rollOk = U.chance(successP(0.5 + m.warm * 0.15), salt);
        if (rollOk) {
          U.npcTouchRel(n.id, targetId, { like: 5, trust: 4, debt: 1 }, "互通有无做了一笔人情交换");
          U.npcTouchRel(targetId, n.id, { like: 4, trust: 5, debt: -1 }, "受了对方一次方便，欠下一个人情");
          summary = n.name + "与" + tNpc.name + "互通了一次方便，人情账上记下了一笔";
        } else summary = n.name + "想与" + tNpc.name + "交换些好处，两边条件没谈拢";
        break;
      }
      case "contest": {
        S.nominations = S.nominations || {};
        var seatTier = (window.W_TITLES && window.W_TITLES[pw.tier]) ? pw.tier : "county";
        S.nominations[n.id] = { id: n.id, name: n.name, tier: seatTier, support: U.fin(S.nominations[n.id] && S.nominations[n.id].support, 0) + Math.round(4 + m.amb * 8), ym: U.ym(), kind: "seekNomination" };
        n.udContestYm = U.ym();
        summary = n.name + "开始为下一步位子活动，在分管工作与上级面前积极争取表现";
        break;
      }
      case "courtSuperior": {
        if (!tNpc || U.isPcId(targetId)) return { ok: false, why: "缺少上级对象" };
        var pwT = P.powerOf(tNpc);
        if (!pwT || pwT.rank <= pw.rank) return { ok: false, why: "对方职级不高于自己，不能作为争取上级支持的对象" };
        rollOk = U.chance(successP(0.35 + pwT.informal.grace * 0.002 + m.warm * 0.2), salt);
        if (rollOk) {
          U.npcTie(targetId, n.id, "patron", 0.5, "近身汇报、渐得赏识", null); // patron: fromId=上级(targetId), toId=下级(n.id)
          U.npcTouchRel(n.id, targetId, { like: 8, trust: 8, wDelta: 0.05 }, "多次向上级汇报请示，走动渐勤");
          U.npcTouchRel(targetId, n.id, { like: 6, trust: 9, wDelta: 0.05 }, "觉得这个下属办事有想法，愿意多指点几句");
          summary = n.name + "主动向上级" + tNpc.name + "靠拢汇报，得其青眼";
        } else summary = n.name + "几次想往上级的饭局里凑，" + tNpc.name + "态度不冷不热";
        break;
      }
      case "developTie": {
        // 无指定对象时找一位尚无深交的干部结识
        if (!tNpc) {
          var pool = (window.G.world.npcs || []).filter(function (x) { return x && x.id !== n.id && x.alive !== false && x.status === "active" && !U.call("bondBetween", [n.id, x.id], null); });
          tNpc = pool.length ? U.pick(pool, salt) : null;
          targetId = tNpc ? tNpc.id : null;
        }
        if (!tNpc || U.isPcId(targetId)) return { ok: false, why: "暂无可新结识的人选" };
        rollOk = U.chance(0.78, salt);
        if (rollOk) {
          U.npcTouchRel(n.id, targetId, { like: 7, trust: 4 }, "在同僚往来中结识相交");
          U.npcTouchRel(targetId, n.id, { like: 7, trust: 4 }, "在同僚往来中结识相交");
          summary = n.name + "在同僚往来中结识了" + tNpc.name + "，彼此有了往来";
        } else summary = n.name + "想结识" + tNpc.name + "，只匆匆打了个照面";
        break;
      }
      case "marginalize": {
        if (!tNpc || U.isPcId(targetId)) return { ok: false, why: "缺少排挤对象" };
        var pM = successP(0.4 + pw.formal.coordinate * 0.003 - P.powerOf(tNpc).informal.total * 0.002);
        rollOk = U.chance(pM, salt);
        if (rollOk) {
          tNpc.plotRisk = U.clamp(U.fin(tNpc.plotRisk, 0) + 3, 0, 20);
          U.npcTouchRel(n.id, targetId, { grudge: 5 }, "在分工上挤了对方一手");
          U.npcTouchRel(targetId, n.id, { like: -9, grudge: 18, wDelta: -0.06 }, "发现自己的差事被分走了一块，知道是谁的手笔");
          if (U.call("bondBetween", [targetId, n.id], null)) U.breakTie(targetId, n.id, "rival", "分工利益冲突成怨");
          summary = n.name + "借着分工协调的名义，把" + tNpc.name + "手头的两块要紧差事分给了别人";
          U.logRel(targetId, { type: "marginalized", title: "差事被挤压", detail: summary });
        } else summary = n.name + "想动" + tNpc.name + "手里的分工，在班子碰头时没能推下来";
        break;
      }
      case "report": {
        // 具名/署名举报走正式受理程序：不因举报就直接立案，由 U.plots.fileReport 按证据与权限处理
        if (!tNpc || U.isPcId(targetId)) return { ok: false, why: "举报需要具体的非玩家对象" };
        if (U.plots && U.plots.fileReport) {
          var rep = U.plots.fileReport(n, tNpc, { source: "npcAutonomous", motive: m.probity > 0.6 ? "出于原则反映问题" : "借组织程序打击对手" });
          rollOk = !!(rep && rep.accepted);
          summary = (rep && rep.summary) || (n.name + "向组织递交了书面反映材料");
          logDelta = { reportResult: rep };
        } else {
          return { ok: false, why: "举报程序模块未就绪" };
        }
        break;
      }
      case "protect": {
        if (!targetId) return { ok: false, why: "缺少保护对象" };
        rollOk = U.chance(0.72, salt);
        if (rollOk) {
          if (!U.isPcId(targetId) && tNpc) {
            U.npcTouchRel(n.id, targetId, { like: 5 }, "出面护了对方一回");
            U.npcTouchRel(targetId, n.id, { like: 12, trust: 10, debt: 1 }, n.name + "在关键时刻替自己说了话");
            tNpc.udProtectedYm = U.ym();
          } else if (U.isPcId(targetId)) {
            window.G.udProtectedYm = U.ym();
            U.touchRel(n.id, { like: 2, trust: 4 }, n.name + "替你挡过非议，你愿意多信他一分", { type: "protectPc" });
          }
          summary = n.name + "出面替" + (U.isPcId(targetId) ? "你" : (tNpc ? tNpc.name : "对方")) + "挡了几句非议、说了公道话";
        } else summary = n.name + "想替" + (U.isPcId(targetId) ? "你" : ((tNpc && tNpc.name) || "人")) + "说话，没起多大作用";
        break;
      }
      case "probe": {
        if (!tNpc || U.isPcId(targetId)) return { ok: false, why: "暗中调查需要非玩家的具体对象" };
        // 权限约束：有正式调查权限的人能查本职责范围内的材料；普通人只能通过私人网络打听传闻
        var hasInv = pw.formal.investigate >= 45;
        var canInfo = pw.formal.info >= 35;
        var pProbe = hasInv ? 0.8 : canInfo ? 0.62 : (0.32 + pw.informal.channels * 0.003);
        rollOk = U.chance(pProbe, salt);
        if (rollOk) {
          // 认知更新：渠道越正式越接近真实，纯私下传闻可能带偏差
          var realProb = U.fin(tNpc.probity, 0.5);
          var noise = hasInv ? 0.08 : 0.2;
          var estProb = U.clamp(realProb + (U.rand(salt + ":est") - 0.5) * 2 * noise, 0.05, 0.95);
          var issue = U.clamp(Math.round((1 - realProb) * 70 + U.rand(salt + ":iss") * 35), 0, 100);
          U.learnAbout(n.id, targetId, { probity: estProb, issueStrength: issue, source: hasInv ? "职权范围内核查" : (canInfo ? "工作接触中留意" : "熟人圈传闻") }, 0.55);
          S.probes = S.probes || [];
          S.probes.unshift({ y: U.absY(), m: (window.G || {}).month || 1, by: n.id, target: targetId, formal: hasInv, estProb: +estProb.toFixed(2) });
          if (S.probes.length > 120) S.probes.length = 120;
          summary = n.name + (hasInv ? "按职责核查了" : "托熟人侧面打听了") + tNpc.name + "的一些情况（渠道：" + (hasInv ? "正式职权" : "私人消息网") + "）";
        } else summary = n.name + "想摸清" + tNpc.name + "的底细，绕了一圈没打听到实在东西";
        break;
      }
      case "procedure": {
        S.proposals = S.proposals || [];
        var propText = n.name + "在议事场合正式提出一项议案/质询建议（动用提案权限）";
        S.proposals.unshift({ y: U.absY(), m: (window.G || {}).month || 1, by: n.id, text: propText });
        if (S.proposals.length > 80) S.proposals.length = 80;
        if (tNpc && !U.isPcId(targetId) && tObjIsRival(n.id, targetId)) {
          U.npcTouchRel(targetId, n.id, { like: -4, grudge: 5 }, "对方在会上提了质询/议案让自己下不来台");
          summary = n.name + "按议事程序在会上发难，让" + tNpc.name + "当场解释了一句";
        } else summary = propText;
        break;
      }
      case "spread": {
        var rumorText = tNpc ? ("圈子里开始有人提起" + tNpc.name + "最近的一些做派，说法还没个准头。") : (n.name + "最近逢人便讲一些不经证实的消息。");
        U.call("pushRumor", ["insider", rumorText, 1, tNpc ? [tNpc.id] : [n.id], n.id], null);
        if (tNpc && !U.isPcId(targetId)) U.npcTouchRel(targetId, n.id, { grudge: 8, like: -6 }, "听到对方在背后散播自己的话");
        summary = n.name + "放出了一条消息" + (tNpc ? ("，牵扯到" + tNpc.name) : "");
        break;
      }
      case "conceal": {
        S.conceals = S.conceals || { count: 0 };
        S.conceals.count = U.fin(S.conceals.count, 0) + 1;
        S.conceals.last = { by: n.id, y: U.absY(), m: (window.G || {}).month || 1 };
        summary = n.name + "把听到的敏感风声压在肚子里，对谁都没提";
        break;
      }
      case "silence": {
        n.udSilenceYm = U.ym();
        summary = n.name + "对最近的争议选择沉默，既不表态也不站队";
        break;
      }
      case "betray": {
        if (!tNpc || U.isPcId(targetId)) return { ok: false, why: "背叛需要具体的盟友对象" };
        U.breakTie(n.id, targetId, "rival", "关键时刻背弃盟友、另投门路");
        U.npcTouchRel(n.id, targetId, { like: -20, trust: -25, grudge: 10 }, "自己背弃了旧盟");
        U.npcTouchRel(targetId, n.id, { like: -45, trust: -45, grudge: 55 }, n.name + "在紧要关头出卖/背弃了自己");
        n.udLoyaltyStress = 0;
        summary = n.name + "背弃了与" + tNpc.name + "的盟友关系，倒向另一边";
        U.logRel(targetId, { type: "betrayed", title: "盟友背叛", detail: summary });
        U.call("pushRumor", ["insider", n.name + "和" + tNpc.name + "彻底掰了，听说掰得很难看。", 1, [n.id, targetId]], null);
        break;
      }
      case "switchSide": {
        // 找一个更强的上级重新靠拢
        var higher = (window.G.world.npcs || []).filter(function (x) { return x && x.id !== n.id && x.alive !== false && x.status === "active" && P.powerOf(x).rank > pw.rank; });
        if (!higher.length) return { ok: false, why: "没有可转投的更高层级" };
        tNpc = higher[Math.floor(U.rand(salt + ":sw") * higher.length) % higher.length];
        targetId = tNpc.id;
        U.npcTie(tNpc.id, n.id, "patron", 0.45, "改换门庭后的新靠山", null);
        U.npcTouchRel(n.id, targetId, { like: 12, trust: 8 }, "改换门庭主动靠拢新领导");
        summary = n.name + "见原靠山声势弱了，转而向" + tNpc.name + "靠拢站队";
        break;
      }
      case "compromise": {
        if (!tNpc || U.isPcId(targetId)) return { ok: false, why: "缺少妥协对象" };
        rollOk = U.chance(0.6, salt);
        if (rollOk) {
          var e0 = U.call("bondBetween", [n.id, targetId], null);
          if (e0 && e0.type === "rival") { e0.w = U.clamp(U.fin(e0.w, 0.5) - 0.15, 0.1, 1); e0.src = "各退一步暂时停火"; }
          U.npcTouchRel(n.id, targetId, { grudge: -18, like: 6, trust: 4 }, "双方各让一步达成妥协");
          U.npcTouchRel(targetId, n.id, { grudge: -18, like: 6, trust: 4 }, "双方各让一步达成妥协");
          summary = n.name + "与" + tNpc.name + "各退一步，暂时把争端压了下来";
        } else summary = n.name + "想与" + tNpc.name + "各退一步，对方不肯松口";
        break;
      }
      case "reconcile": {
        if (!tNpc || U.isPcId(targetId)) return { ok: false, why: "缺少和解对象" };
        rollOk = U.chance(0.58 + m.warm * 0.2, salt);
        if (rollOk) {
          // 若双方有旧怨边，解除其政敌性质（不改成伪造的同乡/校友边，只把边转回普通关系并记 src）
          var ed = U.call("bondBetween", [n.id, targetId], null);
          if (ed && (ed.type === "rival" || ed.type === "ally")) {
            if (ed.type === "rival") { ed.type = "fellow"; } // fellow 在名册里表示一般旧交，src 写明尽释前嫌
            ed.w = 0.32; ed.src = "尽释前嫌，恢复往来";
          }
          U.npcTouchRel(n.id, targetId, { like: 14, trust: 8, grudge: -30 }, "主动登门和解，尽释前嫌");
          U.npcTouchRel(targetId, n.id, { like: 14, trust: 8, grudge: -30 }, "对方主动低头求和，心结解开了几分");
          summary = n.name + "主动向" + tNpc.name + "递了和解的话，两人把旧事说开了几分";
        } else summary = n.name + "想与" + tNpc.name + "和解，对方心里的疙瘩还没解开";
        break;
      }
      case "retaliate": {
        if (!tNpc || U.isPcId(targetId)) return { ok: false, why: "缺少报复对象" };
        // 有证据/旧怨走正式举报或舆论，不直接改 status
        var bInfo = U.beliefOf(n.id, targetId);
        if (bInfo && bInfo.issueRumor >= 45 && U.plots && U.plots.fileReport) {
          var rr = U.plots.fileReport(n, tNpc, { source: "retaliation", motive: "报旧怨而报复" });
          rollOk = !!(rr && rr.accepted);
          summary = n.name + "为报旧怨向组织递交了对" + tNpc.name + "的举报材料（受理结果由程序决定）";
          logDelta = { reportResult: rr };
          break;
        }
        U.npcTouchRel(targetId, n.id, { grudge: 12, like: -8 }, "对方处处针对自己，记恨在心");
        tNpc.plotRisk = U.clamp(U.fin(tNpc.plotRisk, 0) + 3, 0, 20);
        summary = n.name + "开始处处针对" + tNpc.name + "，寻机报复旧怨";
        break;
      }
      case "recover": {
        // 退休/离岗者恢复影响力的合法方式：参加座谈、提建议、联络旧部、带后辈（正式职权不恢复！）
        U.call("lifeEvAdd", [n, "recall", "退后建言", "退下来之后也没闲着，给老单位提了几条意见，年轻人常来家里坐坐。", ""], null);
        n.udPrestigeBoost = U.clamp(U.fin(n.udPrestigeBoost, 0) + 4, 0, 25);
        summary = n.name + "虽已不在现职，仍通过建言与联络旧部维持着影响力";
        break;
      }
    }
    function tObjIsRival(aId, bId) { var e = U.call("bondBetween", [aId, bId], null); return e && e.type === "rival"; }

    var rec = { id: "PA" + (++S.seq), y: U.absY(), m: (window.G || {}).month || 1, actor: n.id, actorName: n.name, type: typeKey, typeName: def.n, target: targetId, ok: rollOk, text: summary };
    S.npcActLog = S.npcActLog || [];
    S.npcActLog.unshift(rec);
    if (S.npcActLog.length > 300) S.npcActLog.length = 300;
    S.actCounts = S.actCounts || {};
    S.actWon = S.actWon || {};
    S.actCounts[typeKey] = U.fin(S.actCounts[typeKey], 0) + 1; // 实际发起并执行的次数（未被权限拦截）
    S.actWon[typeKey] = U.fin(S.actWon[typeKey], 0) + (rollOk ? 1 : 0);
    S.actTried = S.actTried || {};
    S.actTried[typeKey] = U.fin(S.actTried[typeKey], 0) + 1;
    return { ok: true, success: rollOk, type: typeKey, summary: summary, rec: rec, extra: logDelta };
  };

  // 月度自主政治博弈驱动：抽取一小撮有意愿/有处境的 NPC 按权重决策（受权限与状态过滤）
  U.npcPoliticsMonth = function () {
    var g = window.G; if (!g || !g.world || g.ended) return;
    var S = U.ensure(); if (!S) return;
    var npcs = (g.world.npcs || []).filter(function (n) { return n && n.id !== U.PC_ID(); });
    if (!npcs.length) return;
    // 性能：本月内缓存每位 NPC 的 powerOf 与关系邻接表（关系边数量变化时按需重建），避免逐个候选反复全表扫描
    var powCache = {};
    npcs.forEach(function (n) { if (n && n.alive !== false) { try { powCache[n.id] = P.powerOf(n) || null; } catch (e) { powCache[n.id] = null; } } });
    var adj = {}, adjLen = -1;
    function rebuildAdj() {
      var bs = (g.world && g.world.bonds) || [];
      adj = {}; adjLen = bs.length;
      for (var i = 0; i < bs.length; i++) {
        var b = bs[i]; if (!b) continue;
        if (!adj[b.a]) adj[b.a] = {};
        if (!adj[b.b]) adj[b.b] = {};
        adj[b.a][b.b] = b; adj[b.b][b.a] = b;
      }
    }
    function adjOf(id) {
      var bs = (g.world && g.world.bonds) || [];
      if (adjLen !== bs.length) rebuildAdj();
      return adj[id] || null;
    }
    var saltBase = "polMonth:" + U.absY() + ":" + (g.month || 1);
    var actsThisMonth = 0, maxActs = 14;
    // 退休/非 active 也有低频社交与恢复影响力行动（少量）
    var activePool = [], inactivePool = [];
    npcs.forEach(function (n) {
      if (n.alive === false) return;
      // 确定性打散：每月只挑一部分 NPC 进入候选评估，控制性能
      var h = U.hash(saltBase + ":" + n.id) % 1000;
      if (n.status === "active") { if (h < 160) activePool.push(n); }
      else if (n.status === "retire") { if (h < 18) inactivePool.push(n); }
    });
    function step(n, salt) {
      var pw = powCache[n.id] !== undefined ? powCache[n.id] : P.powerOf(n); if (!pw) return;
      var gObj = U.goalsOf(n);
      // 非 active（退休）只做低频社交/恢复影响力
      if (!pw.active) {
        if (!U.chance(0.35, salt + ":ret")) return;
        var rTypes = ["developTie", "recover", "silence", "reconcile", "court"];
        var pickT = U.pick(rTypes, salt + ":rt");
        U.runNpcAction(n, pickT, null);
        actsThisMonth++;
        return;
      }
      // 构建 (action, target) 候选对
      var cands = [];
      var adjN = adjOf(n.id), bonds = [];
      if (adjN) Object.keys(adjN).forEach(function (oid) { bonds.push(adjN[oid]); });
      function addCand(tk, tNpc) {
        var base = U.polCandidateScore(n, tk, tNpc || null);
        if (base <= 0) return;
        cands.push({ tk: tk, t: tNpc || null, w: base * (0.7 + U.rand(salt + tk + (tNpc ? tNpc.id : "")) * 0.6) });
      }
      // 上级候选人、盟友/对手候选人
      var supers = [], rivals = [], friends = [], peers = [];
      for (var i = 0; i < npcs.length; i++) {
        var x = npcs[i]; if (!x || x.id === n.id || x.alive === false || x.status !== "active") continue;
        // 只挑与自己层级/地域相近或已认识的人，控制全知与计算量
        var knownTie = !!(adjN && adjN[x.id]);
        if (!knownTie && Math.abs((x.jur || "") === (n.jur || "") ? 0 : 1) && U.hash(n.id + ":" + x.id) % 5 !== 0) continue;
        var xp = powCache[x.id]; if (xp === undefined) { xp = P.powerOf(x); powCache[x.id] = xp || null; }
        if (!xp) continue;
        if (xp.rank > pw.rank && xp.rank - pw.rank <= 4) supers.push(x);
        var ed = adjN ? adjN[x.id] : null;
        if (ed && ed.type === "rival") rivals.push(x);
        else if (ed && (ed.type === "ally" || ed.type === "patron" || ed.type === "sworn")) friends.push(x);
        else if (Math.abs(xp.rank - pw.rank) <= 2) peers.push(x);
      }
      function pickLocal(arr, tag) { return arr.length ? arr[Math.floor(U.rand(salt + tag) * arr.length) % arr.length] : null; }
      var oneSup = pickLocal(supers, "sup"), oneRiv = pickLocal(rivals, "riv") || pickLocal(peers, "pr"), oneFri = pickLocal(friends, "fri") || oneSup, onePeer = pickLocal(peers, "peer");
      addCand("court", onePeer); addCand("ally", oneFri); addCand("swapFavor", onePeer); addCand("benefitDeal", oneFri);
      addCand("contest", null); addCand("courtSuperior", oneSup); addCand("developTie", null);
      addCand("marginalize", oneRiv); addCand("report", oneRiv); addCand("protect", oneFri);
      addCand("probe", oneRiv || onePeer); addCand("procedure", null); addCand("spread", oneRiv);
      addCand("conceal", null); addCand("silence", null);
      // 背叛与站队只在关系破裂或压力足够时出现（低基线，不滥发）
      var betrayTarget = null;
      for (var j = 0; j < friends.length; j++) { var fr = friends[j]; var rr = U.npcRelGet(n.id, fr.id); if (rr && (rr.trust < 5 || pw.situationTags.indexOf("strained") >= 0 || n.udPatronWeak)) { betrayTarget = fr; break; } }
      if (betrayTarget && U.rand(salt + ":betGate") < 0.22) addCand("betray", betrayTarget);
      if (n.udPatronWeak && U.rand(salt + ":swGate") < 0.35) addCand("switchSide", null);
      addCand("compromise", oneRiv); addCand("reconcile", oneRiv); addCand("retaliate", oneRiv);

      if (!cands.length) return;
      cands.sort(function (a, b) { return b.w - a.w; });
      // 取前 3 名候选尝试，第一个权限/资源可行的执行（防止死磕一个办不到的动作）
      for (var cIdx = 0; cIdx < Math.min(3, cands.length); cIdx++) {
        var c = cands[cIdx];
        // 高谨慎者不参与高风险的背叛/排挤/举报随机冲动（性格真实约束行为）
        var m = U.personaModel(n);
        if ((c.tk === "betray" || c.tk === "marginalize" || c.tk === "spread") && m.weights.cautious > 0.36 && U.rand(salt + ":caut") < 0.8) continue;
        var res = U.runNpcAction(n, c.tk, c.t);
        if (res && (res.ok || res.missingPerm === undefined)) {
          if (res.ok) { actsThisMonth++; }
          break;
        }
      }
    }
    // 先跑少量退休者社交，再跑在任者
    inactivePool.slice(0, 4).forEach(function (n) { if (actsThisMonth < maxActs) step(n, saltBase + ":in:" + n.id); });
    activePool.sort(function (a, b) { return (U.hash(saltBase + a.id) % 10000) - (U.hash(saltBase + b.id) % 10000); });
    for (var k = 0; k < activePool.length && actsThisMonth < maxActs; k++) {
      step(activePool[k], saltBase + ":" + activePool[k].id);
    }

    // 更新靠山失势标记（用于下月站队/背叛判断，而非当场机械触发）
    npcs.forEach(function (n) {
      if (!n || n.alive === false || n.status !== "active") return;
      if (U.hash("pwk:" + n.id + ":" + U.ym()) % 11 !== 0) return;
      var patrons = U.call("bondsOfType", [n.id, "patron"], []) || [];
      var weak = false;
      patrons.forEach(function (b) {
        var oid = b.a === n.id ? b.b : b.a; // patron a=靠山 b=门生：这里 n 若为 a，oid 是门生不是靠山
        if (b.a !== n.id) { var p = U.personObj(b.a); if (p && (p.alive === false || p.status !== "active" || P.powerOf(p).rank < P.powerOf(n).rank - 2)) weak = true; }
      });
      n.udPatronWeak = weak ? 1 : 0;
    });

    // 长期目标自然年检（每年一次，依据年龄/健康/近期成败有因重估，不随机翻转）
    if ((window.G.month || 1) === 1) {
      for (var gi = 0; gi < activePool.length; gi++) {
        var gn = activePool[gi];
        if (U.hash("gy:" + gn.id + ":" + U.absY()) % 4 === 0) {
          U.goalsOf(gn);
          var go = U.goalsOf(gn);
          if (gn.health < 42) U.reassessGoal(gn, "近两年身体大不如前，不得不把保养身体放在前头", "healthDecline");
          else if (gn.age >= 59 && go.kind === "promote") U.reassessGoal(gn, "年岁渐长，往上走的窗口越来越小，开始考虑退路", "ageWindow");
        }
      }
    }

    // 关系与认知账有界清理（跨 300 年不因旧死/离档人物无限累积）
    if ((window.G.month || 1) % 12 === 0) {
      var valid = {};
      (window.G.world.npcs || []).forEach(function (x) { if (x && x.id) valid[x.id] = 1; });
      Object.keys(S.goals || {}).forEach(function (id) { if (!valid[id]) delete S.goals[id]; });
      Object.keys(S.knownBy || {}).forEach(function (id) { if (!valid[id]) delete S.knownBy[id]; });
      Object.keys(S.npcRel || {}).forEach(function (id) { if (!valid[id]) delete S.npcRel[id]; });
    }
  };

  U.onMonth(function () { U.npcPoliticsMonth(); });
})();
