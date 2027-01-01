/* 《红线之上》终极深度扩展 · 统一权力与权限校验（UD power）
   1) powerOf(actor)：由现有职位、部门、层级、辖区、班子分工、status 实时推导 11 项正式权限与非正式影响力。
      纯实时计算、不缓存权限值 —— 升职/调任/停职/退休/死亡当场生效。
   2) checkAction(opts)：12 项校验（身份/职位/组织/目标/目标组织/授权/资源/证据/程序/阻力/风险/成本），
      玩家与 NPC 同一套规则；失败时给出缺什么权、哪个组织有权、能否申请授权、正常反映渠道、协调渠道、上级支持与失败后果。
   3) BUG-01（actionGate 部门拦截读错字段）与 BUG-10（请托 100% 服从与人情过度透支）兼容修复。 */
(function () {
  "use strict";
  var U = window.HX && window.HX.ud;
  if (!U) return;
  var P = U.power = U.power || {};

  P.FORMAL_KEYS = ["decide", "personnel", "fiscal", "resource", "investigate", "info", "meeting", "propose", "approve", "manage", "coordinate"];
  P.FORMAL_NAMES = {
    decide: "正式决策权限", personnel: "人事权限", fiscal: "财政权限", resource: "资源调配权限",
    investigate: "调查权限", info: "信息访问权限", meeting: "会议参与权限", propose: "提案权限",
    approve: "审批权限", manage: "对下属的管理权限", coordinate: "对其他部门的协调权限"
  };
  P.PERM_MIN = { decide: 50, personnel: 50, fiscal: 45, resource: 45, investigate: 45, info: 35, meeting: 35, propose: 10, approve: 45, manage: 30, coordinate: 50 };

  function tlOf(tier) {
    var m = window.TIER_LEVEL || { town: 0, county: 1, city: 2, prov: 3, nation: 4, state: 5 };
    return m[tier] !== undefined ? m[tier] : 0;
  }
  function tierLabel(tier) {
    return (window.TIER_NAME && window.TIER_NAME[tier]) || ({ town: "乡镇", county: "县级", city: "地市级", prov: "省级", nation: "中央部委", state: "中枢" }[tier] || "机关");
  }
  function trackLabel(k) { return U.call("trackName", [k], null) || ({ party: "行政治理线", org: "党务组织线", disc: "纪检监察线", fiscal: "财经发展线", law: "政法安全线", drc: "发展改革线", prop: "宣传舆情线", agri: "农业生态线", social: "民生治理线" }[k] || "综合线"); }

  // NPC 职务 → 部委/条线归属推断（只按架空职务名匹配，不改 NPC 原字段）
  var TITLE_DEPT = [
    ["drc", /发展改革|发改局|发改委|发改主任/], ["miit", /工信|工业和信息/], ["mof", /财政|税务|财政厅|财政所/],
    ["mca", /民政/], ["mee", /生态环境|环保/], ["mot", /交通运输|交通局长/], ["mara", /农业农村|农牧/],
    ["mem", /应急管理|应急办/], ["edu", /教育/], ["nhc", /卫健|卫生|卫生健康/], ["mohrss", /人社|人事与编制|人事司|人力/],
    ["mohurd", /住建|住房|城建/], ["mwr", /水利/], ["mofcom", /商务/], ["mct", /文旅|文化/], ["most", /科技/]
  ];
  function inferDeptFromTitle(title) {
    for (var i = 0; i < TITLE_DEPT.length; i++) if (TITLE_DEPT[i][1].test(title)) return TITLE_DEPT[i][0];
    return null;
  }
  function investOrgName(tier, place) {
    if (tier === "state" || tier === "nation") return "中央监察委员会";
    var p = place || tierLabel(tier);
    return p + "监察委员会（纪检监察机关）";
  }
  P.investOrgName = investOrgName;

  P.powerOf = function (actor) {
    var g = window.G; if (!g) return null;
    var id = U.personId(actor);
    if (id === null) return null;
    var isPc = U.isPcId(id);
    var n = isPc ? null : U.personObj(id);
    if (!isPc && !n) return null;

    var rank, title, tier, tl, deptKey, track, jur, status, alive, active, isHead, isDeputy, isOfficeDir = false;
    var isOrg, isDisc, isDiscLeader, isFiscal, isLaw, isDrc, orgName, deptLabel, name, probity, guile, warm;

    if (isPc) {
      rank = U.fin(g.rank, 0);
      title = U.call("titleOf", [rank], null) || ((window.ROLES && window.ROLES[rank] && window.ROLES[rank].title) || "干部");
      tier = U.call("postTier", [rank], null) || "town";
      tl = tlOf(tier);
      deptKey = U.call("curDeptKey", [], null);
      var dm = (window.DEPT_MAP && deptKey && window.DEPT_MAP[deptKey]) || null;
      track = U.call("curTrackKey", [], null) || (dm && dm.track) || "party";
      jur = g.jur || g.place || (typeof window.jurisNow === "function" ? (U.call("jurisNow", [], {}) || {})[tier] : "") || "";
      alive = true;
      var cust = U.call("playerCustody", [], false) || !!g.ended;
      status = g.ended ? "ended" : (cust ? "custody" : "active");
      active = !cust;
      /* 正职判定：职级口径为主；若岗位称谓本身是明确的「一把手」（如县委书记 / 市长 / 部长，
         修改器自定义职务称谓时也会走到这里），同样按一把手算，不当成副职。 */
      isHead = (rank >= 2 && ((rank % 2 === 0) || rank >= 13) && rank !== 11)
        || /^(?!.*副).*(书记|市长|县长|镇长|省长|区长|部长|主席|议长|总理|议事长)$/.test(String(title || ""));
      isDeputy = (rank >= 1 && !isHead);
      deptLabel = dm ? dm.n : (trackLabel(track));
      isOrg = (track === "org" || deptKey === "mohrss" || /组织|人事/.test(title));
      isDisc = (track === "disc" || /纪检|监察|纪委/.test(title));
      isDiscLeader = isDisc && isHead;
      isFiscal = (track === "fiscal" || deptKey === "mof" || /财政/.test(title));
      isLaw = (track === "law" || /政法|公安|司法/.test(title));
      isDrc = (track === "drc" || deptKey === "drc");
      var placeStr = g.place || (typeof window.rolePlace === "function" ? U.call("rolePlace", [], "") : "") || tierLabel(tier);
      orgName = (tier === "nation" && dm) ? dm.n : (tier === "state" ? "中枢机关" : (placeStr + (dm && rank >= 9 ? ("·" + dm.n) : "机关")));
      name = g.pcName || "你";
      probity = U.clamp(U.fin(g.hidden && g.hidden.integrity, 60) / 100, 0, 1);
      guile = 0.5; warm = U.clamp(U.fin(g.stats && g.stats.popularity, 50) / 100, 0, 1);
    } else {
      rank = U.call("npcGradeRank", [n], 0);
      title = String(n.title || "干部");
      tier = n.tier || "county";
      tl = tlOf(tier);
      alive = n.alive !== false;
      status = n.status || (alive ? "active" : "dead");
      active = alive && status === "active";
      var wt = (window.W_TITLES && window.W_TITLES[tier]) || { chiefs: [], vice: [], depts: [] };
      isHead = wt.chiefs.indexOf(title) >= 0 || (!!wt.vice[0] && title === wt.vice[0]) || /^(镇长|县长|区长|市长|省长|政务院总理|国家主席|全国议会议长|全国协商会议主席)$/.test(title);
      isDeputy = !isHead && (wt.vice.indexOf(title) >= 0 || /^(副镇长|副县长|副区长|副市长|副省长)$/.test(title)) && title !== "议会主任" && title !== "协商会议主席" && title !== "全国议会议长" && title !== "全国协商会议主席";
      isOfficeDir = wt.depts.indexOf(title) >= 0;
      deptKey = inferDeptFromTitle(title);
      var dm2 = (window.DEPT_MAP && deptKey && window.DEPT_MAP[deptKey]) || null;
      isDisc = /纪检|监察|纪委|监察长/.test(title);
      isDiscLeader = /纪委书记$|中枢监察长$|^纪委书记/.test(title);
      isOrg = /组织部长|组织部部长|组织委员|组织部|人事|编制|人社/.test(title);
      if (isDisc) track = "disc";
      else if (/组织/.test(title) && !dm2) track = "org";
      else if (dm2) track = dm2.track;
      else if (/政法|公安|司法|法院|检察/.test(title)) track = "law";
      else if (/宣传|统战/.test(title)) track = "prop";
      else track = "party";
      isFiscal = (track === "fiscal" || deptKey === "mof" || /财政/.test(title));
      isLaw = (track === "law");
      isDrc = (track === "drc" || deptKey === "drc");
      if (isOrg) track = (isDisc ? "disc" : "org");
      jur = n.jur || n.place || "";
      if (isDiscLeader) deptLabel = tier === "state" || tier === "nation" ? "中央监察委员会" : "纪检监察机关";
      else if (/^组织|组织部部长|组织部长/.test(title)) deptLabel = "组织部";
      else deptLabel = dm2 ? dm2.n : (isOrg && deptLabel === undefined ? "组织部" : trackLabel(track));
      orgName = isDisc ? (tier === "state" || tier === "nation" ? "中央监察委员会" : ((jur || tierLabel(tier)) + "监察机关"))
        : (isOrg && !deptKey && !dm2 ? ((jur || tierLabel(tier)) + "组织部")
        : (deptKey && (tier === "nation" || tier === "state") && dm2 ? dm2.n : ((jur || tierLabel(tier)) + (isHead ? "班子" : (deptLabel || "机关")))));
      name = n.name || id;
      probity = U.clamp(U.fin(n.probity, 0.5), 0, 1);
      guile = U.clamp(U.fin(n.persona && n.persona.guile, 0.5), 0, 1);
      warm = U.clamp(U.fin(n.persona && n.persona.warm, 0.5), 0, 1);
    }

    tl = tlOf(tier);
    var headB = isHead ? 1 : (isDeputy ? 0.58 : (isOfficeDir ? 0.3 : 0.08));
    var formal = {};
    if (!active) {
      for (var fk0 = 0; fk0 < P.FORMAL_KEYS.length; fk0++) formal[P.FORMAL_KEYS[fk0]] = 0;
    } else {
      formal.decide = U.clamp(Math.round((isHead ? (44 + tl * 9) : isDeputy ? (22 + tl * 8) : (isOfficeDir ? (10 + tl * 4) : (4 + tl * 3))) * (isDisc ? 0.7 : 1)), 0, 100);
      formal.personnel = U.clamp(Math.round(isOrg ? (isHead ? 66 + tl * 5 : (isDeputy ? 58 + tl * 4 : 28 + tl * 3)) : (isHead ? 40 + tl * 8 : isDeputy ? (12 + tl * 4) : (isOfficeDir ? 12 : 3))), 0, 100);
      formal.fiscal = U.clamp(Math.round(isFiscal ? (isHead ? 64 + tl * 5 : (isDeputy || isOfficeDir) ? 50 + tl * 4 : 22) : (isHead ? 32 + tl * 6 : isDeputy ? 10 + tl * 3 : 2)), 0, 100);
      formal.resource = U.clamp(Math.round(isHead ? 40 + tl * 7 : isDeputy ? 25 + tl * 6 : (isOfficeDir ? 12 : 5)), 0, 100);
      formal.investigate = U.clamp(Math.round(isDiscLeader ? (58 + tl * 8) : isDisc ? (44 + tl * 5) : isLaw ? (36 + tl * 5) : (isHead ? 8 : isDeputy ? 4 : 1)), 0, 100);
      formal.info = U.clamp(Math.round(10 + tl * 9 + (isHead ? 14 : isDeputy ? 8 : 0) + ((isDisc || isOrg) ? 12 : 0) - (isHead || isDeputy || isOfficeDir ? 0 : 4)), 0, 100);
      formal.meeting = U.clamp(Math.round(isHead ? (52 + tl * 7) : isDeputy ? (45 + tl * 7) : (isOfficeDir ? 22 : 5)), 0, 100);
      formal.propose = U.clamp(Math.round(14 + tl * 6 + (isHead ? 25 : isDeputy ? 18 : isOfficeDir ? 8 : 0)), 0, 100);
      formal.approve = U.clamp(Math.round(isHead ? 45 + tl * 8 : isDeputy ? ((isFiscal || isDrc) ? 35 + tl * 6 : 22 + tl * 5) : (isOfficeDir ? 20 : 8 + tl * 3)), 0, 100);
      formal.manage = U.clamp(Math.round(isHead ? 55 + tl * 7 : isDeputy ? 38 + tl * 6 : (isOfficeDir ? 32 : (2 + tl * 2))), 0, 100);
      formal.coordinate = U.clamp(Math.round(rank === 11 ? 88 : (isHead ? 35 + tl * 8 : isDeputy ? 20 + tl * 5 : (isOfficeDir ? 16 : 5 + tl * 2))), 0, 100);
    }

    // 非正式影响力（与职位正式权力分开；退休/失势后仍保留私人网络、声望与信息渠道，随时间缓慢消长）
    var pid = id;
    var edges = isPc ? U.call("pcEdges", [], []) || [] : U.call("bondsOf", [pid], []) || [];
    var strongTies = 0, allyTies = 0, deepTies = 0;
    edges.forEach(function (b) {
      if (!b) return;
      if (U.fin(b.w, 0.5) >= 0.35) strongTies++;
      if (b.type === "ally" || b.type === "sworn" || b.type === "patron") allyTies++;
      if (U.fin(b.w, 0) >= 0.6 || b.type === "kin" || b.type === "patron") deepTies++;
    });
    var relCount = 0;
    if (isPc && g.rel) {
      Object.keys(g.rel).forEach(function (k) { var r = g.rel[k]; if (r && U.fin(r.like, 0) >= 25 && U.fin(r.trust, 0) >= 20) relCount++; });
    }
    var S = U.ensure();
    var graceLedger = S ? U.fin(S.graceLedger[pid], 0) : 0;
    var yearsRet = (!isPc && status === "retire" && n.retireYear) ? Math.max(0, U.absY() - n.retireYear) : 0;
    var retDecay = status === "retire" ? Math.max(0.5, 1 - yearsRet * 0.018) : 1;

    var network = U.clamp(Math.round(Math.min(55, strongTies * 4.2 + allyTies * 5) + warm * 14 + (isPc ? U.fin(g.stats && g.stats.peers, 40) * 0.2 : rank * 1.4)) * retDecay, 0, 100);
    var termsN = !isPc && Array.isArray(n.terms) ? n.terms.length : 1;
    var prestige = U.clamp(Math.round((tl * 9 + (isHead ? 14 : isDeputy ? 9 : 3) + probity * 12 + Math.min(12, termsN * 2) + (status === "retire" ? 6 : 0)) * (status === "retire" ? (0.78 + 0.12 * retDecay) : 1)), 0, 100);
    var faction = U.clamp(Math.round(U.fin(n && n.factionStrength, 0) || (30 + ((U.hash(String((n && n.faction) || (g.faction && g.faction.key) || pid))) % 31)) + (active ? 0 : -12) + (isPc ? U.fin(g.stats && g.stats.peers, 40) * 0.2 : guile * 10)), 0, 100);
    var grace = U.clamp(Math.round(18 + graceLedger * 6 + Math.min(30, allyTies * 5) + warm * 15), 0, 100);
    var channels = U.clamp(Math.round(Math.min(45, deepTies * 4 + relCount * 0.8) + guile * 15 + (isDisc || isOrg ? 22 : 6) + (active ? (tl * 3) : -10)), 0, 100);
    var informal = {
      network: network, prestige: prestige, faction: faction, grace: grace, channels: channels,
      total: Math.round(network * 0.28 + prestige * 0.24 + faction * 0.16 + grace * 0.16 + channels * 0.16)
    };

    // 当前政治处境（只用可计算的公开/自身状态生成，不偷读隐藏 plot 真相）
    var situation = "正常履职";
    var sitTags = [];
    if (!alive) { situation = "已故"; sitTags.push("deceased"); }
    else if (status === "investigate") { situation = "正接受组织审查或谈话了解，正常工作受限"; sitTags.push("underInvestigation"); }
    else if (status === "jailed" || status === "convicted") { situation = "已被采取强制措施或判刑"; sitTags.push("detained"); }
    else if (status === "removed") { situation = "已被免职撤职，不在领导岗位上"; sitTags.push("removed"); }
    else if (status === "retire") { situation = yearsRet <= 1 ? "刚刚退休，社会关系尚在，逐渐离开一线事务" : "退休生活，与旧部偶有往来，逐渐淡出公共事务"; sitTags.push("retired"); }
    else if (status !== "active" && isPc) { situation = "停职/措施期间，正式职权暂停行使"; sitTags.push("suspended"); }
    else if (status !== "active") { situation = status === "transfer" ? "调职待安排或离任交接期" : "目前不在现职领导岗位上"; sitTags.push("inactive"); }
    else if (!isPc && U.fin(n.stress, 0) >= 65) { situation = "在任，但工作压力与内外压力偏大"; sitTags.push("strained"); }

    var can = {};
    for (var ck = 0; ck < P.FORMAL_KEYS.length; ck++) {
      var key0 = P.FORMAL_KEYS[ck];
      can[key0] = formal[key0] >= (P.PERM_MIN[key0] || 40);
    }
    return {
      id: pid, isPc: isPc, name: name, alive: alive, status: status, active: active,
      rank: rank, tier: tier, tierName: tierLabel(tier), level: isPc ? tl : U.fin(n.level, tl),
      title: title, gradeTitle: isPc ? title : (U.call("titleOf", [rank], null) || title),
      deptKey: deptKey, deptName: deptLabel || trackLabel(track), track: track, trackName: trackLabel(track),
      jur: jur, orgName: orgName || deptLabel,
      isHead: isHead, isDeputy: isDeputy, isOfficeDir: isOfficeDir, isOrg: !!isOrg, isDisc: !!isDisc, isDiscLeader: !!isDiscLeader, isFiscal: !!isFiscal, isLaw: !!isLaw,
      formal: formal, can: can, informal: informal,
      topAuthority: isPc && g.power ? Object.assign({}, g.power) : null,
      situation: situation, situationTags: sitTags
    };
  };
  P.powerOfPlayer = function () { return P.powerOf("pc"); };
  P.powerOfNpc = function (id) { return P.powerOf(id); };

  // 哪个组织掌握缺失权限 & 合法路径说明
  function buildGuidance(missing, info, target, opts) {
    var orgHint = "", canApplyAuth = "", normalChannel = "", legalCoord = "";
    var mset = {};
    missing.forEach(function (m) { mset[m] = 1; });
    var isInv = !!mset.investigate;
    var isPer = !!mset.personnel;
    var isFis = !!mset.fiscal;
    var isRes = !!mset.resource;
    var isApp = !!mset.approve;
    var isDec = !!mset.decide;
    var isMeet = !!mset.meeting;
    var isInfo = !!mset.info;
    var isMan = !!mset.manage;
    var isCoo = !!mset.coordinate;

    if (isInv) {
      orgHint = investOrgName(target && target.tier, target && target.jur) + (target && (target.tier === "state" || target.tier === "nation") ? "（中管干部归中央监察委员会管辖）" : "（按干部管理权限与属地管辖受理）");
      canApplyAuth = "调查权来自监察机关法定授权，个人无权申请「私人调查许可」。若你就在纪检监察岗位，可报请本机关负责人按程序审批核查；否则只能提供线索。";
      normalChannel = "可以把线索、时间、地点与知情人写成书面材料，向" + orgHint.split("（")[0] + "反映，或请你的直接上级转交纪检渠道；受理与立案由有管辖权的监察机关决定。";
      legalCoord = "合法渠道是移送线索与协助调查（应监察机关要求提供你职责范围内的账册与证人情况），不能私设调查组或调取他人档案。";
    } else if (isPer) {
      orgHint = (target && (target.tier === "state" || target.tier === "nation") ? "中央组织部门 / 人事与编制管理部" : "各级党委组织部、人事与编制管理部门") + "及党委（党组）会议";
      canApplyAuth = "干部任免由组织部门考察、党委（党组）集体讨论决定。你可以向组织部门或分管上级提交书面推荐意见，但不能凭个人批条绕过任用程序。";
      normalChannel = "按干部选拔任用程序向组织部门推荐人选、如实介绍德能勤绩廉表现，或通过民主推荐、组织谈话反映意见。";
      legalCoord = "可通过分管上级领导或组织部门负责同志正式转达建议，是否采纳由组织程序决定。";
    } else if (isFis) {
      orgHint = "财政部门（财政部或地方财政机关）及本级政府常务会议、预算审查机关";
      canApplyAuth = "可向财政部门申请预算追加、专项经费或临时用款授权，须说明用途与绩效依据，经审核批准后下达。";
      normalChannel = "按预算法度提交用款申请与项目明细，纳入部门预算或预算调整方案报有权机关审议。";
      legalCoord = "可与发改、财政部门联合申报项目资金，或请分管财政的上级领导召集碰头会协调。";
    } else if (isRes || isCoo) {
      orgHint = isCoo ? "共同上级机关（党委政府办公厅/室或分管上级领导）" : "资源所属部门与发展改革等主管部门";
      canApplyAuth = "可向上级申请专项工作或一事一议的临时协调授权；跨部门调拨资源须由共同上级统筹。";
      normalChannel = "发正式商请函、协作函或请示件，说明事项依据与权责划分，由对方单位按内部程序答复。";
      legalCoord = "有合法协调渠道：召开跨部门协调会、组建联合工作组（经上级批准）、签订部门协作协议。";
    } else if (isApp) {
      orgHint = "事项法定审批机关（按职责归属的行政主管部门、财政部门或本级政府）";
      canApplyAuth = "审批签字权随岗位授权而定；可申请「授权委托书」明确代办事项与期限，但最终批准仍须有权岗位。";
      normalChannel = "递交完整申请材料走收件—初审—复核—签批流程，不在程序外夹带私人请托。";
      legalCoord = "可请有审批权限的业务部门受理，你方提供材料与政策说明作为协办。";
    } else if (isDec) {
      orgHint = "本级党委（党组）会议、政府常务会议或更高一级决策机关";
      canApplyAuth = "重大决策权属于集体会议或法定职位。你可向主要负责同志汇报争取上会审议，不能越过程序个人拍板。";
      normalChannel = "起草议题建议与方案说明报送办公部门列入议程，在会上陈述理由供集体讨论表决。";
      legalCoord = "会前与班子成员沟通酝酿、征求相关部门意见都是正当做法，但最终仍以会议决定为准。";
    } else if (isMeet) {
      orgHint = "会议召集机关（党委办公室、政府办公室或会议主持人）";
      canApplyAuth = "可向会议召集人申请以列席身份参加涉及你职责的议题，或在议题讨论时到场作专项汇报。";
      normalChannel = "报送书面汇报材料，请参会负责同志在会上代为反映；会后按传达范围了解会议精神。";
      legalCoord = "请正常参会的同级同志介绍不涉及保密事项的讨论方向（注意打听消息本身也有分寸）。";
    } else if (isInfo) {
      orgHint = "档案形成与保管机关（组织人事档案部门、机要保密室、各业务处室档案柜）";
      canApplyAuth = "可基于履职需要按知悉范围申请临时查阅授权，阅后登记归还；密级档案不因级别高就自动全部开放。";
      normalChannel = "查阅公开发布的公报文件、部门年报与工作总结；内部材料须凭介绍信或领导批阅单查阅。";
      legalCoord = "向材料形成部门发出正式查询函，或在日常工作汇报、联合调研中了解非保密情况。";
    } else if (isMan) {
      orgHint = "被管理对象所属单位负责人及其组织人事部门";
      canApplyAuth = "可请共同上级授权组建临时工作专班或联合检查组，在授权清单范围内调动参与人员。";
      normalChannel = "通过对方的直接领导布置配合事项，不越级直接指挥其他部门下属。";
      legalCoord = "依法办理借调、抽调或联合办公手续（经组织人事部门同意）。";
    } else {
      orgHint = "有管辖权的上级机关或主管部门";
      canApplyAuth = "可向直接上级书面请示，说明事由申请专项授权。";
      normalChannel = "通过正式请示、报告或情况反映渠道逐级上报。";
      legalCoord = "通过单位间正式公函或上级协调机制办理。";
    }
    return {
      missingPerm: missing.slice(),
      orgHint: orgHint,
      canApplyAuth: canApplyAuth,
      normalChannel: normalChannel,
      legalCoord: legalCoord
    };
  }

  function hasFormalPerm(info, perm, minScore) {
    if (!perm) return true;
    if (Array.isArray(perm)) {
      for (var i = 0; i < perm.length; i++) if (hasFormalPerm(info, perm[i], minScore)) return true;
      return false;
    }
    var need = minScore !== undefined && minScore !== null ? minScore : (P.PERM_MIN[perm] || 40);
    return !!(info && info.formal && U.fin(info.formal[perm], 0) >= need);
  }
  P.hasFormalPerm = hasFormalPerm;
  P.missingPerms = function (info, perm, minScore) {
    var list = perm ? (Array.isArray(perm) ? perm : [perm]) : [];
    var out = [];
    // 数组 perm 语义为「任一满足即可」时，只有全缺才算缺
    if (Array.isArray(perm)) {
      if (!hasFormalPerm(info, perm, minScore)) return list.slice();
      return out;
    }
    list.forEach(function (k) { if (!hasFormalPerm(info, k, minScore)) out.push(k); });
    return out;
  };

  // 12 项权限校验（玩家与 NPC 共用）
  // 支持：checkAction({actor, target, kind, perm, minScore, ...}) 或 checkAction(actor, target, kind, extra)
  P.checkAction = function (a, b, c, d) {
    var o;
    if (a && typeof a === "object" && b === undefined && (a.actor !== undefined || a.kind !== undefined || a.perm !== undefined)) {
      o = Object.assign({}, a);
    } else {
      o = Object.assign({}, d || {}, { actor: a, target: b, kind: c });
    }
    var actor = P.powerOf(o.actor);
    var hasTarget = o.target !== undefined && o.target !== null && o.target !== false;
    var target = hasTarget ? P.powerOf(o.target) : null;
    var g = window.G || {};
    var kind = String(o.kind || o.action || "act");
    var permList = o.perm ? (Array.isArray(o.perm) ? o.perm : [o.perm]) : [];
    var checks = [];
    function add(key, label, ok, detail) { checks.push({ no: checks.length + 1, key: key, label: label, ok: !!ok, detail: String(detail || "") }); }

    // 1. 行动者身份
    add("identity", "行动者身份", !!actor, actor ? (actor.name + "（" + (actor.isPc ? "玩家本人" : "在册干部") + "）") : "找不到行动者本人");

    // 2. 当前职位（非 active 一律无正式职位权）
    var officeOk = !!(actor && actor.active && actor.title);
    add("office", "当前职位", officeOk, actor ? (officeOk ? ("现任「" + actor.title + "」") : ("当前状态为「" + actor.situation + "」，不能行使现职正式职权")) : "无职位信息");

    // 3. 组织归属
    var actorDept = actor ? (actor.deptKey || actor.track) : null;
    var orgOk = !!(actor && actor.orgName);
    var orgDetail = actor ? (actor.orgName + " · " + (actor.deptName || trackLabel(actor.track))) : "";
    if (orgOk && o.actorDept) {
      var wantDepts = Array.isArray(o.actorDept) ? o.actorDept : [o.actorDept];
      if (wantDepts.indexOf(actor.deptKey) < 0 && wantDepts.indexOf(actor.track) < 0) {
        orgOk = false;
        orgDetail += "；此事须由「" + wantDepts.map(function (k) { return (window.DEPT_MAP && window.DEPT_MAP[k]) ? window.DEPT_MAP[k].n : k; }).join("或") + "」承办，你不在该承办部门";
      }
    }
    add("org", "组织归属", orgOk, orgDetail);

    // 4. 目标人物
    var tOk = true, tDetail = "本行动不针对特定人物";
    if (hasTarget) {
      if (!target) { tOk = false; tDetail = "目标人物不存在或查无此人"; }
      else if (!target.alive && !o.allowDeadTarget) { tOk = false; tDetail = target.name + "已经去世，不能对其采取生前处置行动"; }
      else {
        tDetail = target.name + "（" + target.title + "，" + target.status + "）";
        if ((permList.indexOf("personnel") >= 0 || kind === "appoint") && target.status !== "active" && target.status !== "retire" && target.status !== "transfer") {
          tOk = false; tDetail += "；其当前状态不适合纳入正常任用程序";
        }
      }
    }
    add("target", "目标人物", tOk, tDetail);

    // 5. 目标人物所在组织与管辖关系
    var tOrgOk = true, tOrgDetail = "无需跨组织管辖核验";
    var crossJur = false, targetHigher = false;
    if (hasTarget && target) {
      tOrgDetail = target.orgName + "（" + (target.jur || target.tierName) + "）";
      var rankGap = target.rank - actor.rank;
      targetHigher = rankGap > 0;
      crossJur = !!(actor.jur && target.jur && actor.jur !== target.jur);
      var strictJur = o.jurStrict !== undefined ? o.jurStrict : (permList.indexOf("investigate") >= 0 || permList.indexOf("personnel") >= 0);
      if (strictJur && targetHigher) {
        tOrgOk = false;
        tOrgDetail += "；对方级别（" + target.gradeTitle + "）高于你（" + actor.gradeTitle + "），越级直接处置管辖关系不成立";
      } else if (strictJur && o.jurStrict === true && crossJur) {
        tOrgOk = false;
        tOrgDetail += "；其属地在「" + target.jur + "」，你的辖区是「" + actor.jur + "」，跨辖区直接行使该项职权会被退回";
      }
    }
    add("targetOrg", "目标人物所在组织", tOrgOk, tOrgDetail);

    // 6. 正式授权
    var minS = o.minScore;
    var hasAuth = true, miss = [];
    if (permList.length) {
      hasAuth = P.hasFormalPerm(actor, o.perm, minS);
      miss = P.missingPerms(actor, o.perm, minS);
    }
    var authDetail = permList.length
      ? permList.map(function (k) { return P.FORMAL_NAMES[k] + " " + (actor ? U.fin(actor.formal[k], 0) : 0) + "（需 " + (minS !== undefined ? minS : (P.PERM_MIN[k] || 40)) + "）"; }).join("，")
      : "私人往来或非正式表达意见不依赖正式授权";
    add("authority", "正式授权", hasAuth, hasAuth ? authDetail : ("缺少：" + miss.map(function (k) { return P.FORMAL_NAMES[k] || k; }).join("、") + "。" + authDetail));

    // 7. 可用资源（精力/经费/健康等现实资源）
    var costObj = typeof o.cost === "number" ? { energy: o.cost } : Object.assign({}, o.cost || {});
    var resOk = true, resDetail = "";
    if (actor && actor.isPc) {
      var eHave = U.fin(g.energy, 100), eNeed = U.fin(costObj.energy, 0);
      if (eNeed > eHave) resOk = false;
      resDetail = "精力 " + Math.round(eHave) + "/" + Math.round(eNeed);
      if (costObj.money) {
        var cash = U.fin(g.money, 0);
        if (g.wealth && typeof g.wealth === "object") cash = U.fin(g.wealth.cash, U.fin(g.wealth.total, 0));
        else if (g.W && typeof g.W === "object") cash = U.fin(g.W.cash, cash);
        if (cash < costObj.money) resOk = false;
        resDetail += "；可用资金 " + Math.round(cash) + "/" + costObj.money;
      }
    } else {
      var nObj = actor ? U.personObj(actor.id) : null;
      var hp = nObj ? U.fin(nObj.health, 70) : 0;
      if (hp < 20) resOk = false;
      resDetail = actor && actor.active ? ("其健康与精力状况尚可支撑行动（健康约 " + Math.round(hp) + "）") : "本人不在可执行状态，无法投入行动资源";
    }
    add("resource", "可用资源", resOk, resDetail || "资源满足");

    // 8. 证据和信息条件
    var evNeed = o.evidenceMin !== undefined && o.evidenceMin !== null ? o.evidenceMin : null;
    var evStrength = 0, evDetail = "本行动不强制要求证据材料";
    if (evNeed !== null) {
      // 证据强度由调用方给出的可用证据列表 + 现有把柄账计算；无证据访问权限不能凭空捏造证据
      if (Array.isArray(o.evidence)) {
        o.evidence.forEach(function (ev) {
          if (!ev) return;
          if (typeof ev === "number") evStrength += ev;
          else if (ev.verified || ev.verifiedState === "verified") evStrength += U.fin(ev.cred, 60) * 0.7 + U.fin(ev.strength, 20) * 0.3;
          else evStrength += U.fin(ev.cred, 40) * 0.35;
        });
      }
      if (target && g.secrets) {
        for (var sid in g.secrets) {
          if (!Object.prototype.hasOwnProperty.call(g.secrets, sid)) continue;
          var s = g.secrets[sid];
          if (s && s.who === target.id && !s.heard && !s.covered) evStrength += Math.min(40, U.fin(s.evidence, 10) * 4);
        }
      }
      if (o.evidenceAccess === false) evStrength = 0;
      evStrength = Math.min(100, Math.round(evStrength));
      evDetail = "可用证据与线索强度约 " + evStrength + "（要求至少 " + evNeed + "）";
    }
    var evOk = evNeed === null || evStrength >= evNeed;
    add("evidence", "证据和信息条件", evOk, evDetail);

    // 9. 组织程序
    var proc = o.procedure || {};
    var procOk = true, procDetail = "常规办理程序";
    if (proc.needMeeting) {
      var canConvene = actor && (actor.formal.meeting >= 45 || actor.formal.propose >= 30 || actor.isHead);
      if (!canConvene || proc.meetingHeld === false) {
        procOk = false;
        procDetail = "该事项须经会议集体讨论决定" + (proc.meetingHeld === false ? "，而目前尚未上会研究" : "，你既没有参会资格也排不上议题") + "，个人无法替代会议拍板";
      } else procDetail = "可按议题申报程序提请会议集体讨论决定（会议表决结果独立计算）";
    }
    if (proc.needProcedureDone && !o.procedureDone) {
      procOk = false;
      procDetail = "法定前置程序尚未完成（如组织考察、审计核实、立案审批、听证公示），须先走完前置程序";
    }
    add("procedure", "组织程序", procOk, procDetail);

    // 10. 潜在阻力（可尝试，阻力大小影响成败与反噬；仅极端封锁且指定 maxResistance 时硬拦）
    var resist = 20;
    if (target && actor) {
      var tPower = target.formal.decide * 0.35 + target.informal.total * 0.65;
      var aPower = actor.formal[permList[0] || "decide"] * 0.4 + actor.informal.total * 0.6;
      resist = U.clamp(Math.round(35 + (tPower - aPower) * 0.7 + (targetHigher ? 18 : 0)), 0, 100);
    } else if (actor) {
      resist = U.clamp(Math.round(30 + (55 - actor.informal.total) * 0.3), 0, 100);
    }
    if (o.resistance !== undefined) resist = U.clamp(Math.round(o.resistance), 0, 100);
    var resiOk = o.maxResistance !== undefined ? resist <= o.maxResistance : true;
    add("resistance", "潜在阻力", resiOk, "潜在阻力估计 " + resist + "/100" + (target && target.formal.meeting >= 45 ? "（对方在班子里有自己的话语与关系网）" : ""));

    // 11. 行动风险（告知玩家风险，不轻易剥夺选择权）
    var baseRisk = o.risk !== undefined ? U.fin(o.risk, 20) : 20;
    var riskVal = U.clamp(Math.round(baseRisk + (resist - 35) * 0.25 + (evOk ? 0 : 15) + (tOrgOk ? 0 : 20) + (authOk(hasAuth) ? 0 : 0)), 0, 100);
    var riskLimit = o.riskLimit !== undefined ? o.riskLimit : 98;
    var riskOk = riskVal <= riskLimit;
    add("risk", "行动风险", riskOk, "预估失败与暴露风险约 " + riskVal + "%" + (riskVal >= 55 ? "（风险偏高，一旦失利容易引火烧身）" : "（风险尚可控）"));

    // 12. 行动成本（人情债、名分折损、冷却间隔等非金钱代价）
    var costOk = true, costParts = [];
    if (costObj.energy) costParts.push("精力 " + costObj.energy);
    if (costObj.money) costParts.push("经费 " + costObj.money);
    if (costObj.favorOn && actor && target) {
      var r0 = actor.isPc ? U.call("getRel", [target.id], null) : null;
      var availFavor = r0 ? U.fin(r0.favor, 0) : 0;
      var needF = U.fin(costObj.favor, 1);
      if (availFavor < needF) {
        costOk = false;
        costParts.push("需动用对方欠你的人情 " + needF + " 份，但人情账上他仅欠你 " + Math.max(0, availFavor) + " 份（继续请托就是透支情分）");
      } else costParts.push("消耗人情 " + needF + " 份（现有人情 " + availFavor + "）");
    }
    if (o.cooldownLeft && o.cooldownLeft > 0) {
      costOk = false;
      costParts.push("同类行动冷却未满，还需间隔 " + o.cooldownLeft + " 个月");
    }
    var costDetail = costParts.length ? costParts.join("；") : "成本较小，主要是时间与精力";
    add("cost", "行动成本", costOk, costDetail);

    var missingPerm = miss.slice();
    // 汇总缺权项：凡因权限/程序未过的，都把相关 perm 列进 missingPerm 以便指引
    if (!hasAuth && !missingPerm.length) missingPerm = permList.slice();
    var g0 = buildGuidance(missingPerm, actor, target, o);

    // 管辖/程序受阻但未列 perm 时也补齐 orgHint 指引
    if (!g0.orgHint && permList.length) {
      var pg = buildGuidance(permList, actor, target, o);
      g0.orgHint = pg.orgHint; g0.canApplyAuth = pg.canApplyAuth; g0.normalChannel = pg.normalChannel; g0.legalCoord = pg.legalCoord;
    }
    var needUpper = (!hasAuth || !tOrgOk || (!procOk && proc.needMeeting) || !orgOk) || resist >= 60;
    var failImpact = "若强行推进不成，可能被上级或相关机关驳回并留下「不懂规矩、越权行事」的评价，损伤组织信任与相关人物关系，并可能抬升纪律与审计关注（按当前局势估算反噬风险约 " + Math.min(95, riskVal + 15) + "%）。";

    var ok = checks.every(function (c) { return c.ok; });
    var firstFail = checks.filter(function (c) { return !c.ok; })[0] || null;
    var reason = ok
      ? ("条件齐备：在「" + (actor ? actor.title : "") + "」职权与现行程序内可以办理，但结果仍受阻力与时机影响。")
      : (firstFail.label + "不满足：" + firstFail.detail);

    var guide = {
      missingPerm: missingPerm,
      missingPermNames: missingPerm.map(function (k) { return P.FORMAL_NAMES[k] || k; }),
      orgHint: g0.orgHint,
      canApplyAuth: g0.canApplyAuth,
      normalChannel: g0.normalChannel,
      legalCoord: g0.legalCoord,
      needUpperSupport: needUpper,
      needUpperText: needUpper ? "需要上级支持或上级机关按管辖权限出面，你个人职位推不动这一层。" : "此事在你可触及的层级内可办，未必需要更高层直接出手。",
      failImpact: failImpact
    };
    return {
      ok: ok, kind: kind, checks: checks,
      failed: checks.filter(function (c) { return !c.ok; }).map(function (c) { return c.key; }),
      firstFail: firstFail ? firstFail.key : null,
      reason: reason, perm: permList.slice(), missingPerm: missingPerm,
      permNames: permList.map(function (k) { return P.FORMAL_NAMES[k] || k; }),
      orgHint: guide.orgHint, canApplyAuth: guide.canApplyAuth, normalChannel: guide.normalChannel,
      legalCoord: guide.legalCoord, needUpper: needUpper, failImpact: guide.failImpact,
      risk: riskVal, resistance: resist, costText: costDetail,
      guide: guide,
      actorPower: actor, targetPower: target
    };
  };
  function authOk(b) { return b; }
  P.checkAction.player = function (opts) { opts = Object.assign({}, opts || {}, { actor: "pc" }); return P.checkAction(opts); };
  P.checkAction.npc = function (npc, opts) { opts = Object.assign({}, opts || {}, { actor: npc }); return P.checkAction(opts); };

  // 把 checkAction 的结果转成可直接显示给玩家的一段完整说明（供 UI/事件卡调用）
  P.explainBlock = function (chk) {
    if (!chk) return "";
    if (chk.ok) return chk.reason;
    var lines = [chk.reason];
    lines.push("缺什么权限：" + (chk.guide.missingPermNames.length ? chk.guide.missingPermNames.join("、") : "管辖范围、会议程序或证据条件尚未到位"));
    lines.push("哪个组织有权限：" + (chk.orgHint || "相关主管机关"));
    lines.push("能否申请授权：" + chk.canApplyAuth);
    lines.push("正常反映程序：" + chk.normalChannel);
    lines.push("合法协调渠道：" + chk.legalCoord);
    lines.push("是否需要上级支持：" + chk.guide.needUpperText);
    lines.push("失败可能的影响：" + chk.failImpact);
    return lines.join("\n");
  };

  // 记录权限变化轨迹（证明职位变化实时触发权限更新；只存历史快照差，不存权威值供判定）
  P.trackPowerChanges = function () {
    var S = U.ensure(); if (!S || !window.G) return;
    var tracked = [];
    if (window.G.npc) {
      ["boss", "disc", "rival"].forEach(function (k) { var p = window.G.npc[k]; if (p && p.wid) tracked.push(p.wid); });
      (window.G.npc.peers || []).forEach(function (p) { if (p && p.wid) tracked.push(p.wid); });
    }
    tracked.push(U.PC_ID());
    tracked.forEach(function (id) {
      var pw = P.powerOf(id); if (!pw) return;
      var sig = [pw.active ? 1 : 0, pw.rank, pw.title, pw.status, pw.deptKey || pw.track, pw.formal.decide, pw.formal.personnel, pw.formal.investigate, pw.formal.approve].join("|");
      var prev = S.powerSig[id];
      if (prev !== undefined && prev !== sig) {
        S.powerChanges.unshift({ id: id, name: pw.name, y: U.absY(), m: (window.G || {}).month || 1, from: prev, to: sig, afterTitle: pw.title, active: pw.active });
        if (S.powerChanges.length > 120) S.powerChanges.length = 120;
      }
      S.powerSig[id] = sig;
    });
  };

  // ---- BUG-01 修复：actionGate 部门不符提示读错字段 ctx.department，且不指程序 ----
  U.wrap("actionGate", null, function (res, args) {
    var a = args[0], ctx = args[1] || {};
    if (!res || res.ok || !a || !a.requiredDepartment) return undefined;
    if (ctx.department === a.requiredDepartment) return undefined;
    var msg = String(res.blockedReason || "");
    if (msg.indexOf("名单上没有你") < 0) return undefined;
    var label = U.call("deptName", [a.requiredDepartment], null) || a.requiredDepartment;
    if (!label || label === "—") label = String(a.requiredDepartment);
    return Object.assign({}, res, {
      blockedReason: "不在那拨人里 — " + label + "名单上没有你（这件事归" + label + "条线承办，你的编制不在这个部门；可发部门协作函请该部门对口同志办理，或向办公室申请转办）"
    });
  });

  // ---- BUG-10 修复：恩情不等于服从，请托要过原则/风险/人情账（不破坏现有探针阳性对照） ----
  function askRate(n, rel, tie) {
    var probity = U.clamp(U.fin(n.probity, 0.5), 0, 1);
    var pRisk = n.persona && n.persona.risk !== undefined ? U.fin(n.persona.risk, 0.5) : (U.fin(n.risk, 50) / 100);
    var pWarm = n.persona && n.persona.warm !== undefined ? U.fin(n.persona.warm, 0.5) : 0.5;
    var rate = 50;
    var favor = U.fin(rel.favor, 0);
    if (favor > 0) rate += Math.min(4, favor) * 10; // 他欠你人情，愿意偿还
    else rate += favor * 6;                        // 已经欠他越多，越不好意思再开口
    rate += (U.fin(rel.trust, 40) - 45) * 0.45 + (U.fin(rel.like, 40) - 45) * 0.3;
    rate += (U.fin(tie && tie.w, 0.6) - 0.6) * 35;
    rate += (pWarm - 0.5) * 20 - (pRisk) * 16;     // 敢冒险、热心肠的更愿意帮
    // 请托内容是压审计/纪律/风闻——正直而有原则的人对灰色请托天然抵触
    rate -= Math.max(0, probity - 0.52) * 75;
    var g = window.G || {};
    var heat = U.fin(g.hidden && g.hidden.audit, 0) + U.fin(g.hidden && g.hidden.discipline, 0);
    rate -= Math.max(0, heat - 70) * 0.25;         // 风声越紧，他越怕沾包
    return U.clamp(Math.round(rate), 12, 92);
  }
  function askRefuseWhy(n, rate, heat) {
    if (U.fin(n.probity, 0.5) >= 0.68) return "他把话听明白了，摇摇头：这种事坏了规矩，我不能拿自己的原则做人情";
    if (heat >= 95) return "他压低了声音：眼下风声太紧，这时候递话上去等于把你我一起架在火上";
    if (U.fin(n.persona && n.persona.risk, 0.5) < 0.35) return "他想了想还是不敢担这个险：万一查下来，递话的人第一个脱不了干系";
    return "他沉吟半晌，只说这事牵扯的人多、再想想办法，没把这句托付应下来";
  }

  U.wrap("polCheck", null, function (res, args) {
    if (!res) return undefined;
    var G0 = args[0], n = args[1], kind = args[2];
    if (kind !== "ask" || !G0 || !n) return undefined;
    var rel = U.call("getRel", [n.id], null);
    if (res.ok) {
      if (rel && U.fin(rel.favor, 0) <= -4) {
        return { ok: false, why: "你前前后后已经欠了他 " + Math.abs(Math.round(rel.favor)) + " 份人情没还，再开口他真为难了（先找机会还一份人情再来）" };
      }
      return undefined;
    }
    // 他欠你大人情（favor>=3）可以破一次例听你开口（仅限「交情不够」这一条；不破在押/冷却/精力门禁）
    if (String(res.why || "").indexOf("交情不够") >= 0 && rel && U.fin(rel.favor, 0) >= 3) {
      return { ok: true, def: U.call("polActDef", ["ask"], null), graceReturn: true };
    }
    return undefined;
  });

  var allowAskOrig = false;
  U.wrap("polAct", function (id, kind) {
    allowAskOrig = false;
    if (kind !== "ask") return undefined; // 其它动作走原函数
    var n = U.call("findNpc", [id], null);
    if (!n) return undefined;
    var chk = U.call("polCheck", [window.G, n, "ask"], null);
    if (!chk || !chk.ok) return undefined; // 交给原函数走原有拒绝 toast
    var g = window.G, rel = U.call("getRel", [n.id], null) || {};
    var tie = U.call("bondBetween", [U.PC_ID(), n.id, "ally"], null) || U.call("bondBetween", [U.PC_ID(), n.id, "sworn"], null) || U.call("bondBetween", [U.PC_ID(), n.id, "patron"], null);
    var rate = askRate(n, rel, tie);
    var roll = null;
    try {
      if (window.HX && HX.d20 && typeof HX.d20.forInteract === "function") {
        roll = HX.d20.forInteract(g, { key: "polAsk", grp: "联络", name: "请托办事" }, n, rel, rate);
      }
    } catch (e) { roll = null; }
    var passed = roll && typeof roll.ok === "boolean" ? roll.ok : (U.rand("ask:" + n.id) * 100 < rate);
    if (passed) { allowAskOrig = true; return undefined; } // 放行原函数结算（含 favor-1 至 -10 与原有数值/提示）
    // 婉拒：不走原函数必成结算，不扣穿 favor，只消耗精力与时间并留下真实原因
    var def = chk.def || { cost: 4, name: "请托办事" };
    g.energy = U.clamp(U.fin(g.energy, 100) - Math.ceil(U.fin(def.cost, 4) / 2), 0, 100);
    g.flags = g.flags || {};
    g.flags.polCd = g.flags.polCd || {};
    g.flags.polCd[n.id + ":ask"] = (U.fin(g.year, 1) * 12 + U.fin(g.month, 1));
    var why = askRefuseWhy(n, rate, U.fin(g.hidden && g.hidden.audit, 0) + U.fin(g.hidden && g.hidden.discipline, 0));
    if (U.fin(rel.favor, 0) > 0 && U.fin(n.probity, 0.5) < 0.68) {
      rel.like = U.clamp(U.fin(rel.like, 0) + 1, -100, 100);
    } else if (U.fin(n.probity, 0.5) >= 0.68) {
      rel.trust = U.clamp(U.fin(rel.trust, 0) - 1, 0, 100);
    }
    var msg = "你向" + n.name + "开口请托，他没应：" + why + "。（他自认帮不了这一回，你的人情账没有透支；此番耗费精力 " + Math.ceil(U.fin(def.cost, 4) / 2) + "，短期内不好再提）";
    U.logRel(n.id, { type: "askRefused", title: "开口请托被婉拒", detail: why, evId: null });
    g.flags.polMsg = { id: n.id, t: msg };
    U.call("pushLog", ["政治往来·请托办事（" + n.name + "）" + msg, "up"], null);
    U.call("toast", [msg.slice(0, 48)], null);
    U.call("save", [], null);
    U.call("render", [], null);
    return { __udStop: true, ret: { ok: false, refused: true, rate: rate, msg: msg } };
  }, function (ret, args) {
    if (allowAskOrig && args[1] === "ask") {
      allowAskOrig = false;
      var n = U.call("findNpc", [args[0]], null);
      if (n) U.logRel(n.id, { type: "askOk", title: "开口请托，他应了", detail: n.name + "答应替你递话办事，你欠下他一份人情", delta: { favor: -1 }, graceDelta: -1 });
    }
    return undefined;
  });

  // 更新菜单说明：不再承诺「立刻见效」
  try {
    var pa = window.POL_ACTS;
    if (pa && pa.length) {
      for (var pi = 0; pi < pa.length; pi++) {
        if (pa[pi] && pa[pi].key === "ask") {
          pa[pi].desc = "请盟友/靠山/门生替你递话、压一压审计或抬一手口碑。他要看你们的情分与手头风险（也看他自己讲不讲这个规矩），并非有求必应；若他应下，你欠下他一份人情（人情 -1）。";
        }
      }
    }
  } catch (e) { U.noteErr("polActsDesc", e); }
})();
