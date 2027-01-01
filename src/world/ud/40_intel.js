/* 《红线之上》终极深度扩展 · 完整信息差、秘密、消息传播与档案证据系统（UD intel）
   对应指令第六部分 6.1（10 类信息）、6.2（10 类渠道与版本失真/刻意误导/保密）、6.3（证据档案与访问权限）。
   原则：真实世界事实不直接等于 NPC 认知或玩家已知；传闻与误导有来源、渠道、版本与可信度；
        职位高不自动获得全部档案；无权限时不返回原件内容，篡改与材料真实性质未核验前不向玩家直标。 */
(function () {
  "use strict";
  var U = window.HX && window.HX.ud;
  if (!U || !U.power || !U.plots) return;
  var P = U.power, Pl = U.plots;
  var Intel = U.intel = U.intel || {};

  // ---------------- 6.1 十类信息分类 ----------------
  U.INFO_TYPES = [
    { k: "worldFact", n: "真实世界事实", credBase: 100, note: "客观底层真值；除非被公开通报、亲见或正式核验，不直接给玩家" },
    { k: "witnessed", n: "玩家亲眼见到的事实", credBase: 88, note: "玩家本人亲历所见，含视角局限但来源最硬" },
    { k: "heard", n: "玩家听到的消息", credBase: 52, note: "他人转述给玩家的消息，可信度取决于说话人与渠道" },
    { k: "npcKnown", n: "NPC知道的事实", credBase: 70, note: "某 NPC 基于其身份与经历掌握的情况（不自动共享给玩家）" },
    { k: "verifiedEvidence", n: "经过验证的证据", credBase: 90, note: "经正式程序核验确认的证据或结论" },
    { k: "rumor", n: "未经证实的传闻", credBase: 38, note: "风言风语与未坐实说法" },
    { k: "concealed", n: "故意隐瞒的信息", credBase: 50, note: "知情者因利益/恩情/恐惧刻意捂住不说的事实" },
    { k: "misinfo", n: "错误信息", credBase: 45, note: "传播失真、误听误信形成的错误说法（听者不自知）" },
    { k: "forged", n: "被伪造的信息", credBase: 48, note: "人为编造或篡改的材料与说法（表面可包装得很像真的）" },
    { k: "lateFound", n: "事后才被发现的信息", credBase: 78, note: "事情过去多年后才浮出水面、此前无人知晓的内情" }
  ];
  var INFO_MAP = {};
  U.INFO_TYPES.forEach(function (t) { INFO_MAP[t.k] = t; });
  Intel.infoTypeInfo = function (k) { return INFO_MAP[k] || INFO_MAP.rumor; };

  // ---------------- 6.2 十类传播渠道 ----------------
  U.CHANNELS10 = [
    { k: "formalDoc", n: "正式文件", speedMonths: 1, secrecy: 2, credBase: 86, completeness: 92, distortion: 0.03, reach: "scope" },
    { k: "orgMeeting", n: "组织会议", speedMonths: 1, secrecy: 2, credBase: 80, completeness: 86, distortion: 0.05, reach: "scope" },
    { k: "workReport", n: "工作汇报", speedMonths: 1, secrecy: 2, credBase: 76, completeness: 80, distortion: 0.09, reach: "up" },
    { k: "privateTalk", n: "私下交谈", speedMonths: 0, secrecy: 1, credBase: 56, completeness: 62, distortion: 0.16, reach: "bonds" },
    { k: "coworker", n: "同事交流", speedMonths: 0, secrecy: 1, credBase: 50, completeness: 56, distortion: 0.2, reach: "scope" },
    { k: "family", n: "家庭关系", speedMonths: 0, secrecy: 1, credBase: 64, completeness: 68, distortion: 0.12, reach: "kin" },
    { k: "network", n: "人际网络", speedMonths: 1, secrecy: 0, credBase: 48, completeness: 50, distortion: 0.24, reach: "bonds" },
    { k: "media", n: "媒体报道", speedMonths: 0, secrecy: 0, credBase: 72, completeness: 58, distortion: 0.1, reach: "public" },
    { k: "investDoc", n: "调查材料", speedMonths: 1, secrecy: 3, credBase: 84, completeness: 94, distortion: 0.04, reach: "case" },
    { k: "publicNotice", n: "公开公告", speedMonths: 0, secrecy: 0, credBase: 95, completeness: 72, distortion: 0.01, reach: "public" }
  ];
  var CH_MAP = {};
  U.CHANNELS10.forEach(function (c) { CH_MAP[c.k] = c; });
  Intel.channelInfo = function (k) {
    if (CH_MAP[k]) return CH_MAP[k];
    for (var i = 0; i < U.CHANNELS10.length; i++) if (U.CHANNELS10[i].n === k) return U.CHANNELS10[i];
    return CH_MAP.coworker;
  };

  function Sroot() {
    var S = U.ensure(); if (!S) return null;
    if (!S.intel || typeof S.intel !== "object") S.intel = {};
    var I = S.intel;
    if (!I.packets || typeof I.packets !== "object") I.packets = {};
    if (!Array.isArray(I.packetOrder)) I.packetOrder = [];
    if (!I.npcIntel || typeof I.npcIntel !== "object") I.npcIntel = {};
    if (!Array.isArray(I.conceals)) I.conceals = [];
    if (!Array.isArray(I.intelLog)) I.intelLog = [];
    if (!I.evLinks || typeof I.evLinks !== "object") I.evLinks = {}; // evId -> 关联的 packetIds
    return I;
  }

  // 由 src / channel / cred 推断信息类型（给事件 playerIntel 补 10 类标签）
  function inferInfoType(src, channelKey, cred) {
    var s = String(src || "");
    if (/核验|核查结论|经查明|鉴定/.test(s)) return "verifiedEvidence";
    if (/亲眼|亲眼见|单位工作异常|切身/.test(s)) return "witnessed";
    if (/通报|公告|邸报|公示|正式文件|组织会议/.test(s) || channelKey === "publicNotice" || channelKey === "gazette") return "worldFact";
    if (channelKey === "investDoc" || channelKey === "调查材料") return "npcKnown";
    if (U.fin(cred, 50) < 45) return "rumor";
    return "heard";
  }
  Intel.inferInfoType = inferInfoType;

  // 包装 U.evKnow：新写入的 playerIntel 自动补 infoType / channel / version，绝不改动已有条目的原文
  if (!U.evKnow.__udIntelTagged) {
    var origKnow = U.evKnow;
    var wrappedKnow = function (evOrId, key, text, src, cred, meta) {
      var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
      var beforeLen = ev && ev.playerIntel ? ev.playerIntel.length : 0;
      var beforeSame = null;
      if (ev) { for (var i = 0; i < ev.playerIntel.length; i++) if (ev.playerIntel[i].k === (key || "")) beforeSame = ev.playerIntel[i]; }
      var r = origKnow(evOrId, key, text, src, cred);
      if (ev && ev.playerIntel) {
        var k = key || ("t_" + U.hash(text || ""));
        for (var j = 0; j < ev.playerIntel.length; j++) {
          var it = ev.playerIntel[j];
          if (it && it.k === k) {
            if (!it.infoType || (meta && meta.infoType)) it.infoType = (meta && meta.infoType) || inferInfoType(src, meta && meta.channel, cred !== undefined ? cred : it.cred);
            if (meta && meta.channel && !it.channel) it.channel = meta.channel;
            if (!it.channel) it.channel = Intel.channelInfo((meta && meta.channel) || "").n;
            if (meta && meta.version !== undefined) it.version = meta.version;
            else if (it.version === undefined) it.version = 1;
            if (it.verifiedState === undefined) it.verifiedState = (it.infoType === "verifiedEvidence" ? "verified" : (it.infoType === "worldFact" ? "public" : "unverified"));
            break;
          }
        }
      }
      return r;
    };
    wrappedKnow.__udIntelTagged = true;
    U.evKnow = wrappedKnow;
  }

  // 给历史/外部写入的 playerIntel 补齐 infoType（幂等、不读取也不改变 unknown）
  Intel.tagEventIntel = function (evOrId) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (!ev || !ev.playerIntel) return 0;
    var n = 0;
    ev.playerIntel.forEach(function (it) {
      if (it && !it.infoType) { it.infoType = inferInfoType(it.src, it.channel, it.cred); it.channel = it.channel || "私下交谈"; it.version = it.version || 1; it.verifiedState = (it.infoType === "verifiedEvidence" ? "verified" : (it.infoType === "worldFact" ? "public" : "unverified")); n++; }
    });
    return n;
  };

  // ---------------- 玩家信息边界与分级视图 ----------------
  // 玩家从某事件能看到的全部信息：只含 known 与 playerIntel（绝不包含 unknown / secret 键名与值）
  Intel.playerViewOfEvent = function (evOrId) {
    var ev = typeof evOrId === "string" ? U.evGet(evOrId) : evOrId;
    if (!ev) return null;
    Intel.tagEventIntel(ev);
    var intelItems = ev.playerIntel.map(function (it) {
      var ti = Intel.infoTypeInfo(it.infoType);
      return {
        k: it.k, text: it.text, src: it.src, cred: it.cred, y: it.y, m: it.m,
        infoType: it.infoType, infoTypeLabel: ti.n, channel: it.channel || "私下交谈",
        version: it.version || 1, verifiedState: it.verifiedState || "unverified"
      };
    });
    // 关联证据也只列玩家已知存在/看过的材料摘要，未接触原件的不泄露内容
    var evDocs = [];
    (ev.evidenceIds || []).forEach(function (id) {
      var d = Pl.evidenceGet(id);
      if (!d) { if (ev.playerRelated) evDocs.push({ id: id, lost: true, label: "一份已无法找到原件的旧材料" }); return; }
      if (d.playerSeen || d.knownToPc) {
        evDocs.push({ id: d.id, label: d.label, custodyOrg: d.custodyOrg, verified: d.verified, disputed: d.disputed, lost: !!d.lost, accessMin: d.accessMin });
      }
    });
    return {
      id: ev.id, kind: ev.kind, title: ev.title, status: ev.status, stage: ev.stage,
      at: ev.at, y: ev.at && ev.at.y, m: ev.at && ev.at.m,
      causeKnown: ev.playerRelated || ev.known.length > 0, cause: ev.cause, // 起因仅作公开背景概述（不含秘密真凶名）
      known: (ev.known || []).slice(),
      playerIntel: intelItems,
      evidence: evDocs,
      actions: (ev.actions || []).map(function (a) { return { id: a.id, label: a.label, cost: a.cost, risk: a.risk }; }),
      result: ev.result ? { code: ev.result.code, label: ev.result.label, text: ev.result.text, y: ev.result.y, m: ev.result.m } : null,
      hiddenCount: (ev.unknown || []).length // 只告诉玩家「还有多少内情没摸清」的数量，不给内容
    };
  };

  // ---------------- 6.2 信息包（事实母本 → 各渠道各接收人的不同版本） ----------------
  Intel.packetCreate = function (opts) {
    var I = Sroot(); if (!I || !opts) return null;
    var S = U.ensure();
    var pid = "PK" + (++S.seq);
    var infoType = opts.infoType || (opts.truth === "fabricated" ? "forged" : "worldFact");
    var pkt = {
      id: pid,
      topicKey: opts.topicKey || ("topic_" + pid),
      factText: String(opts.factText || opts.text || ""), // 真实母本（内部真值层，绝不直接渲染给玩家）
      publicText: opts.publicText !== undefined ? String(opts.publicText) : null, // 公开渠道允许披露的口径（无则按保密裁剪）
      evId: opts.evId || null,
      people: (opts.people || []).slice(),
      originFrom: opts.fromId || null, // 最初源头（NPC id / "pc" / "org"）
      infoType: infoType,              // 真实信息性质（如 forged / worldFact / npcKnown）
      baseTruth: opts.truth || (infoType === "forged" ? "fabricated" : "verified"),
      cred: U.clamp(U.fin(opts.cred, 70), 5, 99),
      secrecy: U.clamp(U.fin(opts.secrecy, 1), 0, 3), // 0 公开 / 1 内部 / 2 机密 / 3 绝密办案
      createdYm: U.ym(), createdY: U.absY(), createdM: (window.G || {}).month || 1,
      expireMonths: U.fin(opts.expireMonths, 18),
      deliberateMislead: !!opts.mislead, // 源头就带着误导目的包装
      spreadCount: 0, versionsMade: 1,
      maxSpread: opts.maxSpread !== undefined ? opts.maxSpread : 90
    };
    I.packets[pid] = pkt;
    I.packetOrder.unshift(pid);
    // 上限 90 个活跃信息包，淘汰最旧且已无秘密价值的
    while (I.packetOrder.length > 90) {
      var drop = I.packetOrder.pop();
      delete I.packets[drop];
      for (var nid in I.npcIntel) {
        if (Object.prototype.hasOwnProperty.call(I.npcIntel, nid) && I.npcIntel[nid]) delete I.npcIntel[nid][drop];
      }
      for (var ek in I.evLinks) {
        if (Object.prototype.hasOwnProperty.call(I.evLinks, ek) && I.evLinks[ek]) I.evLinks[ek] = I.evLinks[ek].filter(function (x) { return x !== drop; });
      }
    }
    if (pkt.evId) {
      I.evLinks[pkt.evId] = I.evLinks[pkt.evId] || [];
      if (I.evLinks[pkt.evId].indexOf(pid) < 0) I.evLinks[pkt.evId].push(pid);
    }
    return pkt;
  };
  Intel.packetGet = function (pid) { var I = Sroot(); return I ? (I.packets[pid] || null) : null; };

  // 刻意隐瞒判定：发送者 sender 是否对接收者 receiver 捂住 pkt 不说
  function isConcealing(I, senderId, receiverId, pkt) {
    if (!senderId || !receiverId) return false;
    for (var i = 0; i < I.conceals.length; i++) {
      var c = I.conceals[i];
      if (c.senderId === senderId && (c.targetId === receiverId || c.targetId === "*") && (c.topicKey === pkt.topicKey || c.packetId === pkt.id) && c.untilYm >= U.ym()) return true;
    }
    return false;
  }
  Intel.setConceal = function (senderId, receiverIdOrAll, topicKeyOrPacketId, months, reason) {
    var I = Sroot(); if (!I) return false;
    senderId = U.personId(senderId);
    if (!senderId) return false;
    I.conceals = I.conceals.filter(function (c) { return c.untilYm >= U.ym(); });
    I.conceals.push({ senderId: senderId, targetId: receiverIdOrAll || "*", topicKey: topicKeyOrPacketId || null, packetId: null, untilYm: U.ym() + U.fin(months, 12), reason: String(reason || "刻意隐瞒") });
    // 明确 topicKey / packetId 兼容
    var last = I.conceals[I.conceals.length - 1];
    if (I.packets[topicKeyOrPacketId]) { last.packetId = topicKeyOrPacketId; last.topicKey = null; }
    if (I.conceals.length > 80) I.conceals.splice(0, I.conceals.length - 80);
    return true;
  };

  // 接收者是否有资格接触某保密级别的信息
  function secrecyAllowed(receiverId, pkt, ch) {
    var pw = P.powerOf(receiverId);
    if (!pw || !pw.alive) return false;
    if (pkt.secrecy === 0 || ch.secrecy === 0) return true;
    if (ch.k === "investDoc" || pkt.secrecy >= 3) return (pw.formal.investigate >= 50 && pw.active) || (U.isPcId(receiverId) && pw.formal.investigate >= 50);
    if (pkt.secrecy === 2) return (pw.active && pw.formal.info >= 35) || pw.formal.investigate >= 45 || ch.k === "family";
    return true;
  }

  // 版本失真生成器：返回 {text, infoType, truth, cred, completeness, version}
  // 基于：渠道完整度/失真率、发送者性格与立场（对目标有怨/被授意误导）、保密删减、随机传播走样
  function makeVersion(I, pkt, senderObj, receiverId, ch, opts) {
    opts = opts || {};
    var salt = "ver:" + pkt.id + ":" + (senderObj ? U.personId(senderObj) : "sys") + ":" + receiverId + ":" + ch.k + ":" + U.ym() + ":" + U.fin(opts.nonce, 0);
    var u = U.rand(salt);
    var senderId = senderObj ? U.personId(senderObj) : null;
    var sm = senderObj && !U.isPcId(senderId) ? U.personaModel(senderObj) : null;
    var prevItem = senderId ? (I.npcIntel[senderId] && I.npcIntel[senderId][pkt.id]) : null;
    // 发送者手里拿的是他自己听来的版本（多跳后就不再是 factText 原文了）
    var baseText = prevItem ? prevItem.text : (ch.secrecy === 0 && pkt.publicText ? pkt.publicText : pkt.factText);
    var completeness = prevItem ? prevItem.completeness : (ch.secrecy === 0 && pkt.publicText ? ch.completeness : 100);
    completeness = Math.min(completeness, ch.completeness) - Math.round(U.rand(salt + ":c") * 10);

    // 判断是否刻意误导：上游被授意误导、或发送者本身对涉及的目标人物有旧怨且心术不正（概率性夹带私货）
    var hostileIntent = pkt.deliberateMislead || opts.mislead === true;
    if (!hostileIntent && sm && pkt.people.length) {
      var targetNpc = U.personObj(pkt.people[0]);
      if (targetNpc && !U.isPcId(pkt.people[0]) && senderId !== pkt.people[0]) {
        var nr = U.npcRelGet(senderId, pkt.people[0]);
        var grudge = nr ? U.fin(nr.grudge, 0) : 0;
        if ((grudge > 30 || (pkt.deliberateMislead)) && sm.probity < 0.5 && U.rand(salt + ":h") < (0.25 + grudge * 0.004)) hostileIntent = true;
      }
    }

    // 保密等级裁剪：低权限或正式渠道只给公开口径/删减口径
    var pwR = P.powerOf(receiverId);
    var cutBySecrecy = pkt.secrecy >= 2 && (!pwR || pwR.formal.info < 40) && ch.reach !== "kin";
    if (cutBySecrecy && pkt.publicText) { baseText = pkt.publicText; completeness = Math.min(completeness, ch.completeness); }

    var text = String(baseText || "");
    var infoType = pkt.infoType === "forged" ? "forged" : (ch.k === "publicNotice" || ch.k === "formalDoc" ? "npcKnown" : "npcKnown");
    var truth = pkt.baseTruth === "fabricated" ? "fabricated" : "verified";
    var distorted = false, misled = false;

    if (hostileIntent && U.rand(salt + ":m") < 0.62) {
      // 刻意误导：把中性/局部表述往更严重的方向扭，或删掉背景前提
      text = twistTone(text, true, pkt);
      truth = "misleading";
      infoType = "misinfo";
      misled = true;
      distorted = true;
      completeness -= 18;
    } else {
      var dP = ch.distortion + (prevItem ? 0.07 : 0) + (sm ? (sm.guile - 0.5) * 0.08 : 0);
      if (u < dP) {
        text = twistTone(text, false, pkt);
        truth = truth === "verified" ? "distorted" : truth;
        distorted = true;
        if (truth !== "fabricated" && U.rand(salt + ":it") < 0.4) infoType = "misinfo";
      } else if (completeness < 66 && U.rand(salt + ":cut") < 0.65) {
        // 不完整传播：截断细节、省掉前因后果
        text = trimIncomplete(text);
        truth = "partial";
        completeness -= 12;
      }
    }
    if (pkt.infoType === "forged" && ch.k === "investDoc") infoType = "forged"; // 假材料作为物证被呈上时其载体是伪造材料（人未必识破）
    if (ch.k === "publicNotice" || ch.k === "formalDoc") infoType = (pkt.infoType === "forged" ? "forged" : "npcKnown");

    completeness = U.clamp(completeness, 20, 100);
    var cred = U.clamp(Math.round(ch.credBase * 0.6 + U.fin(pkt.cred, 60) * 0.3 + (U.rand(salt + ":cr") - 0.5) * 16 - (misled ? 4 : 0)), 8, 96);
    var version = (prevItem ? U.fin(prevItem.version, 1) : 1) + (distorted || cutBySecrecy ? 1 : 0) + (prevItem ? 1 : 0);

    return { text: text, infoType: infoType, truth: truth, cred: cred, completeness: completeness, version: Math.max(1, version), distorted: distorted, misled: misled, cutBySecrecy: cutBySecrecy };
  }

  function trimIncomplete(text) {
    var s = String(text || "");
    if (s.length <= 22) return s;
    var cut = s.slice(0, Math.max(14, Math.floor(s.length * 0.58)));
    cut = cut.replace(/[，、；：]+$/, "");
    return cut + "……（后半截原委传话的人没交代清）";
  }
  function twistTone(text, hostile, pkt) {
    var s = String(text || "");
    // 去掉「尚待核实/未必/可能」等保留词，把不确定性说满
    var hadHedge = /尚待核实|未必|不一定|听说|传闻|可能|似/.test(s);
    s = s.replace(/（[^）]*未必[^）]*）/g, "").replace(/，尚待核实/g, "").replace(/未必属实/g, "八九不离十").replace(/可能只是/g, "分明就是").replace(/有人说是/g, "不少人咬定");
    if (/查无实据|没有问题|予以澄清/.test(s) && hostile) {
      s = s.replace(/查无实据/g, "暂时没查到硬把柄").replace(/没有问题/g, "没当场查出问题");
      return s + "——话传到后头，听着倒像是另有内情没抖出来";
    }
    if (hadHedge && s.indexOf("·传") < 0) return s.replace(/。?$/, "") + "（传到这儿，说话的口气比原话肯定了不少）";
    return s.replace(/。?$/, "") + (hostile ? "，而且听他话的口气，这里头牵扯的只怕不止表面这一点" : "，不过具体细节各人说法还有些出入");
  }

  // NPC 是否相信手里这条消息（确认偏误 + 对消息源的亲疏 + 自身城府/谨慎）
  Intel.npcBelieves = function (npcId, item, aboutId) {
    if (!item) return false;
    var n = U.personObj(npcId); if (!n) return false;
    var m = U.personaModel(n);
    var p = U.fin(item.cred, 50) / 100 * 0.55 + 0.18;
    if (aboutId) {
      var nr = U.npcRelGet(npcId, aboutId);
      if (nr) {
        if (nr.like < -15 || nr.grudge > 25) p += 0.16 * m.guile + 0.1; // 讨厌的人出负面传闻更易信
        else if (nr.like > 25) p -= 0.16 * m.warm; // 亲近的人会替对方打折扣
      }
    }
    if (item.infoType === "verifiedEvidence" || item.verified) p += 0.25;
    if (item.infoType === "rumor") p -= 0.15;
    p -= m.weights.cautious * 0.12;
    return U.rand("bel:" + npcId + ":" + U.hash(item.text || "") + ":" + U.ym()) < U.clamp(p, 0.05, 0.97);
  };

  // 核心传播：沿指定渠道把信息包传给若干接收者，每人写入自己独有的版本 S.npcIntel[rid][pid]
  Intel.transmit = function (packetOrId, channelKey, senderId, receiverIds, opts) {
    var I = Sroot(); if (!I) return { sent: 0, delivered: [] };
    var pkt = typeof packetOrId === "string" ? I.packets[packetOrId] : packetOrId;
    if (!pkt) return { sent: 0, delivered: [] };
    opts = opts || {};
    var ch = Intel.channelInfo(channelKey);
    senderId = senderId ? U.personId(senderId) : null;
    var sObj = senderId ? U.personObj(senderId) : null;
    var list = Array.isArray(receiverIds) ? receiverIds : [];
    var delivered = [], refused = 0, concealed = 0;

    for (var i = 0; i < list.length && delivered.length < U.fin(opts.maxDeliver, 40); i++) {
      var rid = U.personId(list[i]);
      if (!rid || rid === senderId) continue;
      var rObj = U.personObj(rid);
      if (!U.isPcId(rid) && (!rObj || rObj.alive === false)) continue;

      // 保密/权限门槛（私下传播机密时被拦下或只听到片言只语）
      if (!secrecyAllowed(rid, pkt, ch) && ch.reach !== "public") {
        refused++;
        // 完全无资格者也可能听到一句被删减的外围风闻（并非原秘密）
        if (!U.chance(0.22, "leakFrag:" + pkt.id + ":" + rid + ":" + U.ym())) continue;
      }
      if (senderId && isConcealing(I, senderId, rid, pkt)) { concealed++; continue; }

      var ver = makeVersion(I, pkt, sObj, rid, ch, opts);
      // 可信度进一步受「谁说的」影响：接收者对发送者的信任
      if (senderId && !U.isPcId(rid)) {
        var sr = U.npcRelGet(rid, senderId);
        if (sr) ver.cred = U.clamp(Math.round(ver.cred + U.fin(sr.trust, 0) * 0.14 + U.fin(sr.like, 0) * 0.06), 5, 98);
      }
      I.npcIntel[rid] = I.npcIntel[rid] || {};
      I.npcIntel[rid][pkt.id] = {
        id: pkt.id, topicKey: pkt.topicKey, evId: pkt.evId, aboutId: pkt.people[0] || null,
        text: ver.text, infoType: ver.infoType, cred: ver.cred, completeness: ver.completeness,
        version: ver.version, channel: ch.k, channelName: ch.n, fromId: senderId,
        atYm: U.ym(), y: U.absY(), m: (window.G || {}).month || 1,
        truthInternal: ver.truth, // 内部用于事后「事后才发现被误导」对照（不向玩家 UI 直渲）
        distorted: ver.distorted, misled: ver.misled, cutBySecrecy: ver.cutBySecrecy
      };
      // 每人最多 35 条信息包认知，淘汰最旧非核查类的
      boundNpcIntel(I, rid);
      pkt.spreadCount++;
      delivered.push({ id: rid, text: ver.text, cred: ver.cred, version: ver.version, infoType: ver.infoType, channel: ch.n });

      // 写入 NPC 个人认知细账（knownBy）：与 beliefOf 联动更新
      if (!U.isPcId(rid) && pkt.people[0] && !U.isPcId(pkt.people[0])) {
        var isNeg = /问题|不干净|违规|查实|批评|处分|失误/.test(ver.text);
        if (isNeg && U.chance(Intel.npcBelieves(rid, { cred: ver.cred, infoType: ver.infoType }, pkt.people[0]) ? 0.85 : 0.12, "belUpd:" + rid + pkt.id + U.ym())) {
          U.learnAbout(rid, pkt.people[0], { issueStrength: ver.cred, source: ch.n + "听来的说法" }, 0.35);
        }
      }
    }

    // 若玩家在本次接收名单中，按「玩家实际听到的版本」写入事件 playerIntel（绝不替换为母本）
    var pcOut = null;
    for (var j = 0; j < list.length; j++) {
      if (U.isPcId(list[j]) || list[j] === "pc") {
        if (I.npcIntel[U.PC_ID()] && I.npcIntel[U.PC_ID()][pkt.id]) {
          var pcItem = I.npcIntel[U.PC_ID()][pkt.id];
          pcOut = Intel.givePlayerFromItem(pkt, pcItem, ch, senderId ? U.personName(senderId) : "有关方面");
        }
        break;
      }
    }
    return { sent: delivered.length, refused: refused, concealed: concealed, delivered: delivered, playerItem: pcOut };
  };

  function boundNpcIntel(I, rid) {
    var m = I.npcIntel[rid]; if (!m) return;
    var ks = Object.keys(m);
    if (ks.length <= 35) return;
    ks.sort(function (a, b) { return U.fin(m[a].atYm, 0) - U.fin(m[b].atYm, 0); });
    for (var i = 0; i < ks.length - 35; i++) delete m[ks[i]];
  }

  // 把某 NPC 手里那条信息转成玩家获得的消息（infoType = heard/rumor，保留该版本原文与失真）
  Intel.givePlayerFromItem = function (pkt, item, ch, fromLabel) {
    var I = Sroot(); if (!I || !item) return null;
    var infoType = "heard";
    if (item.infoType === "verifiedEvidence") infoType = "verifiedEvidence";
    else if (ch.k === "investDoc" || ch.k === "formalDoc") infoType = "npcKnown"; // 不直标 forged/misinfo：玩家只知道这是从案卷/文件渠道听到的说法，真伪待核
    else if (U.fin(item.cred, 50) < 44 || item.truthInternal === "distorted" || item.truthInternal === "partial") infoType = item.cred < 40 ? "rumor" : "heard";
    else if (ch.k === "publicNotice" || ch.k === "formalDoc") infoType = "worldFact";

    var key = "pi_" + pkt.id + "_" + U.hash((item.fromId || "") + ch.k + item.text.slice(-12)).toString(36);
    var srcText = (fromLabel || "旁人") + "通过「" + ch.n + "」告诉你的（第 " + item.version + " 版转述）";
    var targetEv = pkt.evId ? U.evGet(pkt.evId) : null;
    if (targetEv) {
      U.evKnow(targetEv, key, item.text, srcText, item.cred, { infoType: infoType, channel: ch.n, version: item.version });
    }
    I.intelLog.unshift({ y: U.absY(), m: (window.G || {}).month || 1, ym: U.ym(), pktId: pkt.id, evId: pkt.evId, text: item.text, infoType: infoType, channel: ch.n, src: fromLabel || "旁人", cred: item.cred, version: item.version });
    if (I.intelLog.length > 140) I.intelLog.length = 140;
    return { k: key, text: item.text, infoType: infoType, cred: item.cred, channel: ch.n, version: item.version, src: srcText };
  };

  // 玩家主动向某 NPC 打听某事件/话题（走该 NPC 自己脑子里的版本 + 意愿判定，不读真相母本）
  Intel.askNpcAbout = function (npcId, topicOrEvId, opts) {
    var I = Sroot(); if (!I) return { ok: false, why: "世界未就绪" };
    opts = opts || {};
    var n = U.personObj(npcId);
    if (!n || n.alive === false) return { ok: false, why: "对方已不在世，问不到了" };
    var rel = getRel(n.id);
    var pw = P.powerOf(n);
    // 找到该 NPC 持有的与话题/事件/人物相关的条目
    var m = I.npcIntel[n.id] || {}, found = null;
    Object.keys(m).forEach(function (k) {
      var it = m[k];
      if (!it) return;
      var pkt = I.packets[it.id];
      var match = it.topicKey === topicOrEvId || it.evId === topicOrEvId || it.aboutId === topicOrEvId || (pkt && pkt.topicKey === topicOrEvId);
      if (match && (!found || it.atYm > found.atYm)) found = it;
    });
    if (!found) {
      // 他确实不知道：坦白说不知道，绝不现编
      return { ok: false, knows: false, why: n.name + "想了想，说他真不知道这桩事的具体内情，不敢乱嚼舌头。" };
    }
    var pkt = I.packets[found.id];
    // 意愿：信任度、关系类型、秘密等级、对方是否被要求保密（conceal）、谨慎性格
    var r = U.npcRelGet(n.id, U.PC_ID());
    // NPC→玩家好感用玩家关系账与边权综合近似（getRel 是玩家对 NPC；玩家对 NPC 好不等于 NPC 对玩家好，检查 patron/ally 边与 rel.like）
    var aff = U.fin(rel.like, 0) * 0.5 + U.fin(rel.trust, 0) * 0.3 + (getBondW(n.id, U.PC_ID()) * 30);
    var mdl = U.personaModel(n);
    var secPenalty = pkt ? (pkt.secrecy * 14) : 10;
    var willScore = aff - secPenalty + mdl.warm * 25 - mdl.weights.cautious * 30;
    var told = willScore >= 28 || (opts.forceTell && willScore >= 8);
    // 检查是否对该话题有对玩家保密意图（玩家是他的政敌/被隐瞒对象）
    var concealed = false;
    if (pkt) {
      for (var ci = 0; ci < I.conceals.length; ci++) {
        var cc = I.conceals[ci];
        if (cc.senderId === n.id && (cc.targetId === U.PC_ID() || cc.targetId === "*") && cc.untilYm >= U.ym() && (cc.packetId === pkt.id || cc.topicKey === pkt.topicKey)) concealed = true;
      }
    }
    if (concealed || !told) {
      return { ok: true, told: false, why: n.name + "端起茶盏岔开了话头，只说你眼下别多打听这些，真有什么组织上会有说法（他知情，但不愿对你说）。" };
    }
    var ch = Intel.channelInfo(found.channel || "privateTalk");
    var out = Intel.givePlayerFromItem(pkt || { id: found.id, evId: found.evId, people: [found.aboutId].filter(Boolean) }, found, ch, n.name);
    // 关系反馈：愿意跟你说实话，信任/了解微增；若他事后被查出说的版本失真，信任惩罚由事后核验机制处理
    U.touchRel(n.id, { like: 1, trust: 2, known: 2 }, n.name + "私下跟你透了些他听来的消息（信息渠道：" + ch.n + "）", { type: "shareIntel" });
    return { ok: true, told: true, item: out, fromNpc: { id: n.id, name: n.name }, channel: ch.n, cred: out ? out.cred : found.cred };
  };

  function getBondW(aId, bId) {
    var bs = U.call("bondsOf", [aId], []) || [];
    for (var i = 0; i < bs.length; i++) if ((bs[i].a === aId && bs[i].b === bId) || (bs[i].a === bId && bs[i].b === aId)) return U.fin(bs[i].w, 0.5);
    return 0;
  }

  // 按渠道自动圈定接收人（受认知范围限制，不全知全图）
  Intel.audienceFor = function (pkt, ch, senderId, opts) {
    opts = opts || {};
    var g = window.G; if (!g || !g.world) return [];
    var all = (g.world.npcs || []).filter(function (n) { return n && n.alive !== false; });
    var sender = senderId ? U.personObj(senderId) : null;
    var pwS = sender ? P.powerOf(sender) : null;
    var limit = U.fin(opts.limit, ch.reach === "public" ? 120 : 26);
    if (ch.reach === "public") return all.map(function (n) { return n.id; });
    if (ch.reach === "kin" && sender) {
      var kinIds = (U.call("bondsOf", [sender.id], []) || []).filter(function (b) { return b.type === "kin" || b.type === "inlaw"; }).map(function (b) { return b.a === sender.id ? b.b : b.a; });
      return kinIds;
    }
    if (ch.reach === "bonds" && sender) {
      var bIds = (U.call("bondsOf", [sender.id], []) || []).map(function (b) { return b.a === sender.id ? b.b : b.a; }).filter(function (id) { return id && !U.isPcId(id); });
      return bIds.slice(0, limit);
    }
    // scope：同辖区/同系统/相近层级的人优先，有机缘交集的优先
    var sJur = sender && (sender.jur || sender.place);
    var scored = [];
    all.forEach(function (n) {
      if (senderId && n.id === senderId) return;
      var pwN = P.powerOf(n);
      if (!pwN || !pwN.alive) return;
      if (pkt.secrecy >= 3 && pwN.formal.investigate < 45) return;
      var sc = 0;
      if (sJur && (n.jur === sJur || n.place === sJur)) sc += 3;
      if (pwS && Math.abs(pwN.rank - pwS.rank) <= 2) sc += 2;
      if (getBondW(n.id, senderId || "") > 0) sc += 4;
      if (pkt.people && pkt.people.indexOf(n.id) >= 0) sc += 1; // 当事人自己有切身体察
      sc += (U.hash("aud:" + pkt.id + ":" + n.id) % 5);
      if (sc >= 4) scored.push({ id: n.id, sc: sc });
    });
    scored.sort(function (a, b) { return b.sc - a.sc; });
    return scored.slice(0, limit).map(function (x) { return x.id; });
  };

  // 月度信息自然扩散：秘密小圈子沿私下/网络缓慢外溢并逐跳失真，官方通报走会议/公告
  Intel.monthTick = function () {
    var I = Sroot(); if (!I) return;
    var now = U.ym();
    // 清理过期 conceal
    I.conceals = I.conceals.filter(function (c) { return c.untilYm >= now; });
    var pids = I.packetOrder.slice(0, 40);
    pids.forEach(function (pid) {
      var pkt = I.packets[pid]; if (!pkt) return;
      if (now - pkt.createdYm > U.fin(pkt.expireMonths, 18)) return;
      if (pkt.spreadCount >= pkt.maxSpread) return;
      var salt = "mt:" + pid + ":" + now;
      if (U.rand(salt) > 0.42) return;
      // 秘密信息在私人间扩散
      var ch = pkt.secrecy >= 2 ? CH_MAP.privateTalk : (U.rand(salt + ":ch") < 0.5 ? CH_MAP.coworker : CH_MAP.network);
      var senders = [];
      // 优先让已知情的 NPC 当二传手（他的版本再传一次 → 版本号与失真继续累加）
      for (var nid in I.npcIntel) {
        if (Object.prototype.hasOwnProperty.call(I.npcIntel, nid) && I.npcIntel[nid] && I.npcIntel[nid][pid] && !U.isPcId(nid)) senders.push(nid);
      }
      if (!senders.length && pkt.originFrom && !U.isPcId(pkt.originFrom)) senders.push(pkt.originFrom);
      if (!senders.length) return;
      var sId = senders[Math.floor(U.rand(salt + ":s") * senders.length) % senders.length];
      var snd = U.personObj(sId);
      if (!snd || snd.alive === false) return;
      var sm = U.personaModel(snd);
      // 谨慎/重诺者不爱传秘密闲话
      var talkP = 0.45 + sm.guile * 0.3 - sm.weights.cautious * 0.35 + sm.weights.affectionate * 0.1;
      if (!U.chance(U.clamp(talkP, 0.08, 0.85), salt + ":talk")) return;
      var aud = Intel.audienceFor(pkt, ch, sId, { limit: 6 });
      Intel.transmit(pkt, ch.k, sId, aud, { maxDeliver: 4, nonce: pkt.spreadCount + Math.floor(U.rand(salt + ":n") * 1000) });
    });
  };

  // 年终清理：清理已不在名册（连死者档案都移除）的 NPC 个人认知表，控制 300 年存档体积
  U.onMonth(function () {
    var g = window.G;
    if (!g || !g.world || (g.month || 1) !== 12) return;
    var I = Sroot(); if (!I) return;
    var valid = {};
    (g.world.npcs || []).forEach(function (x) { if (x && x.id) valid[x.id] = 1; });
    Object.keys(I.npcIntel).forEach(function (id) {
      if (!valid[id]) { delete I.npcIntel[id]; return; }
      boundNpcIntel(I, id);
    });
    if (I.conceals.length) I.conceals = I.conceals.filter(function (c) { return c.untilYm >= U.ym(); });
  });
  U.onMonth(Intel.monthTick);

  // 事后发现「原来当年听到的是错的」：核验后的真相反馈修正 NPC 认知账并留 lateFound 记录
  Intel.correctNpcBelief = function (npcId, pktId, truthText, sourceLabel) {
    var I = Sroot(); if (!I || !I.npcIntel[npcId] || !I.npcIntel[npcId][pktId]) return false;
    var old = I.npcIntel[npcId][pktId];
    if (old.truthInternal === "verified" && !old.distorted && !old.misled) return false;
    old.prevText = old.text; old.prevWrong = true;
    old.text = String(truthText || old.text);
    old.infoType = "lateFound";
    old.cred = 88; old.completeness = Math.max(80, old.completeness || 60);
    old.channelName = "事后核查反馈"; old.y = U.absY(); old.m = (window.G || {}).month || 1; old.atYm = U.ym();
    old.correctedFrom = { text: old.prevText, src: sourceLabel || "后续正式核查" };
    U.learnAbout(npcId, old.aboutId, { issueStrength: 30, source: "事后核查澄清" }, 0.5);
    return true;
  };

  // ---------------- 6.3 档案与证据管理：核验、篡改、鉴定、调阅流转、灭失、权限视图 ----------------
  var TEXT_TEMPLATES = {
    fabricated: "反映材料称：相关人员在任内经手事项中「问题不小」，用了多处推断性措辞；文中列举的情况没有附具体原始凭证，主要靠传闻式转述拼成。",
    exaggerated: "反映材料称：相关人员在推进几项具体工作时存在偏差和冒进，措辞明显偏重，多次出现「一贯如此」「性质恶劣」等定性字眼，但事例的时间与环节写得较笼统。",
    selective: "反映材料摘录了相关人员在两次不同场合的表态与拍板片段，重点呈现其中对己不利的几句话；材料没有附上当时完整的会议纪要和前后背景。",
    realMalicious: "反映材料列明了某项具体业务的时间、经办环节、涉及单据编号与经手人线索，细节扎实，指向明确的审批与资金往来记录，具备逐一调档比对的条件。",
    mistakePoliticized: "反映材料把一项改革推进中的具体工作失误上升定性为「立场与担当问题」，对照了上级文件的原则性条款，但当时试点的授权文件没有被一并附上。",
    taintedSource: "反映材料由辗转渠道送来，落款与最初提供者交代得含糊；所附几页材料系抄录转印件，注明「原件暂不便出示」，个别字迹与格式前后不一。",
    unfairProcedure: "反映材料所述事项有明确事实指向和时间地点，但材料整理与初核过程明显仓促，个别调查笔录缺少被谈话人签字确认，取证程序留有瑕疵。"
  };
  Intel.evidenceTextFor = function (mt) { return TEXT_TEMPLATES[mt] || TEXT_TEMPLATES.selective; };

  // 确保每份证据有面向读者的正文 doc.text（不含真实 materialType 名称）与篡改内痕 forensicTrail
  Intel.ensureDocFields = function (doc) {
    if (!doc) return null;
    if (!doc.text) doc.text = TEXT_TEMPLATES[doc.materialType] || (String(doc.raw || "").replace(/^[^：]{2,8}：/, ""));
    if (!Array.isArray(doc.tamperTrail)) doc.tamperTrail = []; // 篡改操作内部痕迹（只有鉴定通过才揭露给查阅人）
    if (doc.tamperDetected === undefined) doc.tamperDetected = false; // 是否已被勘验识破篡改
    if (doc.knownToPc === undefined) doc.knownToPc = !!doc.playerSeen;
    if (doc.lost === undefined) doc.lost = false;
    if (!doc.verifyCount) doc.verifyCount = 0;
    return doc;
  };

  // 覆写包装 evidenceCreate（在 Plots.evidenceCreate 后补字段），旧调用完全兼容
  if (!Pl.evidenceCreate.__udIntelWrapped) {
    var origEC = Pl.evidenceCreate;
    var wrappedEC = function (opts) {
      var d = origEC(opts);
      if (d) { Intel.ensureDocFields(d); if (opts && opts.text) d.text = String(opts.text); if (opts && opts.knownToPc) d.knownToPc = true; }
      return d;
    };
    wrappedEC.__udIntelWrapped = true;
    Pl.evidenceCreate = wrappedEC;
    Plots_expose();
  }
  function Plots_expose() { if (U.plots) U.plots.evidenceCreate = Pl.evidenceCreate; }

  // 覆写 canAccessEvidence：失散/灭失档案不可调阅；其余沿用 31_plot 的权限判断
  if (!Pl.canAccessEvidence.__udIntelWrapped) {
    var origCA = Pl.canAccessEvidence;
    var wrappedCA = function (actor, doc) {
      Intel.ensureDocFields(doc);
      if (!doc) return { ok: false, why: "档案不存在" };
      if (doc.lost) return { ok: false, why: "这份材料已在多年保管流转中散佚灭失，保管单位查无原件（仅有目录卡片残留）" };
      return origCA(actor, doc);
    };
    wrappedCA.__udIntelWrapped = true;
    Pl.canAccessEvidence = wrappedCA;
    Plots_expose();
  }

  // 玩家视图：无权限绝不返回 text/raw，也绝不返回 materialType / 未鉴定的 tampered 标记
  Intel.evidenceViewForPlayer = function (docId) {
    var doc = Pl.evidenceGet(docId);
    Intel.ensureDocFields(doc);
    if (!doc) return { ok: false, why: "卷宗里找不到这份材料（可能已归档销毁或从未立卷）", docExists: false };
    var chk = Pl.canAccessEvidence("pc", doc);
    if (!chk.ok) {
      return { ok: false, id: doc.id, label: doc.label, why: chk.why, custodyOrg: doc.custodyOrg, lost: !!doc.lost, canApplyAuth: true };
    }
    doc.playerSeen = true; doc.knownToPc = true;
    var statusTxt = "尚未核验";
    if (doc.verified === "verified") statusTxt = doc.disputed ? "部分核实，仍有争议" : "经核实属实";
    else if (doc.verified === "partial") statusTxt = "部分情节得到印证，另有部分说法存疑";
    else if (doc.verified === "disproved") statusTxt = "经核查不能成立（查无实据）";

    return {
      ok: true, id: doc.id, label: doc.label,
      text: doc.text, // 当前版本正文（被篡改过的就是篡改后的版本！原文不会并排列出）
      credLabel: doc.cred >= 75 ? "形式上看较为扎实" : (doc.cred >= 50 ? "看着有几分依据，细节待核" : "来源与内容都显得单薄"),
      cred: doc.cred, // 纸面可信度印象（非核验结论）
      verified: doc.verified, verifiedLabel: statusTxt,
      disputed: !!doc.disputed,
      // tampered 仅在已鉴定识破时告诉玩家，否则标 null（玩家不知道有没有被动过手脚）
      tamperedKnown: doc.tamperDetected ? true : null,
      custodyOrg: doc.custodyOrg, accessMin: doc.accessMin,
      history: (doc.history || []).slice(),
      sourceLabel: doc.source,
      formedAt: doc.at ? (doc.at.y + "年" + doc.at.m + "月") : "年代不详"
    };
  };

  // 让玩家知悉某份证据的存在（如经人递送、单位公开归档、相关人主动交出）
  Intel.markEvidenceKnownToPc = function (docOrId, how) {
    var doc = typeof docOrId === "string" ? Pl.evidenceGet(docOrId) : docOrId;
    Intel.ensureDocFields(doc);
    if (!doc) return false;
    doc.knownToPc = true;
    if (how) doc.history.push({ y: U.absY(), m: (window.G || {}).month || 1, text: "你为知悉该材料的存在：" + how });
    return true;
  };

  // 正式核验/勘验一份证据：受权限程序、材料真实性质、篡改伪装与核验人能力共同决定（不保证必得真相）
  Intel.evidenceVerify = function (docId, verifier, opts) {
    var doc = Pl.evidenceGet(docId);
    Intel.ensureDocFields(doc);
    if (!doc) return { ok: false, why: "证据不存在" };
    if (doc.lost) return { ok: false, why: "原件已经灭失，无法核验" };
    opts = opts || {};
    var vId = verifier ? U.personId(verifier) : "pc";
    var pw = P.powerOf(vId);
    if (!pw) return { ok: false, why: "核验人身份无效" };
    var isPc = U.isPcId(vId);

    // 权限与程序：纪检办案权限可直接核；有 info 权限可本部门核对；无权限只能按程序「提请有管辖权部门核验」（受理有门槛）
    var direct = pw.active && ((pw.isDisc && pw.formal.investigate >= 50) || pw.formal.investigate >= 55 || pw.formal.info >= 55);
    var accepted = true, viaText = "";
    if (direct) {
      viaText = "由本人职权范围内组织核对（信息/调查权限达标）";
    } else {
      // 提请有管辖权部门核验：本人可正式申请（提出申请是权利），部门是否受理看材料线索质量与来源
      var reqChk = P.checkAction({ actor: vId, target: null, kind: "requestVerify", perm: "propose", minScore: 15, risk: 10 });
      if (reqChk && !reqChk.ok && pw.formal.info < 20) {
        accepted = false;
        return { ok: false, appliedOnly: true, why: "你现在的职级与岗位权限提出正式核验申请难以进入承办流程（" + reqChk.reason + "）。可先请有承办权限的部门或领导出面提出，或补充更具体的凭证线索。" };
      }
      var intakeScore = U.fin(doc.cred, 50) * 0.6 + (doc.disputed ? 0 : 8) + (isPc ? pw.informal.prestige * 0.25 : 0) - (doc.lost ? 50 : 0);
      if (intakeScore < (opts.minIntake || 28)) {
        accepted = false;
      }
      if (!accepted) {
        doc.history.push({ y: U.absY(), m: (window.G || {}).month || 1, text: "有人提请对该材料核验，承办部门认为线索过于单薄未予立项核查" });
        return { ok: true, accepted: false, why: "核验申请已登记，但承办部门认为现有材料过于笼统、缺乏可比对的具体线索，暂未启动正式核验（可补充实证后再次申请）。" };
      }
      viaText = "由承办部门受理后按核查程序调档比对";
    }

    // 真实核验结论（内部真值 vs 核验发现能力）
    var mt = doc.materialType;
    var detectPower = direct ? (0.72 + pw.formal.info * 0.002 + pw.informal.channels * 0.0015) : 0.58;
    if (opts.forensic) detectPower += 0.18; // 技术勘验提高发现篡改/伪造概率
    detectPower = U.clamp(detectPower, 0.35, 0.96);

    var conclusion, text;
    var mtBase = {
      fabricated: 0.88, taintedSource: 0.62, exaggerated: 0.7, mistakePoliticized: 0.75,
      realMalicious: 0.84, selective: 0.68, unfairProcedure: 0.72
    }[mt] || 0.65;
    var pRight = U.clamp(mtBase * detectPower + 0.12, 0.3, 0.96);
    var salt = "evver:" + doc.id + ":" + U.fin(doc.verifyCount, 0) + ":" + (direct ? "d" : "r");

    if (mt === "fabricated") {
      conclusion = U.chance(pRight, salt + ":a") ? "disproved" : (U.chance(0.6, salt + ":b") ? "partial" : "verified");
    } else if (mt === "realMalicious") {
      conclusion = U.chance(pRight, salt + ":a") ? "verified" : (U.chance(0.65, salt + ":b") ? "partial" : "disproved");
    } else if (mt === "exaggerated" || mt === "selective" || mt === "unfairProcedure") {
      conclusion = U.chance(0.82, salt + ":a") ? "partial" : (U.chance(0.5, salt + ":b") ? "verified" : "disproved");
    } else if (mt === "taintedSource") {
      conclusion = U.chance(0.52, salt + ":a") ? "disproved" : (U.chance(0.75, salt + ":b") ? "partial" : "verified");
    } else { // mistakePoliticized
      conclusion = U.chance(0.72, salt + ":a") ? "partial" : (U.chance(0.6, salt + ":b") ? "disproved" : "verified");
    }

    // 篡改识破判定（独立于事实核验）：即使结论写 partial/verified，伪造拼接处可能被技术勘验发现
    var tamperFound = false;
    if (doc.tampered) {
      if (U.chance(detectPower * (opts.forensic ? 1.0 : 0.78), salt + ":tf")) {
        tamperFound = true; doc.tamperDetected = true;
        if (mt === "fabricated" && conclusion !== "disproved") conclusion = "disproved";
      }
    }

    doc.verified = conclusion;
    doc.verifyCount = U.fin(doc.verifyCount, 0) + 1;
    doc.disputed = (conclusion === "partial") || (mt === "selective" || mt === "exaggerated" || mt === "unfairProcedure");
    doc.cred = U.clamp(conclusion === "verified" ? Math.max(doc.cred, 78) : (conclusion === "disproved" ? Math.min(doc.cred, 30) : doc.cred), 5, 96);
    if (conclusion === "verified" || conclusion === "disproved") doc.custodyOrg = "监察/组织核查案卷室（核验归档）";

    var labelMap = { verified: "经核验属实", partial: "部分属实、部分存疑或夸大", disproved: "经核验不能成立" };
    text = doc.label + "：" + labelMap[conclusion];
    if (tamperFound) text += "；经技术勘验，发现该材料存在人为涂改/拼接伪造痕迹";
    else if (doc.tampered && conclusion !== "verified") text += "；其来源与形式要件仍有难以排除的疑点";
    text += "（核验途径：" + viaText + "）";

    doc.history.push({ y: U.absY(), m: (window.G || {}).month || 1, text: text });
    // 玩家若是申请人或本人核验 → 同步写进相关事件 playerIntel（infoType=verifiedEvidence）
    if (isPc || opts.tellPlayer) {
      if (doc.originEv && U.evGet(doc.originEv)) {
        U.evKnow(doc.originEv, "evver_" + doc.id + "_" + doc.verifyCount, text, viaText, 88, { infoType: "verifiedEvidence", channel: direct ? "调查材料" : "调查材料" });
      }
      var I = Sroot();
      I.intelLog.unshift({ y: U.absY(), m: (window.G || {}).month || 1, ym: U.ym(), docId: doc.id, text: text, infoType: "verifiedEvidence", channel: "调查材料", src: viaText, cred: 90, version: 1 });
      if (I.intelLog.length > 140) I.intelLog.length = 140;
      // 若玩家对这份材料的相关人掌握情报发生反转，记入事后信息 lateFound
      if (conclusion === "disproved" && doc.people && doc.people[0]) {
        var tg = U.personObj(doc.people[0]);
        if (tg) {
          var relEv = doc.originEv ? U.evGet(doc.originEv) : null;
          if (relEv) U.evHistory(relEv, "lateFound", "事后核查才弄明白：" + tg.name + "在这份材料上是被错怪/冤枉的一方");
        }
      }
    }
    // 关联事件的 evidence 摘要 cred 同步更新
    if (doc.originEv) {
      var ev = U.evGet(doc.originEv);
      if (ev && ev.evidence) ev.evidence.forEach(function (x) { if (x && x.id === doc.id) x.cred = doc.cred; });
    }
    return { ok: true, accepted: true, conclusion: conclusion, label: labelMap[conclusion], tamperFound: tamperFound, via: viaText, text: text, ver: doc.verified };
  };

  // 篡改/加工一份证据：内部写入新正文文本与 tamperTrail；普通 history 只记例行版本更新，不暴露篡改字眼
  Intel.evidenceTamper = function (docId, tamperer, opts) {
    var doc = Pl.evidenceGet(docId);
    Intel.ensureDocFields(doc);
    if (!doc || doc.lost) return { ok: false, why: "材料不在或已灭失" };
    opts = opts || {};
    var tId = tamperer ? U.personId(tamperer) : null;
    var pw = tId ? P.powerOf(tId) : null;
    // 有保管/信息渠道权限者更容易接触原件篡改；普通人只能找内部人代笔
    var touchP = pw && pw.active ? U.clamp(0.45 + pw.formal.info * 0.004 + pw.informal.channels * 0.003, 0.2, 0.92) : 0.35;
    if (!opts.alwaysSucceed && !U.chance(touchP, "tamp:" + doc.id + ":" + U.ym())) {
      return { ok: false, why: "保管与登记环节看得紧，没能接触到可以动手的原件版本" };
    }
    var cleanPrev = doc.text;
    doc.text = String(opts.newText || (doc.text.replace(/未附[^。]*。/g, "并已调取相关凭证附卷。").replace(/传闻式转述/g, "多名知情人一致指认") + "（补充附件：几份经重新誊抄整理的说明材料）"));
    doc.tampered = true;
    doc.disputed = false; // 伪造者会把材料上看得见的破绽抹平，表面更「干净」
    doc.cred = U.clamp(doc.cred + 6, 5, 94);
    doc.tamperTrail.push({ y: U.absY(), m: (window.G || {}).month || 1, by: tId, prevText: cleanPrev, how: String(opts.how || "改写关键段落并补入拼接附件") });
    doc.history.push({ y: U.absY(), m: (window.G || {}).month || 1, text: "承办人按补充说明材料对卷宗文本作了一次归档整理（形成版本更新）" });
    return { ok: true, id: doc.id, cred: doc.cred };
  };

  // 档案移交/调卷：权限与程序检查，改变保管单位（可在多年以后换地方重新找到档案）
  Intel.evidenceTransfer = function (docId, actor, toOrg) {
    var doc = Pl.evidenceGet(docId);
    Intel.ensureDocFields(doc);
    if (!doc) return { ok: false, why: "材料不存在" };
    if (doc.lost) return { ok: false, why: "原件已散佚，无档可移" };
    var aId = U.personId(actor || "pc");
    var pw = P.powerOf(aId);
    if (!pw || !pw.active) return { ok: false, why: "当前状态无正式调卷与移交权限" };
    var can = (pw.isDisc && pw.formal.investigate >= 45) || pw.formal.info >= 50 || pw.formal.approve >= 55;
    if (!can) return { ok: false, why: "调卷与跨单位移交档案需要档案信息权限（50）或纪检监察办案权限（45）或审批权限（55），你目前权限不够，可请有权限的部门发函调卷" };
    var oldOrg = doc.custodyOrg;
    doc.custodyOrg = String(toOrg || (P.investOrgName(pw.tier, pw.jur) + "档案室"));
    doc.history.push({ y: U.absY(), m: (window.G || {}).month || 1, text: "经正式手续调卷/移交：由「" + oldOrg + "」转交至「" + doc.custodyOrg + "」（经办：" + U.personName(aId) + "）" });
    return { ok: true, custodyOrg: doc.custodyOrg, prevOrg: oldOrg };
  };

  // 年度档案自然灭失/散佚（少量高龄档案因撤并、受潮、年代久远而消失，非定向剧情杀证据）
  Intel.evidenceYearlyDecay = function () {
    var S = U.ensure(); if (!S || !S.evidence) return { lostCount: 0 };
    var nowAbs = U.absY(), lostIds = [];
    Object.keys(S.evidence).forEach(function (id) {
      var d = S.evidence[id]; if (!d || d.lost) return;
      Intel.ensureDocFields(d);
      var ageY = nowAbs - U.fin(d.at && d.at.y, nowAbs);
      // 与玩家直接相关（玩家已亲眼持有副本）或已核实在办重要案卷衰减更低；保留至少一部分老档案供翻案但绝不无限全留
      var pLose = ageY >= 12 ? Math.min(0.09, (ageY - 11) * 0.006) : 0;
      if (d.verified === "verified" && d.custodyOrg.indexOf("案卷") >= 0) pLose *= 0.35; // 正式归档案卷保存好得多
      if (d.playerHeldCopy) pLose *= 0.15;
      if (pLose > 0 && U.chance(pLose, "evloss:" + d.id + ":" + nowAbs)) {
        d.lost = true;
        d.history.push({ y: nowAbs, m: 1, text: "档案保管机构清理核查时发现：该卷宗因年代久远、历次机构撤并移交散佚，原件已无法找到（仅存目录登记）" });
        lostIds.push(d.id);
      }
    });
    return { lostCount: lostIds.length, lostIds: lostIds };
  };
  U.onMonth(function () { if ((window.G || {}).month === 1) Intel.evidenceYearlyDecay(); });

  // 把第 3 阶段已存在的证据与事件统一补齐字段（幂等月结调用）
  U.onMonth(function () {
    var S = U.ensure(); if (!S) return;
    if (S.evidence) Object.keys(S.evidence).forEach(function (k) { Intel.ensureDocFields(S.evidence[k]); });
    U.evList(function (e) { return (e.playerIntel || []).some(function (it) { return it && !it.infoType; }); }).forEach(function (e) { Intel.tagEventIntel(e); });
  });
})();
