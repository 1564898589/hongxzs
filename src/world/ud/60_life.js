/* 《红线之上》终极深度扩展 · 第六阶段：人生、退休、生死、回忆与关系史（60_life）
   职责：
   - 死因显式分类（衰老/长期疾病/突发疾病/意外/积劳病逝，下毒等暗害保留公开表述与内部真值分离）；
   - 8.2 十步离世流程记录、按亲疏分级的死讯延迟获知与死因完整度边界、档案惰性发现与界面遮罩适配；
   - 8.3 家属/门生旧部/老友/受助者/政敌/争位者分化反响（基于真实边、mem 与家庭账）与疏远者多年后想起；
   - 8.5 退休不删人：退休生活月度模拟（旧同事往来、指导后辈、与原组织疏离或保持私交），正式权限恒 0；
   - BUG-08 事实回忆引擎（mem / story.mem / lifeEv / bondLog / mentor deeds / terms / relLog 真实素材，无素材明写想不起）；
   - BUG-13 ambitionTick 动态晋升窗口（意愿/机会/阻力/风险/家庭/健康/挫折/靠山存续）与目标有因重估、性格微调；
   - 7.1 十类关系经历与原因账、初识/首合作里程碑；7.3 身份与靠山变化的连续影响。
   持久化：G.hxStrife.life（自动随 SAVE_PACK_FIELDS 压缩存档），所有表严格有界，随机只用独立哈希不扰动主 RNG。 */
(function () {
  "use strict";
  var HX = window.HX = window.HX || {};
  var U = HX.ud;
  if (!U) return;
  if (U.life && U.life.__installed) return;

  var Life = { __installed: true, version: 1 };
  U.life = Life;
  HX.life = Life;

  var CAP_DEATHS = 320, CAP_RETIRE = 220, CAP_RELKEYS = 600, CAP_GOALS = 700;
  var CAUSE_KINDS = { oldAge: "年老体衰", longIllness: "长期疾病", suddenIllness: "突发疾病", accident: "意外", overwork: "积劳病逝" };

  // 7.1 真实经历关系类型
  var REL_KINDS = {
    firstMeet: "初次认识", firstCoop: "第一次合作", importantHelp: "重要帮助",
    sharedExperience: "共同经历", clash: "争执", misunderstanding: "误会",
    sharedInterest: "共同利益", interestConflict: "利益冲突", publicSupport: "公开支持",
    privateHelp: "私下帮助", keyChoice: "关键时刻的选择",
    mentorGrace: "提携恩情", lifeChange: "人生变迁", bereavement: "生离死别", relationChange: "关系变化"
  };
  Life.REL_KINDS = REL_KINDS;

  function g() { return window.G || null; }
  function LS() {
    var S = U.ensure();
    if (!S) return null;
    var L = S.life;
    if (!L || typeof L !== "object" || L.v !== 1) L = S.life = { v: 1 };
    if (!L.deaths || typeof L.deaths !== "object") L.deaths = {};
    if (!Array.isArray(L.deathOrder)) L.deathOrder = [];
    if (!L.retire || typeof L.retire !== "object") L.retire = {};
    if (!Array.isArray(L.retireOrder)) L.retireOrder = [];
    if (!L.relKeys || typeof L.relKeys !== "object") L.relKeys = {};
    if (!Array.isArray(L.relKeyOrder)) L.relKeyOrder = [];
    if (!L.stats || typeof L.stats !== "object") L.stats = { deaths: 0, byKind: {}, delayedDelivered: 0, archiveDiscovered: 0, retireGuides: 0, retireContacts: 0, ambitionHold: 0, ambitionRung: 0 };
    if (!L.stats.byKind) L.stats.byKind = {};
    if (typeof L.seq !== "number") L.seq = 0;
    if (typeof L.lastYm !== "number") L.lastYm = -1;
    if (typeof L.retireCursor !== "number") L.retireCursor = 0;
    return L;
  }
  Life.ensure = LS;

  // 纯哈希确定性随机（不消耗主 RNG，也不消耗 S.rndSeq，绝不扰动其它模块探针与推演序列）
  function h01(salt) {
    var g0 = g() || {};
    return (U.hash(String(salt) + "|" + U.absY() + "|" + U.fin(g0.year, 1) + "|" + U.fin(g0.seed, 0)) % 1000000) / 1000000;
  }
  function short(s, n) {
    var t = String(s == null ? "" : s).replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    return t.length > n ? t.slice(0, n) + "…" : t;
  }
  function stripEnd(s) { return String(s || "").replace(/[。！？\s]+$/g, ""); }
  function npcById(id) { return id ? U.call("findNpc", [id], null) : null; }
  function absYearOfY(y) {
    if (typeof window.absYearOf === "function") { try { return window.absYearOf(y); } catch (e) { } }
    var g0 = g() || {};
    if (y === null || y === undefined || isNaN(+y)) return U.absY();
    // terms 存的是相对 G.year 还是绝对年，按量级判断
    return (+y) > 1500 ? +y : U.fin(g0.startYear, 2000) + (+y) - 1;
  }
  function formalSumOf(n) {
    if (!U.power || !U.power.powerOf) return -1;
    var pw = null;
    try { pw = U.power.powerOf(n); } catch (e) { return -1; }
    if (!pw || !pw.formal) return -1;
    var s = 0;
    for (var k in pw.formal) if (Object.prototype.hasOwnProperty.call(pw.formal, k)) s += U.fin(pw.formal[k], 0);
    return s;
  }

  // 与 worldArc obitImportance >= 3 完全一致的公开讣告门槛
  Life.isPublicObit = function (p, rec) {
    if (!p && !rec) return false;
    var tier = (p && p.tier) || (rec && rec.tier) || "";
    var title = String((p && p.title) || (rec && rec.title) || "");
    if (/总议事长|国家主席|总理|委员长|议长|纪委书记/.test(title)) return true;
    if (tier === "state" || tier === "national" || tier === "nation" || tier === "prov" || tier === "city") return true;
    var lv = U.fin(p && p.level, U.fin(rec && rec.level, 0));
    if (lv >= 5) return true;
    var terms = (p && p.terms) || (rec && rec.posts) || [];
    return terms.length >= 4;
  };
  Life.deferObituary = function (p, rec, imp) {
    if (rec && rec.udForceObit) return false;
    if (imp >= 3) return false;
    return true;
  };
  Life.rollAccident = function (p) {
    if (!p || p.alive === false) return false;
    if (p.status === "jailed" || p.status === "convicted" || p.status === "investigate") return false;
    return h01("accYear:" + p.id) < 0.0032;
  };

  /* 本模块内部的关系史记账不消耗全局事件序号 S.seq，避免扰动既有事件 id 与确定性 */
  function logRelNoSeq(id, entry) {
    entry = entry || {};
    entry._noSeq = true;
    return U.logRel(id, entry);
  }

  /* ================= 1. 家庭事实快照与死因准备 ================= */
  function snapshotFamily(p) {
    var G = g();
    var kin = (G && G.story && G.story.kin) ? G.story.kin[p.id] : null;
    var out = { recorded: !!kin, spouse: null, children: [], parentsAlive: false };
    if (kin) {
      var sp = kin.spouse;
      if (sp && sp.name && !sp.dead && sp.alive !== false && String(sp.status || "").indexOf("故") < 0 && String(sp.status || "") !== "已故") {
        if (sp.personId && !sp.roster) {
          var bn = npcById(sp.personId);
          if (!bn || bn.alive !== false) out.spouse = { name: sp.name, age: sp.age || 0, personId: sp.personId, roster: false, status: sp.status || "", health: sp.health || "" };
        } else {
          out.spouse = { name: sp.name, age: sp.age || 0, personId: sp.personId || null, roster: !!sp.roster, status: sp.status || "", health: sp.health || "" };
        }
      }
      var kids = kin.children || [];
      for (var i = 0; i < kids.length && out.children.length < 6; i++) {
        var c = kids[i];
        if (c && c.name && !c.dead && c.alive !== false) out.children.push({ name: c.name, age: c.age || 0, gender: c.gender || "", nid: c.nid || "", personId: c.personId || null });
      }
      out.parentsAlive = !!(kin.parents && kin.parents.alive);
    }
    return out;
  }

  function vagueCauseText(d) {
    var k = d.kind || "longIllness";
    if (k === "accident") return "说是外头出了意外，人没救回来，具体怎么出的事大家说法不一";
    if (k === "oldAge") return "说是年纪大了，睡梦中安安静静走的，算是喜丧";
    return "说是身体垮了，具体是什么病、拖了多久，没人跟你细讲";
  }

  function synthCause(p, kind, ci) {
    ci = ci || {};
    if (ci.cause) {
      if (kind === "poison") return { kind: "suddenIllness", trueKind: "poison", cause: String(ci.cause) };
      return { kind: kind || inferKind(p), cause: String(ci.cause) };
    }
    if (p.deathCause && !kind) return { kind: p.deathKind || inferKind(p), cause: String(p.deathCause) };
    var k = kind || inferKind(p);
    var s = h01("causeTxt:" + p.id + ":" + k);
    if (k === "oldAge") return { kind: k, cause: s < 0.5 ? "年老体衰，寿终正寝" : "年事已高，脏腑衰竭，经医治无效" };
    if (k === "longIllness") return { kind: k, cause: s < 0.5 ? "久病缠身，医治无效" : "旧疾复发，经多方医治无效" };
    if (k === "overwork") return { kind: k, cause: "积劳成疾，经医治无效" };
    if (k === "accident") return { kind: k, cause: ci.detail || (s < 0.5 ? "因意外事故不幸身亡" : "外出途中遭遇意外事故，不幸身亡") };
    // suddenIllness / poison 对外公开表述
    if (k === "poison") return { kind: "suddenIllness", trueKind: "poison", cause: s < 0.5 ? "突发急症，经抢救无效" : "突发疾病，经抢救无效" };
    return { kind: "suddenIllness", cause: s < 0.5 ? "突发疾病，经抢救无效" : "突发心脑血管疾病，经抢救无效" };
  }
  function inferKind(p) {
    var hp = U.fin(p.health, 70), age = U.fin(p.age, 60);
    if (hp <= 15) return "longIllness";
    if (age >= 84) return "oldAge";
    return "suddenIllness";
  }

  // 在 npcDie 内、清 close / 清配偶 / kinDeath 之前调用
  Life.prepareDeath = function (p, opts, preStatus, wasClose) {
    var G = g(), L = LS();
    if (!G || !L || !p || !p.id) return null;
    opts = opts || {};
    var ci = opts.causeInfo || (p._deathCauseInfo && typeof p._deathCauseInfo === "object" ? p._deathCauseInfo : null) || opts;
    var kindHint = ci.causeKind || ci.kind || p.deathKind || "";
    var cinfo = synthCause(p, kindHint, ci);
    p.deathCause = cinfo.cause;
    p.deathKind = cinfo.kind;
    if (p._deathCauseInfo) { try { delete p._deathCauseInfo; } catch (e0) { p._deathCauseInfo = null; } }

    var fam = snapshotFamily(p);
    p._familyAtDeath = fam;
    p._preDeathStatus = preStatus || p._preDeathStatus || "active";

    var rel = (G.rel && G.rel[p.id]) || null;
    var tie = "far";
    try { if (HX.story && typeof HX.story.lifeTie === "function") tie = HX.story.lifeTie(p); } catch (eT) { }
    var pb = pairPlayerBond(p.id);
    var closeTie = !!(wasClose || tie === "close" || (pb && (pb.type === "sworn" || pb.type === "kin" || pb.type === "inlaw")) ||
      (rel && U.fin(rel.like, 0) >= 50 && U.fin(rel.trust, 0) >= 50));
    var publicObit = Life.isPublicObit(p);
    var group, delayMonths, detailLevel, causeKnown = false;
    if (closeTie) { group = "close"; delayMonths = 0; detailLevel = "full"; causeKnown = true; }
    else if (publicObit) { group = "public"; delayMonths = 0; detailLevel = "public"; causeKnown = true; }
    else if (tie === "weak" || (rel && (U.fin(rel.known, 0) > 0 || U.fin(rel.interact, 0) > 0)) || (pb && pb.type !== "rival")) {
      group = "circle"; delayMonths = 2 + Math.floor(h01("dlyC:" + p.id) * 4); detailLevel = "vague";
    } else {
      // 同单位/同系统但无私交也算 circle
      var sameSys = p.jur && (p.jur === G.jur || p.jur === G.place) || (p.tier && G.tier && p.tier === G.tier);
      group = sameSys ? "circle" : "edge";
      delayMonths = group === "circle" ? (2 + Math.floor(h01("dlyC2:" + p.id) * 4)) : (8 + Math.floor(h01("dlyE:" + p.id) * 29));
      detailLevel = group === "circle" ? "vague" : "archive";
    }

    var nowYm = U.ym(), dY = U.absY(), dM = G.month || 1;
    var d = L.deaths[p.id];
    if (!d) {
      L.deathOrder.push(p.id);
      L.stats.deaths = U.fin(L.stats.deaths, 0) + 1;
      L.stats.byKind[cinfo.kind] = U.fin(L.stats.byKind[cinfo.kind], 0) + 1;
      d = L.deaths[p.id] = {
        id: p.id, name: p.name || "某人", deadY: dY, deadM: dM, deathYm: nowYm,
        kind: cinfo.kind, causeKindLabel: CAUSE_KINDS[cinfo.kind] || "疾病", trueKind: cinfo.trueKind || cinfo.kind,
        cause: p.deathCause, vague: vagueCauseText({ kind: cinfo.kind }),
        preStatus: p._preDeathStatus, wasClose: !!wasClose, title: p.title || "原职", tier: p.tier || "", home: p.home || p.place || "原籍",
        group: group, delayMonths: delayMonths, dueYm: nowYm + delayMonths, inQueue: group === "circle" || group === "edge",
        heard: false, delivered: false, causeKnown: false, detailLevel: "none", knownYm: 0, missedFarewell: false,
        source: "", family: fam, kinImpact: buildKinImpactTexts(fam, p),
        seq: ++L.seq
      };
      d.tenSteps = buildTenSteps(p, d, preStatus || p._preDeathStatus, fam);
    }
    return d;
  };

  function pairPlayerBond(id) {
    var G = g();
    if (!G || !G.world || !Array.isArray(G.world.bonds)) return null;
    var pc = U.PC_ID(), bs = G.world.bonds;
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      if (!b) continue;
      if ((b.a === pc && b.b === id) || (b.b === pc && b.a === id)) return b;
    }
    return null;
  }

  function buildKinImpactTexts(fam, p) {
    var out = [];
    if (fam.spouse) {
      var s = fam.spouse;
      var sExtra = s.health && /不大好|慢性病/.test(s.health) ? "（她/他本人身体就不大好，经此打击更需人照应）" : "";
      out.push("配偶" + s.name + "悲痛难抑，往后的日子少了主心骨" + sExtra);
    }
    if (fam.children.length) {
      var names = [];
      for (var i = 0; i < fam.children.length && i < 3; i++) names.push(fam.children[i].name);
      out.push("子女" + names.join("、") + (fam.children.length > 3 ? "等" : "") + "赶回奔丧、操持后事，家里一下空了一块");
    }
    if (fam.parentsAlive && U.fin(p.age, 60) < 62) out.push("家中老人尚在，白发人送黑发人，家里人瞒了又瞒还是没能瞒住");
    return out;
  }

  function buildTenSteps(p, d, preStatus, fam) {
    var terms = p.terms || [];
    var t0 = terms.length ? (absYearOfY(terms[0].y) + "年做过" + (terms[0].title || "基层岗位")) : "";
    var lastT = (terms.length && terms[terms.length - 1].title) || d.title;
    var lifeBit = "";
    if (p.lifeEv && p.lifeEv.length) {
      for (var i = p.lifeEv.length - 1; i >= 0; i--) {
        if (p.lifeEv[i] && p.lifeEv[i].t && p.lifeEv[i].k !== "family") { lifeBit = short(p.lifeEv[i].t, 40); break; }
      }
    }
    var step3 = (t0 ? t0 + "，后来" : "生前") + "做到过" + lastT + "，履历上记下" + (terms.length || 1) + "段任职，老家/原籍记为" + d.home;
    if (lifeBit) step3 += "；人生节点里还留着一笔：" + lifeBit;

    var hp = U.fin(p.health, 70), retY = U.fin(p.retireYear, 0);
    var step4;
    if (preStatus === "retire") step4 = "退休已有 " + Math.max(0, d.deadY - (retY || d.deadY)) + " 年，退下来后住在" + d.home + "；离世前健康数值为 " + hp + "，" + (hp <= 30 ? "最后一段时间身体已经很差" : (d.kind === "oldAge" ? "属年迈之后自然衰竭" : "最后一段时间没有长期重病卧床的记录，属病情急转或突发变故"));
    else if (preStatus === "investigate") step4 = "人还在接受审查、未回到岗位，最后这段日子精神压力与处境都很沉重，离世前健康数值为 " + hp;
    else if (preStatus === "transfer" || preStatus === "removed") step4 = "已离开一线实职岗位（" + (preStatus === "removed" ? "被撤职" : "调任非领导职务") + "），日常以养身体和处理家里的事为主，离世前健康数值为 " + hp;
    else step4 = "离世前仍在岗（" + (p.title || d.title) + "）履职，最后一段时间健康数值为 " + hp + (hp <= 35 ? "，身体其实已经撑得很勉强" : "，最后阶段留下的细部生活记录有限，不作额外编造");

    var ruleText = {
      close: "与玩家亲厚（亲近圈子/深厚情分/亲属），当月内由家属或故旧捎信，告知真实死因",
      public: "属公开讣告层级的干部，组织发布正式讣告，死因与生平公开见报",
      circle: "同系统或有过交道的熟人，消息在圈子里滞后 2–5 个月才传到玩家耳中，且只知道大概死因",
      edge: "平日疏远的边缘关系，隔 8–36 个月才可能从旧报纸/年鉴或档案中得知，或玩家主动翻看其档案时发现"
    }[d.group];

    return [
      { n: 1, key: "trigger", title: "触发消息或相关人物通知", atYm: U.ym(), text: d.name + "于 " + d.deadY + " 年 " + d.deadM + " 月离世，最初消息由" + (fam.spouse || fam.children.length ? "家属与单位治丧联系人" : "所在单位办公室") + "发出。" },
      { n: 2, key: "knowTiming", title: "按关系定获知时间", atYm: U.ym(), text: ruleText, group: d.group, delayMonths: d.delayMonths, dueYm: d.dueYm },
      { n: 3, key: "pastLife", title: "生前经历", atYm: U.ym(), text: step3 },
      { n: 4, key: "lastStage", title: "最后阶段生活状况", atYm: U.ym(), text: step4 },
      { n: 5, key: "cause", title: "死因", atYm: U.ym(), causeKind: d.kind, trueText: d.cause, vagueText: d.vague, text: d.cause },
      { n: 6, key: "kinImpact", title: "影响亲属和相关人物", atYm: U.ym(), text: d.kinImpact.length ? d.kinImpact.join("；") : "未查到已建档的直系亲属记录，治丧与后事主要由单位同事和故旧协助料理" },
      { n: 7, key: "orgImpact", title: "影响组织和职位", atYm: U.ym(), text: (d.preStatus === "active" ? ("生前担任" + d.title + "，离世后该职务即刻出缺按制度补位；") : "生前已不再担任实职，离世后不再占用任何岗位；") + "个人正式权限当场全部归零" },
      { n: 8, key: "mourn", title: "必要悼念/纪念", atYm: U.ym(), text: "按各人生前情分分别悼念、帮衬或沉默（详见档案反响与后续追忆）" },
      { n: 9, key: "archive", title: "保留历史档案", atYm: U.ym(), text: "人物档案、任职履历、生平节点与死亡原因已写入永久记录，本人条目永久保留不删除" },
      { n: 10, key: "cease", title: "永久停止正常行动", atYm: U.ym(), text: "自 " + d.deadY + " 年 " + d.deadM + " 月起 alive=false、status=dead，正式权限为 0，不再参与任何人事、博弈与私人互动" }
    ];
  }

  Life.prepareDeathPublicKind = function (n, opts) {
    return synthCause(n, (opts && (opts.causeKind || opts.kind)) || "", opts || {}).cause;
  };

  Life.funeralCausePhrase = function (n) {
    if (n && n.deathCause) return String(n.deathCause);
    if (n) {
      var k = inferKind(n);
      return k === "oldAge" ? "年老体衰，寿终正寝" : (k === "longIllness" ? "久病医治无效" : "突发疾病，经医治无效");
    }
    return "因病医治无效";
  };

  /* ================= 2. 讣告延迟与十步补全 ================= */
  Life.afterObitSettled = function (id) {
    var L = LS();
    if (!L || !L.deaths[id]) return;
    enrichSteps(L.deaths[id]);
  };

  function enrichSteps(d) {
    if (!d || !d.tenSteps) return;
    var G = g();
    var rec = null;
    try { if (HX.worldArc && HX.worldArc.record) rec = HX.worldArc.record(d.id); } catch (eR) { rec = null; }
    var rcs = (rec && rec.reactions) || [];
    var hasKin = false, hasRivalSilent = false, hasSucc = false, nMourn = 0;
    for (var i = 0; i < rcs.length; i++) {
      var t = rcs[i] && rcs[i].type;
      if (t === "family") hasKin = true;
      else if (t === "rival") hasRivalSilent = true;
      else if (t === "succession") hasSucc = true;
      else if (t !== "faction") nMourn++;
    }
    var mText = nMourn > 0 ? (nMourn + " 位生前故旧/同僚以各自方式致哀") : "到场致哀的人不多，后事办得从简";
    if (hasKin) mText += "，家属悲痛操持";
    if (hasRivalSilent) mText += "，也有政敌未曾露面";
    if (hasSucc) mText += "，空缺位置已有人开始活动";
    var obitN = (rec && rec.obitNews && rec.obitNews.length) || 0;
    d.tenSteps[7].text = mText + (obitN ? ("；公开讣告与纪念报道已发（" + obitN + " 篇）") : "；未在全局报纸公开发讣告");
    if (rec && rec.succession) {
      d.tenSteps[6].text = (d.preStatus === "active" ? ("生前职务" + (rec.succession.post || d.title) + "：") : "") +
        "按制度由" + (rec.succession.successor ? rec.succession.successor.name + (rec.succession.acting ? "代理" : "接任") : "班子临时主持/按空缺补位程序处理") +
        "；本人正式权限已全部归零，不再占任何班子席位";
    } else {
      d.tenSteps[6].text = (d.preStatus === "active" ? ("生前职务" + d.title + "已随其离世出缺，按空缺补位机制处理；") : "") + "正式权限已全部归零，班子与身边人名册中已无其 active 引用";
    }
    d.enriched = true;
  }

  Life.onRetiredBase = function (p, wasClose, prevTitle) {
    var L = LS(), G = g();
    if (!L || !G || !p) return;
    var rel = (G.rel && G.rel[p.id]) || null;
    var interesting = !!(wasClose || (rel && (U.fin(rel.known, 0) > 0 || U.fin(rel.like, 0) !== 0)) || U.fin(p.level, 0) >= 2 || pairPlayerBond(p.id));
    if (interesting) {
      var r = L.retire[p.id];
      if (!r) {
        L.retireOrder.push(p.id);
        r = L.retire[p.id] = {
          id: p.id, name: p.name, sinceYm: U.ym(), retireY: U.absY(), prevTitle: prevTitle || p.title || "", home: p.home || p.place || "原籍",
          months: 0, stage: 0, contacts: 0, lastContactYm: 0, guides: 0, lastGuideYm: -99, guidePlayerYm: -99,
          distanced: false, log: [], lastQuarterYm: -1
        };
      }
      r.status = "retire";
    }
    if (rel && U.fin(rel.known, 0) > 0) {
      logRelNoSeq(p.id, { type: "lifeChange", title: "退休离任", detail: (prevTitle ? ("卸下" + prevTitle + "职务，") : "") + "到龄退休回了" + (p.home || p.place || "原籍") + "，正式职权不再，往日私交还在。" });
    }
  };

  Life.finishDeathBase = function (p, out) {
    var L = LS(), G = g();
    if (!L || !G || !p) return;
    var d = L.deaths[p.id];
    if (!d) return;
    var id = p.id;
    var immediate = (d.group === "close" || d.group === "public");
    if (!immediate) {
      // circle / edge：死讯不立即全量播报，等月度投递或玩家主动查档
      d.deferText = d.name + "于" + d.deadY + "年离世（尚未传到玩家耳中）";
    } else {
      deliverImmediateFlags(d, d.group === "close" ? "家属与故旧捎信" : "公开讣告与组织通报", d.group === "close" ? "full" : "public");
      U.pushNotice({ kind: d.group === "close" ? "deathClose" : "deathPublic", text: d.group === "close" ?
        ("你收到" + d.name + "家里/故旧捎来的话：" + d.name + "在这个月走了，" + d.cause + "，享年 " + Math.max(0, d.deadY - (p.bio && p.bio.born ? p.bio.born : U.fin(p.age, 0))) + " 岁。你们往日的情分，到此只能留在记忆里了。") :
        (d.name + "同志逝世，组织已发布正式讣告（" + d.cause + "）。"), people: [id] });
      if (d.group === "close") {
        logRelNoSeq(id, { type: "bereavement", title: "亲近故人离世", detail: d.name + "走了，" + d.cause + "。这是家属或故旧亲口/捎信告诉你的，不是外面风闻。" });
        if (out && out.length) {
          for (var oi = 0; oi < out.length; oi++) {
            var oiIt = out[oi];
            if (oiIt && oiIt.kind === "death" && Array.isArray(oiIt.related) && oiIt.related.indexOf(id) >= 0) {
              oiIt.text = d.name + "走了，" + d.cause + "。家里人托人捎话过来，后事按家里的意思办。";
              break;
            }
          }
        }
      } else if (out && out.length) {
        logRelNoSeq(id, { type: "bereavement", title: "公开讣告", detail: d.name + "同志逝世，组织发布正式讣告：" + d.cause + "。" });
        for (var oj = 0; oj < out.length; oj++) {
          var ojIt = out[oj];
          if (ojIt && ojIt.kind === "death" && Array.isArray(ojIt.related) && ojIt.related.indexOf(id) >= 0) {
            ojIt.text = d.name + "走了，" + d.cause + "。组织已发布正式讣告，单位按规格料理后事。";
            break;
          }
        }
      }
    }
    // 家属与相关人物的后续真实影响：提携后辈失去靠山 → 目标重估与性格有因微调；活着的亲属 NPC 写下真实丧亲记忆
    applyBereavementConsequences(p, d);
  };

  function deliverImmediateFlags(d, source, level) {
    d.heard = true; d.delivered = true; d.inQueue = false;
    d.knownYm = U.ym(); d.source = source; d.detailLevel = level;
    d.causeKnown = (level === "full" || level === "public");
    d.missedFarewell = false;
  }

  function applyBereavementConsequences(p, d) {
    var G = g();
    if (!G || !G.world || d.bereaveApplied) return;
    d.bereaveApplied = true;
    var bs = typeof window.bondsOf === "function" ? (window.bondsOf(p.id) || []) : [];
    var kinDone = 0, patronDone = 0;
    for (var i = 0; i < bs.length && (kinDone < 4 || patronDone < 4); i++) {
      var b = bs[i];
      if (!b) continue;
      var oid = b.a === p.id ? b.b : b.a;
      if (!oid || oid === U.PC_ID()) continue;
      var o = npcById(oid);
      if (!o || o.alive === false) continue;
      var hasMem = false;
      if (o.mem) for (var mi = 0; mi < o.mem.length; mi++) if (o.mem[mi] && String(o.mem[mi].text || "").indexOf(p.name + "走了") >= 0) { hasMem = true; break; }
      if ((b.type === "kin" || b.type === "inlaw") && kinDone < 4 && U.fin(b.w, 0.4) >= 0.3 && !hasMem) {
        U.call("remember", [o, p.name + "走了，奔丧那几天他一直守在家里，往后好一阵提不起劲。", "bad"], null);
        o.udGriefUntilYm = U.ym() + 12;
        kinDone++;
      } else if (b.type === "patron" && b.a === p.id && patronDone < 4 && U.fin(b.w, 0.4) >= 0.35 && o.status === "active") {
        // 门生/受提携者失去在职靠山：目标有因更新（靠山离世），性格微调谨慎度
        if (U.reassessGoal) U.reassessGoal(o, "一手提携过自己的老领导" + p.name + "去世，原本能倚仗的照应没了，不得不重新打算", "patronFall");
        o.udCharShift = o.udCharShift || {};
        o.udCharShift.cautious = U.clamp(U.fin(o.udCharShift.cautious, 0) + 0.03, -0.2, 0.2);
        o.udCharShift.ambitious = U.clamp(U.fin(o.udCharShift.ambitious, 0) - 0.02, -0.2, 0.2);
        U.call("remember", [o, "提携过自己的老领导" + p.name + "走了，往后在局里只能多靠自己小心行事。", "bad"], null);
        patronDone++;
      }
    }
    // 安排疏远者多年后想起（真实旧关系边、低权重）
    var farCand = null;
    for (var j = 0; j < bs.length && !farCand; j++) {
      var b2 = bs[j];
      if (!b2) continue;
      var oid2 = b2.a === p.id ? b2.b : b2.a;
      if (!oid2 || oid2 === U.PC_ID()) continue;
      var o2 = npcById(oid2);
      if (!o2 || o2.alive === false || o2.close) continue;
      if ((b2.type === "colleague" || b2.type === "school" || b2.type === "fellow") && U.fin(b2.w, 0.5) < 0.35) farCand = o2;
    }
    if (farCand) {
      d.distantEcho = { npcId: farCand.id, name: farCand.name, dueYm: d.deathYm + 16 + Math.floor(h01("dEcho:" + p.id) * 26), done: false, text: "" };
    }
  }

  /* 年初 livingTickYear 输出过滤：未向玩家投递的死讯不进入全量风闻与 toast，遗属旁支风闻也不泄露 */
  Life.filterYearOut = function (out) {
    var L = LS();
    if (!Array.isArray(out)) return out;
    if (!L) return out.filter(function (x) { return x && x.kind !== "death" && x.kind !== "widow"; });
    return out.filter(function (x) {
      if (!x) return false;
      if (x.kind === "death") {
        var pid = x.related && x.related[0];
        var d = pid ? L.deaths[pid] : null;
        if (!d) return false;
        return !!d.delivered;
      }
      if (x.kind === "widow") {
        for (var id in L.deaths) {
          if (!Object.prototype.hasOwnProperty.call(L.deaths, id)) continue;
          var d2 = L.deaths[id];
          if (d2 && !d2.delivered && d2.deadY === U.absY() && x.text && x.text.indexOf(d2.name) >= 0) return false;
        }
      }
      return true;
    });
  };

  function deliverDeath(d, viaArchive) {
    if (!d || d.delivered) return false;
    var lag = Math.max(0, U.ym() - d.deathYm), text, rText;
    if (viaArchive) {
      d.detailLevel = "archive"; d.causeKnown = false; d.source = "人物档案"; d.missedFarewell = true;
      text = "你翻开" + d.name + "的档案，才看到卒年已经写在了那里：他早在 " + d.deadY + " 年就走了——你到今天才知道。具体是什么病、最后那段日子怎么过的，这一页上没有写给你看，送别也早已办完多年。";
      L_inc("archiveDiscovered");
      U.call("pushLog", [text, "warn"], null);
    } else if (d.group === "circle") {
      d.detailLevel = "vague"; d.causeKnown = false; d.source = "同系统旧同事"; d.missedFarewell = true;
      rText = d.vague;
      text = "你这才从同系统的老熟人嘴里听说：" + d.name + "在 " + d.deadY + " 年 " + d.deadM + " 月就走了，到今天已经隔了 " + lag + " 个月。问起怎么走的，对方说得含糊——「" + rText + "」。追悼会早就办完了，你没能去送最后一程。";
      U.call("pushRumor", ["death", text, 1, [d.id], d.source, { truth: "unverified", infoType: "rumor", channel: "同事交流", cred: 62, completeness: 50, evId: "death_" + d.id }], null);
    } else {
      // edge 自然到期：旧报纸或年鉴里看到
      d.detailLevel = "archive"; d.causeKnown = false; d.source = (h01("med:" + d.id) < 0.5 ? "旧报纸" : "地方年鉴"); d.missedFarewell = true;
      text = "在翻" + d.source + "的时候，你忽然看见" + d.name + "的名字——原来他早在 " + d.deadY + " 年就已经走了。那则简短的消息混在一堆旧闻里，只提了一句去世的年份，没有细说原因；算起来已经过去 " + lag + " 个月，他走的时候你一点也不知情。";
      U.call("pushRumor", ["death", text, 2, [d.id], d.source, { truth: "verified", infoType: "worldFact", channel: "档案与旧报", cred: 86, completeness: 38, evId: "death_" + d.id }], null);
    }
    d.heard = true; d.delivered = true; d.inQueue = false; d.knownYm = U.ym(); d.deliverText = text;
    d.tenSteps && (d.tenSteps[1].text += "（实际于距离世 " + lag + " 个月时获知）");
    L_inc("delayedDelivered");
    U.pushNotice({ kind: viaArchive ? "deathArchive" : "deathDelayed", text: text, people: [d.id] });
    logRelNoSeq(d.id, { type: "bereavement", title: "得知故人离世", detail: text });
    return true;
  }
  function L_inc(key) { var L = LS(); if (L && L.stats) L.stats[key] = U.fin(L.stats[key], 0) + 1; }

  Life.deliverDue = function () {
    var L = LS();
    if (!L) return 0;
    var now = U.ym(), n = 0, ids = L.deathOrder.slice();
    // 去重并兜底含没有进 deathOrder 的老记录
    for (var k in L.deaths) if (Object.prototype.hasOwnProperty.call(L.deaths, k) && ids.indexOf(k) < 0 && ids.length < CAP_DEATHS + 10) ids.push(k);
    for (var i = 0; i < ids.length; i++) {
      var d = L.deaths[ids[i]];
      if (!d) continue;
      if (d.inQueue && !d.delivered && now >= U.fin(d.dueYm, now + 1)) { if (deliverDeath(d, false)) n++; }
      if (d.distantEcho && !d.distantEcho.done && now >= U.fin(d.distantEcho.dueYm, now + 1)) {
        var o = npcById(d.distantEcho.npcId);
        if (o && o.alive !== false) {
          var mt = "隔了很多年才在旧通讯录里翻到" + d.name + "的名字，愣了一下才想起人早就走了——想起好多年前跟他打过交道的几面，心里空了一下。";
          U.call("remember", [o, mt, ""], null);
          d.distantEcho.text = mt;
        } else {
          d.distantEcho.text = "（那位旧相识也已不在人世，旧通讯录那一页再没人翻开）";
        }
        d.distantEcho.done = true;
      }
      if (!d.enriched) enrichSteps(d);
    }
    return n;
  };

  Life.noteInspected = function (id) {
    id = U.personId(id);
    if (!id || id === U.PC_ID()) return null;
    var L = LS(), G = g();
    if (!L || !G) return null;
    var d = L.deaths[id];
    if (d && d.heard) return d;
    var p = npcById(id), rec = null;
    try { if (HX.worldArc && HX.worldArc.record) rec = HX.worldArc.record(id); } catch (e) { }
    var isDead = (p && (p.alive === false || p.status === "dead")) || (!p && rec && rec.death) || (rec && rec.alive === false);
    if (!isDead) return null;
    if (!d) {
      var deadY = (p && p.deadYear) || (rec && rec.death && rec.death.y) || U.absY();
      var deadM = (p && p.deadMonth) || (rec && rec.death && rec.death.m) || 1;
      d = L.deaths[id] = {
        id: id, name: (p && p.name) || (rec && rec.name) || "某人", deadY: deadY, deadM: deadM,
        deathYm: Math.round(deadY * 12 + deadM - 1), kind: (p && p.deathKind) || "longIllness",
        cause: (p && p.deathCause) || (rec && rec.death && rec.death.cause) || "", vague: "档案这一页没有写明具体病因",
        preStatus: p && p._preDeathStatus || "", title: (p && p.title) || (rec && rec.title) || "干部",
        group: "legacy", delayMonths: 0, dueYm: U.ym(), inQueue: false, heard: false, delivered: false, causeKnown: false, detailLevel: "none",
        seq: ++L.seq, tenSteps: buildLegacyTenSteps(p, rec, deadY, deadM)
      };
      L.deathOrder.push(id);
    }
    // 若公开讣告确实已经发出，档案里可读到正式讣告死因
    var pubObit = !!(rec && rec.obitNews && rec.obitNews.length) || !!(d.group === "public");
    d.causeKnown = !!(d.causeKnown || pubObit || (d.group === "close"));
    deliverDeath(d, true);
    if (pubObit && d.cause) { d.causeKnown = true; d.detailLevel = "public"; }
    return d;
  };

  function buildLegacyTenSteps(p, rec, deadY, deadM) {
    var fake = {
      name: (p && p.name) || (rec && rec.name) || "逝者", deadY: deadY, deadM: deadM, group: "legacy", delayMonths: 0, dueYm: U.ym(),
      home: (p && (p.home || p.place)) || "原籍", kind: (p && p.deathKind) || "longIllness", cause: (p && p.deathCause) || (rec && rec.death && rec.death.cause) || "死因未详",
      vague: "具体病因不详", title: (p && p.title) || (rec && rec.title) || "干部", terms: (p && p.terms) || (rec && rec.posts) || [],
      lifeEv: (p && p.lifeEv) || [], retireYear: p && p.retireYear, health: p && p.health, id: (p && p.id) || (rec && rec.id)
    };
    return buildTenSteps(fake, fake, fake.preStatus || "active", { spouse: null, children: [], parentsAlive: false });
  }

  Life.viewForPlayer = function (target, opts) {
    opts = opts || {};
    var id = U.personId(target);
    if (!id) return null;
    var p = U.personObj(target) || npcById(id), rec = null;
    try { if (HX.worldArc && HX.worldArc.record) rec = HX.worldArc.record(id); } catch (e) { }
    var dead = !!((p && (p.alive === false || p.status === "dead")) || (rec && (rec.alive === false || rec.death)));
    var name = (p && p.name) || (rec && rec.name) || "此人";
    if (!dead) return { id: id, name: name, alive: true, dead: false, heard: false, known: false, detailLevel: "none", causeKnown: false, summary: name + "还健在。" };
    if (opts.inspect) Life.noteInspected(id);
    var d = LS() && LS().deaths[id];
    if (!d || !d.heard) {
      return { id: id, name: name, alive: false, dead: true, heard: false, known: false, detailLevel: "none", causeKnown: false, deadYear: null, cause: null, vagueCause: null, summary: "你还没有听到关于" + name + "近况的确切消息。" };
    }
    var causeTxt = d.causeKnown ? (d.cause || (rec && rec.death && rec.death.cause) || "") : null;
    var vague = d.vague || vagueCauseText(d);
    var sum;
    if (d.detailLevel === "full") sum = d.name + "已经走了（" + d.deadY + " 年 " + d.deadM + " 月），" + (causeTxt || "") + "。这是亲近的人告诉你的实情。";
    else if (d.detailLevel === "public") sum = "公开讣告：你得知" + d.name + "于 " + d.deadY + " 年去世，" + (causeTxt || "") + "。";
    else if (d.detailLevel === "vague") sum = "你后来才听说" + d.name + "在 " + d.deadY + " 年已经离世，但只听了个大概（" + vague + "），具体死因你并不知道。";
    else sum = "你查到" + d.name + "早在 " + d.deadY + " 年就已不在人世，档案没有向你提供可确认的具体死因。";
    return {
      id: id, name: name, alive: false, dead: true, heard: true, known: true,
      detailLevel: d.detailLevel, causeKnown: !!d.causeKnown, deadYear: d.deadY,
      deadMonth: d.causeKnown || d.detailLevel === "vague" ? d.deadM : null,
      cause: causeTxt, vagueCause: vague, missedFarewell: !!d.missedFarewell,
      discoverSource: d.source || "", lagMonths: Math.max(0, U.fin(d.knownYm, d.deathYm) - U.fin(d.deathYm, U.fin(d.knownYm, 0))),
      summary: sum
    };
  };

  // 供 worldArc 纯渲染调用：绝不修改获知状态
  Life.archiveViewOf = function (id, rec) {
    rec = rec || null;
    var L = LS(), d = (L && L.deaths[id]) || null;
    var hasPubObit = !!(rec && rec.obitNews && rec.obitNews.length) || !!(rec && rec.udForceObit);
    var heard = !!(d && d.heard) || hasPubObit;
    var causeKnown = heard && (!!(d && d.causeKnown) || hasPubObit);
    var deadY = d ? d.deadY : (rec && rec.death ? rec.death.y : U.absY());
    var deadM = d ? d.deadM : (rec && rec.death ? (rec.death.m || 1) : 1);
    var cause = (rec && rec.death && rec.death.cause) || (d && d.cause) || "";
    var age = rec && rec.death && rec.death.age !== undefined ? rec.death.age : null;
    var kv = "", note = "";
    if (heard && causeKnown) {
      kv = deadY + " 年 " + deadM + " 月 · " + cause + (age !== null ? "（享年 " + age + " 岁）" : "");
      note = deadY + " 年 " + deadM + " 月，" + cause + (age !== null ? "，享年 " + age + " 岁" : "") + "。档案永久保留。";
    } else if (heard) {
      kv = deadY + " 年逝世 · 具体逝世原因你尚未得知" + (age !== null ? "（享年 " + age + " 岁）" : "");
      note = "档案显示他于 " + deadY + " 年离世，但你获知消息较晚，确切病因与弥留细节你尚未掌握。档案永久保留。";
    }
    return {
      heard: heard, causeKnown: causeKnown,
      rowText: heard ? (" · " + deadY + "年逝世") : "",
      statusText: heard ? "已故" : (rec && rec.retire ? "已退休" : "在册（近况未核）"),
      statusCls: heard ? "dead" : (rec && rec.retire ? "retire" : "active"),
      showObitBanner: heard,
      deathKv: kv, deathNote: note
    };
  };

  /* ================= 3. 8.3 分化反响（全部基于真实边 / 家庭账 / mem，查 alive） ================= */
  Life.buildReactions = function (p, rec, G) {
    G = G || g();
    var out = [], used = {};
    if (!p) return out;
    function push(type, name, text, id) {
      if (!text || out.length >= 16) return;
      out.push({ id: id, type: type, name: name || "相关人士", text: text });
    }
    // ① 真实家庭账快照（spouse / children，绝不靠 kin.length）
    var fam = p._familyAtDeath || (LS() && LS().deaths[p.id] && LS().deaths[p.id].family) || snapshotFamily(p);
    if (fam.spouse) {
      push("family", fam.spouse.name, "配偶" + fam.spouse.name + "悲痛难抑，坚持守在灵前不肯先走，操持后事时几次红了眼眶，反复向赶来帮忙的亲友道谢。", fam.spouse.personId || undefined);
    }
    for (var ci = 0; ci < fam.children.length && ci < 3; ci++) {
      var c = fam.children[ci];
      var ct = U.fin(c.age, 20) < 18 ? ("孩子" + c.name + "还小，似懂非懂地跟在大人身边，只知道拉着家里人的手问爸爸/妈妈去哪了。") :
        ("子女" + c.name + "接到电话连夜赶回奔丧，在灵前守了整夜，忍着悲痛一一向吊唁宾客还礼。");
      push("family", c.name, ct, c.personId || undefined);
    }
    if (fam.parentsAlive && U.fin(p.age, 60) < 62) push("family", "家中长辈", "家中年迈的父母经受不住白发人送黑发人的打击，家里人轮流守着劝慰，丧事从简办理。");

    // ② 按真实关系边分化：政敌不统一吊唁，门生/老友/亲属各有真实行为
    var bs = (typeof window.bondsOf === "function" ? window.bondsOf(p.id) : []) || [];
    var cats = { rival: 0, patronSub: 0, patronUp: 0, friend: 0, kinB: 0, col: 0 };
    for (var i = 0; i < bs.length; i++) {
      if (out.length >= 14) break;
      var b = bs[i];
      if (!b) continue;
      var oid = b.a === p.id ? b.b : b.a;
      if (!oid || oid === U.PC_ID() || used[oid]) continue;
      var o = npcById(oid);
      if (!o || o.alive === false) continue; // 吊唁与反响只查活着的人
      var tag = "col", text = "";
      var oType = b.type || "colleague";
      var memNote = realMemMentioning(o, p.name);
      if (oType === "rival") {
        if (cats.rival >= 2) continue;
        cats.rival++; tag = "rival";
        var h = U.hash(p.id + "|riv|" + o.id) % 3;
        if (memNote && h === 0) text = "与" + p.name + "争执多年的政敌" + o.name + "沉默了很久，让人送去一束不署名的白菊，本人没有露面，只在办公室淡淡说了句「人死账消」。";
        else if (h === 1) text = "政敌" + o.name + "听到死讯时没说话，挥挥手让汇报工作的人先出去了；一下午他谁也没见，看不出是松了口气还是怅然若失。";
        else text = "一向跟" + p.name + "不对付的" + o.name + "没有去吊唁，只按公务惯例让办公室走了一遍慰问程序，私下跟亲信说「以后那条线上要重新看人了」。";
      } else if (oType === "patron") {
        if (b.a === p.id) {
          if (cats.patronSub >= 3) continue;
          cats.patronSub++; tag = "patron_sub";
          text = "受过" + p.name + "提携的老部下/门生" + o.name + (b.src ? "（当年" + short(b.src, 18) + "结下的渊源）" : "") + "闻讯立刻推掉手头应酬赶来，在灵前深深鞠躬，忙前忙后帮着家属操持丧事。";
        } else {
          if (cats.patronUp >= 2) continue;
          cats.patronUp++; tag = "patron_up";
          text = "带过" + p.name + "的老领导、前辈" + o.name + "得知消息后长叹一声，坚持过来送这位当年的下属最后一程，临走时叮嘱家属有难处还可以来找他。";
        }
      } else if (oType === "ally" || oType === "sworn" || oType === "fellow" || oType === "school") {
        if (cats.friend >= 3) continue;
        cats.friend++; tag = "friend";
        var relWord = oType === "school" ? "老同学" : (oType === "fellow" ? "同乡老友" : "多年老友");
        text = relWord + o.name + "第一时间打电话联系家属，帮着核对治丧安排、守夜陪灵；闲下来跟家属念叨起从前，眼眶一直红着" + (memNote ? "（他始终记得那桩往事：「" + short(memNote.text, 28) + "」）" : "") + "。";
      } else if (oType === "kin" || oType === "inlaw") {
        if (cats.kinB >= 3) continue;
        cats.kinB++; tag = "kin";
        text = (oType === "inlaw" ? "姻亲" : "亲族") + o.name + "赶过来奔丧，帮着里外张罗灵堂和宾客食宿，跟家属一起把后事办稳妥。";
      } else {
        if (cats.col >= 3) continue;
        cats.col++;
        if (o.status === "retire") text = "同样退了休的老同事" + o.name + "让人陪着来了，在遗像前站了很久，跟家属说了句「以后常来坐坐」，慢慢才离开。";
        else if (o.status === "jailed" || o.status === "convicted") text = "还在服刑的故旧" + o.name + "本人到不了，托律师和家属捎来一封短信和一副挽联，字迹很沉。";
        else text = "生前同事" + o.name + "按礼数前来吊唁，送了花圈，并慰问家属。" + (memNote ? "他跟旁人提起：" + short(memNote.text, 30) : "");
      }
      if (text) { used[oid] = 1; push(tag, o.name, text, o.id); }
    }

    // ③ 受助者主动悼念：真实 mem 里记着 p 名字且为正向/受助记忆的人（且不是已在列的）
    var npcs = (G && G.world && G.world.npcs) || [];
    var benCount = 0;
    for (var j = 0; j < npcs.length && benCount < 2; j++) {
      var n = npcs[j];
      if (!n || n.alive === false || n.id === p.id || used[n.id]) continue;
      var mm = realMemMentioning(n, p.name, true);
      if (mm) {
        used[n.id] = 1; benCount++;
        push("beneficiary", n.name, n.name + "主动登门悼念，跟家属提起当年受过" + p.name + "照拂的那件事（「" + short(mm.text, 30) + "」），说着说着声音就哑了。", n.id);
      }
    }

    // ④ 争空缺职位的利益相关者：逝者离世前确实在 active 岗位，才有位子空出来
    var preStatus = p._preDeathStatus || (p.status === "dead" ? "active" : p.status);
    if (preStatus === "active") {
      var cands = [];
      var pRank = typeof window.npcGradeRank === "function" ? U.call("npcGradeRank", [p], -1) : -1;
      for (var k = 0; k < npcs.length; k++) {
        var x = npcs[k];
        if (!x || x.alive === false || x.status !== "active" || x.id === p.id) continue;
        var pr = U.call("npcGradeRank", [x], -1);
        var nearTier = (x.tier === p.tier) || (pRank >= 0 && pr >= pRank - 1 && pr <= pRank + 1);
        if (!nearTier) continue;
        var ambW = 0.5, nomB = 0;
        try { if (U.personaModel) ambW = U.fin(U.personaModel(x).amb, 0.5); } catch (eA) { }
        var S = U.ensure();
        if (S && S.nominations && S.nominations[x.id] && U.ym() - U.fin(S.nominations[x.id].ym, 0) <= 24) nomB = 0.35;
        var isDirectPost = (x.tier === p.tier && x.title === p.title) ? 0.25 : 0;
        var score = ambW + nomB + isDirectPost + h01("succ:" + p.id + ":" + x.id) * 0.08;
        if (ambW >= 0.42 || nomB > 0 || isDirectPost) cands.push({ n: x, score: score });
      }
      cands.sort(function (a, b2) { return b2.score - a.score; });
      for (var s2 = 0; s2 < cands.length && s2 < 2; s2++) {
        var cn = cands[s2].n;
        push("succession", cn.name, p.name + "走后，" + (p.title || "那个位置") + "腾出了空缺。同层级的" + cn.name + "是最有想法补上来的那一类——表面上照常办公，私下里已经开始跑动上级和老同事，为自己争取支持。", cn.id);
      }
    }

    // ⑤ 派系表态（仍有组织意义时）
    if (rec && rec.faction && out.length < 16) push("faction", rec.faction, "所属派系（" + rec.faction + "）内部就" + p.name + "的后事作了简要通报，强调各自岗位照常运转。", undefined);
    return out;
  };

  function realMemMentioning(n, name, positiveOnly) {
    if (!n || !name || !Array.isArray(n.mem)) return null;
    for (var i = n.mem.length - 1; i >= 0; i--) {
      var m = n.mem[i];
      if (!m || !m.text || String(m.text).indexOf(name) < 0) continue;
      if (positiveOnly && (m.cls === "bad" || m.cls === "scheme")) continue;
      return m;
    }
    return null;
  }

  /* ================= 4. 事实回忆引擎（BUG-08 / 8.4，绝不编造共同经历） ================= */
  Life.recallFacts = function (target) {
    var n = U.personObj(target) || target;
    if (!n || !n.id) return { items: [], hasMaterial: false, best: null, line: "" };
    var id = n.id, G = g(), items = [], seen = {};
    function add(src, text, score, y) {
      text = stripEnd(short(text, 110));
      if (!text || text.length < 4) return;
      var key = text.slice(0, 24);
      if (seen[key]) return;
      seen[key] = 1;
      items.push({ src: src, text: text, score: score || 1, y: y || 0 });
    }

    // ① 人物自身记忆 n.mem（优先与玩家、共事、提拔、合作相关者）
    if (Array.isArray(n.mem)) {
      for (var i = n.mem.length - 1; i >= 0; i--) {
        var m = n.mem[i];
        if (!m || !m.text) continue;
        var cls = String(m.cls || ""), txt = String(m.text);
        if (cls === "deathEcho") continue;
        var sc = 4;
        if (cls === "meet") sc = 7;
        else if (cls === "bad" || cls === "scheme") sc = 5;
        if (txt.indexOf("你") >= 0 || txt.indexOf(g().pcName || "@@") >= 0) sc += 3;
        add("mem", txt, sc, m.y || m.year || 0);
      }
    }
    // ② 剧情系统为双方记下的共同记忆 G.story.mem[id]（重逢、送别、约定、坦白等）
    if (G && G.story && G.story.mem && Array.isArray(G.story.mem[id])) {
      var sm = G.story.mem[id];
      for (var j = sm.length - 1; j >= 0; j--) {
        var e = sm[j];
        if (e && e.t) add("storyMem", (e.k ? e.k + "：" : "") + e.t, 8, e.y || 0);
      }
    }
    // ③ 5 阶段真实提携事迹 deeds
    if (HX.patron && typeof HX.patron.deedsOf === "function") {
      try {
        var deeds = HX.patron.deedsOf(id) || [];
        for (var d0 = 0; d0 < deeds.length; d0++) {
          var dd = deeds[d0];
          if (dd && dd.text) add("deed", dd.text, 12, dd.y || 0);
        }
      } catch (eD) { }
    }
    // ④ 关系史账 relLog 与 首次里程碑 relFirsts（真实原因）
    var rl = U.relHistoryOf ? U.relHistoryOf(id) : [];
    for (var r0 = 0; r0 < rl.length; r0++) {
      var rr = rl[r0];
      if (!rr || !rr.detail) continue;
      add("relLog", (rr.title ? rr.title + "——" : "") + rr.detail, 6, rr.y || 0);
    }
    var rf = U.relFirstsOf ? U.relFirstsOf(id) : {};
    for (var fk in rf) {
      if (Object.prototype.hasOwnProperty.call(rf, fk) && rf[fk] && rf[fk].detail) add("relFirst", rf[fk].title + "：" + rf[fk].detail, 10, rf[fk].y || 0);
    }

    items.sort(function (a, b) { return (b.score - a.score) || (b.y - a.y); });
    var best = items.length ? items[0] : null;
    var line;
    if (best) {
      if (best.src === "mem" && best.text.indexOf("头一回和你照面") >= 0) {
        line = "他还记得你们刚认识的时候——「" + stripEnd(best.text) + "」。可再往下细想当天更具体的场景，两个人一时都想不起更细的旧事。";
      } else if (best.src === "mem") {
        line = "他倒还记得一桩旧事，跟你提起来：「" + stripEnd(best.text) + "」。说到细节处，有些年头久远的部分他也记不太清了。";
      } else if (best.src === "storyMem") {
        line = "他提起你们之间记过的一笔账：「" + stripEnd(best.text.replace(/^[^：]+：/, "")) + "」。这些事有来有往，不是空泛的客套。";
      } else if (best.src === "deed") {
        line = "说起从前他帮过你的事，他记得最清楚的是这一桩：" + stripEnd(best.text) + "他讲得不快，像是把当时的情形又过了一遍。";
      } else {
        line = "聊到当年，他从你们真实的往来记录里拈出一件来说：「" + stripEnd(best.text) + "」除此之外更细的旧事，他一时也想不起多少。";
      }
    } else {
      // 完全没有共同记忆素材时的诚实文本
      var hasEdge = false;
      try { var pb = pairPlayerBond(id); hasEdge = !!(pb || (g().rel && g().rel[id] && (g().rel[id].known > 0 || g().rel[id].metAt !== undefined))); } catch (eB) { }
      line = hasEdge ? "你们确实认识、过往也有过照面，可真要坐下来翻旧账，两个人一时都想不起具体旧事，只能笑着说「年代太久了，脑子不灵光了」。" :
        "你们谈不上有多少共同经历，聊起从前，彼此一时都想不起什么具体的旧事来。";
    }

    // 辅助事实标签（供场景文本选择真实状态，绝不把退休人写成在职）
    var lifeEvTxt = null;
    if (Array.isArray(n.lifeEv) && n.lifeEv.length) {
      for (var k2 = n.lifeEv.length - 1; k2 >= 0; k2--) {
        if (n.lifeEv[k2] && n.lifeEv[k2].t) { lifeEvTxt = short(n.lifeEv[k2].t, 56); break; }
      }
    }
    var photoFact = false;
    for (var p0 = 0; p0 < items.length; p0++) if (/照片|合影|相片/.test(items[p0].text)) { photoFact = true; break; }
    return { items: items, hasMaterial: !!best, best: best, line: line, lifeEvText: lifeEvTxt, hasPhotoFact: photoFact };
  };
  Life.recallMaterialFor = function (id) { return Life.recallFacts(id); };

  Life.reunionSceneBind = function (c) {
    var x = c && c.close && c.close[0];
    if (!x || !x.n) return null;
    var n = x.n, mat = Life.recallFacts(n);
    var rel = (g().rel && g().rel[n.id]) || {};
    if (rel.known !== undefined && U.fin(rel.known, 0) < 1) { rel.known = 1; }
    var statusBit, nowBit;
    if (n.status === "retire") {
      statusBit = "如今退了休";
      nowBit = "退休后住在" + (n.home || n.place || "原籍") + (n.retireYear ? "（" + n.retireYear + " 年退下来的）" : "");
    } else if (n.status === "transfer") {
      statusBit = "如今不在一线实职上";
      nowBit = "如今挂的是非领导职务，比从前清闲";
    } else {
      statusBit = "如今还在岗位上";
      nowBit = "眼下当着" + (n.title || "干部");
    }
    var appear = U.fin(n.age, 50) >= 58 ? "头发白了大半，背也比从前驼了些" : (U.fin(n.age, 45) >= 45 ? "两鬓添了些白，人看着沉稳了许多" : "样子没怎么大变，眼角添了点纹路");
    var quote = mat.hasMaterial ? "有些当年的事，他还替你记着呢。" : "咱们认识归认识，旧事一时还真想不起几桩具体的。";
    return {
      NPC_ID: n.id, NAME: n.name || "老同事", ROLE: x.role || n.title || "旧识", TITLE: n.title || "干部",
      PLACE: n.place || n.home || "", APPEAR: appear, STATUS_BIT: statusBit, NOW_BIT: nowBit,
      RECALL: mat.line, QUOTE: quote, HAS_MAT: mat.hasMaterial ? 1 : 0, HAS_LIFEV: mat.lifeEvText ? 1 : 0,
      LIFEV_LINE: mat.lifeEvText ? ("他后来又说到自己这些年的一件事：「" + stripEnd(mat.lifeEvText) + "」。") : "",
      MEM_T: mat.hasMaterial ? ("与" + (n.name || "老同事") + "重逢，他提起了一桩真实的旧事：" + short(stripEnd(mat.best ? mat.best.text : ""), 56)) :
        ("与" + (n.name || "老同事") + "重逢，聊了半天近况，一时想不起具体的旧事。"),
      BOOK_YM: String(U.ym())
    };
  };

  Life.reunionSceneText = function (tok) {
    tok = tok || {};
    var nm = tok.NAME || "他";
    var t1 = "到省城开会，散场时有人在大厅叫你的名字。一回头才认出是" + nm + "，" + (tok.APPEAR || "比记忆里沉稳了些") + "。\n";
    var t2 = (tok.STATUS_BIT ? ("他" + tok.STATUS_BIT + "，" + (tok.NOW_BIT || "") + "。") : "") + (tok.RECALL || "");
    var t3 = "\n“" + (tok.QUOTE || "这些年各忙各的，能见一面是一面。") + "”他笑着拍了拍你的胳膊。你也想起，眼前这个人确实跟你有过来往，不是酒桌上现攀的交情。";
    return t1 + t2 + t3;
  };

  /* 重逢场景的选项：姓名、记忆文本、留约对象全部用 bind 出来的真实值（不写死「熬夜写材料」） */
  Life.reunionSceneChoices = function (tok) {
    tok = tok || {};
    var name = tok.NAME || "老同事";
    var hasMat = !!tok.HAS_MAT;
    var memT = tok.MEM_T || ("与" + name + "重逢，聊了聊这些年各自的近况。");
    var bookYm = tok.BOOK_YM || String(U.ym());
    var npcId = tok.NPC_ID || "";
    return [
      { t: "退掉晚上的饭局，跟他找家馆子坐坐", d: "这种饭，吃一次少一次。", fx: { family: 2, trust: 2, energy: -2 },
        v9: { chron: { cat: "故人", title: "重逢", text: "与老同事" + name + "重逢并一起吃了顿饭。", tags: ["重逢", "故人"], ch: 9 },
          mem: { k: "重逢", t: memT, w: 3 }, rel: { like: 4, trust: 3 },
          schedule: { pid: "v9-reunion-later", after: 24, meta: { npcId: npcId, bookedYm: bookYm } } } },
      { t: "存下新号码，约好改天登门", d: "先把联系续上。", fx: { peers: 1 },
        v9: { chron: { cat: "故人", title: "续上联系", text: "与老同事" + name + "重逢，互留了联系方式。", tags: ["重逢"], ch: 9 },
          mem: { k: "重逢", t: "重逢时你留了新的号码。", w: 2 }, rel: { like: 2 },
          schedule: { pid: "v9-reunion-later", after: 30, meta: { npcId: npcId, bookedYm: bookYm } } } },
      { t: "站着聊几句，赶下一场会", d: "时间不归自己。", fx: { achievement: 1 },
        v9: { chron: { cat: "故人", title: "匆匆一叙", text: "与老同事" + name + "在会场匆匆一叙。", tags: ["重逢", "匆忙"], ch: 9 },
          mem: { k: "匆忙", t: hasMat ? ("那次重逢只说了几句话，他提起的那桩旧事你还记得：" + memT) : "那次重逢只说了几句话，从前的许多细节一时想不起来。", w: 1 } } }
    ];
  };

  Life.reunionLaterBind = function (c, it) {
    var id = it && it.npcId;
    var n = id ? npcById(id) : null;
    if (!n) return null;
    var dead = n.alive === false || n.status === "dead";
    var bookedYm = parseInt(it && it.bookedYm, 10);
    var nowYm = U.ym();
    var months = isFinite(bookedYm) && bookedYm > 0 ? (nowYm - bookedYm) : 24;
    if (!(months > 0)) months = 24;
    var mat = Life.recallFacts(n);
    var b = {
      NPC_ID: n.id, NAME: n.name || "老同事", TITLE: n.title || "老同事", DEAD: dead ? 1 : 0,
      HAS_MAT: mat.hasMaterial ? 1 : 0, HAS_PHOTO: mat.hasPhotoFact ? 1 : 0,
      WAIT_MONTHS: months
    };
    if (dead) {
      var deadY = n.deadYear || (typeof window.absYear === "function" ? U.call("absYear", [], U.absY()) : U.absY());
      var v = Life.viewForPlayer(n.id);
      b.OUT = "这顿当年约下的饭，终究没能吃成。";
      if (n.deathCause && v.causeKnown) {
        b.WHY = "后来再翻到关于他的讣告，上面写着：他于 " + deadY + " 年离世，" + n.deathCause + "。看到那几行铅字时，这顿饭其实早就没指望了。";
      } else if (n.deathCause) {
        b.WHY = "后来辗转看到一张旧讣告/简讯，写着他的名字和卒年（" + deadY + " 年），关于死因只见到零星说法（" + (v.vagueCause || "没人跟你细讲过具体病情") + "）。";
      } else {
        b.WHY = "后来才从别人口中辗转得知，他已经在 " + deadY + " 年走了。一张薄薄的讣告上只有短短几行，至于最后那段日子具体是什么情形，你没有能够当面问他。";
      }
      b.LINE = "你把他留在通讯录里的名字翻出来看了很久——当年约饭时说的话还在，答应来吃饭的人却已经不在了。你想起最后那次见面，心里堵得慌。";
      b.MEM_T_LATER = "";
      return b;
    }
    b.OUT = (months >= 20 && months <= 30) ? "这顿饭拖了两年才成行，从上次分别算起，中间隔了实打实的 " + months + " 个月。" :
      ("这顿饭一拖再拖，到今天隔了 " + months + " 个月才终于吃上。");
    b.WHY = mat.hasMaterial ? "地方是他挑的一家清净小馆子，离会场不远，图个说话方便。茶倒上以后，他从一桩你们真实经历过的旧事聊了起来。" :
      "地方是他挑的一家清净小馆子，不靠繁华地段，图个清静。菜上齐后，两个人先说了些各自如今的工作、身体和家里的事。";
    b.LINE = mat.line + (mat.lifeEvText ? "\n他自己人生里这几年另有一笔记得清楚的：「" + stripEnd(mat.lifeEvText) + "」。" : "");
    b.MEM_T_LATER = mat.hasMaterial ? ("与" + (n.name || "老同事") + "补上那顿迟到的饭，聊起往事，他提到「" + short(stripEnd(mat.best.text), 46) + "」。") :
      ("与" + (n.name || "老同事") + "补上了那顿迟到的饭，聊了聊这些年的近况，许多旧细节一时想不起来。");
    return b;
  };

  Life.reunionLaterChoices = function (tok) {
    tok = tok || {};
    var dead = !!tok.DEAD, hasMat = !!tok.HAS_MAT, hasPhoto = !!tok.HAS_PHOTO;
    var name = tok.NAME || "他";
    if (dead) {
      var c0t = hasPhoto ? "把他留下的那些旧照片收好，送到他家里去" : "去他家里看看，把他生前的事当面跟家属说清";
      var c0text = hasPhoto ? ("把与" + name + "有关的旧照片和物件收好，登门交到了家属手里。") : ("登门探望" + name + "的家属，把他生前的一些情况和念想当面交代清楚。");
      return [
        { t: c0t, d: "总得有人把这份情和这些念想带到。", fx: { family: 2, integrity: 2 },
          v9: { chron: { cat: "故人", title: "送还照片", text: c0text, tags: ["故人", "送别"], ch: 9 }, ledger: { type: "decision", title: "料理故人物件", text: "去" + name + "家里看望家属，料理旧物与后事念想。", tags: ["故人"] } } },
        { t: "托人送个花圈，落款写上自己的名字", d: "饭吃不成了，礼数不能缺。", fx: { reputation: 1 },
          v9: { chron: { cat: "故人", title: "迟到的花圈", text: "得知" + name + "去世后，托人送去花圈。", tags: ["故人", "送别"], ch: 9 }, regret: { text: "说好再聚的那顿饭没吃成，你只送到一个花圈。", w: 3, tag: "friend" } } }
      ];
    }
    return [
      { t: hasMat ? "顺着那桩旧事往下聊，坐到店里快打烊" : "慢慢吃，多听他讲讲这些年的近况", d: hasMat ? "有人替你记着从前，是福气。" : "旧事记不全了，人还在眼前。",
        fx: { family: 2, trust: 2 },
        v9: { chron: { cat: "故人", title: "重逢续饭", text: "与" + name + "补上了那顿约了很久的饭，边吃边聊各自的经历。", tags: ["重逢", "故人"], ch: 9 }, mem: { k: "那顿饭", t: tok.MEM_T_LATER || ("与" + name + "吃完了那顿约下的饭。"), w: 4 }, rel: { like: 4, trust: 3 } } },
      { t: "跟他说，这些年难得见一面，往后多走动", d: "缘分不断，总要有人先递一句话。", fx: { integrity: 2, trust: 1 },
        v9: { chron: { cat: "故人", title: "把话说开", text: "与" + name + "约定往后多联系、常来往。", tags: ["重逢", "坦白"], ch: 9 }, mem: { k: "约定", t: "那顿饭上你跟他说，往后有空多走动，别把联系又断了。", w: 3 }, rel: { like: 5, trust: 2 }, promise: { who: name, text: "往后每年和" + name + "见一面", years: 1, tag: "friend" } } },
      { t: "吃完饭各自回家，日子照旧", d: "都在往前赶，能聚一顿是一顿。", fx: { reputation: 1 },
        v9: { chron: { cat: "故人", title: "各自安好", text: "与" + name + "的这顿饭吃完，各自回到自己的日子。", tags: ["重逢", "散场"], ch: 9 }, mem: { k: "散场", t: "那顿饭吃完，你们在街口分了手。", w: 1 } } }
    ];
  };

  /* ================= 5. BUG-13 非机械晋升窗口与目标/性格有因重估 ================= */
  function familyPressureOf(n) {
    var G = g(), score = 0, why = "";
    var kin = (G && G.story && G.story.kin) ? G.story.kin[n.id] : null;
    if (kin && kin.spouse) {
      var sh = String(kin.spouse.health || "");
      if (/不大好|慢性病/.test(sh)) { score += 0.45; why = "爱人身体不好需要照应"; }
    }
    if (Array.isArray(n.lifeEv)) {
      for (var i = n.lifeEv.length - 1; i >= 0; i--) {
        var e = n.lifeEv[i];
        if (!e || e.k !== "family") continue;
        if (absYearOfY(e.y) >= U.absY() - 4) { score += 0.4; if (!why) why = short(e.t, 22); }
        break;
      }
    }
    return { score: U.clamp(score, 0, 1), why: why || "家里老小需要分心照看" };
  }

  function activePatronInfo(n) {
    var G = g(), active = 0, totalAlive = 0;
    if (typeof window.bondsOf !== "function") return { active: 0, alive: 0 };
    var bs = window.bondsOf(n.id) || [];
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      if (!b || b.type !== "patron" || b.b !== n.id) continue;
      var p = npcById(b.a);
      if (p && p.alive !== false) { totalAlive++; if (p.status === "active") active++; }
    }
    return { active: active, alive: totalAlive };
  }

  Life.ambitionTickUd = function (p, out, opts) {
    opts = opts || {};
    if (!p || p.alive === false || !p.amb || !Array.isArray(p.amb.rungs)) return false;
    if (p.status !== "active") return false; // 非在职不走晋升梯
    var rungs = p.amb.rungs;
    var i = U.fin(p.amb.i, 0);
    // 已达成或已被其它提拔越过的阶梯不再重复补落
    while (i < rungs.length) {
      var g0 = rungs[i];
      if (g0.tier === p.tier && g0.title === p.title) { i++; continue; }
      if (U.call("npcGradeRank", [g0], 0) <= U.call("npcGradeRank", [p], 0)) { i++; continue; }
      break;
    }
    p.amb.i = i;
    if (i >= rungs.length) return false;
    if (!opts.force && U.fin(p.amb.lastEvalY, -1) === U.fin(((window.G || {}).year), 1)) return false;
    p.amb.lastEvalY = U.fin(((window.G || {}).year), 1);

    var gGoal = U.goalsOf ? U.goalsOf(p) : null;
    var pm = null;
    try { if (U.personaModel) pm = U.personaModel(p); } catch (eM) { pm = null; }
    var amb = pm ? U.fin(pm.amb, 0.5) : U.fin((window.traitProfile ? U.call("traitProfile", [p.trait], null) : null) && U.call("traitProfile", [p.trait], {}).amb, 0.5);
    var kind = gGoal ? gGoal.kind : (p.age >= 56 ? "keep" : "promote");
    if (gGoal) p.goal = gGoal.careerGoal;

    var g = rungs[i], curY = U.fin(((window.G || {}).year), 1);
    var diffY = curY - U.fin(g.y, curY); // >0 已过年份窗口；<0 距预定年份还有几年
    // 预定年份超过 2 年以上的远期阶梯，不因偶然冲动提前兑现
    if (diffY < -2) return false;

    var reasons = [], will = (amb - 0.45) * 0.9, opp = 0, resist = 0, riskPen = 0;
    if (kind === "promote") { will += 0.26; }
    else if (kind === "keep") { will -= 0.06; reasons.push("当前目标以稳为主"); }
    else if (kind === "retreat") { will -= 0.42; reasons.push("已有退居幕后、带后辈的打算"); }
    else if (kind === "survive" || kind === "cover") { will -= 0.28; resist += 0.15; reasons.push("眼下先求稳过关口，不宜冒头"); }
    else if (kind === "strike") { will += 0.04; }

    // 机会：提名争取、在岗靠山（退休/离世靠山只剩微弱非正式情分）
    var S = U.ensure(), nom = S && S.nominations ? S.nominations[p.id] : null;
    if (nom && U.ym() - U.fin(nom.ym, 0) <= 24) { opp += Math.min(0.2, U.fin(nom.support, 0) * 0.004); reasons.push("近期为提名争取过表现"); }
    var pat = activePatronInfo(p);
    if (pat.active > 0) { opp += Math.min(0.2, pat.active * 0.08); reasons.push("有" + pat.active + "位在职靠山愿意说话"); }
    else if (pat.alive > pat.active) { opp += 0.02; resist += 0.06; reasons.push("老领导退了/不在一线，正式说话分量不如从前"); }
    else if (p.age < 55) { resist += 0.04; reasons.push("上面缺少肯替他递话的靠山"); }

    // 位子阻力：一把手坑位被占（非 displace 指定顶位时）
    var isChief = typeof window.isChiefTitle === "function" ? U.call("isChiefTitle", [g.title], false) : false;
    if (isChief && !g.displace && g.tier) {
      var tj = window.W_PLACE ? window.W_PLACE[g.tier] : "";
      var holder = (((window.G && window.G.world && window.G.world.npcs) || [])).filter(function (x) {
        return x && x.id !== p.id && x.tier === g.tier && x.title === g.title && x.alive !== false && x.status === "active" && (g.tier === "state" || (x.jur || x.place || "") === tj);
      })[0];
      if (holder) { resist += 0.3; reasons.push(holder.name + "仍坐着那个一把手位子"); }
    }

    // 健康、家庭、风险、架空与年龄阻力
    var fam = familyPressureOf(p);
    if (fam.score > 0.2 && p.age >= 30) { riskPen += fam.score * 0.3; reasons.push(fam.why + "，家里牵扯精力"); }
    var hp = U.fin(p.health, 75);
    if (hp < 40) { riskPen += 0.26; reasons.push("身体状况欠佳，扛不起更大担子"); }
    else if (hp < 58) { riskPen += 0.1; reasons.push("健康不算太好，不敢太拼"); }
    if (p.age >= 55) { riskPen += 0.16; reasons.push("年纪快到线，求稳落地的心思重了"); }
    var rk = U.fin(p.risk, 0) + U.fin(p.plotRisk, 0);
    if (rk >= 50) { riskPen += 0.22; reasons.push("身上风声与风险偏高"); }
    if (U.ym() < U.fin(p.udPowerCutUntil, 0) || p.udSidelined) { resist += 0.4; reasons.push("眼下正被边缘化/职权受限，强争无用"); }
    var fail = U.fin(gGoal && gGoal.failCount, 0) + U.fin(p.udFailStreak, 0);
    if (fail > 0) { riskPen += Math.min(0.36, fail * 0.12); reasons.push("此前受挫留下的顾虑未消"); }

    // 退居幕后后的“再起之心”：身体恢复、有新靠山且岗位出现空档，有因重拾进取
    if (kind === "retreat" && p.age <= 53 && hp >= 65 && (pat.active > 0 || g.displace) && h01("comeback:" + p.id + ":" + i) < 0.3) {
      if (U.reassessGoal) U.reassessGoal(p, "身体缓了过来，上面又有人递话给机会，他不甘心就这么退下去，重新起了争一争的念头", null, "promote");
      gGoal = U.goalsOf(p); kind = "promote"; will += 0.42; reasons.push("退居幕后一段时间后又动了再起的念头");
    }

    var timely = diffY >= 0;
    var score = will + opp - resist - riskPen;
    var pChance = timely ? U.clamp(0.52 + score, 0.04, 0.93) : U.clamp(score - 0.48, 0.0, 0.42);
    if (!timely && score < 0.42) pChance = 0;
    var roll = h01("ambRoll:" + p.id + ":" + i + ":" + curY + (opts.salt || ""));
    var doIt = pChance > 0 && roll < pChance;

    if (doIt) {
      // 真正往上才落地（与 applyAmbRung 前校验一致，绝不一步跨两级或原地踏步空涨 i）
      U.call("applyAmbRung", [p, g, out || []], null);
      p.amb.i = i + 1;
      if (!p.amb.deferMap) p.amb.deferMap = {};
      delete p.amb.deferMap[i];
      p.amb.lastDecision = { y: curY, ym: U.ym(), act: "apply", rung: g.title, score: Math.round(pChance * 100), reasons: reasons.slice(0, 4) };
      if (!p.amb.log) p.amb.log = [];
      p.amb.log.push({ y: U.absY(), act: "apply", text: "窗口成熟（意愿/机会合计占优），接任" + g.title + (reasons.length ? "；依据：" + reasons.slice(0, 2).join("、") : "") });
      if (p.amb.log.length > 12) p.amb.log.splice(0, p.amb.log.length - 12);
      if (U.reassessGoal) U.reassessGoal(p, "顺利坐上" + g.title + "的位置，证明了这一步走得通，接下来的打算也跟着变", "promoted");
      var g2 = U.goalsOf ? U.goalsOf(p, false) : null;
      if (g2) p.goal = g2.careerGoal;
      L_inc("ambitionRung");
      return true;
    }

    // 未推进：记录当年唯一一次延期原因（同年重复调用幂等不累加）
    p.amb.deferMap = p.amb.deferMap || {};
    var dm = p.amb.deferMap[i] || { years: 0, lastY: 0 };
    if (dm.lastY !== curY) { dm.years++; dm.lastY = curY; }
    p.amb.deferMap[i] = dm;
    var mainWhy = reasons.length ? reasons.slice(0, 3).join("；") : (timely ? "心气与外部时机尚未凑齐，宁可再等一等" : "离原定进阶时间还有窗口，眼下条件尚不突出");
    p.amb.lastDecision = { y: curY, ym: U.ym(), act: "defer", rung: g.title, score: Math.round(pChance * 100), deferYears: dm.years, reasons: [mainWhy] };
    if (!p.amb.log) p.amb.log = [];
    p.amb.log.push({ y: U.absY(), act: "defer", text: "到点未升/暂未动：" + g.title + "——" + mainWhy });
    if (p.amb.log.length > 12) p.amb.log.splice(0, p.amb.log.length - 12);
    L_inc("ambitionHold");

    // 连续两次未能推进 → 触发有因目标重估（failedBid 写入 history、failCount，并按性格转向求稳/退居或再试一次）
    if (dm.years >= 2 && U.ym() - U.fin(p.amb.lastReassessYm, -99) >= 18 && U.reassessGoal) {
      p.amb.lastReassessYm = U.ym();
      U.reassessGoal(p, "冲着" + g.title + "争了两次都没成（" + short(mainWhy, 28) + "），他不得不重新估量自己的仕途节奏", "failedBid");
      var g3 = U.goalsOf ? U.goalsOf(p, false) : null;
      if (g3) p.goal = g3.careerGoal;
    }
    return false;
  };

  /* ================= 6. 退休生活月度模拟（8.5：往来、指导后辈、疏离/深交） ================= */
  function livingColleagueEdges(p) {
    var out = [];
    if (typeof window.bondsOf !== "function") return out;
    var bs = window.bondsOf(p.id) || [];
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i];
      if (!b) continue;
      var t = b.type || "";
      if (t !== "colleague" && t !== "ally" && t !== "fellow" && t !== "school" && t !== "patron" && t !== "sworn") continue;
      var oid = b.a === p.id ? b.b : b.a;
      if (!oid || oid === U.PC_ID()) continue;
      var o = npcById(oid);
      if (o && o.alive !== false && o.status === "active") out.push({ o: o, b: b });
    }
    return out;
  }

  function stepRetiree(r, p, nowYm) {
    if (!p || p.alive === false || p.status !== "retire") { r.closed = true; return; }
    var monthsRet = Math.max(0, nowYm - U.fin(r.sinceYm, nowYm));
    r.months = monthsRet;
    var rel = (g().rel && g().rel[p.id]) || {};
    var like = U.fin(rel.like, 0);
    var pb = pairPlayerBond(p.id);
    var pm = null;
    try { if (U.personaModel) pm = U.personaModel(p); } catch (e) { }
    var warm = pm ? U.fin(pm.warm, 0.5) : 0.5;
    r.stage = monthsRet < 12 ? 0 : (monthsRet < 48 ? 1 : 2);

    // 每季度做一次生活轨迹推进（摊平到不同季度月，避免同月尖峰）
    var phase = U.hash(p.id + "|rq") % 3;
    if ((nowYm % 3) !== phase || r.lastQuarterYm === nowYm) return;
    r.lastQuarterYm = nowYm;

    var colls = livingColleagueEdges(p);
    // 越到后期，与原单位公事性往来越淡；私交深浅决定留多少人
    var keepChance = r.stage === 0 ? 0.72 : (r.stage === 1 ? 0.48 : 0.3);
    keepChance = U.clamp(keepChance + (warm - 0.5) * 0.25, 0.12, 0.9);

    if (h01("rContact:" + p.id + ":" + nowYm) < keepChance && (colls.length || like >= 10 || pb)) {
      var other = colls.length ? colls[Math.floor(h01("rCol:" + p.id + ":" + nowYm) * colls.length) % colls.length].o : null;
      r.contacts++;
      var txt;
      if (other) {
        txt = (r.stage === 0 ? "刚退下来那阵，" : (r.stage === 1 ? "退下来有一阵子了，" : "虽说离岗多年，")) + "他还跟仍在岗的老同事" + other.name + "保持着来往（" + (other.title || "旧岗位") + "），" +
          (r.stage === 2 ? "不谈公事，只喝茶叙旧。" : "偶尔打电话问一句单位近况，或约着吃顿便饭。");
        if (U.hash(p.id + "|rm|" + (r.contacts % 4)) % 2 === 0) U.call("remember", [p, "退休后跟老同事" + other.name + "坐了坐，聊起从前一起共事的年头，心里很踏实。", ""], null);
      } else {
        txt = "跟几个旧日相熟的人通了电话、见了面，虽然不当官了，老情分没有一下子断干净。";
      }
      r.log.push({ y: U.absY(), m: (g().month || 1), kind: "colleagueContact", text: txt });
      if (r.log.length > 12) r.log.shift();
      L_inc("retireContacts");
      if (pb || like !== 0) logRelNoSeq(p.id, { type: "lifeChange", title: "退休后的老同事往来", detail: txt });
    }

    // 指导后辈：门生/年轻后辈仍在职时，退休领导以非正式经验提点（不恢复任何正式权力）
    if (nowYm - U.fin(r.lastGuideYm, -99) >= 4 && h01("rGuide:" + p.id + ":" + nowYm) < (warm > 0.55 ? 0.36 : 0.2)) {
      var mentees = [];
      if (typeof window.bondsOf !== "function") mentees = [];
      var bs = window.bondsOf(p.id) || [];
      for (var i = 0; i < bs.length; i++) {
        var b = bs[i];
        if (b && b.type === "patron" && b.a === p.id) {
          var stu = npcById(b.b);
          if (stu && stu.alive !== false && stu.status === "active" && U.fin(stu.age, 50) < U.fin(p.age, 60)) mentees.push(stu);
        }
      }
      if (mentees.length) {
        var st = mentees[Math.floor(h01("rMG:" + p.id + ":" + nowYm) * mentees.length) % mentees.length];
        r.guides++; r.lastGuideYm = nowYm;
        st.risk = U.clamp(U.fin(st.risk, 0) - 2, 0, 100);
        U.npcTouchRel && U.npcTouchRel(p.id, st.id, { like: 2, trust: 3 }, "老领导退休后指点了他几句避坑的门道");
        U.call("remember", [st, "退休的老领导" + p.name + "专门把他叫过去聊了一下午，教他怎么看班子里的风向、哪些话不能乱说，他觉得受益匪浅。", "good"], null);
        var gt = "退了休也不摆老资格，他把自己当年踩过的坑讲给后辈" + st.name + "听——指导的是经验与分寸，不插手正式人事决定。";
        r.log.push({ y: U.absY(), m: (g().month || 1), kind: "guide", text: gt });
        if (r.log.length > 12) r.log.shift();
        L_inc("retireGuides");
      }
    }

    // 指导玩家的旧师长辈：私交够深时托人捎一句提醒（非万能，不白送正式权力）
    if ((like >= 18 || (pb && (pb.type === "patron" || pb.type === "sworn"))) && nowYm - U.fin(r.guidePlayerYm, -99) >= 12 && h01("rGP:" + p.id + ":" + nowYm) < 0.3) {
      r.guidePlayerYm = nowYm;
      U.pushNotice({ kind: "retireGuide", text: p.name + "退下来后还惦记着你，托人捎来一句过来人的话：位子越往上走，越要分清哪些是人情、哪些是规矩，别把老本搭进去。", people: [p.id] });
      logRelNoSeq(p.id, { type: "mentorGrace", title: "退休后的指点", detail: p.name + "虽已不在岗，仍念旧情，提醒你把分寸放在前头。" });
    }

    // 晚年与原组织疏离 vs 维持深私交（不清 G.rel、不抹 npcRel 私交，只记录真实生活状态）
    if (r.stage === 2) {
      var deep = like >= 25 || (pb && (pb.type === "sworn" || pb.type === "ally")) || warm > 0.62;
      if (!deep && h01("rDist:" + p.id) < 0.5) {
        r.distanced = true;
        if (!r.distNoteWritten) {
          r.distNoteWritten = true;
          r.log.push({ y: U.absY(), m: (g().month || 1), kind: "fadeOrg", text: "离开岗位年头久了，单位里的人换了一茬又一茬，除了老干部门逢年过节例行慰问，平时公事上基本不再找他——他在" + r.home + "过自己的平常日子。" });
          if (r.log.length > 12) r.log.shift();
        }
      } else if (deep && h01("rDeep:" + p.id + ":" + (Math.floor(nowYm / 12))) < 0.35) {
        r.distanced = false;
        r.log.push({ y: U.absY(), m: (g().month || 1), kind: "keepFriend", text: "跟原单位的公事早已两清，跟几个知根知底的老朋友反倒处得更久——一年到头总要见上几回。" });
        if (r.log.length > 12) r.log.shift();
      }
    }
  }

  Life.retireLifeOf = function (npcId) {
    var L = LS(), r = L && L.retire[U.personId(npcId)];
    if (!r) return null;
    return { id: r.id, name: r.name, months: r.months, stage: r.stage, contacts: r.contacts, guides: r.guides, distanced: r.distanced, log: r.log.slice() };
  };

  /* ================= 7. 7.1 关系史十类与恩情非服从约束说明 ================= */
  Life.recordRelationEvent = function (npcId, kind, title, detail, opts) {
    opts = opts || {};
    if (!npcId || U.isPcId(npcId)) return null;
    return logRelNoSeq(npcId, {
      type: REL_KINDS[kind] ? kind : "relationChange",
      title: title || REL_KINDS[kind] || "往来",
      detail: detail || "",
      delta: opts.delta || null, evId: opts.evId || null,
      firstKey: opts.firstKey || null, actor: opts.actor || "player"
    });
  };

  Life.relationHistoryFor = function (npcId) {
    npcId = U.personId(npcId);
    var S = U.ensure(), G = g();
    if (!S || !npcId) return { npcId: npcId, firsts: {}, log: [], byKind: {}, obligation: null };
    var firsts = U.relFirstsOf(npcId) || {};
    var log = U.relHistoryOf(npcId) || [];
    var byKind = {};
    for (var i = 0; i < log.length; i++) {
      var t = log[i].type || "change";
      byKind[t] = U.fin(byKind[t], 0) + 1;
      // 也归并到 7.1 标准语义桶，方便档案一页展示
      var canon = canonicalKindOf(log[i]);
      if (canon) { var ck = "canon_" + canon; byKind[ck] = U.fin(byKind[ck], 0) + 1; }
    }
    // NPC 之间与玩家的 bondLog 变动也按人汇总（带真实 why）
    var bondChanges = [];
    if (G && G.world && Array.isArray(G.world.bondLog)) {
      for (var b = G.world.bondLog.length - 1; b >= 0 && bondChanges.length < 20; b--) {
        var e = G.world.bondLog[b];
        if (!e || (e.a !== npcId && e.b !== npcId)) continue;
        var other = e.a === npcId ? e.b : e.a;
        bondChanges.push({ y: absYearOfY(e.y), otherId: other, otherName: other === U.PC_ID() ? "你" : ((npcById(other) || {}).name || "他人"), type: e.type, w0: e.w0, w1: e.w1, why: e.why || "" });
      }
    }
    var n = npcById(npcId), rel = (G && G.rel && G.rel[npcId]) || null;
    var gr = U.fin((S.graceLedger || {})[npcId], 0);
    var prob = U.fin(n && n.probity, 0.6);
    var note = "恩情与人情会影响他答应请托的意愿（人情债、信任、好感都会加分），但不能覆盖他的性格与原则：" +
      (prob >= 0.55 ? "这个人操守与原则性较强，越是越线违规的请托，他越可能婉拒。" : "这个人较看重实惠与人情，但在风险太高或触及自身利害时同样会算账。");
    return {
      npcId: npcId, name: n ? n.name : "", firsts: firsts, log: log, byKind: byKind, bondChanges: bondChanges,
      obligation: { grace: gr, favor: U.fin(rel && rel.favor, 0), probity: prob, note: note }
    };
  };

  function canonicalKindOf(e) {
    var t = e.type || "", txt = String(e.title || "") + String(e.detail || "");
    if (t === "mentorGrace") return "importantHelp";
    if (t === "importantHelp") return "importantHelp";
    if (t === "askOk") return "importantHelp";
    if (t === "askRefused") return "misunderstanding";
    if (t === "firstMeet") return "firstMeet";
    if (t === "firstCoop") return "firstCoop";
    if (t === "publicSupport" || txt.indexOf("美言") >= 0 || txt.indexOf("公开支持") >= 0) return "publicSupport";
    if (t === "clash" || txt.indexOf("争执") >= 0 || txt.indexOf("敲打") >= 0) return "clash";
    if (t === "keyChoice") return "keyChoice";
    if (t === "sharedInterest" || txt.indexOf("拉拢") >= 0 || txt.indexOf("结盟") >= 0) return "sharedInterest";
    if (t === "interestConflict" || t === "npcPlot:frame" || txt.indexOf("架空") >= 0 || txt.indexOf("打压") >= 0) return "interestConflict";
    if (t === "privateHelp" || t === "privateHelpOut") return "privateHelp";
    return null;
  }

  function ensureFirstMeetFor(id) {
    var G = g();
    if (!G || !G.rel || !G.rel[id]) return;
    var firsts = U.relFirstsOf(id);
    if (firsts && firsts.firstMeet) return;
    var rel = G.rel[id], metAt = rel.metAt;
    if (metAt === undefined || metAt === null) return;
    // metAt = G.year*12 + G.month（与 U.ym() 同口径）
    var gy = Math.floor((metAt - 1) / 12), gm = ((metAt - 1) % 12) + 1;
    var absY = U.fin(G.startYear, 2000) + gy - 1;
    var n = npcById(id);
    logRelNoSeq(id, {
      type: "firstMeet", title: "初次认识",
      detail: "在 " + absY + " 年 " + gm + " 月第一次正式照面（当时他/你所在条线记为「" + ((n && (n.title || n.place)) || G.place || "机关") + "」），关系账从那天起算。",
      firstKey: "firstMeet"
    });
  }

  function classifyInteract(key, ok) {
    if (key === "visit" || key === "gift") return ok ? "privateHelp" : "relationChange";
    if (key === "dine") return ok ? "sharedExperience" : "misunderstanding";
    if (key === "praise") return ok ? "publicSupport" : "misunderstanding";
    if (key === "sway") return ok ? "sharedInterest" : "interestConflict";
    if (key === "appoint") return ok ? "importantHelp" : "keyChoice";
    if (key === "warn" || key === "boundary") return ok ? "clash" : "misunderstanding";
    if (key === "suppress" || key === "marginalize") return ok ? "interestConflict" : "keyChoice";
    if (key === "sow" || key === "probe" || key === "investigate" || key === "gather") return ok ? "keyChoice" : "misunderstanding";
    return "keyChoice";
  }

  /* ================= 8. 有界维护与月度推进 ================= */
  function capObjectByOrder(obj, orderArr, cap, canEvict) {
    var n = 0;
    for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj, k)) n++;
    if (n <= cap) return;
    var i = 0;
    while (n > cap && i < orderArr.length) {
      var key = orderArr[i++];
      if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
      if (canEvict && !canEvict(obj[key])) continue;
      delete obj[key]; n--;
    }
  }

  function maintain(L) {
    var S = U.ensure();
    if (!L) return;
    // 死亡记录有界：优先保留仍在队列里的延迟死讯
    capObjectByOrder(L.deaths, L.deathOrder, CAP_DEATHS, function (d) { return !(d.inQueue && !d.delivered); });
    L.deathOrder = L.deathOrder.filter(function (id) { return !!L.deaths[id]; }).slice(-CAP_DEATHS * 2);
    // 退休追踪有界：先清已去世或非退休条目
    for (var rid in L.retire) {
      if (!Object.prototype.hasOwnProperty.call(L.retire, rid)) continue;
      var rr = L.retire[rid], p = npcById(rid);
      if (!rr.closed && (!p || p.alive === false || p.status !== "retire")) rr.closed = true;
    }
    capObjectByOrder(L.retire, L.retireOrder, CAP_RETIRE, function (r) { return !!r.closed; });
    capObjectByOrder(L.retire, L.retireOrder, CAP_RETIRE, function (r) { return U.ym() - U.fin(r.sinceYm, U.ym()) > 240; });
    L.retireOrder = L.retireOrder.filter(function (id) { return !!L.retire[id]; }).slice(-CAP_RETIRE * 2);

    if (S) {
      // 提名窗口只保留在职且两年内的争取记录
      if (S.nominations) {
        for (var nid in S.nominations) {
          if (!Object.prototype.hasOwnProperty.call(S.nominations, nid)) continue;
          var nm = S.nominations[nid], np = npcById(nid);
          if (!np || np.alive === false || np.status !== "active" || U.ym() - U.fin(nm && nm.ym, 0) > 24) delete S.nominations[nid];
        }
      }
      // 长期目标表对已故/消失人物清理，防 300 年无限膨胀（活人不受影响）
      if (S.goals) {
        var gk = Object.keys(S.goals);
        if (gk.length > CAP_GOALS) {
          for (var gi = 0; gi < gk.length && Object.keys(S.goals).length > CAP_GOALS; gi++) {
            var gp = npcById(gk[gi]);
            if (!gp || gp.alive === false) delete S.goals[gk[gi]];
          }
        }
      }
      // NPC 关系账超大时裁掉长期不活跃的死人对子（保留玩家相关账）
      if (S.npcRel) {
        var ak = Object.keys(S.npcRel);
        if (ak.length > 1800) {
          for (var ai = 0; ai < ak.length; ai++) {
            var ap = npcById(ak[ai]);
            if (!ap || ap.alive === false) delete S.npcRel[ak[ai]];
            if (Object.keys(S.npcRel).length <= 1500) break;
          }
        }
      }
    }
  }

  function monthTick() {
    var G = g();
    if (!G || !G.world || G.ended) return;
    var L = LS();
    if (!L) return;
    var now = U.ym();
    if (L.lastYm === now) return;
    L.lastYm = now;

    // 1) 到期死讯与疏远者追忆
    try { Life.deliverDue(); } catch (e1) { U.noteErr("life.deliverDue", e1); }

    // 2) 退休生活模拟（有界轮转扫描名册，退休新人由 onRetiredBase 即时入账）
    try {
      var npcs = G.world.npcs || [];
      // 先跑已被重点跟踪的人
      var tracked = Object.keys(L.retire);
      for (var i = 0; i < tracked.length; i++) {
        var r0 = L.retire[tracked[i]];
        if (!r0 || r0.closed) continue;
        stepRetiree(r0, npcById(r0.id), now);
      }
      // 再补扫尚未入跟踪表的退休者（每次最多 40 个未跟踪退休者入池，防开局一次性爆量）
      var added = 0, scanned = 0, startIdx = U.fin(L.retireCursor, 0) % Math.max(1, npcs.length);
      for (var k = 0; k < npcs.length && scanned < 600 && added < 25; k++) {
        var idx = (startIdx + k) % npcs.length, pn = npcs[idx];
        scanned++;
        if (!pn || pn.alive === false || pn.status !== "retire" || L.retire[pn.id]) continue;
        L.retireCursor = idx + 1;
        Life.onRetiredBase(pn, false, pn.title);
        added++;
      }
    } catch (e2) { U.noteErr("life.retireMonth", e2); }

    // 3) 关系里程碑补齐（本月有真实照面记录的）与静态 n.goal 同步
    try {
      var relMap = G.rel || {};
      var rids = Object.keys(relMap);
      var budget = 80, rc = U.fin(L._relCursor, 0);
      for (var ri = 0; ri < rids.length && budget > 0; ri++) {
        var idx2 = (rc + ri) % rids.length;
        var rid2 = rids[idx2], rel2 = relMap[rid2];
        if (!rel2 || (rel2.metAt === undefined && !rel2.known)) continue;
        ensureFirstMeetFor(rid2);
        budget--;
      }
      L._relCursor = (rc + 80) % Math.max(1, rids.length);

      // n.goal 随 U.goals 变化（不终身静态）；只同步有目标记录的在世 NPC
      if (U.ensure().goals) {
        var gmap = U.ensure().goals, gids = Object.keys(gmap);
        for (var gi2 = 0; gi2 < gids.length && gi2 < 200; gi2++) {
          var gp2 = npcById(gids[gi2]);
          if (gp2 && gp2.alive !== false && gp2.status === "active" && gmap[gids[gi2]] && gp2.goal !== gmap[gids[gi2]].careerGoal) gp2.goal = gmap[gids[gi2]].careerGoal;
        }
      }
    } catch (e3) { U.noteErr("life.relScan", e3); }

    if (now % 3 === 0) { try { maintain(L); } catch (e4) { U.noteErr("life.maintain", e4); } }
  }

  /* ================= 9. 安装全局钩子 ================= */
  function installHooks() {
    U.onMonth(function () { monthTick(); });

    // interact 结果分类入 7.1 关系史（含真实原因 pr.msg 与真实数值变动 delta）
    if (typeof window.interact === "function" && !window.interact.__lifeWrapped) {
      var origInteract = window.interact;
      var wInteract = function (id, key) {
        var G = g();
        var beforeQ = G && G.queue ? G.queue.length : 0;
        var r0 = (G && G.rel && G.rel[id]) || {}, bL = U.fin(r0.like, 0), bT = U.fin(r0.trust, 0), bF = U.fin(r0.favor, 0), bFe = U.fin(r0.fear, 0);
        var res = origInteract.apply(this, arguments);
        try {
          if (G && G.queue && G.queue.length > beforeQ) {
            var pr = null;
            for (var qi = G.queue.length - 1; qi >= beforeQ; qi--) {
              if (G.queue[qi] && G.queue[qi].personResult) { pr = G.queue[qi].personResult; break; }
            }
            if (pr) {
              ensureFirstMeetFor(id);
              var n = npcById(id), rn = (G.rel && G.rel[id]) || {};
              var kind = classifyInteract(key, !!pr.ok);
              var d = (pr.msg ? String(pr.msg) : (pr.act || "一次往来")) + "（结果：" + (pr.ok ? "成了/对方接了招" : "没成/被挡回") + "）";
              logRelNoSeq(id, {
                type: kind, title: REL_KINDS[kind] || "往来", detail: short(d, 130),
                delta: { like: U.fin(rn.like, 0) - bL, trust: U.fin(rn.trust, 0) - bT, favor: U.fin(rn.favor, 0) - bF, fear: U.fin(rn.fear, 0) - bFe }
              });
              var firsts = U.relFirstsOf(id);
              if (pr.ok && (kind === "privateHelp" || kind === "publicSupport" || kind === "importantHelp" || kind === "sharedInterest") && !firsts.firstCoop) {
                logRelNoSeq(id, { type: "firstCoop", title: "第一次合作/办成正事", detail: "你们头一回把一件具体的事办成：" + short(d, 110), firstKey: "firstCoop" });
              }
            }
          }
        } catch (e) { U.noteErr("life.interact.after", e); }
        return res;
      };
      wInteract.__lifeWrapped = true; wInteract.__udWrapped = origInteract.__udWrapped; // 保留下游可识别标记
      window.interact = wInteract;
    }

    // bondLog 真实关系权重变动 → 关系变化原因（只记玩家相关、有实质变动或明确原因者）
    if (typeof window.bondLog === "function" && !window.bondLog.__lifeWrapped) {
      var origBL = window.bondLog;
      var wBL = function (a, b, type, w0, w1, why) {
        var r = origBL.apply(this, arguments);
        try {
          var pc = U.PC_ID(), npcId = a === pc ? b : (b === pc ? a : null);
          if (npcId) {
            var dw = Math.round((U.fin(w1, 0) - U.fin(w0, 0)));
            if (why || Math.abs(dw) >= 8) {
              var L = LS(), key = npcId + "|" + U.ym() + "|" + (type || "") + "|" + dw + "|" + short(why, 20);
              if (L && !L.relKeys[key]) {
                L.relKeys[key] = 1; L.relKeyOrder.push(key);
                if (L.relKeyOrder.length > CAP_RELKEYS) { var oldK = L.relKeyOrder.shift(); delete L.relKeys[oldK]; }
                var k2 = "lifeChange";
                if (type === "rival") k2 = dw > 0 ? "interestConflict" : "clash";
                else if (type === "patron") k2 = dw >= 0 ? "importantHelp" : "lifeChange";
                else if (type === "ally" || type === "sworn") k2 = dw >= 0 ? "sharedInterest" : "interestConflict";
                else if (type === "colleague" || type === "school" || type === "fellow") k2 = dw >= 0 ? "sharedExperience" : "relationChange";
                logRelNoSeq(npcId, {
                  type: k2, title: REL_KINDS[k2] || "关系变化",
                  detail: "关系边「" + (type || "往来") + "」强度变动（" + dw + "）" + (why ? "，原因是：" + why : "，因日常处境自然消长。")
                });
              }
            }
          }
        } catch (e) { U.noteErr("life.bondLog.after", e); }
        return r;
      };
      wBL.__lifeWrapped = true; wBL.__udWrapped = origBL.__udWrapped;
      window.bondLog = wBL;
    }

    // 打开人物卡 / 世界档案详情 / 人物详情页 = 玩家主动查阅 → 惰性获知卒年（只触发一次提示）
    function wrapGlobalInspect(fnName) {
      var fn = window[fnName];
      if (typeof fn !== "function" || fn.__lifeInspect) return;
      var w = function (id) {
        try { Life.noteInspected(id); } catch (e) { U.noteErr(fnName + ":inspect", e); }
        return fn.apply(this, arguments);
      };
      w.__lifeInspect = true; w.__lifeOrig = fn;
      if (fn.__udWrapped) w.__udWrapped = true;
      window[fnName] = w;
    }
    wrapGlobalInspect("openPerson");
    if (HX.worldArc) {
      ["view", "openNpc"].forEach(function (m) {
        var fn = HX.worldArc[m];
        if (typeof fn === "function" && !fn.__lifeInspect) {
          var w = function (id) { try { Life.noteInspected(id); } catch (e) { } return fn.apply(this, arguments); };
          w.__lifeInspect = true; HX.worldArc[m] = w;
        }
      });
    }

    // 升迁包装接口（供 index.html ambitionTick 调用）
    Life.ambitionTick = Life.ambitionTickUd;

    // 自定义职务称谓（G.postName）：只对玩家当前职级生效，不改职务表本身；其余一切照旧走 roleTitle
    if (typeof window.roleTitle === "function" && !window.roleTitle.__postNameWrapped) {
      var origRT = window.roleTitle;
      var wRT = function (rank) {
        try {
          var g0 = _pg();
          if (g0 && g0.postName && g0.postName.title) {
            var rk = (rank === undefined || rank === null) ? U.fin(g0.rank, 0) : U.fin(rank, -2);
            if (U.fin(g0.postName.rank, -1) === rk) return String(g0.postName.title);
          }
        } catch (eRT) { }
        return origRT.apply(this, arguments);
      };
      wRT.__postNameWrapped = true; wRT.__udWrapped = origRT.__udWrapped;
      window.roleTitle = wRT;
    }
  }

  /* ============================================================
     内置修改器 · 玩家真实任免与调任引擎（Life.playerPostApply）
     ------------------------------------------------------------
     玩家职位由这些真实状态共同决定，这里一次全部同步，不做只改文字的假修改：
       G.rank / G.tenure / G.track / G.trackPick / G.dept / G.ministry
       G.place2（异地任职辖区链）/ G.rolePlaceOverride（单位名覆盖）
       G.postName（自定义职务称谓，经 roleTitle 包装读取）
       G.juris[tier] 的 self 行（属地榜单主官）与 G.local（地方态势）
       G.history / G.prevRank / G.prevTrack / G.postSnap
       身边人（makeClosePeople / relinkAllToWorld / rebuildPlayerBonds）、
       项目分工（projOnNewPost）、邸报任免栏（gzMyPost）、任免通知（aptDocArchive）
     属地调任按游戏自己的规矩走榜单：只在对应层级的真实榜单行之间切换主官（self），
     与 hxMoveJurisdiction 同口径；不在榜单上的地名不伪造榜单。
     ============================================================ */
  function _pg() { return window.G || null; }
  function _pcall(n, args, dflt) {
    try {
      var f = window[n];
      if (typeof f === "function") { var r = f.apply(null, args || []); return r === undefined ? dflt : r; }
    } catch (e) { U.noteErr("post." + n, e); }
    return dflt;
  }
  function _liveNames(fn, args) {
    try {
      var f = window[fn]; if (typeof f !== "function") return [];
      var l = f.apply(null, args || []) || [], out = [];
      for (var i = 0; i < l.length; i++) { var n = l[i] && (l[i].n || l[i].name); if (n && out.indexOf(n) < 0) out.push(n); }
      return out;
    } catch (e) { return []; }
  }
  function _regionKeyOf(name) {
    var mr = window.MAP_REGIONS || [];
    for (var i = 0; i < mr.length; i++) if (mr[i] && mr[i].n === name) return mr[i].k;
    return (window.WORLD && window.WORLD.home) || "P06";
  }
  function _boardRow(g, tier, name) {
    var b = g && g.juris && g.juris[tier]; if (!b || !b.list) return null;
    for (var i = 0; i < b.list.length; i++) { var r = b.list[i]; if (r && !r.isNation && r.name === name) return r; }
    return null;
  }
  function _boardNames(g, tier) {
    var b = g && g.juris && g.juris[tier]; if (!b || !b.list) return [];
    var out = [];
    for (var i = 0; i < b.list.length; i++) { var r = b.list[i]; if (r && !r.isNation && r.name && out.indexOf(r.name) < 0) out.push(r.name); }
    return out;
  }
  function _moveSelfRow(g, tier, name) {
    var b = g && g.juris && g.juris[tier]; if (!b || !b.list) return null;
    var row = _boardRow(g, tier, name); if (!row) return null;
    for (var i = 0; i < b.list.length; i++) { var e = b.list[i]; if (e && e.self) e.self = false; }
    row.self = true;
    return row;
  }

  /* 某职级在「当前任职地建制」下的默认职务称谓：县→县长/副县长，区→区长/副区长，管委会→主任/副主任 */
  Life.playerPostTitleFor = function (rank) {
    var g = _pg(); if (!g) return "";
    var ROLES = window.ROLES || []; var q = Math.round(U.fin(rank, 0));
    if (g.charter && g.charter.unified && q >= 13) return "国家主席、东澜国总议事长";
    var role = _pcall("orgTrackPost", [q], null) || ROLES[q] || {};
    var t = role.title || "";
    if (q === 3 || q === 4) {
      var tier = role.tier || (ROLES[q] && ROLES[q].tier);
      if (tier === "county") {
        var cn = (g.place2 && g.place2.county) || (window.WORLD && window.WORLD.county) || "";
        var cf = _pcall("countyFormOf", [cn], "");
        var M = { "\u53bf": { 3: "副县长", 4: "县长" }, "\u533a": { 3: "副区长", 4: "区长" }, "\u7ba1\u59d4\u4f1a": { 3: "管委会副主任", 4: "管委会主任" } };
        if (M[cf] && M[cf][q]) t = M[cf][q];
      }
    }
    return t;
  };

  Life.playerPostInfo = function () {
    var g = _pg(); if (!g) return null;
    var q = U.fin(g.rank, 0), ROLES = window.ROLES || [];
    var tier = _pcall("postTier", [], "town") || "town";
    var track = _pcall("curTrackKey", [], null), dept = _pcall("curDeptKey", [], null);
    var TM = window.TRACK_MAP || {}, DM = window.DEPT_MAP || {};
    return {
      rank: q, title: _pcall("titleOf", [q], "") || "", tier: tier,
      tierName: (window.TIER_NAME && window.TIER_NAME[tier]) || tier,
      grade: (ROLES[q] && ROLES[q].grade) || "",
      place: _pcall("placeOf", [q], "") || "",
      place2: g.place2 ? JSON.parse(JSON.stringify(g.place2)) : null,
      track: track || "", trackName: (track && TM[track]) ? TM[track].n : "",
      dept: dept || "", deptName: (dept && DM[dept]) ? DM[dept].n : "",
      pick: (g.trackPick && g.trackPick[q]) ? g.trackPick[q] : "",
      unitOverride: (g.rolePlaceOverride && g.rolePlaceOverride[q]) ? g.rolePlaceOverride[q] : "",
      titleOverride: (g.postName && U.fin(g.postName.rank, -1) === q) ? g.postName.title : "",
      tenure: U.fin(g.tenure, 0)
    };
  };

  /* 供修改器下拉用：按目标省/市/县给出可选的任职地区（榜单行优先，其次地理链） */
  Life.playerPostPlaces = function (provName, cityName, countyName) {
    var g = _pg(); if (!g) return null;
    var W = window.WORLD || {};
    var boardProv = W.province || "", homeKey = W.home || "P06";
    var pn = provName || boardProv;
    var out = { prov: [], city: [], county: [], town: [], boardProv: boardProv, boardCity: W.city || "", boardCounty: W.county || "", homeKey: homeKey };
    out.prov = _boardNames(g, "prov");
    if (pn !== boardProv) {
      var rk = _regionKeyOf(pn);
      out.city = _liveNames("liveCitiesOf", [rk]);
      var c0 = cityName && out.city.indexOf(cityName) >= 0 ? cityName : (out.city[0] || "");
      out.county = _liveNames("liveCountiesOf", [rk, c0]);
      var ct0 = countyName && out.county.indexOf(countyName) >= 0 ? countyName : (out.county[0] || "");
      out.town = _liveNames("liveTownsOf", [rk, c0, ct0]);
      return out;
    }
    out.city = _boardNames(g, "city");
    var c1 = cityName || W.city || out.city[0] || "";
    if (!c1 || c1 === W.city) out.county = _boardNames(g, "county");
    else out.county = _liveNames("liveCountiesOf", [homeKey, c1]);
    var ct1 = countyName || ((c1 === W.city) ? W.county : out.county[0]) || out.county[0] || "";
    if (c1 === W.city && ct1 === W.county) out.town = _boardNames(g, "town");
    else out.town = _liveNames("liveTownsOf", [homeKey, c1, ct1]);
    return out;
  };

  Life.playerPostApply = function (opts) {
    opts = opts || {};
    var g = _pg(); if (!g) return { ok: false, msg: "还没有开局" };
    var ROLES = window.ROLES || [], WORLD = window.WORLD || {};
    var DEPT_MAP = window.DEPT_MAP || {}, TRACK_MAP = window.TRACK_MAP || {};
    var q = Math.round(U.fin(opts.rank, U.fin(g.rank, 0)));
    if (!ROLES[q]) return { ok: false, msg: "职级不存在" };

    var oldRank = U.fin(g.rank, 0), oldTenure = U.fin(g.tenure, 0);
    var oldTitle = _pcall("titleOf", [oldRank], "") || "";
    var oldPlace = _pcall("placeOf", [oldRank], "") || "";
    var oldTier = _pcall("postTier", [oldRank], "") || "";
    var oldTrack = _pcall("curTrackKey", [], null);
    var oldDept = _pcall("curDeptKey", [], null);
    var oldPlace2 = g.place2 ? JSON.stringify(g.place2) : "";
    var oldUnit = (g.rolePlaceOverride && g.rolePlaceOverride[oldRank]) ? String(g.rolePlaceOverride[oldRank]) : "";
    var oldOverrideTitle = (g.postName && U.fin(g.postName.rank, -1) === oldRank) ? String(g.postName.title) : "";

    var wantProv = opts.prov ? String(opts.prov).trim() : "";
    var wantCity = opts.city ? String(opts.city).trim() : "";
    var wantCounty = opts.county ? String(opts.county).trim() : "";
    var wantTown = opts.town ? String(opts.town).trim() : "";
    var placeReq = !!(opts.movePlace || wantProv || wantCity || wantCounty || wantTown);
    var wantUnit = (opts.unit !== undefined && opts.unit !== null) ? String(opts.unit).trim() : null;
    var wantTitle = (opts.title !== undefined && opts.title !== null) ? String(opts.title).trim() : "";
    var wantDept = (opts.dept !== undefined && opts.dept !== null) ? String(opts.dept).trim() : "";
    var wantTrack = (opts.track !== undefined && opts.track !== null) ? String(opts.track).trim() : "";
    var wantPick = (opts.pick !== undefined && opts.pick !== null) ? String(opts.pick).trim() : "";
    var pickGiven = Object.prototype.hasOwnProperty.call(opts, "pick");
    var deptGiven = Object.prototype.hasOwnProperty.call(opts, "dept");
    var trackGiven = Object.prototype.hasOwnProperty.call(opts, "track");
    var titleGiven = Object.prototype.hasOwnProperty.call(opts, "title");
    var tenureGiven = (opts.tenure !== undefined && opts.tenure !== null && isFinite(+opts.tenure));

    /* —— 预校验：任何一条不通过都原样返回，绝不动状态 —— */
    if (wantDept && !DEPT_MAP[wantDept]) return { ok: false, msg: "没有这个部委：" + wantDept };
    if (wantTrack && !TRACK_MAP[wantTrack]) return { ok: false, msg: "没有这条路线：" + wantTrack };
    if (wantPick && !TRACK_MAP[wantPick]) return { ok: false, msg: "没有这条分管方向：" + wantPick };

    var role = _pcall("orgTrackPost", [q], null) || ROLES[q];
    var newTier = (role && role.tier) || ROLES[q].tier || "town";
    if (q === 0) {
      if (oldRank >= 1) newTier = "town";
      else { var band0 = _pcall("originBandOf", [g.origin], "town"); newTier = (band0 === "city" || band0 === "county") ? band0 : "town"; }
    }
    var j0 = g.place2 || { town: WORLD.town, county: WORLD.county, city: WORLD.city, prov: WORLD.province };
    if (placeReq) {
      if (newTier === "prov") {
        var pv0 = wantProv || j0.prov;
        if (!_boardRow(g, "prov", pv0)) return { ok: false, msg: "省级榜单里没有「" + pv0 + "」" };
      } else if (newTier === "city" || newTier === "county" || newTier === "town") {
        var tn0 = newTier === "city" ? (wantCity || j0.city) : (newTier === "county" ? (wantCounty || j0.county) : (wantTown || j0.town));
        if (!_boardRow(g, newTier, tn0)) {
          var bn = _boardNames(g, newTier);
          return { ok: false, msg: "「" + tn0 + "」不在" + ((window.TIER_NAME && window.TIER_NAME[newTier]) || newTier) + "榜单上，不能按真实辖区调任（可选：" + bn.slice(0, 8).join("、") + (bn.length > 8 ? "…" : "") + "）" };
        }
      }
    }
    var effTenure = tenureGiven ? Math.max(0, Math.round(+opts.tenure)) : ((q !== oldRank || placeReq) ? 0 : oldTenure);
    if (!placeReq && !wantDept && !wantTrack && !wantPick && !pickGiven && !titleGiven && !deptGiven && !trackGiven && wantUnit === null && !tenureGiven && q === oldRank) {
      return { ok: false, msg: "现在就是这个职级（" + oldTitle + " · " + oldPlace + "）" };
    }

    var dir = q > oldRank ? "up" : (q < oldRank ? "down" : "flat");

    /* 1) 职级与任职年限 */
    g.rank = q; g.tenure = effTenure;

    /* 2) 部委：中央部委按所选部委落账；属地/中枢清掉残留部委，免得权力口径还按旧部委算 */
    if (newTier === "nation") {
      var dk = (wantDept && DEPT_MAP[wantDept]) ? wantDept : _pcall("curDeptKey", [], null);
      if (!dk || !DEPT_MAP[dk]) {
        var pool = window.DEPTS || [];
        if (pool.length) { var rr = new (window.RNG)(U.fin(g.seed, 0) + U.fin(g.year, 1) * 331 + 17); var pk = rr.pick(pool); dk = pk ? pk.k : null; }
      }
      if (dk && DEPT_MAP[dk]) { g.dept = dk; g.ministry = JSON.parse(JSON.stringify(DEPT_MAP[dk])); }
    } else if (newTier === "state") {
      if (wantDept && DEPT_MAP[wantDept]) { g.dept = wantDept; g.ministry = JSON.parse(JSON.stringify(DEPT_MAP[wantDept])); }
    } else {
      g.dept = null; g.ministry = null;
    }

    /* 3) 分管方向与路线 */
    if (pickGiven) {
      g.trackPick = g.trackPick || {};
      if (wantPick) {
        g.trackPick[q] = wantPick;
        g.trackHistory = g.trackHistory || [];
        if (g.trackHistory.indexOf(wantPick) < 0) g.trackHistory.push(wantPick);
        g.track = wantPick;
      } else { delete g.trackPick[q]; }
    }
    if (wantTrack) g.track = wantTrack;
    else if (!(pickGiven && wantPick)) {
      var rt = role && role.track;
      if (rt && TRACK_MAP[rt]) g.track = rt;
      else g.track = _pcall("trackForRole", [q], "party");
    }

    /* 4) 调任地区：属地按榜单切换 self 主官行并级联下级地名；省级可在全国省榜内调任 */
    var movedRow = null, movedTier = null, movedName = "";
    if (placeReq) {
      var j = g.place2;
      if (!j) j = g.place2 = { town: WORLD.town, county: WORLD.county, city: WORLD.city, prov: WORLD.province };
      var boardProv = WORLD.province || "", homeKey = WORLD.home || "P06";
      if (newTier === "prov") {
        var pn = wantProv || j.prov;
        var prow = _boardRow(g, "prov", pn);
        var selfOkP = ((g.juris.prov && g.juris.prov.list) || []).some(function (x) { return x && x.self && x.name === pn; });
        if (!selfOkP && prow) { _moveSelfRow(g, "prov", pn); movedRow = prow; movedTier = "prov"; movedName = pn; }
        j.prov = pn;
        var rk = _regionKeyOf(pn);
        var cList = (pn === boardProv) ? _boardNames(g, "city") : _liveNames("liveCitiesOf", [rk]);
        var cSel = (wantCity && cList.indexOf(wantCity) >= 0) ? wantCity : ((pn === boardProv && WORLD.city && cList.indexOf(WORLD.city) >= 0) ? WORLD.city : (cList.indexOf(j.city) >= 0 ? j.city : (cList[0] || j.city)));
        j.city = cSel || j.city;
        var ctyList = (pn === boardProv && j.city === WORLD.city) ? _boardNames(g, "county") : _liveNames("liveCountiesOf", [rk, j.city]);
        var ctySel = (wantCounty && ctyList.indexOf(wantCounty) >= 0) ? wantCounty : ((pn === boardProv && j.city === WORLD.city && WORLD.county && ctyList.indexOf(WORLD.county) >= 0) ? WORLD.county : (ctyList.indexOf(j.county) >= 0 ? j.county : (ctyList[0] || j.county)));
        j.county = ctySel || j.county;
        var twList = (pn === boardProv && j.city === WORLD.city && j.county === WORLD.county) ? _boardNames(g, "town") : _liveNames("liveTownsOf", [homeKey, j.city, j.county]);
        var twSel = (wantTown && twList.indexOf(wantTown) >= 0) ? wantTown : ((pn === boardProv && j.city === WORLD.city && j.county === WORLD.county && WORLD.town && twList.indexOf(WORLD.town) >= 0) ? WORLD.town : (twList.indexOf(j.town) >= 0 ? j.town : (twList[0] || j.town)));
        j.town = twSel || j.town;
      } else if (newTier === "city" || newTier === "county" || newTier === "town") {
        var tn = newTier === "city" ? (wantCity || j.city) : (newTier === "county" ? (wantCounty || j.county) : (wantTown || j.town));
        var row = _boardRow(g, newTier, tn);
        var selfOk = ((g.juris[newTier] && g.juris[newTier].list) || []).some(function (x) { return x && x.self && x.name === tn; });
        if (!selfOk && row) { _moveSelfRow(g, newTier, tn); movedRow = row; movedTier = newTier; movedName = tn; }
        j.prov = boardProv; j[newTier] = tn;
        var rk2 = _regionKeyOf(boardProv);
        if (newTier === "city") {
          var ctyL = (tn === WORLD.city) ? _boardNames(g, "county") : _liveNames("liveCountiesOf", [rk2, tn]);
          var ctyS = (wantCounty && ctyL.indexOf(wantCounty) >= 0) ? wantCounty : (ctyL.indexOf(j.county) >= 0 ? j.county : (ctyL[0] || j.county));
          j.county = ctyS || j.county;
          var twL = (tn === WORLD.city && j.county === WORLD.county) ? _boardNames(g, "town") : _liveNames("liveTownsOf", [homeKey, tn, j.county]);
          var twS = (wantTown && twL.indexOf(wantTown) >= 0) ? wantTown : (twL.indexOf(j.town) >= 0 ? j.town : (twL[0] || j.town));
          j.town = twS || j.town;
        } else if (newTier === "county") {
          var twL2 = (j.city === WORLD.city && tn === WORLD.county) ? _boardNames(g, "town") : _liveNames("liveTownsOf", [homeKey, j.city, tn]);
          var twS2 = (wantTown && twL2.indexOf(wantTown) >= 0) ? wantTown : (twL2.indexOf(j.town) >= 0 ? j.town : (twL2[0] || j.town));
          j.town = twS2 || j.town;
        }
      }
    }

    /* 5) 单位名覆盖：一级科员落到乡镇时按镇名写死单位（rank0TownFixed 认这一格） */
    if (q === 0 && placeReq && newTier === "town" && !wantUnit) {
      g.rolePlaceOverride = g.rolePlaceOverride || {};
      g.rolePlaceOverride[0] = _pcall("townUnitName", [g.place2 ? g.place2.town : WORLD.town], "");
    } else if (wantUnit !== null) {
      g.rolePlaceOverride = g.rolePlaceOverride || {};
      if (wantUnit) g.rolePlaceOverride[q] = wantUnit;
      else delete g.rolePlaceOverride[q];
    } else if (q !== oldRank || placeReq || movedRow) {
      if (g.rolePlaceOverride) delete g.rolePlaceOverride[q];
    }

    /* 6) 职务称谓：默认按职级与任职地建制（县→县长/副县长、区→区长/副区长）；
         自定义称谓写入 G.postName，由 roleTitle 包装只对当前职级生效，不改职务表本身 */
    var roleQ = role || ROLES[q];
    var baseRaw = (g.charter && g.charter.unified && q >= 13) ? "国家主席、东澜国总议事长" : ((roleQ && roleQ.title) || ROLES[q].title || "");
    var defTitle = Life.playerPostTitleFor(q);
    if (wantTitle) {
      if (wantTitle === baseRaw) { if (g.postName) delete g.postName; }
      else if (wantTitle === defTitle) { g.postName = { rank: q, title: defTitle.slice(0, 24) }; }
      else g.postName = { rank: q, title: wantTitle.slice(0, 24) };
    } else if (!titleGiven && q === oldRank && !placeReq && g.postName && U.fin(g.postName.rank, -1) === q) {
      /* 保留原有自定义称谓（只改地区/部委时不被抹掉） */
    } else if (defTitle && defTitle !== baseRaw) {
      g.postName = { rank: q, title: defTitle.slice(0, 24) };
    } else if (g.postName && (U.fin(g.postName.rank, -1) !== q || q !== oldRank || placeReq || titleGiven)) {
      delete g.postName;
    }

    /* 7) 权力口径读 G.jur / G.place：清掉旧值，让 powerOf 实时按新辖区算 */
    g.jur = null; g.place = null;

    /* 8) 进入正国级：建权力台（与 promote 同规矩，只在刚进入时折算一次） */
    if (q >= 12 && (oldRank < 12 || !g.power)) {
      try { if (_pcall("isTopRank", [q], false) && typeof window.initTopPower === "function") window.initTopPower(oldRank); } catch (e1) { U.noteErr("post.initTopPower", e1); }
    }

    /* 9) 职务表单位缓存重算 */
    try { ROLES.forEach(function (rl) { if (rl) rl.place = _pcall("rolePlace", [rl.rank], rl.place || ""); }); } catch (e2) { U.noteErr("post.rebuildPlaces", e2); }

    /* 10) 地方态势按新辖区榜单行的现况重算（与 hxMoveJurisdiction 同口径） */
    if (movedRow && movedRow.dims && g.local) {
      try {
        var bl = _pcall("baseLocal", [], null), RD = window.RANK_DIM || [];
        if (bl) {
          for (var di = 0; di < RD.length; di++) {
            var kd = RD[di] && RD[di].k; if (!kd) continue;
            var v = (movedRow.dims[kd] !== undefined) ? movedRow.dims[kd] : bl[kd];
            if (g.local[kd] !== undefined && v !== undefined) g.local[kd] = Math.max(0, Math.min(100, Math.round(v)));
          }
          if (typeof bl.debt === "number" && g.local.debt !== undefined) g.local.debt = Math.max(0, Math.min(100, Math.round(bl.debt + (U.hash("debt|" + movedName + "|" + q) % 15))));
        }
      } catch (e10) { U.noteErr("post.local", e10); }
    }

    /* 11) 是否真有变化：没有就不记履历、不发任免通知、不重排身边人 */
    var newTitle = _pcall("titleOf", [q], "") || (ROLES[q].title || "");
    var newPlace = _pcall("placeOf", [q], "") || "";
    var newTier2 = _pcall("postTier", [q], newTier) || newTier;
    var newTrack = _pcall("curTrackKey", [], null), newDept = _pcall("curDeptKey", [], null);
    var newUnit = (g.rolePlaceOverride && g.rolePlaceOverride[q]) ? String(g.rolePlaceOverride[q]) : "";
    var newOverrideTitle = (g.postName && U.fin(g.postName.rank, -1) === q) ? String(g.postName.title) : "";
    var changed = (q !== oldRank) || (oldPlace !== newPlace) || (oldTitle !== newTitle) || (oldTrack !== newTrack) || (oldDept !== newDept)
      || (oldPlace2 !== (g.place2 ? JSON.stringify(g.place2) : "")) || (oldTenure !== g.tenure)
      || (oldUnit !== newUnit) || (oldOverrideTitle !== newOverrideTitle) || !!movedRow;
    if (!changed) return { ok: false, msg: "现在就是这个职位（" + newTitle + " · " + newPlace + "）" };

    /* 12) 履历、邸报任免栏、任免通知、日志 */
    try { (g.history = g.history || []).push({ year: g.year, age: g.age, rank: q, title: newTitle, place: newPlace, m: g.month || 1 }); } catch (e3) { }
    try { if (typeof window.gzMyPost === "function" && typeof window.postStamp === "function") window.gzMyPost(newTier2, newPlace, newTitle, window.postStamp(oldTier, oldPlace, oldTitle)); } catch (e4) { }
    try { if (typeof window.aptDocArchive === "function") window.aptDocArchive({ kind: dir === "up" ? "promote" : (dir === "down" ? "demote" : "assign"), fromRank: oldRank, toRank: q, fromPost: oldTitle, fromPlace: oldPlace, tenure: oldTenure }); } catch (e5) { }
    try { if (typeof window.pushLog === "function") window.pushLog("沙盒任免：" + oldTitle + " → " + newTitle + (newPlace ? "（" + newPlace + "）" : ""), "warn"); } catch (e6) { }

    /* 13) 身边人、项目分工、任期基线、上一职记录 */
    try {
      var rc = new (window.RNG)(U.fin(g.seed, 0) + U.fin(g.year, 1) * 17 + U.hash(q + "|" + newPlace + "|" + newTier2));
      _pcall("makeClosePeople", [rc]); _pcall("relinkAllToWorld", [rc]); _pcall("rebuildPlayerBonds", [rc]);
    } catch (e7) { U.noteErr("post.closePeople", e7); }
    try { _pcall("projOnNewPost", []); } catch (e8) { U.noteErr("post.proj", e8); }
    try { g.postSnap = _pcall("postSnapTake", [], null); } catch (e9) { g.postSnap = null; }
    g.prevRank = oldRank; g.prevTrack = oldTrack;

    var parts = [newTitle];
    if (newTier2) parts.push(((window.TIER_NAME && window.TIER_NAME[newTier2]) || newTier2) + "层");
    if (newPlace) parts.push(newPlace);
    if (newTier2 === "nation" && g.ministry && g.ministry.n && newPlace.indexOf(g.ministry.n) < 0) parts.push(g.ministry.n);
    var msg = (dir === "up" ? "已升任" : (dir === "down" ? "已改任" : "已调任")) + "「" + parts.join(" · ") + "」";
    if (movedName) msg += "，辖区主官行已切到" + movedName;
    msg += "；身边人、分管路线、履历与任免档案已同步";
    return { ok: true, msg: msg, info: Life.playerPostInfo() };
  };

  try { installHooks(); } catch (e) { U.noteErr("60_life:installHooks", e); }
})();
