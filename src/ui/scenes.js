/* ============================================================
   HX.assets —— 场景视觉资产的唯一取用入口（V9.0）
   ------------------------------------------------------------
   · 所有界面取图都走这里：HX.assets.img/banner/forXxx，禁止散落硬编码路径。
   · 匹配一律按规则（地名/行业/阶段/关键词），禁止随机配图。
   · 素材缺失时给占位底纹，不报错、不破版。
   ============================================================ */
(function (root) {
  "use strict";
  if (!root || !root.document) return;
  var E = (typeof root.esc === "function") ? root.esc : function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var LIB = root.HX_SCENE_LIB || [];
  var BY_ID = {};
  LIB.forEach(function (it) { BY_ID[it.id] = it; });

  var PROV_SCENE = {
    zhongjing: "cap-panorama",
    jianglan: "prov-inland",
    donghai: "port-city",
    haiyun: "prov-coastal",
    xichuan: "resource-city",
    zhongzhou: "industrial-city",
    beiyuan: "industrial-city",
    lingnan: "prov-coastal",
    yunling: "resource-city",
    nanze: "prov-coastal"
  };

  function byId(id) { return BY_ID[id] || null; }
  function list(cat) { return cat ? LIB.filter(function (x) { return x.cat === cat; }) : LIB.slice(); }
  function url(id) { return "assets/scenes/" + id + ".jpg"; }
  /* 国旗：assets/flags/<国家id>.png（512×320，原创几何徽记）；取不到时由界面回退到配色条 */
  function flagUrl(id) { return "assets/flags/" + id + ".png"; }
  /* 十国首都专属实景：intl-cap-<国家id>，未登记时返回空串由调用方兜底 */
  function intlCap(id) { var k = "intl-cap-" + id; return BY_ID[k] ? k : ""; }
  /* 实景首都图加载失败时回退程序矢量图（探测已验过可加载，此处只兜异常） */
  function capErr(im, id) {
    try {
      var uri = root.HX && HX.intlArt ? HX.intlArt.capitalUri(id) : "";
      if (uri) { im.onerror = null; im.src = uri; return; }
    } catch (e) { }
    try { im.classList.add("hxa-miss"); im.removeAttribute("src"); } catch (e) { }
  }

  function img(id, o) {
    o = o || {};
    var it = byId(id);
    if (!it) { if (/^story-/.test(id)) it = { id: id, tags: ["剧情插画"] }; else return ""; }
    var X = root.HX && root.HX.extArt;
    var capM = /^intl-cap-(.+)$/.exec(id);
    /* 程序化矢量首都图（source:"svg"）：由 HX.intlArt 生成 data URI，零请求、零外链；
       外部交付实景（HX.extArt kind:"cap"）探到后自动改用 JPG，并在同屏重画一次。 */
    if (it.source === "svg" && capM) {
      var capId = capM[1];
      if (X && X.has("cap", capId)) {
        return '<img class="hxa-img' + (o.cls ? " " + o.cls : "") + '" src="' + X.url("cap", capId) + '" alt="' + E(it.tags[0] || id)
          + '" loading="lazy" decoding="async"'
          + (o.style ? ' style="' + o.style + '"' : "")
          + ' onerror="HX.assets.capErr(this,\'' + capId + '\')">';
      }
      if (X) {
        var scr = root.G && root.G.screen;
        X.probe("cap", capId, function (ok) {
          if (ok) X.rerenderIf(function () { return root.G && root.G.screen === scr; });
        });
      }
      var uri = root.HX && HX.intlArt ? HX.intlArt.capitalUri(capId) : "";
      if (uri) return '<img class="hxa-img" src="' + uri + '" alt="' + E(it.tags[0] || id) + '" decoding="async"' + (o.style ? ' style="' + o.style + '"' : "") + '>';
    }
    return '<img class="hxa-img' + (o.cls ? " " + o.cls : "") + '" src="' + url(id) + '" alt="' + E(it.tags[0] || id)
      + '" loading="lazy" decoding="async"'
      + (o.style ? ' style="' + o.style + '"' : "")
      + ' onerror="this.classList.add(\'hxa-miss\');this.removeAttribute(\'src\')">';
  }

  function banner(id, o) {
    o = o || {};
    var it = byId(id) || { id: id, tags: [""] };
    return '<figure class="hxa-banner' + (o.cls ? " " + o.cls : "") + '"' + (o.h ? ' style="--hxa-h:' + o.h + 'px"' : "") + '>'
      + img(id)
      + ((o.t || o.s) ? '<figcaption class="hxa-cap">'
        + (o.t ? '<b>' + E(o.t) + '</b>' : "")
        + (o.s ? '<span>' + E(o.s) + '</span>' : "") + '</figcaption>' : "")
      + '</figure>';
  }

  /* 各国首都图规则（国名｜简称｜首都 → intl-cap-<id>）：按国家表统一生成并插在「谈判/夜景」之前，
     保持「国事访问/协定/战争」三图优先；在 EV_RULES 定义之后调用（见下方）。 */
  var COUNTRY_RULES = [];
  function insertCountryRules() {
    var ID = root.HX && root.HX.intlData;
    if (!ID || !ID.COUNTRIES) return;
    ID.COUNTRIES.forEach(function (co) {
      if (!co || !co.id) return;
      var cid = "intl-cap-" + co.id;
      /* 磁盘上 33 张首都实景 JPG 全部存在：未进 HX_SCENE_LIB 的 23 张也补登记进 BY_ID，确保 img/banner 直接可渲染 */
      if (!BY_ID[cid]) BY_ID[cid] = { id: cid, cat: "intl", use: ["intl", "news"], tags: [co.name, co.capital || "首都", "首都"], source: "aigen", license: "project" };
      var alts = [co.name, co.short, co.capital].filter(function (x) { return x && String(x).length >= 2; }).map(function (x) {
        return String(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      });
      if (alts.length) COUNTRY_RULES.push({ re: new RegExp(alts.join("|")), id: cid, name: co.name, short: co.short });
    });
  }

  function kw(s, arr) {
    s = String(s || "");
    for (var i = 0; i < arr.length; i++) { if (arr[i].test(s)) return i; }
    return -1;
  }

  /* —— 省 / 市 / 县 / 乡镇 区域场景 —— */
  var TRAIT_SCENE = {
    metro: "prov-metro", coastal_mfg: "prov-coastalmfg", port_trade: "prov-porttrade",
    logi: "prov-logi", tech: "prov-tech", heavy: "prov-heavy", energy: "prov-energy",
    agri: "prov-agri", eco: "prov-eco", tourism: "prov-tourism", outflow: "prov-outflow",
    rich: "prov-rich", transfer: "prov-transfer"
  };
  function provTraitOf(k) {
    try {
      var rs = root.MAP_REGIONS || [];
      for (var i = 0; i < rs.length; i++) if (rs[i].k === k) return rs[i].trait || "";
    } catch (e) {}
    return "";
  }
  function forRegion(sel) {
    sel = sel || {};
    if (!sel.k) return "cap-panorama";
    if (sel.d >= 3) return sel.town ? "town-street" : "county-seat";
    if (sel.d === 2) return "county-seat";
    var tr = provTraitOf(sel.k);
    if (tr && TRAIT_SCENE[tr]) return TRAIT_SCENE[tr] + (hstr(sel.k) % 2 ? "-b" : "-a");
    return PROV_SCENE[sel.k] || "prov-inland";
  }
  function regionBanner(sel) {
    var id = forRegion(sel);
    var nm = (sel && (sel.village || sel.town || sel.county || sel.city)) || "";
    var unit = !sel || !sel.d ? "全国" : (sel.d >= 4 ? "村（社区）" : (sel.d >= 3 ? "乡镇（街道）" : (sel.d === 2 ? "县（区）" : "地市")));
    return banner(id, { t: nm || (byId(id) ? byId(id).tags[0] : ""), s: unit + " · 实景索引", h: 170 });
  }

  /* —— 办公环境：按职级与分管条线 —— */
  var TRACK_SCENE = [
    [/组织|人事|干部|党建/, "dept-org"],
    [/财政|审计|税务/, "dept-fiscal"],
    [/发改|规划|项目|招商/, "dept-drc"],
    [/纪检|监察|纪律/, "dept-discipline"]
  ];
  function officeTier(rank) {
    if (rank == null) return "city";
    if (rank <= 2) return "town";
    if (rank <= 5) return "county";
    if (rank <= 8) return "city";
    if (rank <= 11) return "province";
    return "nation";
  }
  function officePlace(rank) {
    try { return (typeof root.placeOf === "function") ? (root.placeOf(rank) || "") : ""; } catch (e) { return ""; }
  }
  /* 机关楼按「牌子上写的那个院子」取，而不是按职级猜：县民政局科员就是县政府院，不是镇大院 */
  function tierOfPlace(place) {
    if (!place) return null;
    if (/政务院|国务院|中央|部$|部·|委员会$/.test(place) && !/县|市|省/.test(place)) return "nation";
    if (/省|自治区/.test(place)) return "province";
    if (/县|区/.test(place)) return "county";
    if (/镇|乡|街道/.test(place)) return "town";
    if (/市|州|盟/.test(place)) return "city";
    return null;
  }
  function sceneOfTier(tier) {
    if (tier === "town") return "gov-town";
    if (tier === "county") return "gov-county";
    if (tier === "city") return "gov-city";
    if (tier === "province") return "gov-prov";
    return "gov-nation";
  }
  function forOffice(G) {
    if (!G) return "gov-city";
    var title = "";
    try { title = root.ROLES && root.ROLES[G.rank] ? root.ROLES[G.rank].title : ""; } catch (e) {}
    var duty = "";
    try { duty = (typeof root.roleDutyOf === "function") ? root.roleDutyOf(G.rank) : ""; } catch (e) {}
    /* 主持全面工作的一把手坐的是领导办公室；一级科员坐的是科员办公室 */
    if (/主持.*全面工作/.test(duty)) return "office-leader";
    if (G.rank === 0) return "office-staff";
    var track = -1;
    var i;
    for (i = 0; i < TRACK_SCENE.length; i++) { if (TRACK_SCENE[i][0].test(title + duty)) { track = i; break; } }
    /* 条线办公室优先（看得出你在哪个口办差），否则按任职单位牌子的建制给机关楼 */
    if (track >= 0 && (G.rank >= 3)) return TRACK_SCENE[track][1];
    var tier = tierOfPlace(officePlace(G.rank)) || officeTier(G.rank);
    return tier === "town" ? "township-gov" : sceneOfTier(tier);
  }
  function officeBanner(G) {
    return banner(forOffice(G), { h: 165, cls: "hxa-office" });
  }

  /* —— 会议现场 —— */
  function forMeeting(ms) {
    var key = "";
    try { key = ms && ms.def ? ms.def.key : ""; } catch (e) {}
    var name = String((ms && ms.name) || "");
    if (key === "standing") return "meet-party";
    if (key === "exec") return "meet-gov";
    if (key === "cadre") return "meet-cadre";
    if (key === "special") {
      if (kw(name + " " + ((ms && ms.agendas && ms.agendas[0] && ms.agendas[0].t) || ""), [/项目|工程|铁路|公路|桥|水利|能源/]) >= 0) return "meet-project";
      return "meet-report";
    }
    if (/经济工作/.test(name)) return "meet-econ";
    if (/组织|人事|推荐/.test(name)) return "meet-org";
    if (/任免|宣誓|任职/.test(name)) return "meet-appoint";
    if (/学习|政策/.test(name)) return "meet-policy";
    return "meet-gov";
  }
  function meetBanner(ms) {
    var id = forMeeting(ms);
    var place = "";
    try { place = ms && ms.place ? ms.place : ""; } catch (e) {}
    var n = 0;
    try { n = ms && ms.attendees ? ms.attendees.length + 1 : 0; } catch (e) {}
    return banner(id, { t: (ms && ms.name) || "会议", s: (place ? place + " · " : "") + (n ? "实到 " + n + " 人" : ""), h: 170 });
  }

  /* —— 企业：行业 + 阶段 —— */
  var ENT_SCENE = {
    manufacture: ["factory-modern", "workshop-machinery", "workshop-electric", "line-auto", "plant-steel", "plant-auto"],
    service: ["ent-hq", "warehouse", "logistics-park", "container-yard"],
    agri: ["agri-park", "farmland"],
    energy: ["plant-energy", "power-plant", "substation"],
    tech: ["lab", "plant-electronics", "line-auto"]
  };
  function hstr(s) { var h = 2166136261 >>> 0; s = String(s || ""); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function forIndustry(ind, stage, name) {
    if (stage === "bankrupt") return "ent-bankrupt";
    if (stage === "new") return "ent-construction";
    var arr = ENT_SCENE[ind] || ENT_SCENE.manufacture;
    var pick = arr[hstr(name || ind) % arr.length];
    /* 电气设备企业优先给电气车间：行业细分线索在名字里 */
    if (/电气|开关|电控|成套/.test(String(name || ""))) pick = "workshop-electric";
    if (/化工|材料/.test(String(name || ""))) pick = "plant-chemical";
    return pick;
  }
  function entScene(en) {
    return en ? forIndustry(en.industry, en.stage, en.name) : "ent-hq";
  }

  /* —— 工程项目：类型 + 阶段 —— */
  var PROJ_RULES = [
    [/高铁|铁路|动车|轨道|客运专线/, "rail"],
    [/高速|公路|道路|互通/, "road"],
    [/桥|大桥|跨江/, "bridge"],
    [/隧道/, "tunnel"],
    [/水库|水利|防洪|堤|灌区/, "water"],
    [/电站|电厂|电网|输电|变电|能源/, "power"],
    [/机场|航站/, "air"],
    [/港口|码头|航道/, "port"],
    [/学校|医院|园区|新城|安置|棚改|旧改|改造/, "urban"],
    [/地铁|轻轨/, "metro"],
    [/枢纽|站前|站房/, "hub"]
  ];
  function projKind(p) {
    var s = String((p && (p.name || "") + " " + (p.desc || "")) || "");
    var i = 0;
    for (i = 0; i < PROJ_RULES.length; i++) { if (PROJ_RULES[i][0].test(s)) return PROJ_RULES[i][1]; }
    return "urban";
  }
  function forProject(p) {
    if (!p) return "ent-construction";
    if (p.ruined) return "ent-bankrupt";
    var k = projKind(p);
    var done = !!p.done;
    var early = !done && (p.progress || 0) < 35;
    if (k === "rail") {
      var nm = String((p && (p.name || "") + " " + (p.desc || "")) || "");
      if (done) return "rail-station";
      if (/桥|跨江/.test(nm)) return "rail-bridge";
      if (/高铁|客运专线|动车/.test(nm) && !early) return "rail-hsr";
      return "rail-construction";
    }
    if (done) {
      if (k === "rail" || k === "hub" || k === "metro") return "rail-station";
      if (k === "road" || k === "bridge" || k === "tunnel") return "highway";
      if (k === "water") return "reservoir";
      if (k === "power") return "power-plant";
      if (k === "air") return "airport";
      if (k === "port") return "port-dock";
      return "new-town";
    }
    if (early && (k === "urban" || k === "port" || k === "air")) return "ent-construction";
    if (k === "rail") return "rail-construction";
    if (k === "road") return "city-overpass";
    if (k === "bridge") return "river-bridge";
    if (k === "tunnel") return "rail-tunnel";
    if (k === "water") return "reservoir";
    if (k === "power") return "substation";
    if (k === "air") return "airport";
    if (k === "port") return "port-dock";
    if (k === "metro") return "metro";
    if (k === "hub") return "transit-hub";
    return "ent-construction";
  }
  function projectThumb(p) {
    var id = forProject(p);
    var phase = p && p.done ? (p.ruined ? "烂尾" : "已竣工") : "在建";
    return '<div class="pj-scene">' + img(id) + '<span class="pj-scene-tag">' + E(phase) + '</span></div>';
  }

  /* —— 新闻 / 事件 —— */
  /* 高特异命运/司法/突发规则：在标题与正文中优先匹配，防止「走访」等泛词或正文国名抢走真实事件性质 */
  var CRIT_RULES = [
    [/讣告|逝世|去世|病逝|病故|殉职|牺牲|遗体告别|追悼会|追悼|默哀/, "v9-ev-obituary"],
    [/刑满释放|出狱|获释|假释|刑满/, "v9-ev-release"],
    [/判刑|宣判|一审判决|二审判决|判决生效|判决书|定罪|量刑|死刑|无期徒刑|有期徒刑/, "v9-ev-verdict"],
    [/开庭|庭审|法庭辩论|法院宣判|公诉|提起公诉|被告席|受审|刑事审判/, "v9-ev-court"],
    [/入狱|服刑|在押|看守所|监狱|收监|逮捕|批捕|刑事拘留/, "v9-ev-jail"],
    [/接受审查|审查调查|纪律审查|监察调查|被调查|留置|双规|双开|党纪政务处分|严重违纪违法|接受调查/, "v9-ev-investigation"],
    [/事故|爆炸|坍塌|垮塌|火灾|泄漏|矿难|伤亡|燃气泄漏|危化品/, "ev-accident"],
    [/洪涝|洪水|汛情|暴雨|台风|泥石流|山洪|内涝|决堤|溃坝/, "ev-flood"]
  ];

  /* 事件主规则：目标 ID 全部为 HX_SCENE_LIB（或补登记首都库）中真实存在的 JPG */
  var EV_RULES = [
    /* —— 国际与外交（forEvent 强制要求 isIntl 才会返回 intl-* 目标） —— */
    [/峰会|国际会议|国事访问|外长|建交|双边会谈|外交斡旋|元首会晤|国事接待|使节|国书/, "intl-summit"],
    [/和平条约|经贸协定|投资协定|边界条约|停战协定|外交签约|和约|国际公约/, "intl-treaty"],
    [/宣战|战争|交战|边境冲突|停火|停战|和谈|军事对峙|军演|武装冲突|空袭|前线/, "intl-war"],
    /* —— 纪检审查与干部任免 —— */
    [/纪委|纪检|反腐|巡察|巡视|廉政|违纪|贪腐|受贿|行贿|反腐倡廉/, "dept-discipline"],
    [/停职|免职|撤职|降级|问责|引咎辞职/, "v9-ev-investigation"],
    [/任免|任命|调整干部|人事调整|干部选拔|换届选举|组织任命|履新/, "meet-appoint"],
    [/干部大会|述职|述廉|民主评议|领导班子考核/, "meet-cadre"],
    [/组织部|党建工作|党员|党组织|党课|主题教育|理论学习|中心组学习/, "dept-org"],
    /* —— 签约招商与谈判 —— */
    [/签约|合同签订|合作协议|框架协议|战略合作|集中签约/, "ev-signing"],
    [/招商|引资|投资促进|客商投资|项目推介|投资环境/, "ev-investment"],
    [/商务谈判|经贸谈判|投资洽谈|商务洽谈|合资经营|并购重组|协议磋商|备忘录/, "biz-negotiation"],
    /* —— 开工竣工与基建工程 —— */
    [/开工|奠基|动土|破土|动工/, "ev-groundbreaking"],
    [/竣工|建成投用|落成|启用|投运|交付使用|建成投运/, "ev-completion"],
    [/高铁|动车组|铁路线|铁路建设|车站改造/, "rail-hsr"],
    [/隧道|穿山隧道/, "rail-tunnel"],
    [/铁路桥|跨河大桥|大桥|桥梁|桥隧/, "river-bridge"],
    [/高速|公路改扩建|国道|省道|公路养护/, "highway"],
    [/地铁|轨道交通/, "metro"],
    [/机场|航线|通航|航站楼|民航/, "airport"],
    [/港口|码头|泊位|航道|航运|海运|集装箱/, "port-dock"],
    [/集装箱堆场|堆场/, "container-yard"],
    [/物流园|物流枢纽|仓储|快递分拨|供应链仓库/, "logistics-park"],
    [/水库|水利枢纽|灌溉工程|引水工程|水利工程|大坝/, "reservoir"],
    [/变电站|电网|特高压|输配电/, "substation"],
    [/电厂|火电|水电|核电|发电站/, "power-plant"],
    [/光伏|风电|新能源发电|储能|清洁能源基地/, "plant-energy"],
    /* —— 工业产业与科技创新 —— */
    [/钢铁|炼钢|钢厂|冶炼/, "plant-steel"],
    [/汽车|整车|车企|零部件|新能源汽车/, "plant-auto"],
    [/电子|芯片|半导体|集成电路|光电|显示屏/, "plant-electronics"],
    [/化工|石化|化纤|炼油|煤化工/, "plant-chemical"],
    [/智能制造|工业母机|机械加工|装备制造|自动化产线|产业升级改造/, "line-auto"],
    [/矿山|煤矿|采矿|矿区|矿业|稀土/, "resource-city"],
    [/研发|实验室|科研|科技创新|产学研|基础研究|高校科研/, "lab"],
    [/园区|开发区|高新区|经开区|产业园/, "industrial-park"],
    [/工厂|车间|制造业|生产线|技改|企业技改|工业项目/, "factory-modern"],
    [/停产|破产|倒闭|歇业|裁员|企业破产|兼并重组/, "ent-bankrupt"],
    [/国企|央企|企业总部|集团总部|上市公司总部/, "ent-hq"],
    [/在建工程|项目施工|项目建设|施工现场|工地上/, "ent-construction"],
    /* —— 农业乡村与县域 —— */
    [/高标准农田|农田|耕地|粮食生产|春耕|秋收|播种|丰收/, "farmland"],
    [/农业园|现代农业|设施农业|大棚|果蔬基地|农业产业化/, "agri-park"],
    [/乡村振兴|乡村建设|农村人居环境|村庄整治/, "v9-ev-village"],
    [/村庄|自然村|农户|宅基地/, "village-houses"],
    [/村道|农村公路|四好农村路/, "road-rural"],
    [/乡镇政府|镇政府|乡镇机关|街道办事处/, "township-gov"],
    [/乡镇|集镇|赶集/, "town-street"],
    [/县城|县域经济|县级/, "county-seat"],
    /* —— 教育医疗民生与社会 —— */
    [/乡村学校|乡村小学|村小|山区学校/, "rural-school"],
    [/大学|高校|大学生|学位|研究生/, "university"],
    [/学校|中小学|教育|教师|校长|招生|中考|高考|课业|减负/, "school"],
    [/卫生院|乡镇医院|基层医疗/, "village-clinic"],
    [/医院|卫生院|三甲|床位|医护人员/, "hospital"],
    [/医保|就医|看病|诊疗|药品集采|健康|公共卫生|疾控/, "medical-care"],
    [/养老|养老金|敬老院|养老院|老龄|银发/, "elderly"],
    [/物价|菜价|肉价|粮价|农产品价格|农贸市场|菜市场/, "market"],
    [/消费|商业街|商圈|夜市经济|零售|餐饮|促销/, "shopping-street"],
    [/政务大厅|便民|窗口|办事|审批服务|放管服|一网通办/, "service-hall"],
    [/社区|网格|居委会|业委会|邻里/, "community"],
    [/安置房|保交楼|保障房|住房|住宅|物业|交房/, "residential"],
    [/棚改|旧改|城市更新|老旧小区改造|城中村改造/, "ev-renewal"],
    [/旧城|老街|老城区|历史街区|历史文化街区/, "old-town"],
    [/公园|绿地|绿道|城市绿化|市民广场/, "city-park"],
    [/夜景|夜市|灯光秀|不夜城|江景/, "city-night"],
    [/交通|拥堵|交警|路网|立交桥|高峰期/, "city-traffic"],
    [/家庭|家事|婚姻|夫妻|子女|婚育|生育|育儿|家务/, "v9-ev-home"],
    [/居民|家庭收支|生活成本|民生负担|晚饭|收入/, "hh-life"],
    [/民生|群众|信访|上访|救助|低保|帮扶|就业困难|失业救济/, "ev-livelihood"],
    /* —— 环保生态与应急安全 —— */
    [/环保|污染|督察|排放|生态|碳排放|减碳|碳中和|蓝天|碧水|净土/, "ev-pollution"],
    [/应急|调度|防汛指挥|值班值守|指挥中心|演练|救援指挥/, "command-center"],
    [/险情|灾害|救援|应急预案/, "v9-ev-disaster"],
    /* —— 财政金融经贸 —— */
    [/金融|股市|股票|证券|基金|银行|汇率|信贷|资本市场|上市|股价/, "cap-cbd"],
    [/财政|税收|税务|预算|决算|债务|专项债|转移支付|国库|财政资金/, "dept-fiscal"],
    [/发改委|立项|规划编制|五年规划|发展规划|审批核准/, "dept-drc"],
    [/经济工作会议|经济形势|经济增长|宏观|GDP|外贸|进出口|出口订单/, "meet-econ"],
    /* —— 办公会议会见发布 —— */
    [/发布会|记者|新闻发布|通气会|媒体见面/, "press-hall"],
    [/接待|来访|会见|接见|座谈|外宾|客商来访/, "reception-room"],
    [/常委|党委|市委全会|省委全会/, "meet-party"],
    [/人事任免会|组织谈话/, "meet-org"],
    [/政策学习|专题学习|理论学习会/, "meet-policy"],
    [/项目会|项目推进会|工程调度会/, "meet-project"],
    [/调研|考察|视察|蹲点调研|下基层/, "meet-research"],
    [/汇报|请示|批示|呈报|专题报告/, "meet-report"],
    [/档案|卷宗|文书|资料归档|机要文件/, "archive-room"],
    [/办公室|批阅|签批|案头|深夜办公/, "office-leader"],
    [/论坛|博览会|展会|展览会/, "ev-forum"],
    [/改革|体制|机制调整|简政/, "ev-reform"],
    [/政策|文件|出台|规定|办法|条例|试行|印发/, "ev-policy"],
    [/大会|会议|常委会|常务会|专题会|部署会|办公会|协调会|推进会/, "meet-gov"],
    [/走访|慰问|下访|访贫|入户/, "ev-livelihood"],
    /* —— 叙事型事件补充映射（覆盖家事、人情请托、班子协调、审计台账、突发险情与文旅等） —— */
    [/征地|补偿争议|堵门|村民|群众诉求|诉求未解/, "ev-livelihood"],
    [/隐患|监理报告|脚手架|边坡|停工整改/, "ent-construction"],
    [/滑坡|山体垮塌|泥石流|转移安置|受灾|救灾物资/, "v9-ev-disaster"],
    [/防汛|堤坝|上堤|水位|决口|裂口/, "ev-flood"],
    [/专项审计|审计组|审计署|巡视组|督查|通报|问责函/, "dept-discipline"],
    [/台账|调档|调阅|卷宗|原始记录|档案袋/, "archive-room"],
    [/举报信|线索|串供|对抗审查|对抗组织/, "v9-ev-investigation"],
    [/名单上的|花名册|名单里/, "v9-ev-office"],
    [/体检|血压|血糖|复查|住院|重病|手术|病要|号在周末/, "medical-care"],
    [/家里来|两地分居|分居|两口子|老人住|家长里短|家里把话/, "v9-ev-home"],
    [/升学|考公|考场|划片|学区|幼儿园|特长|同学会上|同学打来电话/, "school"],
    [/请托|办事打招呼|递名片|信封|送礼|压岁钱|桌布|请吃|饭局|宴会|结识/, "reception-room"],
    [/站队|两边都在|班子里的|互不相让|分工分歧|圈子|陪绑/, "meet-party"],
    [/人选|人事安排|借人|岗位竞聘|后备干部|转正|提他的人/, "meet-appoint"],
    [/河水发黑|水质超标|断面水质|水体|黑臭|发臭|排污口/, "ev-pollution"],
    [/改制|买断工龄|发不出工资|欠薪|欠了.*工资|工人.*厂门|停工的工地/, "ent-bankrupt"],
    [/办厂|回乡办点|厂房的|扩产|新增产能/, "factory-modern"],
    [/关税|外部市场|出口企业|出口订单|外贸订单/, "meet-econ"],
    [/渔港|渔船|海捕|港口一期/, "port-dock"],
    [/人才公寓|人才住房|职工宿舍|周转房/, "residential"],
    [/撂荒|没人种|连片的田|好田/, "farmland"],
    [/旅游|民宿|游客|假期|订满|旺季/, "prov-tourism-a"],
    [/老宅|古屋|修缮|梁柱|挂牌保护/, "old-town"],
    [/上解|财力|帮扶资金|配套资金|专项补助|煤款/, "dept-fiscal"],
    [/跑项目|争取项目|争取支持|跑部/, "reception-room"],
    [/货架|抢购|超市|囤购|矿泉水|食用油/, "market"],
    [/听证会/, "press-hall"],
    [/征求意见稿|审批事项|通稿|措辞|口径/, "ev-policy"],
    [/专访|记者|稿件|媒体|报道/, "press-hall"],
    [/开标|中标|招标|采购参数|参数公示/, "ev-signing"],
    [/退二线|转任非领导|交接|到龄|期满/, "meet-appoint"],
    [/纪要|起草|心得|材料|写材料|说明材料|一份材料/, "meet-report"],
    [/验收单|验收组|验收/, "meet-project"],
    [/工期|检测报告|桩长/, "ent-construction"]
  ];

  /* 外部交付剧情插画：只在标题（或高特异上下文）匹配；treaty 必须国际语境，避免国内「先签约」配外交签约图 */
  var STORY_RULES = [
    ["treaty", /和平条约|边界条约|停战协定|经贸协定|外交签约|和约|签署条约/, { intlOnly: true }],
    ["vote", /表决|票决|人大选举|选举投票/],
    ["talk", /纪委|谈话|约谈|函询|诫勉|廉政提醒|组织谈话/],
    ["retire", /退休|离任|卸任|还乡|荣退|退居二线/],
    ["flood", /洪|汛|暴雨|台风|内涝|抢险|救灾/],
    ["road", /通车|竣工|贯通|全线开通|落成/],
    ["nego", /招商|引资|商务谈判|经贸谈判|投资洽谈|项目洽谈/],
    ["visit", /走访|慰问|下访|访贫|入户/]
  ];
  var EV_FB = ["v9-ev-office", "meet-report", "office-leader", "v9-ev-meeting", "office-staff", "meet-gov", "v9-ev-field", "dept-drc"];

  function isIntlEv(ev, sTitle) {
    if (!ev) return false;
    if (ev.intl || ev.countryId || ev.coId || ev.dip || ev.scope === "intl" || ev.kind === "intl" || ev.type === "intl") return true;
    if (/外交|国际|外国|外方|邻国|两国|跨国|大使|领事|元首|总统|首相|国王|王室|维和|免签|国界|停火|和谈|制裁|关税|入境|出境|边境/.test(sTitle)) return true;
    var ID = root.HX && root.HX.intlData;
    if (ID && ID.COUNTRIES) {
      for (var k = 0; k < ID.COUNTRIES.length; k++) {
        var co = ID.COUNTRIES[k];
        if (co.name && sTitle.indexOf(co.name) >= 0) return true;
        if (co.short && co.short.length >= 2 && sTitle.indexOf(co.short) >= 0) return true;
      }
    }
    return false;
  }

  /* 标题高优先规则：先于 EV_RULES，避免「致辞/统计公报/工作报告/文化」等被正文泛词或宽泛词抢走 */
  var HEAD_RULES = [
    [/讲话|致辞|贺词|献词|贺信|署名文章|政府工作报告|工作报告/, "meet-cadre"],
    [/全体会议公报|全会公报/, "meet-gov"],
    [/经济工作会议|经济形势|经济工作/, "meet-econ"],
    [/春运|跨区域人员流动/, "transit-hub"],
    [/统计公报|统计报告|统计快报|经济数据|经济运行|国民经济和社会发展|专题报告|行业专题/, "dept-fiscal"],
    [/居民账本|家庭账本|收支账本|居民收支/, "hh-life"],
    [/产销平稳|产销两旺|企业产销/, "factory-modern"],
    [/创新药|新药|获批上市|科技成果|技术攻关|科研团队|重点实验室/, "lab"],
    [/挂牌上市|证券交易所|首发上市|IPO|综指|股市|股价|证券|基金|银行|金融|汇率|信贷|资本市场/, "cap-cbd"],
    [/文化节|非遗|庙会|灯会|民俗|市集|文化展/, "shopping-street"],
    [/电影|上映|票房|执导|影片|首映|出版|新书|小说|诗集|图书|文学|音乐|演出|剧目|艺术|书画/, "ev-forum"],
    [/运动会|健身跑|马拉松|足球联赛|篮球联赛|联赛|冠军|国际邀请赛|赛事|比赛/, "school"],
    [/国事访问|正式访问|代表团访问|出访|峰会|国际会议/, "intl-summit"],
    [/医院|卫生院|门诊|病房|住院|医疗床位|床位缺口|医护人员/, "hospital"],
    [/中小学|学校|教师|学位缺口|学位供给|在校生|班额|校园/, "school"],
    [/楼市|房价|购房|房地产/, "residential"],
    [/有限公司|股份公司|股份|集团公司|公司.*(营收|利润|员工|订单)|集团.*(营收|利润|员工|订单)|月度观察/, "ent-hq"]
  ];

  /* 正文匹配只保留高特异规则：新闻正文很长，常出现「居民/收入/教育/就业/帮扶/会议/政策/记者/科研」等泛词，
     整段正文套用主词表会让统计公报、致辞、企业新闻被抢到 hh-life / lab / school / press-hall。 */
  var BODY_RULES = [
    [/签约仪式|集中签约|签署.*(合作协议|框架协议|合同|备忘录)/, "ev-signing"],
    [/奠基|开工仪式|破土动工|动工仪式/, "ev-groundbreaking"],
    [/竣工仪式|建成投用|正式投运|落成典礼/, "ev-completion"],
    [/高铁|动车组/, "rail-hsr"],
    [/地铁|轨道交通/, "metro"],
    [/航站楼|机场扩建|航线开通/, "airport"],
    [/港口|码头|泊位|航道/, "port-dock"],
    [/水库|大坝|水利枢纽/, "reservoir"],
    [/变电站|特高压/, "substation"],
    [/电厂|核电站|发电站|冷却塔/, "power-plant"],
    [/光伏|风电场|储能电站/, "plant-energy"],
    [/钢铁|炼钢|高炉|热轧/, "plant-steel"],
    [/整车|汽车总装|新能源汽车/, "plant-auto"],
    [/芯片|半导体|集成电路|晶圆/, "plant-electronics"],
    [/化工|炼油|石化/, "plant-chemical"],
    [/煤矿|矿山|采矿|矿区/, "resource-city"],
    [/高标准农田|春耕|秋收|播种/, "farmland"],
    [/乡村振兴|驻村|人居环境整治/, "v9-ev-village"],
    [/滑坡|山体垮塌|泥石流|转移安置/, "v9-ev-disaster"],
    [/停产|破产清算|欠薪|裁员|歇业/, "ent-bankrupt"],
    [/医院|卫生院|病房|门诊|住院/, "hospital"],
    [/中小学|学校|教师|在校生|班额/, "school"],
    [/走访慰问|入户慰问|慰问困难|下访/, "ev-livelihood"],
    [/河水发黑|水质超标|断面水质|黑臭|排污口/, "ev-pollution"],
    [/征地|补偿争议|堵门|群众诉求/, "ev-livelihood"],
    [/隐患|监理报告|脚手架|停工整改/, "ent-construction"],
    [/专项审计|审计组|审计署|巡视组|督查组/, "dept-discipline"],
    [/台账|调档|调阅|卷宗|档案袋/, "archive-room"],
    [/举报信|串供|对抗审查|对抗组织/, "v9-ev-investigation"],
    [/体检|血压|血糖|复查|重病|手术/, "medical-care"],
    [/两地分居|两口子|家长里短|家里来/, "v9-ev-home"],
    [/升学|考公|考场|划片|学区|幼儿园/, "school"],
    [/请托|办事打招呼|递名片|信封|送礼|饭局|宴会/, "reception-room"],
    [/站队|两边都在|互不相让|分工分歧/, "meet-party"],
    [/人选|人事安排|借人|岗位竞聘|后备干部|转正/, "meet-appoint"],
    [/改制|买断工龄|发不出工资|工人.*厂门/, "ent-bankrupt"],
    [/办厂|回乡办点|扩产|新增产能/, "factory-modern"],
    [/关税|外部市场|出口企业|出口订单|外贸订单/, "meet-econ"],
    [/渔港|渔船|海捕/, "port-dock"],
    [/人才公寓|人才住房|职工宿舍|周转房/, "residential"],
    [/撂荒|没人种|连片的田/, "farmland"],
    [/民宿|游客|景区|订满|旺季/, "prov-tourism-a"],
    [/老宅|古屋|修缮|梁柱|挂牌保护/, "old-town"],
    [/上解|财力|帮扶资金|配套资金|专项补助/, "dept-fiscal"],
    [/跑项目|争取项目|跑部/, "reception-room"],
    [/货架|抢购|超市|囤购|矿泉水|食用油/, "market"],
    [/听证会/, "press-hall"],
    [/征求意见稿|审批事项|通稿|措辞|口径/, "ev-policy"],
    [/专访|记者会|新闻发布|通气会|媒体见面/, "press-hall"],
    [/开标|中标|招标|采购参数|参数公示/, "ev-signing"],
    [/退二线|转任非领导|到龄|期满/, "meet-appoint"],
    [/写材料|说明材料|纪要|起草心得/, "meet-report"],
    [/验收单|验收组|竣工验收/, "meet-project"],
    [/工期|检测报告|桩长/, "ent-construction"]
  ];

  function forEvent(ev) {
    var st = forEvent._stats;
    st.total++;
    if (!ev) { st.fb++; return "v9-ev-office"; }
    var sTitle = [ev.id, ev.kicker, ev.title, ev.series && (ev.series.name || "")].join(" ");
    var sAll = sTitle + " " + String(ev.text || "");
    var intl = isIntlEv(ev, sTitle);
    function okImg(id) { return !!(BY_ID[id] || /^story-/.test(id)); }
    function ret(id, kind) { st[kind]++; return id; }
    var i, j;
    /* 1. 高特异命运/司法/灾情（全文本，但绝不碰走访类泛词） */
    for (i = 0; i < CRIT_RULES.length; i++) {
      if (CRIT_RULES[i][0].test(sAll)) return ret(CRIT_RULES[i][1], "crit");
    }
    var X = root.HX && root.HX.extArt;
    /* 2. 标题命中剧情插画（严格 sTitle，国际守卫） */
    if (X) {
      for (j = 0; j < STORY_RULES.length; j++) {
        var sr = STORY_RULES[j], sk = sr[0];
        if (sr[2] && sr[2].intlOnly && !intl) continue;
        if (!sr[1].test(sTitle)) continue;
        if (X.has("story", sk)) return ret("story-" + sk, "story");
        X.probe("story", sk);
        if (X.has("story", sk)) return ret("story-" + sk, "story");
      }
    }
    /* 2b. 标题高优先规则（讲话/公报/统计/文化/体育/企业等） */
    for (i = 0; i < HEAD_RULES.length; i++) {
      var th = HEAD_RULES[i][1];
      if (!intl && th.indexOf("intl-") === 0) continue;
      if (HEAD_RULES[i][0].test(sTitle)) return ret(th, "title");
    }
    /* 3. 标题命中事件主规则（intl-* 非国际标题一律跳过） */
    for (i = 0; i < EV_RULES.length; i++) {
      var t0 = EV_RULES[i][1];
      if (!intl && t0.indexOf("intl-") === 0) continue;
      if (EV_RULES[i][0].test(sTitle)) return ret(t0, "title");
    }
    /* 4. 国别首都图：只允许标题匹配且国际语境（正文顺带提国名绝不劫持） */
    if (intl) {
      for (j = 0; j < COUNTRY_RULES.length; j++) {
        if (COUNTRY_RULES[j].re.test(sTitle) && okImg(COUNTRY_RULES[j].id)) return ret(COUNTRY_RULES[j].id, "cap");
      }
    }
    /* 5. 正文匹配仅用高特异 BODY_RULES（避免长正文里的泛词劫持配图；同样禁止非国际事件返回 intl-*） */
    for (i = 0; i < BODY_RULES.length; i++) {
      var t1 = BODY_RULES[i][1];
      if (!intl && t1.indexOf("intl-") === 0) continue;
      if (BODY_RULES[i][0].test(sAll)) return ret(t1, "body");
    }
    /* 5b. 回执与私下互动：人物结果与提示卡按动作/事由配专用实景，不让「他没有答应」这类回执落到会议汇报等不相干画面 */
    var KEY_SCENE = {
      visit: "reception-room", dine: "reception-room", gift: "reception-room",
      praise: "office-leader", probe: "office-staff", investigate: "archive-room",
      warn: "office-leader", boundary: "office-staff", suppress: "meet-appoint",
      frame: "v9-ev-investigation", appoint: "meet-appoint",
      peerword: "meet-org", peeryield: "meet-org"
    };
    if (ev.key && KEY_SCENE[ev.key] && okImg(KEY_SCENE[ev.key])) return ret(KEY_SCENE[ev.key], "body");
    var RECEIPT_RULES = [
      [/他没有答应|已经回绝过|不掺和|拉来帮手|没有帮手|帮手已满|拉人入伙/, "office-staff"],
      [/安排罪名|立案核查|安排好的“证据”/, "v9-ev-investigation"],
      [/打压排挤|调往闲职|挪去了闲职/, "meet-appoint"],
      [/提拔亲信|受你提携|扶了上去/, "meet-appoint"],
      [/当面敲打|脸色变了变/, "office-leader"],
      [/旁敲侧击|警觉地把话岔开|话说到这儿/, "office-staff"],
      [/暗中查访|把柄与暗线|摸到些新证据|查到了端倪/, "archive-room"],
      [/替他美言|话递到了/, "office-leader"],
      [/私下走动|走动看望|聊得投机|上门坐坐|土特产|收下了心意/, "reception-room"],
      [/单独宴请|酒过三巡|酒桌/, "reception-room"],
      [/划清界限|把分寸摆明/, "office-staff"],
      [/考察谈话里放一句|托他让一手|推荐名单|让了一手|让一手/, "meet-org"]
    ];
    for (i = 0; i < RECEIPT_RULES.length; i++) {
      if (RECEIPT_RULES[i][0].test(sAll) && okImg(RECEIPT_RULES[i][1])) return ret(RECEIPT_RULES[i][1], "body");
    }
    if (intl && BY_ID["intl-summit"]) return ret("intl-summit", "body");
    if (ev.crisis) return ret("command-center", "fb");
    /* 6. 收尾：用机关办公/会议/调研/基层室内实景替代千事件一图的街景兜底 */
    var fb = EV_FB[hstr(String(ev.id || ev.title || ev.kicker || "x")) % EV_FB.length];
    if (!okImg(fb)) fb = "city-district";
    return ret(fb, "fb");
  }
  forEvent._stats = { total: 0, crit: 0, story: 0, title: 0, cap: 0, body: 0, fb: 0 };
  function eventBanner(ev) {
    if (!ev) return "";
    var id = forEvent(ev);
    return banner(id, { t: (ev.kicker || ev.title || "现场"), s: "事件现场", h: 170, cls: "hxa-event" });
  }
  /* 提示回执与人物结果卡复用同一套类目图规则，挑一张现场图压成窄幅 */
  function tipBanner(t) {
    if (!t) return "";
    var id = forEvent({ title: t.title, text: t.msg, kicker: t.src || "", id: t.id || "", key: t.key || "" });
    return banner(id, { t: "办理回执", h: 112, cls: "hxa-tip" });
  }
  var V9_SCENE = {
    office: "v9-ev-office", meeting: "v9-ev-meeting", field: "v9-ev-field", village: "v9-ev-village",
    factory: "v9-ev-factory", disaster: "v9-ev-disaster", home: "v9-ev-home", night: "v9-ev-night",
    funeral: "v9-ev-funeral", reunion: "v9-ev-reunion", memory: "v9-ev-memory", policy: "v9-ev-policy",
    town: "v9-ev-town", street: "v9-ev-street",
    obituary: "v9-ev-obituary", court: "v9-ev-court", verdict: "v9-ev-verdict",
    jail: "v9-ev-jail", investigation: "v9-ev-investigation", release: "v9-ev-release"
  };
  function storyScene(ev) {
    var v = (ev && ev._v9) || ev || {};
    return V9_SCENE[v.theme] || "ev-policy";
  }
  function storyBanner(ev) {
    var v = (ev && ev._v9) || ev || {};
    return banner(storyScene(ev), { t: (v.cat || "叙事现场"), s: "往事现场", h: 170, cls: "hxa-story" });
  }
  function memoirImg(n) {
    var id = "mem-ch" + n;
    return BY_ID[id] ? img(id) : "";
  }
  function newsImg(g) {
    if (!g) return "";
    /* 大会 / 全会 / 换届通稿一律用新闻发布厅；其余按事件规则匹配 */
    var id = (g.type === "congress" || g.type === "plenum" || g.type === "term")
      ? "press-hall" : forEvent({ title: g.title, text: g.text, kicker: g.type });
    return '<div class="gz-img">' + img(id) + '</div>';
  }
  function economyBanner() {
    return banner("cap-cbd", { s: "全省账本 · 企业名录", h: 150 });
  }
  function archiveBanner() {
    return banner("archive-room", { s: "在册名录 · 关系与履历", h: 150 });
  }

  /* —— 民生设施 —— */
  var FAC_SCENE = [
    [/学校|小学|中学|教育|校/, "school"],
    [/大学|学院|高校/, "university"],
    [/医院|卫生院|医疗|诊所/, "hospital"],
    [/养老|敬老|老年/, "elderly"],
    [/市场|菜场|农贸/, "market"],
    [/商业|步行街|商圈/, "shopping-street"],
    [/公园|绿地|广场/, "city-park"],
    [/供水|水库|水利/, "reservoir"],
    [/道路|公路|交通/, "city-traffic"],
    [/社区|服务站|便民/, "community"],
    [/村|农|田/, "village-houses"]
  ];
  /* 设施类型键 → 场景：同一种设施在乡镇、县、市以上各有对应的实景 */
  var FAC_KEY_SCENE = {
    clinic: { town: "village-clinic", other: "hospital" },
    school: { town: "rural-school", other: "school" },
    water: { town: "reservoir", other: "reservoir" },
    market: { town: "market", other: "market" },
    road: { town: "village-road", county: "road-rural", other: "city-overpass" },
    plant: { town: "industrial-park", other: "industrial-park" },
    culture: { town: "village-service", other: "community" },
    care: { town: "elderly", other: "elderly" }
  };
  function forFacility(kind, lvl) {
    var s = String(kind || "");
    var map = FAC_KEY_SCENE[s];
    if (map) {
      lvl = +lvl || 0;
      if (lvl >= 4 && map.town) return map.town;
      if (lvl === 3 && map.county) return map.county;
      return map.other;
    }
    for (var i = 0; i < FAC_SCENE.length; i++) { if (FAC_SCENE[i][0].test(s)) return FAC_SCENE[i][1]; }
    return "community";
  }
  function facThumb(kind, lvl) {
    return '<span class="fac-thumb">' + img(forFacility(kind, lvl)) + '</span>';
  }

  /* —— 企业详情页 —— */
  function allEnterprises() {
    var out = [];
    try {
      (root.G && root.G.juris && root.G.juris.prov && root.G.juris.prov.list || []).forEach(function (pr) {
        if (pr.isNation) return;
        (pr.enterprises || []).forEach(function (en) { en._prov = pr.name; out.push(en); });
      });
    } catch (e) {}
    return out;
  }
  function findEnt(id) {
    return allEnterprises().filter(function (en) { return en.id === id; })[0] || null;
  }
  function openEnt(id) {
    if (!root.G || !id) return;
    if (!findEnt(id)) return;
    root.G.screen = "ent";
    root.G.entView = id;
    if (typeof root.save === "function") { try { root.save(); } catch (e) {} }
    if (typeof root.render === "function") root.render();
  }
  function closeEnt() {
    if (!root.G) return;
    root.G.screen = null; root.G.entView = null;
    if (typeof root.save === "function") { try { root.save(); } catch (e) {} }
    if (typeof root.render === "function") root.render();
  }
  var STAGE_CN = { new: "筹建", growing: "成长", mature: "成熟", declining: "收缩", bankrupt: "破产" };
  function entHistory(en) {
    var y = root.absYear ? root.absYear() : ((root.G && root.G.year) || 1);
    var lines = [];
    lines.push((y - (en.age || 0)) + " 年 · 注册成立，注册资本 " + (en.invest || 0) + " 万元，落户" + E(en.city || en.prov || "本地") + "。");
    if (en.age > 0 && y - en.age + 1 >= 0) lines.push("起步期以" + (en.industryName || "本业") + "为主，用工约 " + Math.round((en.employees || 0) * 0.6) + " 人。");
    if (en.age >= 3) lines.push("进入成长期，营收升至 " + Math.round(en.revenue * 0.7) + " 万元，开始进入本地税源名册。");
    if (en.stage === "mature") lines.push("经营稳定，成为" + E(en.city || en.prov || "本地") + "重点税源之一，年纳税约 " + Math.round(en.tax || 0) + " 万元。");
    if (en.stage === "declining") lines.push("近两年订单承压，利润转薄，风险升至 " + (en.risk || 0) + "。");
    if (en.stage === "bankrupt") lines.push("资金链断裂，已停产；职工安置与债权处置由属地牵头。");
    if (en.movedYear && root.G && en.movedYear === root.G.year) lines.push("本年自" + E(en.movedFrom || "外县") + "迁入，享受当地落地政策。");
    if (en.favor && root.G && en.favor.until >= root.G.year) lines.push("当前在受照顾名录中（至 " + (typeof absYearOf === "function" ? absYearOf(en.favor.until) : en.favor.until) + " 年）。");
    return lines;
  }
  function entScreenHtml() {
    var G = root.G;
    if (!G || !G.entView) return (typeof root.gameHtml === "function") ? root.gameHtml() : "";
    var en = findEnt(G.entView);
    if (!en) { G.screen = null; G.entView = null; return (typeof root.gameHtml === "function") ? root.gameHtml() : ""; }
    var id = entScene(en);
    var stage = STAGE_CN[en.stage] || en.stage;
    var owner = en.owner ? (en.owner.name + (en.owner.style ? "（" + en.owner.style + "）" : "")) : "—";
    var rows = [
      ["所在地", (en.city || en.prov || "—") + (en.county ? " · " + en.county : "")],
      ["行业", en.industryName || en.industry],
      ["阶段", stage],
      ["规模系数", (Math.round((en.scale || 1) * 100) / 100)],
      ["员工", en.employees || 0],
      ["营收", Math.round(en.revenue || 0) + " 万"],
      ["利润", Math.round(en.profit || 0) + " 万"],
      ["纳税", Math.round(en.tax || 0) + " 万"],
      ["负债", Math.round(en.debt || 0) + " 万"],
      ["风险", (en.risk || 0)],
      ["老板", owner],
      ["成立年数", (en.age || 0) + " 年"]
    ];
    var fSh = Math.round(en.foreignShare || 0);
    var ownTxt = en.ownership === "foreign" ? ("外资 · " + (en.foreignFrom || "境外资本") + "持股 " + fSh + "%")
      : en.ownership === "jv" ? ("合资 · 外资持股 " + fSh + "%") : "内资";
    var acts = (en.corpActions || []).slice(-4).reverse();
    var supTxt = (en.supplyCut && en.supplyCut < 0) ? ("受上游断供拖累（下年营收约 " + Math.round(en.supplyCut * 100) + "%）") : "供应链正常";
    if (en.xpCut && en.xpCut < -0.004) supTxt += "；外省原料供给冲击另拖累营收增速 " + (Math.round(en.xpCut * 1000) / 10) + "%";
    var top = (typeof root.screenTop === "function")
      ? root.screenTop(en.name, (en.industryName || "") + " · " + (en.city || en.prov || ""), '<button class="icon-btn" onclick="HX.assets.closeEnt()">返回</button>')
      : '<div class="screen-top"><h2>' + E(en.name) + '</h2></div>';
    return '<div class="screen"><div class="screen-in">' + top
      + '<div class="screen-body">'
      + banner(id, { t: en.name, s: (en.industryName || "") + " · " + stage + " · " + (en.city || en.prov || ""), h: 200 })
      + '<div class="card"><div class="card-h"><h2>经营台账</h2><span class="tagline">' + E(stage) + '</span></div><div class="card-b">'
      + '<div class="ent-grid">' + rows.map(function (r) {
        return '<div class="ent-cell"><span>' + E(r[0]) + '</span><b>' + E(r[1]) + '</b></div>';
      }).join("") + '</div></div></div>'
      + '<div class="card"><div class="card-h"><h2>资本 · 贸易 · 定位</h2><span class="tagline">' + E(ownTxt) + '</span></div><div class="card-b">'
      + '<div class="ent-grid">'
      + '<div class="ent-cell"><span>所有制</span><b>' + E(ownTxt) + '</b></div>'
      + '<div class="ent-cell"><span>外资持股</span><b>' + fSh + '%</b></div>'
      + '<div class="ent-cell"><span>本年出口</span><b>' + Math.round(en.exports || 0) + ' 万</b></div>'
      + '<div class="ent-cell"><span>出口占比</span><b>' + Math.round((en.exportShare || 0) * 100) + '%</b></div>'
      + '<div class="ent-cell"><span>供应链</span><b>' + E(supTxt) + '</b></div>'
      + '<div class="ent-cell"><span>子公司</span><b>' + ((en.subsidiaries || []).length) + ' 家</b></div>'
      + '</div>'
      + (acts.length ? '<div class="stat-help" style="margin-top:8px">' + acts.map(function (a) { return E((a.year || "") + " 年 · " + (a.note || a.type)); }).join("<br>") + '</div>' : "")
      + (function () {
        /* 四个涉外/并购动作：门槛、代价、禁用原因与确认层都在这里显式渲染，
           与 HX.macro.canCorpAct 同源；不可用时置灰并把原因写在 title/行内。 */
        var can = (root.HX && root.HX.macro && root.HX.macro.canCorpAct) ? root.HX.macro.canCorpAct : null;
        var defs = [["fdi", "引进外资"], ["jv", "推动合资"], ["mna", "实施并购"], ["divest", "有序撤资"]];
        var cf = (typeof G !== "undefined" && G && G.entConfirm && G.entConfirm.id === en.id) ? G.entConfirm : null;
        var h = '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">'
          + '<button class="btn ghost" onclick="macroLocateEnt(\'' + E(en.id || "") + '\')">在地图上定位注册地</button>';
        var whyL = [];
        defs.forEach(function (d) {
          var c = can ? can(G, d[0], en) : { ok: true, energy: 0 };
          if (c.ok) {
            h += '<button class="btn ghost" onclick="macroEntAct(\'' + d[0] + '\',\'' + E(en.id || "") + '\')">'
              + d[1] + '（' + c.energy + ' 精力）</button>';
          } else {
            whyL.push(d[1] + "：" + c.why);
            h += '<button class="btn ghost" disabled title="' + E(c.why) + '">' + d[1] + '（不可用）</button>';
          }
        });
        h += '</div>';
        if (whyL.length) h += '<div class="stat-help" style="margin-top:6px;color:#8A5A22">' + whyL.map(function (x) { return E(x); }).join("<br>") + '</div>';
        if (cf) {
          var cc = can ? can(G, cf.type, en) : { ok: true, energy: 0, target: null };
          if (cf.type === "mna") {
            var tgt = cc.target;
            h += '<div class="card" style="margin-top:10px;border-color:#B03A2E"><div class="card-b">'
              + '<div style="font-size:13px;line-height:1.75"><b>确认实施并购？</b><br>'
              + '标的：<b>' + E(tgt ? tgt.name : "（无可用标的）") + '</b>'
              + (tgt ? '（营收 ' + Math.round(tgt.revenue || 0) + ' 万、员工 ' + (tgt.employees || 0) + ' 人、风险 ' + (tgt.risk || 0) + '）' : '') + '<br>'
              + '并购后：' + E(en.name) + ' 员工 ' + (en.employees || 0) + ' → ' + Math.round((en.employees || 0) + (tgt ? (tgt.employees || 0) * 0.75 : 0))
              + '，营收 ' + Math.round(en.revenue || 0) + ' → ' + Math.round((en.revenue || 0) + (tgt ? (tgt.revenue || 0) * 0.7 : 0)) + ' 万；'
              + '标的企业法人注销、不再经营。</div>'
              + '<div style="display:flex;gap:8px;margin-top:8px">'
              + '<button class="btn seal" onclick="macroEntActConfirm()">确认执行（' + (cc.energy || 0) + ' 精力）</button>'
              + '<button class="btn ghost" onclick="macroEntActCancel()">取消</button></div></div></div>';
          } else {
            h += '<div class="card" style="margin-top:10px;border-color:#B03A2E"><div class="card-b">'
              + '<div style="font-size:13px;line-height:1.75"><b>确认有序撤资？</b><br>'
              + '外资股东（' + E(en.foreignFrom || "境外资本") + '，持股 ' + Math.round(en.foreignShare || 0) + '%）退出，' + E(en.name) + ' 转为内资；'
              + '投资额 ' + Math.round(en.invest || 0) + ' → ' + Math.round((en.invest || 0) * 0.85) + ' 万，经营风险 +10。</div>'
              + '<div style="display:flex;gap:8px;margin-top:8px">'
              + '<button class="btn seal" onclick="macroEntActConfirm()">确认执行（' + (cc.energy || 0) + ' 精力）</button>'
              + '<button class="btn ghost" onclick="macroEntActCancel()">取消</button></div></div></div>';
          }
        }
        return h;
      })()
      + '</div></div>'
      + ((root.HX && root.HX.xChain && root.HX.xChain.entCardHtml) ? root.HX.xChain.entCardHtml(en) : "")
      + ((root.HX && root.HX.labFactor && root.HX.labFactor.entCardHtml) ? root.HX.labFactor.entCardHtml(en) : "")
      + '<div class="card"><div class="card-h"><h2>沿革</h2></div><div class="card-b">'
      + entHistory(en).map(function (l) { return '<div class="ent-hist">' + l + '</div>'; }).join("")
      + '</div></div>'
      + '</div></div></div>';
  }

  /* —— 开局页—— */
  function startRibbon() {
    var ids = ["cap-panorama", "port-city", "farmland", "meet-party"];
    return '<div class="hxa-ribbon">' + ids.map(function (id) {
      var it = byId(id) || { tags: [id] };
      return '<figure class="hxa-rib">' + img(id) + '<figcaption>' + E(it.tags[0] || id) + '</figcaption></figure>';
    }).join("") + '</div>';
  }

  /* —— 统计与自检 —— */
  function stats() {
    var byCat = {};
    LIB.forEach(function (x) { byCat[x.cat] = (byCat[x.cat] || 0) + 1; });
    return { total: LIB.length, byCat: byCat, dir: "assets/scenes/" };
  }
  function selfTest() {
    var seen = {}, dup = [], bad = [];
    LIB.forEach(function (x) {
      if (seen[x.id]) dup.push(x.id); seen[x.id] = 1;
      var szOk = (x.w === 640 && x.h === 360) || (x.w === 1280 && x.h === 720);
      if (!x.id || !x.cat || !x.tags || !x.tags.length || !szOk) bad.push(x.id || "(no id)");
      if (x.use && x.use.some(function (u) { return typeof u !== "string"; })) bad.push(x.id);
    });
    return { ok: !dup.length && !bad.length, dup: dup, bad: bad, total: LIB.length };
  }

  /* —— 样式（模块加载后注入一次） —— */
  function injectCss() {
    if (document.getElementById("hxa-css")) return;
    var st = document.createElement("style");
    st.id = "hxa-css";
    st.textContent = [
      ".hxa-banner{position:relative;margin:0 0 14px;border-radius:10px;overflow:hidden;background:#E7E2D6;height:var(--hxa-h,190px)}",
      ".hxa-banner .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      ".hxa-cap{position:absolute;left:0;right:0;bottom:0;padding:9px 12px;background:linear-gradient(rgba(12,18,26,.65),rgba(12,18,26,.88));color:#F6F2E7;font-size:12px;line-height:1.45;display:flex;gap:8px;align-items:baseline}",
      ".hxa-cap b{font-size:13px;letter-spacing:.02em}",
      ".hxa-cap span{opacity:1}",
      ".hxa-img.hxa-miss{height:100%;background:repeating-linear-gradient(45deg,#E6E0D2,#E6E0D2 12px,#DDD6C5 12px,#DDD6C5 24px)}",
      ".pj-scene{position:relative;border-radius:8px;overflow:hidden;margin:8px 0 2px;height:104px;background:#E7E2D6}",
      ".pj-scene .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      ".pj-scene-tag{position:absolute;left:8px;bottom:8px;background:rgba(16,24,34,.68);color:#F6F2E7;font-size:11px;padding:2px 7px;border-radius:20px;letter-spacing:.04em}",
      ".gz-img{border-radius:9px;overflow:hidden;margin:10px 0 4px;height:190px;background:#E7E2D6}",
      ".gz-img .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      ".ent-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}",
      ".ent-cell{border:1px solid #DCD5C4;border-radius:8px;padding:8px 10px;background:#FBF9F3}",
      ".ent-cell span{display:block;font-size:11px;color:#5F676E}",
      ".ent-cell b{display:block;font-size:14px;margin-top:2px}",
      ".ent-hist{font-size:12.5px;line-height:1.7;color:#3F4A57;border-left:2px solid #D8CFBB;padding:2px 0 2px 10px;margin:6px 0}",
      ".ent-link{all:unset;cursor:pointer;border-bottom:1px dotted rgba(39,56,75,.45)}",
      ".ent-link:hover{border-bottom-style:solid}",
      ".hxa-ribbon{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:14px 0 4px}",
      ".hxa-rib{position:relative;margin:0;border-radius:8px;overflow:hidden;height:86px;background:#E7E2D6}",
      ".hxa-rib .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      ".hxa-rib figcaption{position:absolute;left:0;right:0;bottom:0;padding:3px 7px;font-size:10.5px;color:#F6F2E7;background:linear-gradient(rgba(10,16,24,.65),rgba(10,16,24,.86))}",
      ".fac-thumb{display:block;flex:none;width:52px;height:32px;border-radius:6px;overflow:hidden;background:#E7E2D6}",
      ".fac-thumb .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      ".fac-cover{height:78px;border-radius:8px;overflow:hidden;margin-bottom:8px;background:#E7E2D6}",
      ".fac-cover .hxa-img{width:100%;height:100%;object-fit:cover;display:block}",
      "@media(max-width:640px){.hxa-banner{height:150px}.hxa-cap{flex-direction:column;gap:1px;align-items:flex-start;padding:8px 10px}.hxa-cap b{font-size:12.5px}.hxa-cap span{font-size:11px}.ent-grid{grid-template-columns:repeat(2,1fr)}.hxa-ribbon{grid-template-columns:repeat(2,1fr)}.gz-img{height:160px}}"
    ].join("\n");
    (document.head || document.documentElement).appendChild(st);
  }

  var ASSETS = {
    LIB: LIB, byId: byId, list: list, url: url, img: img, banner: banner,
    flagUrl: flagUrl, intlCap: intlCap, capErr: capErr,
    forRegion: forRegion, regionBanner: regionBanner,
    forOffice: forOffice, officeBanner: officeBanner,
    forMeeting: forMeeting, meetBanner: meetBanner,
    forIndustry: forIndustry, entScene: entScene,
    forProject: forProject, projectThumb: projectThumb,
    forEvent: forEvent, eventBanner: eventBanner, tipBanner: tipBanner, newsImg: newsImg,
    V9_SCENE: V9_SCENE, storyScene: storyScene, storyBanner: storyBanner, memoirImg: memoirImg,
    economyBanner: economyBanner, archiveBanner: archiveBanner,
    forFacility: forFacility, facThumb: facThumb,
    openEnt: openEnt, closeEnt: closeEnt, findEnt: findEnt, entScreenHtml: entScreenHtml,
    startRibbon: startRibbon, stats: stats, selfTest: selfTest
  };
  root.HX = root.HX || {};
  root.HX.assets = ASSETS;
  root.HX_SCENES = ASSETS;
  injectCss();
})(typeof window !== "undefined" ? window : this);
