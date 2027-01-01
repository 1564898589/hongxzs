/* 《红线之上》终极深度扩展 · 第七阶段：历史回溯与玩家自身人性变化（UD history）
   对应指令第九部分（获得权力以后面对过去）与第十部分（玩家自身人性变化系统）。
   原则：旧事可以回看、可以重新核查、可以走访知情人，但获得权力不等于万能——
        证据会散佚、关键人物会离世、原结论不会因为你现在官大就自动改写；
        查清也未必能平反，八类结局都是真实可能的落点。
   人性不是单一道德值：按行为类别与对象分别记账（S.conscience），过去的选择不可删除，
        但后来的做法可以改变；这些记录真实影响 NPC 对你的评价、信任、合作意愿与关键时刻的抉择。 */
(function () {
  "use strict";
  var U = window.HX && window.HX.ud;
  if (!U || !U.power || !U.plots) return;
  var P = U.power, Pl = U.plots;
  var Hist = U.history = U.history || {};
  window.HX.history = Hist;

  // ---------------- 通用小工具 ----------------
  function Hroot() {
    var S = U.ensure(); if (!S) return null;
    if (!S.history || typeof S.history !== "object") S.history = {};
    var H = S.history;
    if (!H.cases || typeof H.cases !== "object") H.cases = {};
    if (!Array.isArray(H.caseOrder)) H.caseOrder = [];
    if (!Array.isArray(H.pending)) H.pending = [];
    return H;
  }
  function pcId() { return U.PC_ID(); }
  function pcName() { return (window.G && window.G.pcName) || "你"; }
  function curM() { return (window.G && window.G.month) || 1; }
  function absY() { return U.absY(); }
  function pcPower() { return P.powerOf("pc"); }
  function roll(salt, opts) {
    if (opts && typeof opts.roll === "number") return U.clamp(opts.roll, 0, 0.9999);
    if (opts && opts.salt !== undefined) return U.rng(String(opts.salt) + "|" + salt)();
    return U.rand("hist:" + salt);
  }
  function addEnergy(dv) {
    var g = window.G; if (!g) return 0;
    g.energy = U.clamp(Math.round(U.fin(g.energy, 50) + dv), 0, 100);
    return g.energy;
  }
  function clampHeat(dv) {
    var g = window.G; if (!g) return 0;
    g.expose = g.expose || { heat: 0, reports: 0, lastMonth: 0, quiet: 0 };
    var b = U.fin(g.expose.heat, 0);
    g.expose.heat = U.clamp(Math.round(b + dv), 0, 100);
    return g.expose.heat - b;
  }
  function clampStat(key, dv) {
    var g = window.G; if (!g) return 0;
    g.stats = g.stats || {};
    var b = U.fin(g.stats[key], 50);
    g.stats[key] = U.clamp(Math.round(b + dv), 0, 100);
    return g.stats[key] - b;
  }
  function fmtYm(ym) { ym = U.fin(ym, 0); return Math.floor((ym - 1) / 12) + "年" + (((ym - 1) % 12) + 1) + "月"; }
  function targetIdOf(ev) {
    var f = (ev && ev.flags) || {};
    if (f.targetId) return f.targetId;
    if (f.patronCrisis && f.patronCrisis.mentorId) return f.patronCrisis.mentorId;
    var pc = pcId();
    var ps = (ev.people || []).filter(function (x) { return x !== pc; });
    return ps[0] || null;
  }

  // ---------------- 玩家人性/选择史：行为分类（不是单一道德值） ----------------
  var KIND_INFO = {
    protect: { n: "暗中提醒/保护", dim: "保护", w: 2 },
    seekHelp: { n: "奔走求助", dim: "担当", w: 2 },
    preserveEvidence: { n: "留底保存材料", dim: "担当", w: 1.5 },
    standUp: { n: "公开站台支持", dim: "担当", w: 2 },
    backedWrong: { n: "受牵连仍不悔", dim: "担当", w: 1 },
    silence: { n: "选择沉默自保", dim: "沉默", w: -2 },
    help: { n: "出手相助", dim: "保护", w: 2 },
    letDown: { n: "辜负托付", dim: "辜负", w: -3 },
    hurt: { n: "伤害他人", dim: "伤害", w: -3 },
    compromise: { n: "妥协退让", dim: "妥协", w: -0.5 },
    responsibility: { n: "承担责任", dim: "责任", w: 1.5 },
    acceptGrace: { n: "受人之恩", dim: "受恩", w: 0 },
    reopenOldCase: { n: "重查旧事", dim: "责任", w: 0.5 },
    dropOldCase: { n: "放下旧事", dim: "妥协", w: 0 },
    seekRehab: { n: "为旧事申请纠正", dim: "担当", w: 1 }
  };
  Hist.KIND_INFO = KIND_INFO;
  Hist.kindLabel = function (k) { return (KIND_INFO[k] && KIND_INFO[k].n) || String(k || "选择"); };

  // ---------------- 旧事目录 ----------------
  function evInvolvesPc(ev) {
    if (!ev) return false;
    var pc = pcId();
    if (ev.playerRelated) return true;
    if ((ev.people || []).indexOf(pc) >= 0) return true;
    if (ev.roles) {
      for (var k in ev.roles) {
        if (Object.prototype.hasOwnProperty.call(ev.roles, k) && Array.isArray(ev.roles[k]) && ev.roles[k].indexOf(pc) >= 0) return true;
      }
    }
    var f = ev.flags || {};
    if (f.patronCrisis && ((f.patronCrisis.playerActions && f.patronCrisis.playerActions.length) || f.patronCrisis.mentorId)) return true;
    if (f.pcInvolved) return true;
    return false;
  }
  function isReviewable(ev) {
    if (!ev) return false;
    if (!(U.isTerminal(ev.status) || (ev.flags && ev.flags.patronCrisis && ev.flags.patronCrisis.closed))) return false;
    return evInvolvesPc(ev);
  }
  function caseMeta(ev) {
    var now = U.ym();
    var atYm = U.fin(ev.at && ev.at.ym, (U.fin(ev.at && ev.at.y, 1) - 1) * 12 + U.fin(ev.at && ev.at.m, 1));
    var ageMonths = Math.max(0, now - atYm);
    var H = Hroot(), rec = H && H.cases[ev.id];
    return {
      evId: ev.id, title: ev.title, kind: ev.kind,
      y: ev.at ? ev.at.y : absY(), m: ev.at ? ev.at.m : 1, ym: atYm,
      ageMonths: ageMonths, ageYears: Math.round(ageMonths / 12 * 10) / 10,
      status: ev.status, closed: U.isTerminal(ev.status),
      conclusion: ev.result ? String(ev.result.label || ev.result.text || ev.result.code || "") : "",
      isOld: ageMonths >= 12,
      opened: !!(rec && rec.openedYm),
      reviewed: !!(rec && rec.outcome),
      outcomeCode: rec && rec.outcome ? rec.outcome.code : null,
      outcomeLabel: rec && rec.outcome ? rec.outcome.label : "",
      dropped: !!(rec && rec.dropped)
    };
  }
  Hist.listCases = function (opts) {
    opts = opts || {};
    var out = [];
    U.evList(function (ev) { return isReviewable(ev); }).forEach(function (ev) {
      var m = caseMeta(ev);
      if (opts.minAgeMonths !== undefined && m.ageMonths < opts.minAgeMonths) return;
      if (opts.onlyOld && !m.isOld) return;
      out.push(m);
    });
    out.sort(function (a, b) { return b.ym - a.ym; });
    var lim = opts.limit || 100;
    return { ok: true, total: out.length, cases: out.slice(0, lim), shown: Math.min(lim, out.length) };
  };

  // ---------------- 旧事卷宗 ----------------
  function ensureCase(evId, create) {
    var H = Hroot(); if (!H) return null;
    var rec = H.cases[evId];
    if (!rec && create) {
      rec = H.cases[evId] = {
        evId: evId, openedYm: U.ym(), openedY: absY(), openedM: curM(),
        actions: [], findings: [], outcome: null, rehab: null,
        selfInvolved: false, visited: {}, reviews: [], attempts: 0,
        peopleChecked: false, archiveRead: false, recordRead: false, dropped: false
      };
      H.caseOrder.unshift(evId);
      if (H.caseOrder.length > 120) H.caseOrder.length = 120;
    }
    if (rec) {
      if (!Array.isArray(rec.actions)) rec.actions = [];
      if (!Array.isArray(rec.findings)) rec.findings = [];
      if (!rec.visited || typeof rec.visited !== "object") rec.visited = {};
      if (!Array.isArray(rec.reviews)) rec.reviews = [];
    }
    return rec;
  }
  function hasFinding(rec, code) {
    return !!(rec && rec.findings && rec.findings.some(function (f) { return f && f.code === code; }));
  }
  function addFinding(rec, f) {
    if (!rec || !f) return null;
    var code = String(f.code || "note");
    var exists = rec.findings.some(function (x) { return x && x.code === code && x.text === f.text; });
    if (exists) return null;
    var item = { code: code, label: String(f.label || code), text: String(f.text || ""), y: absY(), m: curM(), src: String(f.src || "") };
    rec.findings.unshift(item);
    if (rec.findings.length > 40) rec.findings.length = 40;
    return item;
  }

  function linkedDocs(ev) {
    var S = U.ensure(); if (!S || !S.evidence || !ev) return [];
    var ids = {};
    (ev.evidenceIds || []).forEach(function (id) { if (id) ids[id] = 1; });
    (ev.evidence || []).forEach(function (x) { if (x && x.id) ids[x.id] = 1; });
    var out = [];
    Object.keys(S.evidence).forEach(function (id) {
      var d = S.evidence[id]; if (!d) return;
      if (ids[id] || (d.originEv && d.originEv === ev.id)) out.push(d);
    });
    if (U.intel && U.intel.ensureDocFields) out.forEach(function (d) { try { U.intel.ensureDocFields(d); } catch (e) { } });
    return out;
  }
  function verLabel(doc) {
    if (!doc) return "尚未核验";
    if (doc.verified === "verified") return doc.disputed ? "部分核实，仍有争议" : "经核实属实";
    if (doc.verified === "partial") return "部分情节得到印证，另有部分说法存疑";
    if (doc.verified === "disproved") return "经核查不能成立（查无实据）";
    return "尚未核验";
  }
  function evidenceView(doc) {
    var chk = Pl.canAccessEvidence("pc", doc);
    var known = !!(doc.knownToPc || doc.playerSeen || doc.preservingCopy);
    var v = {
      id: doc.id, label: doc.label, custodyOrg: doc.custodyOrg,
      lost: !!doc.lost, preservingCopy: !!doc.preservingCopy,
      copiedAt: doc.copiedYmLabel || null,
      tamperedKnown: doc.tamperDetected ? true : null,
      verified: doc.verified || false, verifiedLabel: verLabel(doc),
      cred: doc.cred, accessOk: !!chk.ok, accessWhy: chk.ok ? "" : String(chk.why || ""),
      canRead: !!chk.ok && !doc.lost,
      knownToPc: known,
      formedAt: doc.at ? (doc.at.y + "年" + doc.at.m + "月") : "年代不详",
      history: (doc.history || []).slice(-4).map(function (h) { return { y: h.y, m: h.m, text: h.text }; })
    };
    if (chk.ok && !doc.lost) v.text = String(doc.text || doc.raw || "");
    return v;
  }
  function roleLabelsOf(ev, pid) {
    var labels = [];
    if (!ev.roles) return labels;
    U.ROLES10.forEach(function (r) { if (Array.isArray(ev.roles[r.k]) && ev.roles[r.k].indexOf(pid) >= 0) labels.push(r.n); });
    return labels;
  }
  function peopleStatusOf(ev, reveal) {
    var pc = pcId();
    return (ev.people || []).filter(function (pid) { return pid !== pc; }).map(function (pid) {
      var n = U.personObj(pid);
      var alive = !!(n && n.alive !== false);
      var st = n ? (n.status || (alive ? "active" : "dead")) : "unknown";
      var life = null;
      try { if (window.HX && window.HX.life && window.HX.life.viewForPlayer) life = window.HX.life.viewForPlayer(pid); } catch (e) { life = null; }
      var deadKnown = !!(life && life.dead && life.heard);
      var statusCode, statusText, knownStatus = true;
      if (!n) { statusCode = "unknown"; statusText = "查无此人（早年档案残缺）"; knownStatus = false; }
      else if (!alive || st === "dead") {
        if (reveal || deadKnown) {
          statusCode = "dead";
          statusText = deadKnown && life && life.cause ? ("已去世（" + (life.deadYear ? life.deadYear + "年，" : "") + life.cause + "）") : "已去世";
        } else {
          statusCode = "unheard"; statusText = "近况不明（多年未通确切消息）"; knownStatus = false;
        }
      } else if (st === "retire") { statusCode = "retire"; statusText = "已退休" + (n.retireYear ? ("（" + n.retireYear + "年退下来）") : ""); }
      else if (st === "removed") { statusCode = "removed"; statusText = "已被免职/撤职"; }
      else if (st === "transfer") { statusCode = "transfer"; statusText = "已调离原岗位"; }
      else if (st === "active") { statusCode = "active"; statusText = "仍在职（" + (n.title || "干部") + "）"; }
      else { statusCode = st; statusText = st; }
      var rel = U.call("getRel", [pid], null) || {};
      var bond = U.call("bondBetween", [pc, pid], null);
      return {
        id: pid, name: n ? n.name : String(pid), alive: alive, status: st,
        statusCode: statusCode, statusText: statusText, knownStatus: knownStatus,
        title: n ? (n.title || "") : "", tier: n ? (n.tier || "") : "", age: n ? n.age : null,
        retireYear: n ? (n.retireYear || null) : null,
        roles: roleLabelsOf(ev, pid), motive: (ev.motives && ev.motives[pid]) || "",
        relation: { like: U.fin(rel.like, 0), trust: U.fin(rel.trust, 0), bondType: bond ? bond.type : null, bondW: bond ? U.fin(bond.w, 0) : 0 },
        reachable: !!(alive && (st === "active" || st === "retire" || st === "transfer"))
      };
    });
  }

  // ---------------- 八类结局定义 ----------------
  var OUTCOME_META = {
    partialClarify: { label: "事实部分澄清", rehabEligible: true, strength: 1 },
    newEvidence: { label: "发现新证据", rehabEligible: true, strength: 1.2 },
    wronglyAccused: { label: "发现当年有人被错误指责", rehabEligible: true, strength: 2 },
    realProblem: { label: "发现当年确实存在真实问题", rehabEligible: false, strength: 1 },
    procedureAbuse: { label: "发现有人利用程序谋取利益", rehabEligible: true, strength: 1.5 },
    insufficient: { label: "证据不足，无法继续", rehabEligible: false, strength: 0 },
    keyPersonGone: { label: "关键人物已离世，部分事实无法确认", rehabEligible: false, strength: 0.5 },
    unrecoverable: { label: "旧案无法完整还原", rehabEligible: false, strength: 0 }
  };
  Hist.OUTCOME_CODES = Object.keys(OUTCOME_META);
  function outcomeText(ev, code, ctx) {
    ctx = ctx || {};
    var tgt = U.personObj(targetIdOf(ev));
    var tn = tgt ? tgt.name : "当事人";
    var title = ev.title || "这件事";
    var tail = "查清楚一部分，不等于全部；旧事留下的印子，也不是一句结论就能抹平的。";
    switch (code) {
      case "partialClarify":
        return "旧事「" + title + "」的来龙去脉弄清楚了几个关键关节：当年的一些说法确有出入，" + tn + "背的有些指责并不完全站得住脚；但还有些环节因为年头太久、当事人各执一词，只能存疑。" + tail;
      case "newEvidence":
        return "重新翻检之后，找到了一份当年没有进卷的新材料（" + (ctx.newEvLabel || "后来才浮出水面的旁证") + "）。它让旧事多了一个可以对照的说法，但一份新证据还不足以推翻当年的全部结论。" + tail;
      case "wronglyAccused":
        return "核下来，当年扣在" + tn + "头上的那些问题，最要紧的一条查无实据——" + tn + "是被错怪的一方。可错怪已经发生了那么多年，当年的处理决定、旁人的眼光、耽误的前程，都不是查清之后就能自动还回去的。" + tail;
      case "realProblem":
        return "旧事重新查下来，当年反映的问题并非空穴来风：" + tn + "确实存在实打实的毛病，有些决定经不起对照。" + tail;
      case "procedureAbuse":
        return "复查发现，问题不只在事情本身，更在当年的程序被人拿去做文章：有人借着汇报、取证、定性的流程夹带私货，把程序当成了谋取位子或利益的工具。" + tail;
      case "insufficient":
        return "材料还是那些材料，人也问过几个，可凑不出一条能站得住的完整证据链。旧事「" + title + "」只能停在这里——证据不足，无法继续。" + tail;
      case "keyPersonGone":
        return "当年最要紧的几个人里，有的已经退下来搬走、断了音信，有的已经不在人世。很多只有他们才说得清的事，随着人走，永远没法再对证了。" + tail;
      case "unrecoverable":
        return "当年定案依据的材料在历次撤并、移交、清库中散佚灭失，连目录卡片都残缺不全；当年经手的人也散落四方。旧案「" + title + "」已经无法完整还原，只剩几页残档。" + tail;
      default:
        return "旧事「" + title + "」有了一个不算圆满的交代。";
    }
  }

  function evalOutcome(ev, rec, opts) {
    opts = opts || {};
    var docs = linkedDocs(ev);
    var aliveDocs = docs.filter(function (d) { return !d.lost; });
    var preserved = docs.filter(function (d) { return d.preservingCopy && !d.lost; });
    var lostAll = docs.length > 0 && aliveDocs.length === 0;
    var tamperFound = docs.some(function (d) { return !!d.tamperDetected; }) || hasFinding(rec, "tamperFound");
    var verifiedTrue = docs.some(function (d) { return d.verified === "verified"; });
    var disproved = docs.some(function (d) { return d.verified === "disproved"; });
    var partial = docs.some(function (d) { return d.verified === "partial"; });
    var verified = docs.filter(function (d) { return d.verified === "verified" || d.verified === "disproved"; });
    var mt = (ev.flags && ev.flags.materialType) || (docs[0] && docs[0].materialType) || "selective";

    var pc = pcId();
    var keyIds = [];
    ["proposer", "evidenceProvider", "executor"].forEach(function (rk) {
      ((ev.roles && ev.roles[rk]) || []).forEach(function (id) { if (id !== pc && keyIds.indexOf(id) < 0) keyIds.push(id); });
    });
    if (ev.flags && ev.flags.targetId && keyIds.indexOf(ev.flags.targetId) < 0) keyIds.push(ev.flags.targetId);
    if (ev.flags && ev.flags.patronCrisis && ev.flags.patronCrisis.mentorId && keyIds.indexOf(ev.flags.patronCrisis.mentorId) < 0) keyIds.push(ev.flags.patronCrisis.mentorId);
    var keyPeople = keyIds.map(function (id) { return U.personObj(id); }).filter(Boolean);
    var keyDead = keyPeople.some(function (n) { return n.alive === false || n.status === "dead"; });

    var hasInsider = hasFinding(rec, "insiderAccount");
    var hasSupporter = hasFinding(rec, "supporterContacted") || hasFinding(rec, "newEvidence") || !!rec.supportDocId;
    var hasArchive = hasFinding(rec, "archiveRead") || hasFinding(rec, "decisionRecord") || hasFinding(rec, "peopleChecked");
    var hasDecision = hasFinding(rec, "decisionRecord") || !!rec.recordRead;
    var hasSelf = !!(rec.selfInvolved || rec.recordRead);

    if (opts.bump) rec.attempts = U.fin(rec.attempts, 0) + 1;
    var r = roll("out:" + ev.id + ":" + U.fin(rec.attempts, 0), opts);

    var code;
    if (docs.length === 0) {
      if (hasInsider && hasSupporter) code = (mt === "fabricated" || mt === "taintedSource") ? "wronglyAccused" : (mt === "realMalicious" ? "realProblem" : "partialClarify");
      else if (hasInsider || hasSupporter) code = keyDead ? "keyPersonGone" : "newEvidence";
      else if (hasArchive || hasDecision) code = "partialClarify";
      else code = "insufficient";
    } else if (lostAll && !hasSupporter && !hasInsider) {
      code = keyDead ? "keyPersonGone" : "unrecoverable";
    } else if (keyDead && !verifiedTrue && !disproved && preserved.length === 0 && !hasInsider && !hasSupporter) {
      code = "keyPersonGone";
    } else if (tamperFound) {
      if (mt === "fabricated" || mt === "taintedSource") code = "wronglyAccused";
      else if (mt === "unfairProcedure" || mt === "mistakePoliticized") code = "procedureAbuse";
      else code = "newEvidence";
    } else if (verifiedTrue || disproved) {
      if (mt === "fabricated" || mt === "taintedSource") {
        code = (disproved || r < 0.75) ? "wronglyAccused" : "newEvidence";
      } else if (mt === "realMalicious") {
        code = verifiedTrue ? "realProblem" : (r < 0.6 ? "realProblem" : "partialClarify");
      } else if (mt === "unfairProcedure") {
        code = (hasDecision || r < 0.6) ? "procedureAbuse" : "realProblem";
      } else if (mt === "mistakePoliticized") {
        code = "procedureAbuse";
      } else {
        code = verifiedTrue ? (r < 0.45 ? "realProblem" : "partialClarify") : "partialClarify";
      }
    } else if (partial) {
      if (mt === "fabricated" || mt === "taintedSource") code = (hasInsider || hasSupporter || hasDecision) ? "wronglyAccused" : "insufficient";
      else if (mt === "realMalicious" || mt === "unfairProcedure") code = hasDecision ? "procedureAbuse" : "realProblem";
      else code = "partialClarify";
    } else {
      if (keyDead && !hasInsider && !hasSupporter) code = "keyPersonGone";
      else if (hasInsider && hasSupporter) code = (mt === "fabricated" || mt === "taintedSource") ? "wronglyAccused" : (mt === "realMalicious" ? "realProblem" : "partialClarify");
      else if (hasInsider || hasSupporter) code = "newEvidence";
      else if (hasArchive || hasDecision) code = "partialClarify";
      else code = "insufficient";
    }

    var meta = OUTCOME_META[code] || OUTCOME_META.partialClarify;
    var newEvLabel = "";
    if (hasFinding(rec, "newEvidence")) newEvLabel = "当年知情人交出的旁证材料";
    else if (tamperFound) newEvLabel = "技术勘验发现的涂改拼接痕迹";
    else if (hasInsider) newEvLabel = "知情人多年后说出的内情";
    var ctx = {
      newEvLabel: newEvLabel, docs: docs.length, aliveDocs: aliveDocs.length, preserved: preserved.length,
      verified: verified.length, keyDead: keyDead, tamperFound: tamperFound,
      evidenceStrength: Math.min(100, verified.length * 30 + preserved.length * 12 + (hasInsider ? 18 : 0) + (hasSupporter ? 12 : 0) + (hasDecision ? 8 : 0) - (lostAll ? 20 : 0)),
      materialType: mt, selfInvolved: hasSelf
    };
    return {
      code: code, label: meta.label, text: outcomeText(ev, code, ctx),
      y: absY(), m: curM(), ym: U.ym(),
      rehabEligible: !!meta.rehabEligible, strength: meta.strength,
      evidenceStrength: ctx.evidenceStrength, keyDead: keyDead,
      tamperFound: tamperFound, selfInvolved: hasSelf, docs: docs.length, lostAll: lostAll
    };
  }
  Hist.evaluateOutcome = function (evId, opts) {
    var ev = U.evGet(evId);
    if (!ev) return { ok: false, why: "卷宗里找不到这件事" };
    var rec = ensureCase(evId, true);
    var oc = evalOutcome(ev, rec, opts || {});
    oc.ok = true; oc.evId = evId;
    return oc;
  };

  // ---------------- 九类可采取行动 ----------------
  var ACTS = [
    { id: "readArchive", label: "调阅当年工作档案", desc: "调出当年留存的卷宗目录、会议记录与公开结论，看看官方记录里这件事是怎么定性、怎么收尾的。", perm: "info", minScore: 25, cost: { energy: 4 }, risk: 4, once: false },
    { id: "checkPeople", label: "了解当年参与者的现状", desc: "通过组织名册与旧同事逐一核清：当年卷进这件事的人，如今是升是降、是退是故。", perm: null, minScore: 0, cost: { energy: 3 }, risk: 2, once: true },
    { id: "visitInsider", label: "走访仍在世的知情人", desc: "找一位还在世的知情人登门聊聊。有人肯说真话，有人只会打哈哈，还有人已经不在了。", perm: null, minScore: 0, cost: { energy: 6 }, risk: 6, once: false },
    { id: "contactSupporter", label: "联系当年的支持者", desc: "找当年站在当事人或你这一边的旧交，看看他们手里还留着什么、还愿不愿意为旧事出头。", perm: null, minScore: 0, cost: { energy: 5 }, risk: 4, once: false },
    { id: "recheckEvidence", label: "重新核查历史材料", desc: "凭自己的职权或请有核验权限的部门，把当年定案所依据的材料重新调档比对、做技术勘验。", perm: ["info", "investigate"], minScore: 30, cost: { energy: 6 }, risk: 8, once: false },
    { id: "reviewDecisionRecord", label: "调取当年的决定记录", desc: "翻出当年的会议纪要、签批件与经办记录，看看这件事到底是谁拍的板、谁签的字——包括你自己。", perm: "info", minScore: 30, cost: { energy: 5 }, risk: 6, once: true },
    { id: "applyReinvestigate", label: "申请调查历史问题", desc: "以正式名义提请有管辖权的机关重新复查旧事。受理后需要时间，结论不会因为你现在官大就顺着你的意思来。", perm: ["propose", "investigate", "decide"], minScore: 30, cost: { energy: 12 }, risk: 12, once: false },
    { id: "seekRehab", label: "为旧事申请纠正", desc: "在查清部分事实后，为当年被错怪的人申请恢复名誉或纠正原结论。组织会不会点头，看证据、看程序，也看你现在坐的位置。", perm: ["decide", "personnel"], minScore: 45, cost: { energy: 10 }, risk: 15, once: true },
    { id: "closeCase", label: "把旧事放下", desc: "不再往下追了。有些事查不清，有些人等不到，日子还得往前过。", perm: null, minScore: 0, cost: { energy: 0 }, risk: 0, once: true }
  ];
  var ACT_MAP = {};
  ACTS.forEach(function (a) { ACT_MAP[a.id] = a; });
  Hist.ACTS = ACTS;

  function permCheck(act) {
    if (!act || !act.perm) return { ok: true, reason: "私人走访与了解，不需要正式职权", checks: [] };
    var chk = P.checkAction({ actor: "pc", kind: "hist:" + act.id, perm: act.perm, minScore: act.minScore, cost: act.cost || { energy: 0 }, risk: act.risk !== undefined ? act.risk : 10 });
    return chk;
  }
  function specialBlock(ev, rec, act) {
    if (act.id === "checkPeople" && rec.peopleChecked) return "当年参与者的现状你已经逐个核过了";
    if (act.id === "reviewDecisionRecord" && rec.recordRead) return "当年的决定记录你已经调阅过了";
    if (act.id === "seekRehab") {
      if (!rec.outcome) return "还没有查证结论，谈不上申请纠正";
      if (!(OUTCOME_META[rec.outcome.code] && OUTCOME_META[rec.outcome.code].rehabEligible)) return "以目前的结论（" + rec.outcome.label + "），组织上不会受理纠正申请";
      if (rec.rehab) return "纠正申请已经提过了（" + rec.rehab.label + "）";
    }
    if (act.id === "closeCase" && rec.dropped) return "这桩旧事你已经放下了";
    if (act.id === "applyReinvestigate") {
      var H = Hroot();
      if (H && H.pending && H.pending.some(function (p) { return p && p.evId === ev.id; })) return "上次申请复查的结论还没下来，等一等再说";
    }
    return null;
  }
  function actionsFor(ev, rec) {
    return ACTS.map(function (a) {
      var chk = permCheck(a);
      var block = chk.ok ? specialBlock(ev, rec, a) : null;
      var used = rec.actions.some(function (x) { return x.id === a.id && x.ok; });
      var pending = a.id === "applyReinvestigate" && Hroot() && Hroot().pending.some(function (p) { return p && p.evId === ev.id; });
      var ok = !!chk.ok && !block && !(a.once && used) && !pending;
      var why = !chk.ok ? (chk.reason || "条件不足") : (block || (a.once && used ? "这一步已经做过了" : (pending ? "复查申请正在办理中" : "")));
      return {
        id: a.id, label: a.label, desc: a.desc, perm: a.perm, minScore: a.minScore,
        cost: Object.assign({}, a.cost), risk: a.risk, once: !!a.once,
        available: ok, used: !!used, why: ok ? "" : why,
        missingPerm: chk.missingPerm || [], needUpper: !!chk.needUpper, riskEst: chk.risk !== undefined ? chk.risk : a.risk
      };
    });
  }

  function buildDossier(ev, rec) {
    var meta = caseMeta(ev);
    var pw = pcPower();
    var reveal = !!(rec.peopleChecked || (pw && pw.formal && pw.formal.info >= 55));
    var docs = linkedDocs(ev);
    var people = peopleStatusOf(ev, reveal);
    var pcRoles = roleLabelsOf(ev, pcId());
    var pcActs = [];
    var pcC = ev.flags && ev.flags.patronCrisis;
    if (pcC && Array.isArray(pcC.playerActions)) {
      pcActs = pcC.playerActions.map(function (a) { return { y: a.y, m: a.m, actId: a.actId, label: a.label, code: a.code, text: a.text }; });
    }
    var consActs = [];
    var S = U.ensure();
    if (S && S.conscience && S.conscience.acts) {
      consActs = S.conscience.acts.filter(function (a) { return a && a.evId === ev.id; }).map(function (a) {
        return { y: a.y, m: a.m, kind: a.kind, label: Hist.kindLabel(a.kind), text: a.text };
      });
    }
    var selfInvolved = !!(pcRoles.length || pcActs.length || consActs.length);
    var pending = (Hroot().pending || []).filter(function (p) { return p && p.evId === ev.id; }).map(function (p) { return { appliedYm: p.appliedYm, dueYm: p.dueYm, dueLabel: fmtYm(p.dueYm) }; });
    return {
      ok: true, evId: ev.id, title: ev.title, kind: ev.kind, cause: ev.cause || "",
      at: { y: meta.y, m: meta.m }, ageMonths: meta.ageMonths, ageYears: meta.ageYears, isOld: meta.isOld,
      status: ev.status, statusLabel: ({ resolved: "已有结论", failed: "未成/受挫", expired: "不了了之", active: "仍在进行", paused: "暂缓" }[ev.status] || ev.status),
      conclusion: meta.conclusion,
      knownFacts: (ev.known || []).slice(0, 6),
      yourKnown: (ev.playerIntel || []).map(function (x) { return { y: x.y, m: x.m, text: x.text, src: x.src, cred: x.cred, infoType: x.infoType || "heard" }; }),
      unknownCount: (ev.unknown || []).length,
      people: people,
      evidence: docs.map(evidenceView),
      yourRole: {
        participated: selfInvolved,
        roleLabels: pcRoles,
        playerActions: pcActs,
        conscienceActs: consActs,
        note: selfInvolved ? "卷宗显示，这件事当年你并不是局外人——有些决定、有些文件上，也有你的一份。" : "卷宗里没有你的签名，你当年更多是在旁边看着。"
      },
      findings: rec.findings.map(function (f) { return { code: f.code, label: f.label, text: f.text, y: f.y, m: f.m, src: f.src }; }),
      actions: actionsFor(ev, rec),
      outcome: rec.outcome ? Object.assign({}, rec.outcome) : null,
      rehab: rec.rehab ? Object.assign({}, rec.rehab) : null,
      pendingReviews: pending,
      history: rec.actions.map(function (a) { return { y: a.y, m: a.m, id: a.id, label: a.label, ok: a.ok, code: a.code, text: a.text }; }),
      dropped: !!rec.dropped,
      yourPowerNow: pw ? { rank: pw.rank, title: pw.title, tier: pw.tier, active: pw.active, situation: pw.situation, formal: Object.assign({}, pw.formal), informalTotal: pw.informal.total } : null,
      note: "旧事可以回看、可以重查，但获得权力不代表能改写过去：证据可能已散佚，知情人可能已离世，查清也未必能平反。"
    };
  }

  Hist.open = function (evId, opts) {
    opts = opts || {};
    var ev = U.evGet(evId);
    if (!ev) return { ok: false, why: "卷宗里找不到这件事的记录" };
    if (!isReviewable(ev) && !opts.force) return { ok: false, why: "这件事还没有了结，暂时谈不上作为旧事回看" };
    var rec = ensureCase(evId, true);
    if (!rec.openedYm) { rec.openedYm = U.ym(); rec.openedY = absY(); rec.openedM = curM(); }
    return buildDossier(ev, rec);
  };
  Hist.caseOf = function (evId) {
    var ev = U.evGet(evId);
    if (!ev) return { ok: false, why: "卷宗里找不到这件事的记录" };
    var rec = ensureCase(evId, false);
    if (!rec) return { ok: false, why: "这桩旧事你还没有调阅过卷宗", needOpen: true };
    return buildDossier(ev, rec);
  };

  // ---------------- 行动处理器 ----------------
  function h_readArchive(ev, rec) {
    rec.archiveRead = true;
    var res = ev.result || {};
    var concl = res.label || res.text || "当年没有留下正式结论";
    var known = (ev.known || []).slice(0, 3).join("；");
    var hist = (ev.history || []).filter(function (h) { return h && h.type !== "oldCase" && h.type !== "reinvestigate"; }).slice(-3).map(function (h) { return h.y + "年" + h.m + "月：" + String(h.text || "").slice(0, 60); }).join("；");
    var text = "你调出了当年留存的卷宗。纸页泛黄，目录上写着「" + (ev.title || "旧事") + "」：" + (known ? "卷宗记载：" + known + "。" : "卷宗里没有太多事实记载。") + "官方结论是：" + concl + "。" + (hist ? "流程记录：" + hist + "。" : "") + "能看清的部分和看不清的部分一样多。";
    addFinding(rec, { code: "archiveRead", label: "调阅当年工作档案", text: "档案记载：" + (known || "无") + "；当年结论：" + concl });
    return { ok: true, code: "archiveRead", text: text, shortText: "调阅了当年卷宗与结论" };
  }

  function h_checkPeople(ev, rec) {
    rec.peopleChecked = true;
    var ppl = peopleStatusOf(ev, true);
    var cnt = { active: 0, retire: 0, dead: 0, removed: 0, transfer: 0, unknown: 0, unheard: 0 };
    var lines = [];
    ppl.forEach(function (p) {
      var c = p.statusCode; cnt[c] = U.fin(cnt[c], 0) + 1;
      lines.push(p.name + "：" + p.statusText);
    });
    var text = ppl.length
      ? "你托组织部门和几位老同事把当年卷进这件事的人逐个核了一遍——" + lines.join("；") + "。人走茶凉，有的名字还在名册上，有的已经只能在旧档案里找到了。"
      : "当年的名册上只剩几个模糊的名字，一时间竟找不出还能对上号的人。";
    addFinding(rec, { code: "peopleChecked", label: "核清参与者现状", text: "仍在职 " + cnt.active + " 人，已退休 " + cnt.retire + " 人，已去世 " + cnt.dead + " 人，被免职 " + cnt.removed + " 人，调离 " + cnt.transfer + " 人" });
    return { ok: true, code: "peopleChecked", text: text, shortText: "核清了当年参与者的现状", people: ppl, counts: cnt };
  }

  function h_visitInsider(ev, rec, act, opts) {
    var ppl = peopleStatusOf(ev, true);
    var cands = ppl.filter(function (p) { return p.reachable; });
    if (opts && opts.personId) {
      var want = cands.filter(function (p) { return String(p.id) === String(opts.personId); })[0];
      if (want) cands = [want];
    }
    if (!cands.length) {
      var anyDead = ppl.some(function (p) { return !p.alive || p.status === "dead"; });
      var text0 = anyDead
        ? "你按着当年名册上的地址一个个找过去：有的已经搬离原单位宿舍、随子女去了外地，有的已经不在人世。当年最说得清内情的那几个人，如今一个也见不着了。"
        : "你翻遍当年的通讯录，竟找不出一个还在世、还联系得上的知情人。";
      addFinding(rec, { code: "insiderGone", label: "知情人已不在", text: text0 });
      return { ok: true, code: "keyPersonGone", keyPersonGone: true, text: text0, shortText: "当年的知情人已无法寻访" };
    }
    // 优先找知情者/参与者/证据提供者，再找其他人
    cands.sort(function (a, b) {
      function sc(p) { var s = 0; if (p.roles.indexOf("知情者") >= 0) s += 5; if (p.roles.indexOf("提供材料者") >= 0) s += 4; if (p.roles.indexOf("实际执行者") >= 0) s += 3; if (p.roles.indexOf("参与者") >= 0) s += 2; if (p.statusCode === "retire") s += 1; return s; }
      return sc(b) - sc(a);
    });
    var cnt = 0;
    Object.keys(rec.visited).forEach(function (k) { cnt += rec.visited[k] || 0; });
    var p = cands[Math.floor(roll("pick:" + ev.id + ":" + cnt, opts) * cands.length) % cands.length];
    rec.visited[p.id] = U.fin(rec.visited[p.id], 0) + 1;
    var rel = U.call("getRel", [p.id], null) || {};
    var bond = U.call("bondBetween", [pcId(), p.id], null);
    var vw = Hist.npcViewOfPc(p.id);
    var disposed = (U.fin(rel.like, 0) >= 15 || U.fin(rel.trust, 0) >= 25 || (bond && ["patron", "ally", "sworn", "school", "fellow", "kin"].indexOf(bond.type) >= 0) || (vw.ok && vw.cooperation >= 55));
    var pw = pcPower();
    var pOk = 0.42 + (disposed ? 0.28 : 0) + (p.statusCode === "retire" ? 0.1 : 0) + (vw.ok && vw.score > 0 ? 0.1 : 0) + (pw && pw.formal.info >= 45 ? 0.08 : 0) - (U.fin(rel.fear, 0) >= 30 ? 0.15 : 0);
    var ok = roll("talk:" + ev.id + ":" + p.id + ":" + rec.visited[p.id], opts) < U.clamp(pOk, 0.12, 0.92);
    var pn = p.name;
    if (!ok) {
      var evasive = p.statusCode === "retire"
        ? pn + "退下来以后说话更谨慎了。他给你续了两次茶，绕来绕去只说「年头久了，记不太清」，送到门口才低声补了一句：「都过去了，你也别太较真。」"
        : pn + "听你提起当年的事，脸上笑意没变，话却滴水不漏：「组织上早有结论的事，我一个办事的哪好多嘴。」你坐了一刻钟，没问出一句实在话。";
      addFinding(rec, { code: "insiderEvasive", label: "知情人回避", text: pn + "不愿深谈当年的事" });
      return { ok: true, code: "insiderEvasive", person: { id: p.id, name: pn, statusText: p.statusText }, text: evasive, shortText: pn + "回避了当年的话题" };
    }
    // 肯开口：按材料真实性质与角色给出内情（不直接吐内部字段名）
    var mt = (ev.flags && ev.flags.materialType) || (linkedDocs(ev)[0] && linkedDocs(ev)[0].materialType) || "selective";
    var truthLine = {
      fabricated: "当年那份材料，是几个人关起门来拼凑出来的，时间、地点都是照着对不上的地方编的。",
      taintedSource: "材料的来路本身就不干净，转了好几道手，最早是谁递上去的，他都不肯说。",
      exaggerated: "事情有个影子，可到了材料里就变了味，三分说成十分。",
      selective: "材料里挑出来的话都是真的，可前后文被掐掉了，读起来完全是另一层意思。",
      mistakePoliticized: "那本来就是个工作上的失误，硬是被拔高成了立场问题，会上没几个人服气。",
      unfairProcedure: "事是有那么点事，可取证人、定调子的做法不合规矩，有些笔录是事后补签的。",
      realMalicious: "反映的那件事不是编的，单据和经手环节都对得上，只是被人拿来做了整人的刀。"
    }[mt] || "事情没那么简单，材料里真真假假掺在一起。";
    var whoLine = "";
    var initId = (ev.flags && ev.flags.patronCrisis && ev.flags.patronCrisis.initiatorId) || (ev.roles && ev.roles.proposer && ev.roles.proposer[0]);
    if (initId && String(initId) !== String(p.id) && !U.isPcId(initId)) {
      var ini = U.personObj(initId);
      if (ini) whoLine = "「当时牵头张罗这件事的是" + ini.name + "，」" + pn + "压低声音，「我们这些人，不过是跟着签个字、递个话。」";
    }
    var selfLine = "";
    if (rec.selfInvolved || hasFinding(rec, "decisionRecord")) selfLine = "他忽然看了你一眼：「那年定这件事的时候，你也坐在下面，没有吭声。」";
    var text = pn + "把门掩上，沉默了好一阵才开口。" + truthLine + whoLine + selfLine + "说完他像放下了什么重东西，又像有些后悔：「今天这话，出了这个门我是不认的。」";
    addFinding(rec, { code: "insiderAccount", label: "知情人开口", text: pn + "：" + truthLine });
    if (disposed) { try { U.touchRel(p.id, { trust: 3, like: 2 }, "旧事重提时，他到底还是把心里话对你说了", { type: "oldCaseInsider", evId: ev.id }); } catch (e) { } }
    return { ok: true, code: "insiderAccount", person: { id: p.id, name: pn, statusText: p.statusText }, text: text, shortText: pn + "说出了当年的内情" };
  }

  function h_contactSupporter(ev, rec, act, opts) {
    var pc = pcId();
    var ppl = peopleStatusOf(ev, true);
    var pcC = ev.flags && ev.flags.patronCrisis;
    var supIds = [];
    if (pcC && Array.isArray(pcC.supporters)) pcC.supporters.forEach(function (s) { if (s && s.id) supIds.push(s.id); });
    if (pcC && Array.isArray(pcC.oldGuard)) pcC.oldGuard.forEach(function (s) { if (s && s.id) supIds.push(s.id); });
    var cands = ppl.filter(function (p) {
      if (p.statusCode === "dead" || p.statusCode === "unheard") return false;
      if (supIds.indexOf(p.id) >= 0) return true;
      var rel = U.call("getRel", [p.id], null) || {};
      var bond = U.call("bondBetween", [pc, p.id], null);
      if (bond && ["patron", "ally", "sworn", "school", "fellow", "kin"].indexOf(bond.type) >= 0) return true;
      if (U.fin(rel.trust, 0) >= 30 || U.fin(rel.like, 0) >= 25) return true;
      if (p.roles.indexOf("提供组织支持者") >= 0 || p.roles.indexOf("知情者") >= 0) return true;
      return false;
    });
    if (!cands.length) {
      var text0 = "你翻了翻当年的旧通讯录，那些曾经站在这一边的人，有的已经退了、走了，有的早已断了往来。电话打过去，不是空号，就是客客气气地问你「哪位」。";
      addFinding(rec, { code: "noSupporter", label: "旧日支持者已散", text: text0 });
      return { ok: true, code: "noSupporter", text: text0, shortText: "当年的支持者已联系不上" };
    }
    var cnt = U.fin(rec.supportContacts, 0); rec.supportContacts = cnt + 1;
    var sup = cands[Math.floor(roll("pickSup:" + ev.id + ":" + cnt, opts) * cands.length) % cands.length];
    var sn = sup.name;
    var rel = U.call("getRel", [sup.id], null) || {};
    var vw = Hist.npcViewOfPc(sup.id);
    var willing = (U.fin(rel.trust, 0) >= 20 || U.fin(rel.like, 0) >= 15 || (vw.ok && vw.score >= 1) || sup.roles.indexOf("提供组织支持者") >= 0 || sup.statusCode === "retire");
    var r = roll("sup:" + ev.id + ":" + sup.id + ":" + cnt, opts);
    if (!willing && r < 0.5) {
      var t1 = sn + "接了电话，听你提起当年，沉默了一会儿说：「那会儿年轻，谁没说过几句公道话。如今我这一摊子也不容易，旧事就别再翻了吧。」说完便托词挂了线。";
      addFinding(rec, { code: "supporterDeclined", label: "旧交婉拒", text: sn + "婉拒了重提旧事" });
      return { ok: true, code: "supporterDeclined", person: { id: sup.id, name: sn }, text: t1, shortText: sn + "婉拒了重提旧事" };
    }
    // 支持者愿意出力：如果卷宗里还没有可用旁证，交出一份手写旁证材料（新证据）；已有副本则提醒你副本还在
    var docs = linkedDocs(ev);
    var hasCopy = docs.some(function (d) { return d.preservingCopy && !d.lost; });
    var newDoc = null;
    if (!rec.supportDocId && !docs.some(function (d) { return d.sourceId === sup.id || (d.label && d.label.indexOf("旁证") >= 0); })) {
      try {
        var mt = (ev.flags && ev.flags.materialType) || "selective";
        newDoc = Pl.evidenceCreate({
          label: "当年知情人" + sn + "手写的旁证材料",
          raw: sn + "亲笔写下并按了手印的一份情况说明，回忆当年事情的经过。",
          text: sn + "在旁证材料里写道：当年" + (ev.title || "这件事") + "的经过并非卷宗所写的那样简单，有些话是被人转述走了样的，他愿意为自己写下的每一个字负责。",
          people: [sup.id].concat((ev.people || []).slice(0, 3)),
          source: sn + "口述并签字按手印的旁证（交你代为保管）",
          sourceId: sup.id,
          materialType: mt,
          cred: 62, verified: false, disputed: true, tampered: false,
          custodyOrg: "你代为保管", accessMin: 0, originEv: ev.id, knownToPc: true, playerSeen: true
        });
        if (newDoc) {
          rec.supportDocId = newDoc.id;
          addFinding(rec, { code: "newEvidence", label: "发现新证据", text: sn + "交出一份手写旁证：" + newDoc.label });
          addFinding(rec, { code: "supporterContacted", label: "联系上当年支持者", text: sn + "愿意为旧事作证" });
        }
      } catch (e) { newDoc = null; }
    }
    if (!hasFinding(rec, "supporterContacted")) addFinding(rec, { code: "supporterContacted", label: "联系上当年支持者", text: sn + "还记得当年的情分" });
    try { U.touchRel(sup.id, { trust: 4, like: 3 }, "旧事重提时仍愿意站在你这一边", { type: "oldCaseSupport", evId: ev.id }); } catch (e2) { }
    var text = newDoc
      ? sn + "听你说完来意，回屋翻了半天，拿出一个牛皮纸信封：「当年我怕日后说不清，悄悄写了一份东西留着。如今你既然问起，这东西交给你，比烂在我抽屉里强。」信封里是一份按了手印的手写旁证。"
      : (hasCopy
        ? sn + "叹了口气说：「当年的事，我这儿没留下什么纸面东西。倒是你，那会儿不是自己抄存过一份么？原件后来被人怎么改、怎么丢，你手里那一份记着的才是当时的样子。」"
        : sn + "摆摆手说：「我能帮的都帮过了。你要真想弄明白，还得去问当年经手的人。」");
    return { ok: true, code: "supporterContacted", person: { id: sup.id, name: sn }, newDocId: newDoc ? newDoc.id : null, text: text, shortText: newDoc ? sn + "交出了一份手写旁证" : sn + "愿意为旧事说话" };
  }

  function h_recheckEvidence(ev, rec, act, opts) {
    var docs = linkedDocs(ev);
    if (!docs.length) {
      var t0 = "卷宗目录里，关于这件事的「材料」一栏是空的。当年就没有留下像样的书面东西，如今更无从核起。";
      addFinding(rec, { code: "noEvidence", label: "卷宗无材料", text: t0 });
      return { ok: true, code: "noEvidence", text: t0, shortText: "卷宗里没有可核验的材料" };
    }
    var pick = null;
    if (opts && opts.docId) pick = docs.filter(function (d) { return String(d.id) === String(opts.docId); })[0] || null;
    if (!pick) {
      // 优先原件可用且尚未有明确结论的；其次可用副本
      var order = docs.slice().sort(function (a, b) {
        function sc(d) { var s = 0; if (!d.lost && !d.preservingCopy) s += 10; if (!d.lost && d.preservingCopy) s += 8; if (d.lost) s -= 10; if (d.verified === "verified" || d.verified === "disproved") s -= 5; if (d.tampered && !d.tamperDetected) s += 3; return s; }
        return sc(b) - sc(a);
      });
      pick = order[0] || null;
    }
    if (!pick) {
      var t1 = "卷宗里登记的那几份材料，一份也找不到了。";
      addFinding(rec, { code: "evidenceLost", label: "材料散佚", text: t1 });
      return { ok: true, code: "evidenceLost", text: t1, shortText: "当年材料已散佚" };
    }
    if (pick.lost) {
      var t2 = "你按目录去调「" + pick.label + "」，保管单位翻了半天回话：这份卷宗在历次撤并移交中已经散佚，原件找不到了，只剩一张目录卡片。";
      addFinding(rec, { code: "evidenceLost", label: "材料散佚", text: t2 });
      return { ok: true, code: "evidenceLost", text: t2, shortText: pick.label + "原件已散佚" };
    }
    if (U.intel && U.intel.evidenceVerify) {
      var res = U.intel.evidenceVerify(pick.id, "pc", { forensic: true });
      if (!res || !res.ok) {
        var tw = (res && res.why) || "核验没有办成。";
        return { ok: true, code: "verifyNotDone", text: tw, shortText: "核验没能进行" };
      }
      if (res.accepted === false) {
        addFinding(rec, { code: "verifyNotAccepted", label: "核验申请未获受理", text: String(res.why || "") });
        return { ok: true, code: "verifyNotAccepted", text: String(res.why || "承办部门没有受理这次核验。"), shortText: "核验申请未被受理" };
      }
      if (res.conclusion === "verified" || res.conclusion === "disproved") addFinding(rec, { code: "verify:" + pick.id + ":" + pick.verifyCount, label: "重新核验材料", text: res.text });
      else addFinding(rec, { code: "verifyPartial:" + pick.id + ":" + pick.verifyCount, label: "重新核验材料", text: res.text });
      if (res.tamperFound) {
        rec.tamperFound = true;
        addFinding(rec, { code: "tamperFound", label: "发现材料被人动过手脚", text: res.text });
      }
      if (res.tamperFound) U.evHistory(ev, "oldCaseTamper", "重新核查发现材料存在人为涂改/拼接痕迹");
      return { ok: true, code: "verify:" + res.conclusion, docId: pick.id, docLabel: pick.label, conclusion: res.conclusion, tamperFound: !!res.tamperFound, text: res.text, shortText: res.text, verify: res };
    }
    return { ok: true, code: "verifyNotDone", text: "手头没有可以核验材料的人手与程序。", shortText: "无法核验" };
  }

  function h_reviewDecisionRecord(ev, rec) {
    rec.recordRead = true;
    var pc = pcId();
    var roles = roleLabelsOf(ev, pc);
    var pcC = ev.flags && ev.flags.patronCrisis;
    var acts = (pcC && Array.isArray(pcC.playerActions)) ? pcC.playerActions : [];
    var cons = [];
    var S = U.ensure();
    if (S && S.conscience && S.conscience.acts) cons = S.conscience.acts.filter(function (a) { return a && a.evId === ev.id; });
    var self = !!(roles.length || acts.length || cons.length);
    rec.selfInvolved = self;
    var details = [];
    roles.forEach(function (r) { details.push("以「" + r + "」的身份在相关文件上留了名"); });
    acts.slice(0, 4).forEach(function (a) { details.push((a.y || "") + "年" + (a.m || "") + "月你选择了「" + (a.label || a.actId) + "」"); });
    cons.slice(0, 3).forEach(function (a) { details.push(a.y + "年" + a.m + "月：" + a.text); });
    var text = self
      ? "你翻出当年的会议纪要、签批件与经办记录，一页页看下去，忽然在一份泛黄的文件落款处看到了自己的名字。原来这件事当年你也参与过——" + details.join("；") + "。那时候你坐在什么位置、说了什么话、有没有别的选择，纸面上都记得清清楚楚。"
      : "你调出了当年的会议纪要、签批件与经办记录，逐页翻过：决定是别人拍的板，签名栏里没有你的名字。那一年你只是站在旁边看着的人。";
    addFinding(rec, { code: "decisionRecord", label: "调取当年决定记录", text: self ? "记录显示你当年参与其中：" + details.join("；") : "记录显示你当年未参与决定" });
    return { ok: true, code: "decisionRecord", selfInvolved: self, roles: roles, playerActs: acts.length, text: text, shortText: self ? "发现当年自己也在决定中签过字" : "确认自己当年只是旁观者" };
  }

  function h_applyReinvestigate(ev, rec, act, opts) {
    var H = Hroot();
    var months = opts && opts.months !== undefined ? Math.max(0, U.fin(opts.months, 2)) : 2;
    var now = U.ym();
    var dueYm = now + months;
    var item = { evId: ev.id, appliedYm: now, dueYm: dueYm, dueLabel: fmtYm(dueYm) };
    H.pending.push(item);
    rec.reviews.push({ appliedYm: now, dueYm: dueYm, resolvedYm: null, by: "pc" });
    try { U.logConscience("reopenOldCase", targetIdOf(ev), "正式申请重查「" + (ev.title || "旧事") + "」", ev.id); } catch (e) { }
    U.evHistory(ev, "reinvestigate", pcName() + "以正式名义申请对旧事重新复查，等待承办机关调档核对");
    var text = "你的申请被登记受理了。承办的人把材料翻了一遍，说调档、找人谈话、比对笔迹都要时间，让你回去等消息——「有结论我们会通知你。」你走出机关大门，回头看了一眼那排窗户，忽然想起很多年前，也有人这样从这扇门里走出来，以为事情很快就会有个说法。";
    return { ok: true, code: "reviewScheduled", scheduled: true, dueYm: dueYm, dueLabel: fmtYm(dueYm), text: text, shortText: "正式申请复查已受理，约 " + months + " 个月后出结论" };
  }

  function h_seekRehab(ev, rec, act, opts) {
    var chk = permCheck(act);
    if (!chk.ok) return { ok: false, blocked: true, code: "blocked", why: chk.reason, missingPerm: chk.missingPerm || [], checks: chk.checks || [] };
    addEnergy(-act.cost.energy);
    clampHeat(6);
    var pw = pcPower();
    var oc = rec.outcome;
    var strength = (oc && oc.strength) || 1;
    var powerScore = U.fin(pw.formal.decide, 0) * 0.5 + U.fin(pw.formal.personnel, 0) * 0.35 + U.fin(pw.formal.info, 0) * 0.15 + U.fin(pw.informal.total, 0) * 0.2;
    var evStrength = oc && oc.evidenceStrength !== undefined ? oc.evidenceStrength : 0;
    var tries = U.fin(rec.rehabTries, 0);
    var score = powerScore * 0.6 + strength * 18 + evStrength * 0.2 - (oc && oc.keyDead ? 10 : 0) - tries * 8;
    var r = roll("rehab:" + ev.id + ":" + tries, opts);
    rec.rehabTries = tries + 1;
    var code;
    if (score >= 78 && r < 0.75) code = "granted";
    else if (score >= 50 && r < 0.8) code = "partial";
    else code = "rejected";
    var tgt = U.personObj(targetIdOf(ev));
    var tn = tgt ? tgt.name : "当事人";
    var texts = {
      granted: "组织上重新下了文，纠正了当年针对" + tn + "的原结论，相关表述从档案里改了回来。可纸面上的纠正改不了那些年已经过去的日子，也补不回有人被耽误的前程。有人接到通知，只是淡淡说了句「知道了」。",
      partial: "有关部门答复：原结论中部分表述不妥，予以更正；但不启动追责，也不重新处理当年的人事安排。" + tn + "听说后沉默了很久：「能改几个字，也好。」",
      rejected: "申请转了一圈被退了回来：当年的结论是按当时程序作出的，现有材料不足以推翻。承办的人话说得很客气，意思却很清楚——这件事，到此为止了。"
    };
    var labels = { granted: "正式纠正原结论", partial: "部分更正，不追责", rejected: "维持原结论" };
    rec.rehab = { code: code, label: labels[code], text: texts[code], y: absY(), m: curM(), ym: U.ym(), score: Math.round(score) };
    try { U.logConscience("seekRehab", targetIdOf(ev), "为「" + (ev.title || "旧事") + "」申请纠正（结果：" + labels[code] + "）", ev.id); } catch (e) { }
    U.evHistory(ev, "rehab", pcName() + "为旧事申请纠正，结果：" + labels[code] + "——" + texts[code]);
    U.pushNotice({ kind: "oldCaseRehab", evId: ev.id, people: tgt ? [tgt.id] : [], text: "你为旧事「" + (ev.title || "") + "」申请纠正：" + labels[code] });
    if (code === "granted") { clampStat("integrity", 2); clampStat("trust", 1); }
    return { ok: true, code: code, label: labels[code], text: texts[code], rehab: rec.rehab, score: Math.round(score), shortText: "申请纠正结果：" + labels[code] };
  }

  function h_closeCase(ev, rec) {
    rec.dropped = true; rec.closedYm = U.ym();
    try { U.logConscience("dropOldCase", targetIdOf(ev), "把「" + (ev.title || "旧事") + "」这桩旧事放下了", ev.id); } catch (e) { }
    U.evHistory(ev, "oldCaseClosed", pcName() + "不再追查这桩旧事，把卷宗合上了");
    var text = "你把卷宗合上，放回档案袋，在封皮上写了个日期。有些事查不清，有些人等不到，日子还得往前过。走出档案室时，走廊尽头的窗子正透进一片午后的光。";
    return { ok: true, code: "closed", text: text, shortText: "把旧事放下了" };
  }

  var HANDLERS = {
    readArchive: h_readArchive, checkPeople: h_checkPeople, visitInsider: h_visitInsider,
    contactSupporter: h_contactSupporter, recheckEvidence: h_recheckEvidence,
    reviewDecisionRecord: h_reviewDecisionRecord, applyReinvestigate: h_applyReinvestigate,
    seekRehab: h_seekRehab, closeCase: h_closeCase
  };

  Hist.act = function (evId, actId, opts) {
    opts = opts || {};
    var ev = U.evGet(evId);
    if (!ev) return { ok: false, why: "卷宗里找不到这件事" };
    var act = ACT_MAP[actId];
    if (!act) return { ok: false, why: "没有这种查旧事的做法" };
    if (!isReviewable(ev) && !opts.force) return { ok: false, why: "这件事还没有了结，暂时不能按旧事处理" };
    var rec = ensureCase(evId, true);
    var sb = specialBlock(ev, rec, act);
    if (sb) return { ok: false, blocked: true, code: "blocked", why: sb };
    if (act.once && rec.actions.some(function (x) { return x.id === actId && x.ok; })) return { ok: false, blocked: true, code: "done", why: "这一步已经做过了" };
    var chk = permCheck(act);
    if (chk && chk.ok === false) {
      return { ok: false, blocked: true, code: "blocked", why: chk.reason || "条件不足", missingPerm: chk.missingPerm || [], checks: chk.checks || [], riskEst: chk.risk, costText: chk.costText };
    }
    // 成本与风险
    if (act.cost && act.cost.energy) addEnergy(-act.cost.energy);
    if (act.risk >= 8) clampHeat(Math.max(1, Math.round(act.risk / 6)));
    var out;
    try {
      out = HANDLERS[actId](ev, rec, act, opts);
    } catch (e) {
      U.noteErr("hist:" + actId, e);
      return { ok: false, why: "办理这件事时出了岔子，未能办成" };
    }
    out = out || { ok: true, code: "done", text: "" };
    out.actId = actId; out.label = act.label;
    if (out.text) out.shortText = out.shortText || out.text.slice(0, 60);
    rec.actions.unshift({
      id: actId, label: act.label, ok: !!out.ok, code: String(out.code || ""),
      text: String(out.shortText || out.text || out.why || "").slice(0, 240),
      y: absY(), m: curM(), ym: U.ym()
    });
    if (rec.actions.length > 60) rec.actions.length = 60;
    try { U.evHistory(ev, "oldCase:" + actId, pcName() + "对旧事「" + (ev.title || "") + "」采取了行动：" + act.label + "——" + String(out.shortText || out.text || "").slice(0, 80)); } catch (e2) { }
    out.rec = rec;
    return out;
  };

  // 月结：到期复查申请自动出结论（不消耗全局事件序号，避免扰动既有确定性序列）
  Hist.processDue = function (opts) {
    opts = opts || {};
    var H = Hroot(); if (!H) return { resolved: [] };
    var now = U.ym(), resolved = [];
    H.pending = (H.pending || []).filter(function (p) { return p && H.cases[p.evId]; });
    for (var i = H.pending.length - 1; i >= 0; i--) {
      var p = H.pending[i];
      if (!p) continue;
      if (now < U.fin(p.dueYm, 0) && !opts.force) continue;
      var rec = H.cases[p.evId], ev = U.evGet(p.evId);
      H.pending.splice(i, 1);
      if (!rec || !ev) continue;
      (rec.reviews || []).forEach(function (r) { if (r && r.dueYm === p.dueYm && !r.resolvedYm) r.resolvedYm = now; });
      rec.reviewed = true; rec.reviewCount = U.fin(rec.reviewCount, 0) + 1;
      var oc = evalOutcome(ev, rec, Object.assign({}, opts, { bump: true }));
      rec.outcome = oc;
      try {
        U.evHistory(ev, "oldCaseOutcome", "旧事复查有了结论（" + oc.label + "）：" + oc.text);
        U.pushNotice({ kind: "oldCaseReview", evId: ev.id, people: (ev.people || []).slice(0, 3), text: "旧事「" + (ev.title || "") + "」的复查有了结果：" + oc.label });
      } catch (e) { U.noteErr("hist:processDue", e); }
      resolved.push({ evId: p.evId, outcome: oc });
    }
    return { resolved: resolved };
  };
  Hist.resolveNow = function (evId, opts) {
    opts = opts || {};
    var H = Hroot(); if (!H) return { ok: false, why: "世界未就绪" };
    var ev = U.evGet(evId); if (!ev) return { ok: false, why: "卷宗里找不到这件事" };
    var rec = ensureCase(evId, true);
    H.pending = (H.pending || []).filter(function (p) { return p && p.evId !== evId; });
    rec.reviewed = true; rec.reviewCount = U.fin(rec.reviewCount, 0) + 1;
    var oc = evalOutcome(ev, rec, Object.assign({}, opts, { bump: true }));
    rec.outcome = oc;
    try {
      U.evHistory(ev, "oldCaseOutcome", "旧事复查有了结论（" + oc.label + "）：" + oc.text);
      U.pushNotice({ kind: "oldCaseReview", evId: ev.id, people: (ev.people || []).slice(0, 3), text: "旧事「" + (ev.title || "") + "」的复查有了结果：" + oc.label });
    } catch (e) { U.noteErr("hist:resolveNow", e); }
    return { ok: true, evId: evId, outcome: oc };
  };
  U.onMonth(function () { try { Hist.processDue(); } catch (e) { U.noteErr("hist.monthTick", e); } });

  // ---------------- 玩家当前权限能做什么（旧事回溯的权限边界） ----------------
  Hist.capabilities = function () {
    var pw = pcPower();
    if (!pw) return { ok: false };
    var out = {};
    ACTS.forEach(function (a) {
      if (a.id === "checkPeople" || a.id === "visitInsider" || a.id === "contactSupporter" || a.id === "closeCase") { out[a.id] = { ok: true, why: "" }; return; }
      var chk = permCheck(a);
      out[a.id] = { ok: !!chk.ok, why: chk.ok ? "" : String(chk.reason || ""), missingPerm: chk.missingPerm || [] };
    });
    return {
      ok: true, rank: pw.rank, title: pw.title, tier: pw.tier, active: pw.active, situation: pw.situation,
      formal: Object.assign({}, pw.formal), informal: pw.informal.total, actions: out,
      note: "你现在的位置能调阅多少档案、能不能正式申请复查、能不能为旧事申请纠正，都由当前职权与程序决定——升了职能做的事会变多，但旧事本身未必因此改变。"
    };
  };

  // ---------------- 人性变化画像（不是单一道德值） ----------------
  function dimsOf(acts) {
    var d = { 保护: 0, 担当: 0, 沉默: 0, 辜负: 0, 伤害: 0, 妥协: 0, 责任: 0, 受恩: 0 };
    (acts || []).forEach(function (a) { var info = KIND_INFO[a.kind]; if (info && d[info.dim] !== undefined) d[info.dim] += 1; });
    return d;
  }
  Hist.selfInvolvement = function () {
    var out = [];
    var pc = pcId();
    U.evList(function (ev) { return evInvolvesPc(ev) && U.isTerminal(ev.status); }).forEach(function (ev) {
      var roles = roleLabelsOf(ev, pc);
      var pcC = ev.flags && ev.flags.patronCrisis;
      var acts = (pcC && Array.isArray(pcC.playerActions)) ? pcC.playerActions : [];
      var S = U.ensure();
      var cons = S && S.conscience && S.conscience.acts ? S.conscience.acts.filter(function (a) { return a && a.evId === ev.id; }) : [];
      if (roles.length || acts.length || cons.length) {
        out.push({ evId: ev.id, title: ev.title, y: ev.at ? ev.at.y : absY(), m: ev.at ? ev.at.m : 1, roles: roles, playerActs: acts.length, conscienceActs: cons.length });
      }
    });
    return out.slice(0, 30);
  };
  Hist.conscienceProfile = function () {
    var S = U.ensure(); if (!S) return { ok: false };
    var acts = (S.conscience && Array.isArray(S.conscience.acts)) ? S.conscience.acts : [];
    var byKind = {}, dims = { 保护: 0, 担当: 0, 沉默: 0, 辜负: 0, 伤害: 0, 妥协: 0, 责任: 0, 受恩: 0 };
    acts.forEach(function (a) {
      if (!a) return;
      byKind[a.kind] = U.fin(byKind[a.kind], 0) + 1;
      var info = KIND_INFO[a.kind]; if (info && dims[info.dim] !== undefined) dims[info.dim] += 1;
    });
    var byPersonMap = {};
    acts.forEach(function (a) {
      if (!a || !a.target) return;
      var id = String(a.target);
      var bp = byPersonMap[id] = byPersonMap[id] || { id: id, name: U.personName(id), kinds: {}, acts: [] };
      bp.kinds[a.kind] = U.fin(bp.kinds[a.kind], 0) + 1;
      if (bp.acts.length < 8) bp.acts.push({ y: a.y, m: a.m, kind: a.kind, label: Hist.kindLabel(a.kind), text: a.text, evId: a.evId });
    });
    var byPerson = Object.keys(byPersonMap).map(function (id) {
      var bp = byPersonMap[id], sc = 0;
      Object.keys(bp.kinds).forEach(function (k) { var w = (KIND_INFO[k] && KIND_INFO[k].w) || 0; sc += w * bp.kinds[k]; });
      bp.score = Math.round(sc * 10) / 10;
      bp.label = sc >= 3 ? "你曾护过/帮过他" : (sc <= -2 ? "你曾辜负或冷落过他" : "有过来往与抉择");
      return bp;
    }).sort(function (a, b) { return Math.abs(b.score) - Math.abs(a.score); });
    var lines = [];
    if (dims["保护"]) lines.push("你曾暗中护过、帮过一些人（" + dims["保护"] + " 次）。");
    if (dims["担当"]) lines.push("该站出来的时候，你也有过不计代价的担当（" + dims["担当"] + " 次）。");
    if (dims["沉默"]) lines.push("也有人落难时，你选择了沉默（" + dims["沉默"] + " 次）——这些沉默同样记在账上，抹不掉。");
    if (dims["辜负"]) lines.push("你辜负过别人的托付（" + dims["辜负"] + " 次）。");
    if (dims["伤害"]) lines.push("你的决定伤过人（" + dims["伤害"] + " 次）。");
    if (dims["妥协"]) lines.push("你也作过妥协（" + dims["妥协"] + " 次）。");
    if (dims["责任"]) lines.push("你担过该担的责任（" + dims["责任"] + " 次）。");
    if (!lines.length) lines.push("你还没有在别人的命运上留下太重的痕迹——或者，只是时候未到。");
    // 前后变化（过去的选择不能删除，但人能变）
    var ordered = acts.slice().reverse();
    var mid = Math.floor(ordered.length / 2);
    var early = dimsOf(ordered.slice(0, mid)), recent = dimsOf(ordered.slice(mid));
    function pos(d) { return d["保护"] + d["担当"] + d["责任"]; }
    function neg(d) { return d["沉默"] + d["辜负"] + d["伤害"]; }
    var changed = ordered.length >= 4 && ((pos(early) - neg(early) <= 0 && pos(recent) - neg(recent) > 0) || (pos(early) - neg(early) >= 0 && pos(recent) - neg(recent) < 0));
    var selfInv = Hist.selfInvolvement();
    return {
      ok: true, total: acts.length, byKind: byKind, kinds: KIND_INFO, dims: dims, lines: lines,
      acts: acts.slice(0, 30).map(function (a) { return { id: a.id, kind: a.kind, label: Hist.kindLabel(a.kind), target: a.target, targetName: a.target ? U.personName(a.target) : null, text: a.text, y: a.y, m: a.m, evId: a.evId }; }),
      byPerson: byPerson,
      changed: { flag: changed, early: early, recent: recent, note: changed ? "这些年你的做法和从前不太一样了——人是会变的，但从前那些选择仍然留在档案里，删不掉。" : "你大致还是从前那个你；过去的选择不会因为后来的事被删掉。" },
      immutable: true,
      selfInvolvement: selfInv
    };
  };

  // ---------------- 历史如何影响 NPC 对你的评价 / 信任 / 合作 / 回忆 ----------------
  Hist.npcViewOfPc = function (npcId) {
    var id = U.personId(npcId);
    if (!id || U.isPcId(id)) return { ok: false };
    var S = U.ensure(); if (!S) return { ok: false };
    var acts = (S.conscience && Array.isArray(S.conscience.acts)) ? S.conscience.acts : [];
    var score = 0, memories = [], kinds = {};
    var closeMap = {};
    var bonds = [];
    try { bonds = U.call("bondsOf", [id], []) || []; } catch (e) { bonds = []; }
    bonds.forEach(function (b) {
      if (!b) return;
      var other = (b.a === id) ? b.b : ((b.b === id) ? b.a : null);
      if (!other || other === id || U.isPcId(other)) return;
      if (b.type === "rival") return;
      if (U.fin(b.w, 0) >= 0.5 || b.type === "ally" || b.type === "patron" || b.type === "sworn" || b.type === "kin") closeMap[other] = 1;
    });
    acts.forEach(function (a) {
      if (!a || !a.target) return;
      var w = 0;
      if (String(a.target) === String(id)) w = 1;
      else if (closeMap[a.target]) w = 0.4;
      if (!w) return;
      var info = KIND_INFO[a.kind] || { w: 0, n: a.kind, dim: "其他" };
      score += (info.w || 0) * w;
      kinds[a.kind] = U.fin(kinds[a.kind], 0) + w;
      if (w >= 1 && memories.length < 12) memories.push({ y: a.y, m: a.m, kind: a.kind, label: info.n || a.kind, text: a.text, evId: a.evId });
    });
    var rel = U.call("getRel", [id], null) || {};
    var trust = U.fin(rel.trust, 0), like = U.fin(rel.like, 0);
    var coop = U.clamp(Math.round(40 + score * 7 + trust * 0.22 + like * 0.12), 0, 100);
    var label = score >= 3 ? "念着你当年护过他的情分，关键时候愿意替你说话"
      : (score <= -3 ? "记着你当年的沉默或亏欠，对你存着戒心，不肯轻易搭手"
        : "对你观感平常，帮不帮看当时的情势");
    return { ok: true, npcId: id, name: U.personName(id), score: Math.round(score * 10) / 10, kinds: kinds, cooperation: coop, label: label, memories: memories, rel: { like: like, trust: trust } };
  };
  Hist.keyMomentText = function (npcId, scene) {
    var v = Hist.npcViewOfPc(npcId);
    if (!v.ok) return "";
    var map = { testify: "要不要站出来为你说句公道话", protect: "要不要在风口浪尖上替你挡一挡", cooperate: "要不要和你坐在同一条船上", recall: "多年后再提起当年那件事" };
    var s = map[scene] || "在关键的时候";
    var mem = v.memories && v.memories.length ? v.memories[0] : null;
    if (v.score >= 3) return v.name + "想起你当年" + (mem ? ("「" + mem.text + "」") : "的情分") + "，" + s + "时，心里那杆秤往你这边偏了偏。";
    if (v.score <= -3) return v.name + "没忘当年那些事" + (mem ? ("（" + mem.text + "）") : "") + "，" + s + "时，他迟疑了很久，终究没有把话说满。";
    return v.name + "和你之间没有太深的旧账，" + s + "时，他更多是看眼前的局势。";
  };
  Hist.recallByNpc = function (npcId) {
    var v = Hist.npcViewOfPc(npcId);
    if (!v.ok) return { ok: false, memories: [], cases: [] };
    var S = U.ensure();
    var cases = [];
    U.evList(function (ev) { return (ev.people || []).indexOf(v.npcId) >= 0 && U.isTerminal(ev.status); }).forEach(function (ev) {
      var rec = S.history && S.history.cases ? S.history.cases[ev.id] : null;
      cases.push({ evId: ev.id, title: ev.title, y: ev.at ? ev.at.y : absY(), m: ev.at ? ev.at.m : 1, outcome: rec && rec.outcome ? rec.outcome.label : null });
    });
    return { ok: true, npcId: v.npcId, name: v.name, memories: v.memories, cases: cases.slice(0, 8), text: Hist.keyMomentText(v.npcId, "recall") };
  };

  // 真实联动：NPC 自主行动中涉及玩家的「保护 / 拉拢」成败受历史旧账影响
  if (typeof U.runNpcAction === "function" && !U.runNpcAction.__udHistWrapped) {
    var origRunAct = U.runNpcAction;
    var wrappedRunAct = function (actor, typeKey, target) {
      var n = U.personObj(actor);
      var tid = target ? U.personId(target) : null;
      if (n && tid && U.isPcId(tid) && (typeKey === "protect" || typeKey === "court")) {
        var v = Hist.npcViewOfPc(n.id);
        if (v.ok && typeKey === "protect" && v.cooperation < 25) {
          var S1 = U.ensure();
          var rec1 = { id: "PAH" + (S1.histSeq = U.fin(S1.histSeq, 0) + 1), y: absY(), m: curM(), actor: n.id, actorName: n.name, type: typeKey, typeName: "保护", target: tid, ok: false, text: n.name + "想起你过去那些事，心里那道坎过不去，终究没有站出来替你说话", byHistory: true };
          S1.npcActLog = S1.npcActLog || []; S1.npcActLog.unshift(rec1); if (S1.npcActLog.length > 300) S1.npcActLog.length = 300;
          return { ok: true, success: false, type: typeKey, summary: rec1.text, rec: rec1, historyRefused: true };
        }
        if (v.ok && typeKey === "court" && v.cooperation < 30) {
          var S2 = U.ensure();
          var rec2 = { id: "PAH" + (S2.histSeq = U.fin(S2.histSeq, 0) + 1), y: absY(), m: curM(), actor: n.id, actorName: n.name, type: typeKey, typeName: "拉拢", target: tid, ok: false, text: n.name + "见了你只是客气点头，过去那些事让他始终跟你亲近不起来", byHistory: true };
          S2.npcActLog = S2.npcActLog || []; S2.npcActLog.unshift(rec2); if (S2.npcActLog.length > 300) S2.npcActLog.length = 300;
          return { ok: true, success: false, type: typeKey, summary: rec2.text, rec: rec2, historyRefused: true };
        }
      }
      var r = origRunAct.apply(this, arguments);
      if (r && r.ok && r.success && n && tid && U.isPcId(tid) && (typeKey === "protect" || typeKey === "court")) {
        var v2 = Hist.npcViewOfPc(n.id);
        if (v2.ok && v2.score >= 3) {
          try { U.touchRel(n.id, { trust: 2, like: 2 }, "念着旧日情分，这次替你说话格外尽心", { type: "oldCaseFavor" }); } catch (e) { }
          r.historyBoost = true;
        }
      }
      return r;
    };
    wrappedRunAct.__udHistWrapped = true;
    U.runNpcAction = wrappedRunAct;
  }
})();
