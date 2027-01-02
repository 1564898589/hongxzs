/* V9 事件库：日常政务/基层民生/地方治理/经济财政/仕途组织/政治斗争/人物关系/家庭私人/生死离别/历史特殊/隐藏跨年代。
   每条独立成篇，非换名换数模板；全部经 HX.story 引擎按条件触发并写入 G.story。 */
(function (root) {
  "use strict";
  var HX = root.HX; if (!HX || !HX.story) return;
  var S = HX.story, def = S.def;
  function yrs(c) { return c.absY() - ((c.G && c.G.startYear) ? c.G.startYear : 2000); }
  function pick(c, key, pool) {
    pool = pool || c.active;
    if (!pool || !pool.length) return null;
    return pool[Math.floor(S.rnd(c.seed + key)() * pool.length) % pool.length];
  }
  function npc(key, role) {
    return function (c) {
      var n = pick(c, key);
      if (!n) return null;
      return { NPC_ID: n.id, NAME: n.name, TITLE: n.title || "干部", ROLE: role || "同事" };
    };
  }
  function reg(key, role) { return { npc: key, role: role || "同事" }; }

  /* ================= 日常政务 ================= */
  def({ id: "v9-gov-01", minRank: 1, cat: "日常政务", theme: "office", title: "转了一圈的呈批件",
    kicker: "公文 · 流转", cooldown: 15, weight: 1.3,
    text: "一摞呈批件在三个科室转了一圈，又回到你桌上。流转单上每页都写着“拟同意”，签字栏全空着。\n最底下那份是一笔用途写不清楚的经费。经办人请假没来，电话也关机。\n最上面压着一张便签：“这事你定。”没落款。",
    choices: [
      { t: "把经办人叫回来，一笔一笔问清再签", d: "问不明白，签了就是替人担着。", fx: { competence: 2, integrity: 1 },
        v9: { chron: { cat: "公文", title: "逐笔问明", text: "对流转多日的呈批件逐笔追问依据后才签批。", tags: ["公文", "尽责"] }, ledger: { type: "decision", title: "问明再签", text: "对无依据的呈批件要求补充说明。", tags: ["公文"] } } },
      { t: "退回去，让科室补政策依据和测算", d: "缺什么补什么，不急着上会。", fx: { competence: 1, reputation: 1 },
        v9: { chron: { cat: "公文", title: "退回重办", text: "将无依据呈批件退回，要求补充政策依据。", tags: ["公文"] } } },
      { t: "签“阅知”转下去，谁经办谁负责", d: "流转单上就缺这一笔，签了也说得过去。", fx: { reputation: 1, integrity: -1 },
        v9: { chron: { cat: "公文", title: "阅知", text: "对依据不清的呈批件签了“阅知”。", tags: ["公文", "圆滑"] }, regret: { text: "那摞谁也拿不准的呈批件，你签了“阅知”。", w: 1, tag: "office" } } }
    ] });
  def({ id: "v9-gov-02", minRank: 1, cat: "日常政务", theme: "office", title: "督查组明天就到",
    kicker: "迎检 · 连夜", cooldown: 18, weight: 1.3,
    text: "省里督查组明天一早到。下午碰头会，有人提议把沿路宣传牌连夜换新，没完工的几处工地先拿围挡围起来。\n乡镇报来的台账还差两个星期，办公室已经叫了人晚上加班补。外面雨不小，几个人在楼下等车。\n电话打到你这儿，问今晚到底怎么弄。",
    choices: [
      { t: "台账不许补，明天如实报进度", d: "差多少说多少，补出来的东西经不起问。", fx: { integrity: 3, reputation: -1 },
        v9: { chron: { cat: "督查", title: "不补台账", text: "督查前制止连夜补台账，要求如实反映进度。", tags: ["迎检", "如实"] }, ledger: { type: "decision", title: "如实迎检", text: "督查前不补台账、不遮问题。", tags: ["迎检"] } } },
      { t: "只催台账，宣传牌和围挡先不动", d: "面上的事先别折腾，账总得齐。", fx: { reputation: 2, integrity: -2 },
        v9: { chron: { cat: "督查", title: "连夜补账", text: "督查前要求乡镇连夜补齐台账。", tags: ["迎检", "形式"], }, regret: { text: "为迎检连夜补出来的台账，你自己都不信。", w: 2, tag: "office" } } },
      { t: "围挡撤了，明天带督查组直接去工地", d: "看现场比看材料快，问题也藏不住。", fx: { integrity: 2, competence: 1 },
        v9: { chron: { cat: "督查", title: "看现场", text: "督查组到来前撤下宣传牌，直接查看未完工项目。", tags: ["迎检", "担当"] } } }
    ] });
  def({ id: "v9-gov-03", cat: "日常政务", theme: "office", title: "值班表上的空缺",
    kicker: "机关 · 值守", cooldown: 20, weight: 1.1,
    text: "周末汛期值班表贴出来，最累的夜班空着一格。办公室说等领导定。\n几个年轻科员已经连着值了三个周末。小刘抱着一箱泡面进来，说“这个月第三回了”，说完自己先笑了笑。\n值班室灯管坏了一根，门口堆着几个空泡面桶。",
    choices: [
      { t: "把自己的名字填进夜班，跟着一起值", d: "表上缺这一格，不好叫别人顶。", fx: { peers: 2, popularity: 1, health: -2 },
        v9: { chron: { cat: "机关", title: "夜班", text: "周末汛期值班，把自己的名字填进夜班表。", tags: ["值守", "作风"] } } },
      { t: "重新排班，夜班轮开，补贴按实发", d: "不能让几个人一直熬。", fx: { peers: 2, competence: 1 },
        v9: { chron: { cat: "机关", title: "重排值班", text: "重新排定汛期值班，落实轮休和值守补贴。", tags: ["值守", "制度"] }, ledger: { type: "decision", title: "值班轮休", text: "落实汛期值班轮休与补贴。", tags: ["机关"] } } },
      { t: "把办公室主任叫来，问清为什么空着", d: "这种空档不是第一次了，得说清楚。", fx: { peers: -1 },
        v9: { chron: { cat: "机关", title: "批评", text: "就值班空缺批评办公室并要求重排。", tags: ["值守"] } } }
    ] });
  def({ id: "v9-gov-04", minRank: 2, cat: "日常政务", theme: "meeting", title: "周一例会的“下一步”",
    kicker: "例会 · 空话", cooldown: 16, weight: 1.2,
    text: "周一例会，三个科室汇报几乎一个模子：高度重视、稳步推进、下一步加大力度。\n上周那件拖了三个月的事，没人提。台下有人低头看手机，有人把材料翻来翻去。\n轮到你讲话，讲稿是办公室写好的。第三排的科长抬头看了你一眼，又低下去。",
    choices: [
      { t: "把讲稿放下，直接问那件事卡在哪", d: "今天再绕过去，下回还是这几句。", fx: { competence: 2, peers: -1 },
        v9: { chron: { cat: "会议", title: "当场追问", text: "周一例会上抛开讲稿，追问未办成事项的症结。", tags: ["例会", "务实"] } } },
      { t: "照稿讲完，最后加几句纪律要求", d: "例会开完就行，别的另找时候说。", fx: { reputation: 1 },
        v9: { chron: { cat: "会议", title: "照稿讲话", text: "按讲稿完成周一例会讲话。", tags: ["例会"] } } },
      { t: "改规矩，以后每个科室只讲一件难事", d: "少说成绩，先把卡住的事摆出来。", fx: { competence: 2, reputation: 1 },
        v9: { chron: { cat: "会议", title: "短会", text: "改例会议程为各科室只讲一件最棘手的事。", tags: ["例会", "作风"] }, ledger: { type: "decision", title: "例会改革", text: "例会只讲问题、限时发言。", tags: ["会议"] } } }
    ] });
  def({ id: "v9-gov-05", minRank: 1, cat: "日常政务", theme: "office", title: "领导调研的路线",
    kicker: "接待 · 路线", cooldown: 20, weight: 1.1,
    text: "上面领导下来调研，办公室排了路线：示范点、新广场、一个整治过的村。\n名单上原有两个村，被划掉了，旁边铅笔写着“难缠”。路线最后是在镇食堂吃工作餐，菜单已经定好。\n进最后一个村的路今年冲坏了一段，还没修。",
    choices: [
      { t: "路线里加一个没安排的村，事先不通知", d: "看排好的没意思，看看平时什么样。", fx: { integrity: 2, popularity: 1 },
        v9: { chron: { cat: "调研", title: "临时加一站", text: "上级调研路线中临时加入一个未安排的普通村。", tags: ["调研", "真实"] } } },
      { t: "路线不动，把工作餐换成简单饭菜", d: "吃的事好改，别的先按原计划。", fx: { reputation: 1 },
        v9: { chron: { cat: "调研", title: "简餐", text: "调研工作餐改为简单饭菜。", tags: ["调研", "节约"] } } },
      { t: "让乡镇把沿线先清扫一遍", d: "领导难得来一次，面上不能太难看。", fx: { reputation: 2, popularity: -1 },
        v9: { chron: { cat: "调研", title: "净线", text: "安排乡镇清扫调研路线沿线。", tags: ["调研", "形式"], }, regret: { text: "那条被精心安排的调研路线，绕开了最该去的人家。", w: 2, tag: "office" } } }
    ] });
  def({ id: "v9-gov-06", minRank: 1, cat: "日常政务", theme: "field", title: "信访窗口前的那双布鞋",
    kicker: "接访 · 窗口", cooldown: 18, weight: 1.3,
    text: "你在信访大厅坐班。前排一位穿布鞋的老人，塑料袋里装着厚厚一沓材料，边角都磨毛了。\n为了一块宅基地的界桩，他跑了七个部门，每次都被告知不归他们管。老人把材料摊在台面上：“领导，你给句话，到底归谁管。”\n窗口的人小声提醒你，这事不在你分管的线口。后面排队的人都听着。",
    choices: [
      { t: "先接过来，当场指定一个部门牵头跟", d: "都不管，那就定一个管到底的。", fx: { popularity: 2, trust: 2 },
        v9: { chron: { cat: "信访", title: "现场定牵头", text: "信访坐班现场接下老人多年未决的宅基地纠纷并指定牵头部门。", tags: ["信访", "担当"] }, promise: { who: "信访老人", text: "把老人反映的宅基地纠纷跟到底并回访", years: 1, tag: "crowd" }, local: { key: "home", t: "信访大厅现场接下一桩跑了七年的宅基地纠纷" } } },
      { t: "按线口转出去，限五个工作日答复", d: "程序先走对，别都堵在窗口。", fx: { competence: 1 },
        v9: { chron: { cat: "信访", title: "限期转办", text: "将老人信访事项按线口转办并限五个工作日答复。", tags: ["信访", "程序"] } } },
      { t: "跟他讲清管辖，让他去对应部门", d: "手伸太长也不好，先按规矩来。", fx: { reputation: 1, popularity: -1 },
        v9: { chron: { cat: "信访", title: "解释管辖", text: "向信访老人解释管辖范围，告知其前往对应部门。", tags: ["信访", "推诿"], }, regret: { text: "信访大厅那双磨破的布鞋，你想起来就心里发堵。", w: 2, tag: "crowd" } } }
    ] });
  def({ id: "v9-gov-07", minRank: 2, cat: "日常政务", theme: "office", title: "年度总结里的一页空白",
    kicker: "考核 · 总结", cooldown: 24, weight: 1.2,
    text: "年度总结写到最后一页，秘书留了一行字请你定：今年哪件事没办成，写不写进去。\n写进去，考核表不好看；不写，明年翻旧账还是这一页。秘书站在门口问：“还按往年的写法？”\n桌上摆着两份稿子，一份报了六项成绩，一份在最后添了一段。",
    choices: [
      { t: "把没办成的照实写进去，附上原因和打算", d: "瞒过今年，明年还是这摊事。", fx: { integrity: 2, achievement: 1 },
        v9: { chron: { cat: "考核", title: "如实总结", text: "年度总结如实写入未完成事项及原因。", tags: ["总结", "如实"] }, ledger: { type: "decision", title: "年度总结", text: "年度总结写入未完成事项与补救安排。", tags: ["总结"] } } },
      { t: "只写成绩，没办成的明年再补", d: "考核要紧，先顾眼前。", fx: { achievement: 2, integrity: -1 },
        v9: { chron: { cat: "考核", title: "只报成绩", text: "年度总结侧重成绩，未列未完成事项。", tags: ["总结", "政绩"] } } },
      { t: "没办成的单独列一页，交班子一起看", d: "不往总结里塞，也别藏着。", fx: { integrity: 2, peers: 1 },
        v9: { chron: { cat: "考核", title: "另列欠账", text: "将年度未完成事项单独成页提交班子。", tags: ["总结", "担当"] } } }
    ] });

  /* ================= 基层民生 ================= */
  def({ id: "v9-liv-01", cat: "基层民生", theme: "village", title: "低保名单上的那户人家",
    kicker: "民生 · 低保", cooldown: 20, weight: 1.4,
    text: "新一年低保名单贴在村口。有人议论：名单上一户的儿子在城里开货车，卧床的孤寡老人却没上，理由是材料不全。\n村支书搓着手说，表是上面催着报的，来不及一家家核。小卖部门口围了一圈人，有人拿手机拍了照。\n老人家里的灶两天没生火了。",
    choices: [
      { t: "马上逐户复核，错的当场改", d: "钱不多，可那是人家的口粮。", fx: { popularity: 3, trust: 1, finance: -1 },
        v9: { chron: { cat: "民生", title: "复核低保", text: "组织低保名单逐户复核，将不符合条件者清出、漏保老人补入。", tags: ["低保", "纠正"] }, ledger: { type: "decision", title: "低保复核", text: "逐户复核低保名单并公开结果。", tags: ["民生"] }, local: { key: "home", t: "低保名单逐户复核，孤寡老人重新吃上低保" } } },
      { t: "先给老人补材料，剩下的下月再核", d: "先把眼前这顿接上。", fx: { popularity: 2 },
        v9: { chron: { cat: "民生", title: "补办低保", text: "先为卧床孤寡老人补办低保材料。", tags: ["低保", "救急"] }, promise: { who: "孤寡老人", text: "把低保名单其余存疑户核实清楚", years: 1, tag: "crowd" } } },
      { t: "让村里自己再核一遍，名单先不动", d: "村里报上来的，还是让村里说清。", fx: { popularity: -1 },
        v9: { chron: { cat: "民生", title: "村级再核", text: "低保名单交由村里自行复核。", tags: ["低保", "拖延"] }, regret: { text: "那位没上了低保的老人，你去时他家灶台是冷的。", w: 3, tag: "crowd" } } }
    ] });
  def({ id: "v9-liv-02", cat: "基层民生", theme: "village", title: "断头路修到谁家门口",
    kicker: "民生 · 修路", cooldown: 24, weight: 1.4,
    text: "张村和李村为一条断头路争了三年。张村说修到村口能接省道；李村说孩子上学要绕十里地。\n资金只够修一半，两村按了手印的材料同时递到你桌上。镇里开会，烟灰缸满了又倒。施工队已经进场，在岔路口停着。\n李村一个接孩子的大嫂站在路边，鞋上全是泥。",
    choices: [
      { t: "先修李村孩子上学那一头", d: "谁更急，先给谁修。", fx: { popularity: 2, achievement: 1, finance: -1 },
        v9: { chron: { cat: "民生", title: "先修上学路", text: "断头路资金一半，优先修建李村孩子上学的路段。", tags: ["修路", "次序"] }, ledger: { type: "decision", title: "断头路", text: "优先解决学生上学绕行路段。", tags: ["民生"] }, local: { key: "home", t: "断头路先修到李村村口，孩子上学少绕十里" }, promise: { who: "张村村民", text: "把断头路另一半纳入下一年计划", years: 2, tag: "crowd" } } },
      { t: "按两村人口比例各修一段", d: "一人一半，谁也别觉得吃亏。", fx: { popularity: 1, competence: 1 },
        v9: { chron: { cat: "民生", title: "两村分修", text: "断头路按人口比例分修两段。", tags: ["修路", "折中"] } } },
      { t: "先修张村接省道那一段", d: "先通路，后面的事才好说。", fx: { achievement: 2, popularity: -1 },
        v9: { chron: { cat: "民生", title: "先通省道", text: "断头路优先修通张村连省道路段。", tags: ["修路", "政绩"] }, local: { key: "home", t: "张村断头路连上省道，李村孩子仍绕十里" } } }
    ] });
  def({ id: "v9-liv-03", cat: "基层民生", theme: "village", title: "村小的最后一间教室",
    kicker: "民生 · 教育", cooldown: 26, weight: 1.3,
    text: "镇上的村小只剩四个学生。教育局按生源算，下学期撤并，孩子都转去镇中心小学。\n最远的那个孩子要翻一道梁，冬天天亮得晚，家长不放心。老校长教了三十年书，说只要还有一个孩子他就留下。\n撤并文件压在桌上，就差一个章。",
    choices: [
      { t: "先不撤，配校车和冬季宿点", d: "账要算，孩子的路也得算。", fx: { popularity: 2, finance: -2, competence: 1 },
        v9: { chron: { cat: "民生", title: "留住村小", text: "暂缓村小撤并，先为远途学生配校车与冬季宿点。", tags: ["教育", "村小"] }, ledger: { type: "decision", title: "村小撤并", text: "暂缓村小撤并，先解决学生通学安全。", tags: ["民生", "教育"] }, local: { key: "home", t: "村小暂时保留，四个孩子有了冬季宿点" } } },
      { t: "按规划撤并，给四个孩子落实转学补助", d: "生源就这么多，学校迟早要并。", fx: { achievement: 1, popularity: -1 },
        v9: { chron: { cat: "民生", title: "撤并村小", text: "按规划撤并村小，落实学生转学补助。", tags: ["教育", "撤并"] }, local: { key: "home", t: "村小撤并，四个孩子转去镇中心小学" } } },
      { t: "先去村小坐一天，听听家长和老校长说", d: "章先别盖，去了再说。", fx: { popularity: 1 },
        v9: { chron: { cat: "民生", title: "村小一日", text: "到村小听家长与老校长意见后再议撤并。", tags: ["教育", "走访"] }, local: { key: "home", t: "县里来人在村小听了一天的课" } } }
    ] });
  def({ id: "v9-liv-04", cat: "基层民生", theme: "village", title: "井水发浑的那个月",
    kicker: "民生 · 饮水", cooldown: 22, weight: 1.3,
    text: "三个村的井水突然发浑，有老人喝了肚子不舒服。上游一家小化工厂夜里还在排黑水。\n村民把水样端到你面前，瓶底一层灰白沉淀。环保的人说检测要一周，厂里说手续齐全。\n村口水缸快见底了。",
    choices: [
      { t: "先停产、送水，再查责任", d: "人先喝上干净水，别的后说。", fx: { popularity: 3, integrity: 2, finance: -1 },
        v9: { chron: { cat: "民生", title: "停厂送水", text: "井水受污染，先行停厂并组织送水，后启动调查。", tags: ["饮水", "应急"] }, ledger: { type: "decision", title: "饮水应急", text: "立即停厂送水并检测水源。", tags: ["民生", "环保"] }, local: { key: "home", t: "三个村井水发浑，县里送水车进村、化工厂停产" } } },
      { t: "等检测报告出来再处理", d: "没结论就动企业，程序上说不过去。", fx: { competence: 1, popularity: -2 },
        v9: { chron: { cat: "民生", title: "等报告", text: "井水发浑一事等待检测报告后再处理。", tags: ["饮水", "迟缓"] }, regret: { text: "井水发浑那几天，你让人等报告，村民多喝了几天浑水。", w: 3, tag: "crowd" } } },
      { t: "约谈厂里负责人，限期整改", d: "先把话说到位，看他们怎么回。", fx: { popularity: 1, achievement: 1 },
        v9: { chron: { cat: "民生", title: "约谈企业", text: "就井水污染约谈企业负责人，责令限期整改。", tags: ["饮水", "环保"] } } }
    ] });
  def({ id: "v9-liv-05", cat: "基层民生", theme: "field", title: "工资条上的红手印",
    kicker: "民生 · 欠薪", cooldown: 24, weight: 1.3,
    text: "工地门口，二十几个农民工按了红手印，欠薪半年。包工头说开发商没拨款，开发商说工程验收没过。\n年关将近，有人蹲在路边抽烟，有人抱着孩子等。一个戴安全帽的汉子把烟头摁在地上：“家里等着这笔钱过年。”\n劳动监察的人在场，说手续还在协调。",
    choices: [
      { t: "财政先垫钱发工资，再向责任方追偿", d: "先让人回家过年。", fx: { popularity: 3, finance: -2, trust: 1 },
        v9: { chron: { cat: "民生", title: "垫付欠薪", text: "决定由财政先行垫付农民工欠薪，再依法追偿。", tags: ["欠薪", "垫付"] }, ledger: { type: "decision", title: "欠薪垫付", text: "财政先行垫付欠薪并追责。", tags: ["民生", "欠薪"] }, local: { key: "home", t: "二十多名农民工年前拿到了垫付的工资" } } },
      { t: "把开发商和包工头叫来，限期结清", d: "谁欠的谁认，别来回推。", fx: { popularity: 2, competence: 1 },
        v9: { chron: { cat: "民生", title: "限期结清", text: "召集开发商与包工头限期结清农民工工资。", tags: ["欠薪", "协调"] }, promise: { who: "农民工", text: "盯着欠薪结清情况，直到全部发到手", years: 1, tag: "crowd" } } },
      { t: "交劳动监察按程序办，政府不垫钱", d: "企业欠的账，不能都让财政兜。", fx: { popularity: -2 },
        v9: { chron: { cat: "民生", title: "按程序", text: "农民工欠薪交劳动监察按程序处理，未予垫付。", tags: ["欠薪", "程序"] }, regret: { text: "年关前那二十几个红手印，最后也没等到一个准信。", w: 3, tag: "crowd" } } }
    ] });
  def({ id: "v9-liv-06", cat: "基层民生", theme: "home", title: "独居老人家的灯",
    kicker: "民生 · 养老", cooldown: 22, weight: 1.2,
    text: "社区摸排，辖区有十几位独居老人，有的几天没人敲过门。一位老人摔在家里，第二天才被邻居发现。\n社区想办日间照料点，屋子有，缺钱也缺人。民政说要按项目报，最快明年。社区主任说先腾两间屋也行。\n那家门口的广告纸塞了一沓，没人取。",
    choices: [
      { t: "先办照料点，钱从办公经费里挤", d: "等明年，今年这冬天就难熬。", fx: { popularity: 2, finance: -1, family: 1 },
        v9: { chron: { cat: "民生", title: "照料点", text: "挤出经费在社区先办独居老人日间照料点。", tags: ["养老", "救急"] }, local: { key: "home", t: "社区办起了日间照料点，独居老人有人敲门了" } } },
      { t: "组织干部和志愿者结对，定期上门", d: "钱没有，人先顶上。", fx: { popularity: 2, trust: 1, energy: -2 },
        v9: { chron: { cat: "民生", title: "结对上门", text: "组织干部志愿者与独居老人结对定期上门。", tags: ["养老", "结对"] }, promise: { who: "独居老人", text: "让结对上门的制度不因检查结束而停掉", years: 2, tag: "crowd" } } },
      { t: "按项目报上去，明年再启动", d: "没预算，先不好乱开口子。", fx: { competence: 1, popularity: -1 },
        v9: { chron: { cat: "民生", title: "明年再报", text: "日间照料点按程序申报，待来年预算安排。", tags: ["养老", "等待"] } } }
    ] });

  /* ================= 地方治理 ================= */
  def({ id: "v9-local-01", minRank: 2, cat: "地方治理", theme: "town", title: "老城改造的第一锤",
    kicker: "城建 · 拆迁", cooldown: 24, weight: 1.4,
    text: "老城改造方案定了，红线一划要拆半条老街。多数住户盼着搬新房，街尾几户老人舍不得祖屋，有一户还靠临街门面过日子。\n老人把房契摊在桌上：“我在这屋生的，也想在这屋走。”开发商催着清场，说工期耽误不起，补偿已经比别处高。\n街上的青石板还湿着，早晨菜贩刚收摊。",
    choices: [
      { t: "改方案，留下街尾那排门面和老人的屋", d: "楼要盖，老街也不能一下推平。", fx: { popularity: 2, finance: -1, integrity: 1 },
        v9: { chron: { cat: "城建", title: "留住老街", text: "调整老城改造方案，保留老街门面与几户老人原住房。", tags: ["城建", "留根"] }, local: { key: "home", t: "老街半条保留下来，街尾的门面房还在" } } },
      { t: "按红线清场，补偿按最高标准给", d: "钱给够，工程不能停。", fx: { achievement: 2, finance: -2, popularity: -1 },
        v9: { chron: { cat: "城建", title: "按期清场", text: "按红线推进老城清场，补偿按上限执行。", tags: ["城建", "拆迁"] }, local: { key: "home", t: "老城改造按期开工，街尾几户搬去了新区" } } },
      { t: "一户一户上门谈，谈妥一家动一家", d: "慢是慢点，总比硬拆强。", fx: { popularity: 1, competence: 1 },
        v9: { chron: { cat: "城建", title: "逐户谈", text: "老城改造改为逐户协商、谈妥再动。", tags: ["城建", "协商"] }, local: { key: "home", t: "老城改造改成了一户一户坐下来谈" } } }
    ] });
  def({ id: "v9-local-02", minRank: 2, cat: "地方治理", theme: "street", title: "夜市该摆在哪里",
    kicker: "城市 · 夜市", cooldown: 22, weight: 1.2,
    text: "入夏以后，桥头夜市越摆越大，投诉也跟着来：车过不去，沿街住户说吵到半宿。城管清了几回，摊贩一见车来就推着三轮跑。\n摆摊的多是下岗职工和进城农户。一个摊主说：“不摆摊，孩子学费从哪来？”\n新修的市民广场空着，可离居民楼太近。",
    choices: [
      { t: "在河堤划固定摊位，错时收摊", d: "堵不住就找块地方让他们摆。", fx: { popularity: 2, competence: 1 },
        v9: { chron: { cat: "城市", title: "夜市安家", text: "为桥头夜市在河堤划出固定摊位并错时管理。", tags: ["夜市", "疏导"] }, ledger: { type: "decision", title: "夜市规划", text: "划定夜市固定摊位与收摊时间。", tags: ["城市"] }, local: { key: "home", t: "桥头夜市搬到河堤，摊贩有了固定位置" } } },
      { t: "坚决取缔，把路还出来", d: "桥上不能这么乱下去。", fx: { reputation: 2, popularity: -2 },
        v9: { chron: { cat: "城市", title: "取缔夜市", text: "对桥头夜市予以取缔。", tags: ["夜市", "秩序"] }, local: { key: "home", t: "桥头夜市被取缔，桥上清净了，摊贩散了" } } },
      { t: "先去夜市转转，两边都听听", d: "摊主和住户的话都得听一遍。", fx: { popularity: 1 },
        v9: { chron: { cat: "城市", title: "夜市走访", text: "实地走访桥头夜市摊主与沿街住户。", tags: ["夜市", "走访"] }, local: { key: "home", t: "桥头夜市的问题被摆到桌面上，两边坐下来谈" } } }
    ] });
  def({ id: "v9-local-03", minRank: 3, cat: "地方治理", theme: "town", title: "河道上的那片违建",
    kicker: "治理 · 拆违", cooldown: 24, weight: 1.2,
    text: "河边一排违建仓库，汛期挡住行洪。仓库里堆着几十户小商户的货，有几间还是当年安置拆迁户时默许盖的。\n水利局下了三次整改通知，没人去动。看仓库的商户蹲在门口抽烟：“拆了，这几十车货往哪放？”\n气象预报说今年雨水偏多。",
    choices: [
      { t: "汛前拆，同时帮商户找安置仓", d: "河要通，货也得有地方放。", fx: { popularity: 1, achievement: 2, finance: -1 },
        v9: { chron: { cat: "治理", title: "拆违安置", text: "汛前拆除河道违建仓库，并协调商户安置仓库。", tags: ["拆违", "防汛"] }, local: { key: "home", t: "河道违建拆了，商户搬进了临时安置仓" } } },
      { t: "先拆挡行洪的那几间，剩下限期自拆", d: "最要紧的先清出来。", fx: { competence: 1 },
        v9: { chron: { cat: "治理", title: "分步拆违", text: "先拆河道行洪断面内违建，其余限期自拆。", tags: ["拆违"] } } },
      { t: "等汛期过了再说，先稳住商户", d: "几十户人的饭碗，不能说砸就砸。", fx: { popularity: 1, achievement: -1 },
        v9: { chron: { cat: "治理", title: "暂缓拆违", text: "河道违建暂缓拆除，待汛期后再议。", tags: ["拆违", "拖延"] }, regret: { text: "河道边那片违建，你想着等汛期过去再拆。", w: 2, tag: "local" } } }
    ] });
  def({ id: "v9-local-04", minRank: 2, cat: "地方治理", theme: "street", title: "政务大厅的最后一公里",
    kicker: "政务 · 办事", cooldown: 20, weight: 1.2,
    text: "新政务大厅用了一个月，群众还是抱怨：一件事跑三个窗口，每个窗口都让先去别处开证明。\n一个中年人跑了一上午，在意见簿上写：“大厅大了，事还是难办。”写完把笔一放，站在大厅中间看那排窗口。\n窗口负责人说系统是上面统一配的，改不了。",
    choices: [
      { t: "设综合窗口，内部流转，群众只交一次", d: "系统改不了，人可以先并起来。", fx: { competence: 2, popularity: 2 },
        v9: { chron: { cat: "政务", title: "综合窗口", text: "政务大厅设综合窗口，实行一次受理、内部流转。", tags: ["政务", "改革"] }, ledger: { type: "decision", title: "综合窗口", text: "推行一窗受理、内部流转。", tags: ["政务", "改革"] }, local: { key: "home", t: "政务大厅变一窗受理，群众不用来回跑" } } },
      { t: "建投诉直查，哪个窗口推诿查哪个", d: "态度的事先治一治。", fx: { reputation: 2, peers: -1 },
        v9: { chron: { cat: "政务", title: "直查推诿", text: "对政务大厅窗口推诿问题建立投诉直查机制。", tags: ["政务", "作风"] } } },
      { t: "把系统问题往上报，等统一升级", d: "根子在上面，先反映上去。", fx: { competence: 1 },
        v9: { chron: { cat: "政务", title: "反映系统", text: "就政务系统流转问题向上反映，等待统一升级。", tags: ["政务"] } } }
    ] });
  def({ id: "v9-local-05", minRank: 3, cat: "地方治理", theme: "town", title: "一条路的早高峰",
    kicker: "交通 · 拥堵", cooldown: 22, weight: 1.1,
    text: "城区只有一座跨河桥，早高峰堵得动不了。群众建议修新桥，财政说至少五年。\n交警提先调信号灯、划单行，公交公司提加两趟快线，规划局说这些都是临时的。会开到一半，有人在纸上画了座新桥，看了看又划了。\n桥头住户说，这喇叭声听了二十年。",
    choices: [
      { t: "先调信号、加公交快线，新桥进五年规划", d: "近的先缓一缓，远的先排上。", fx: { competence: 2, popularity: 1 },
        v9: { chron: { cat: "交通", title: "先治拥堵", text: "以信号优化与公交快线缓解跨河桥拥堵，新桥列入规划。", tags: ["交通", "治堵"] }, local: { key: "home", t: "跨河桥早高峰疏了些，新桥进了五年规划" } } },
      { t: "集中财力，先修新桥", d: "总这么堵着不是办法。", fx: { achievement: 2, finance: -3 },
        v9: { chron: { cat: "交通", title: "集中财力修桥", text: "集中财力启动新城跨河桥建设。", tags: ["交通", "建设"] }, ledger: { type: "decision", title: "新桥立项", text: "集中财力率先启动跨河新桥。", tags: ["交通"] } } },
      { t: "先调研论证，暂不定", d: "这么大的钱，不能拍脑袋。", fx: { reputation: 1 },
        v9: { chron: { cat: "交通", title: "调研论证", text: "跨河桥拥堵问题先行调研论证。", tags: ["交通", "调研"] } } }
    ] });

  /* ================= 经济财政 ================= */
  def({ id: "v9-eco-01", minRank: 3, cat: "经济财政", theme: "factory", title: "招商饭桌上的那张纸",
    kicker: "经济 · 招商", cooldown: 20, weight: 1.4,
    text: "外地老板来谈投资，饭桌上递过来一张纸：要政策、要地、要税收返还，还说别的县给得更多。\n项目落地能有几百个岗位，可细算账，前五年财政基本拿不到钱。老板把车钥匙放桌上：“政策到位，下周就签。”\n园区的地已经平好了。",
    choices: [
      { t: "逐项算财政账，守住底线再谈", d: "招得来，还得养得起。", fx: { competence: 2, integrity: 1 },
        v9: { chron: { cat: "经济", title: "算账招商", text: "对招商项目逐项测算财政承受能力，守住优惠底线。", tags: ["招商", "算账"] }, ledger: { type: "decision", title: "招商底线", text: "招商优惠以财政可承受为限。", tags: ["经济"] } } },
      { t: "先答应签下来，落地再说", d: "项目来了，就业就有了。", fx: { achievement: 3, finance: -2 },
        v9: { chron: { cat: "经济", title: "优惠签约", text: "以较大优惠条件签下招商项目。", tags: ["招商", "让利"], }, ledger: { type: "decision", title: "招商签约", text: "以税收返还与低价土地签下项目。", tags: ["经济", "招商"] } } },
      { t: "只给公开政策，不私下许愿", d: "能给的写明白，给不了的不松口。", fx: { integrity: 2, achievement: -1 },
        v9: { chron: { cat: "经济", title: "明处招商", text: "只按公开政策与客商洽谈，不作私下承诺。", tags: ["招商", "透明"] } } }
    ] });
  def({ id: "v9-eco-02", minRank: 3, cat: "经济财政", theme: "office", title: "工资发放日的前三天",
    kicker: "财政 · 保工资", cooldown: 24, weight: 1.4,
    text: "财政局长报数字：这个月工资还差一截，账上的钱只够发教师和医疗系统，机关干部得往后拖。\n有人提先挪一笔专项资金周转，下月补上；也有人说把两个在建项目停一停。\n办公室外头，等着报销的人排到了走廊。",
    choices: [
      { t: "停缓两个不急的项目，先把工资发齐", d: "人心不稳，别的都干不下去。", fx: { finance: 1, peers: 2, achievement: -1 },
        v9: { chron: { cat: "财政", title: "保工资", text: "停缓非紧急项目，优先保障当月工资发放。", tags: ["财政", "三保"] }, ledger: { type: "decision", title: "保工资", text: "停缓项目保当月工资。", tags: ["财政"] } } },
      { t: "先挪专项资金周转，下月还上", d: "周转一下，账能平就行。", fx: { reputation: 1, integrity: -2 },
        v9: { chron: { cat: "财政", title: "挪用周转", text: "临时挪用专项资金周转发放工资。", tags: ["财政", "挪用"] }, regret: { text: "那笔被挪来发工资的专项资金，后来补得很吃力。", w: 2, tag: "finance" } } },
      { t: "跟干部们把情况说明白，分两批发", d: "难处摊开讲，总比背后猜强。", fx: { peers: 1, integrity: 1 },
        v9: { chron: { cat: "财政", title: "分批发放", text: "向干部职工如实说明财政困难，工资分两批发放。", tags: ["财政", "坦诚"] } } }
    ] });
  def({ id: "v9-eco-03", minRank: 3, cat: "经济财政", theme: "factory", title: "工业园里的半拉子厂房",
    kicker: "经济 · 项目", cooldown: 26, weight: 1.3,
    text: "三年前引进的工业园项目，如今只剩半拉子厂房。老板资金链断了，人联系不上，银行在催贷，几十个工人等着安置。\n看门老汉还守着，说老板好久没来，工钱也欠着。钢筋从水泥里支出来，锈成红褐色。\n当初签约，县里给过不少承诺。",
    choices: [
      { t: "依法处置资产，先安置工人再清盘", d: "项目烂了，人不能再拖着。", fx: { popularity: 2, competence: 1 },
        v9: { chron: { cat: "经济", title: "处置烂尾", text: "依法清盘半拉子工业园项目，优先安置工人。", tags: ["项目", "处置"] }, local: { key: "home", t: "半拉子厂房被依法处置，工人拿到安置费" } } },
      { t: "继续招商，找新老板接盘", d: "盘活了，前面那笔账才好说。", fx: { achievement: 2, finance: -1 },
        v9: { chron: { cat: "经济", title: "另寻接盘", text: "为半拉子厂房寻找新投资方接盘。", tags: ["项目", "接盘"] } } },
      { t: "追查当初拍板的人，把教训写下来", d: "总得有人为这笔账负责。", fx: { integrity: 2, peers: -1 },
        v9: { chron: { cat: "经济", title: "追责烂尾", text: "对半拉子项目当初的决策进行追责与总结。", tags: ["项目", "追责"] } } }
    ] });
  def({ id: "v9-eco-04", minRank: 3, cat: "经济财政", theme: "office", title: "税收“开门红”的数字",
    kicker: "财政 · 数字", cooldown: 24, weight: 1.2,
    text: "一季度税收比预期低了一截。有人出主意：找几家重点企业先预缴下季度的税，把“开门红”做上去，下半年再冲抵。\n企业老板在电话里笑了一声：“预缴也行，就是账不好做。”财务科长在旁边低头翻报表。\n上报截止就在后天。",
    choices: [
      { t: "不搞预缴，照实上报", d: "数字难看就难看点。", fx: { integrity: 3, achievement: -1 },
        v9: { chron: { cat: "财政", title: "如实上报", text: "拒绝让企业预缴税款，如实上报一季度数字。", tags: ["财政", "求真"] }, ledger: { type: "decision", title: "不搞预缴", text: "税收数字如实上报。", tags: ["财政"] } } },
      { t: "同意协调预缴，先过这一关", d: "一年任务重，开头不能掉队。", fx: { achievement: 2, integrity: -2 },
        v9: { chron: { cat: "财政", title: "预缴冲量", text: "协调重点企业预缴税款以保“开门红”。", tags: ["财政", "数字"] }, regret: { text: "那次“开门红”是让企业预缴出来的，年底账面很难看。", w: 2, tag: "finance" } } },
      { t: "把缺口原因拆清楚，向上面说明", d: "讲清楚为什么，比硬撑强。", fx: { integrity: 2, competence: 2 },
        v9: { chron: { cat: "财政", title: "说明缺口", text: "向上面说明一季度税收缺口的原因与应对。", tags: ["财政", "坦诚"] } } }
    ] });

  /* ================= 仕途组织 ================= */
  def({ id: "v9-career-01", minRank: 1, cat: "仕途组织", theme: "office", title: "考察组的谈话名单",
    kicker: "组织 · 考察", cooldown: 26, weight: 1.3,
    text: "考察组下来谈话，名单是办公室拟的：清一色科室负责人和平时走得近的人。\n考察组长合上本子问：“有没有平时爱提反对意见的？”屋里静了一下。窗外有人在搬桌子，下午还要换会场。\n桌角压着一份基层干部名册，有几个名字被铅笔圈过又擦了。",
    choices: [
      { t: "把几个爱提意见的基层干部加进名单", d: "好话听得多了，真话更难听到。", fx: { integrity: 2, peers: 1 },
        v9: { chron: { cat: "组织", title: "加进意见者", text: "主动将常提意见的基层干部加入考察谈话名单。", tags: ["考察", "胸襟"] } } },
      { t: "名单不动，请考察组自己随机抽人", d: "抽到谁算谁，交给组织定。", fx: { integrity: 1 },
        v9: { chron: { cat: "组织", title: "随机抽取", text: "请考察组在原名单外随机抽取谈话对象。", tags: ["考察"] } } },
      { t: "按名单来，事先跟几个人打个招呼", d: "谈话别出岔子就好。", fx: { achievement: 1, integrity: -2 },
        v9: { chron: { cat: "组织", title: "打招呼", text: "考察谈话前安排干部打招呼。", tags: ["考察", "拉票"], }, regret: { text: "考察组那次谈话，听见的多是事先排好的话。", w: 2, tag: "career" } } }
    ] });
  def({ id: "v9-career-02", cat: "仕途组织", theme: "office", title: "民主推荐会上的那张票",
    kicker: "组织 · 推荐", cooldown: 28, weight: 1.2,
    text: "民主推荐会开始前，有人把一张折好的纸塞到你手里，是某位候选人的情况介绍。纸角还带着体温，上面没署名。\n会场里几个平时不爱说话的同事都朝你看。旁边有人低声说：“参考参考。”\n票箱就放在前排桌上。",
    choices: [
      { t: "按自己的判断投，纸上的不看", d: "这一票写我认的人。", fx: { integrity: 3 },
        v9: { chron: { cat: "组织", title: "独立投票", text: "民主推荐会上按自身判断投票，未受递条影响。", tags: ["推荐", "原则"] } } },
      { t: "把纸看完，再按情况定", d: "多知道一点总没坏处。", fx: { integrity: 1, competence: 1 },
        v9: { chron: { cat: "组织", title: "参考材料", text: "参阅候选人材料后作出推荐选择。", tags: ["推荐"] } } },
      { t: "随大流，多数人选谁就选谁", d: "大家都选他，应该错不了。", fx: { peers: 1, integrity: -1 },
        v9: { chron: { cat: "组织", title: "随大流", text: "民主推荐随多数人意向投票。", tags: ["推荐", "从众"] } } }
    ] });
  def({ id: "v9-career-03", minRank: 1, cat: "仕途组织", theme: "office", title: "民主生活会上的第三条",
    kicker: "组织 · 生活会", cooldown: 26, weight: 1.2,
    text: "民主生活会开到自我批评，班子里几个人照着稿子念：“工作方法有时简单”“学习不够深入”，一条比一条客气。\n轮到你点评。联络组的同志坐在角落，笔停在纸上。有人念完就低头喝水，屋里只剩翻纸的声音。\n照这么开下去，半小时就能散会。",
    choices: [
      { t: "点名说具体问题，不绕", d: "都这么客气，会就白开了。", fx: { integrity: 2, peers: -1 },
        v9: { chron: { cat: "组织", title: "生活会直说", text: "民主生活会上点出班子成员的具体问题。", tags: ["生活会", "直率"] } } },
      { t: "自己先带头把问题说透", d: "我先下不来台，别人才敢说。", fx: { integrity: 3, peers: 1 },
        v9: { chron: { cat: "组织", title: "带头认领", text: "民主生活会上带头把自身问题说透。", tags: ["生活会", "带头"] } } },
      { t: "照惯例提两条温和意见，把会开完", d: "面子上过得去就行。", fx: { peers: 1 },
        v9: { chron: { cat: "组织", title: "温和意见", text: "民主生活会上按惯例提出两条温和意见。", tags: ["生活会", "客气"] } } }
    ] });
  def({ id: "v9-career-04", cat: "仕途组织", theme: "office", title: "调令来的那一天",
    kicker: "组织 · 调任", cooldown: 32, weight: 1.1,
    text: "调令来得突然。手头还有三件事没办完：一个快签约的项目，一桩拖了半年的纠纷，还有答应过一户人家的事。\n交接只有三天，新同志还没到，办公室催着列移交清单。隔壁老周探头进来：“那盆绿萝带走不？新办公室向阳。”\n窗台上的绿萝刚抽出两片新叶。",
    choices: [
      { t: "把没办完的逐条写进清单，注明进度", d: "人走了，事得接得上。", fx: { integrity: 2, competence: 1 },
        v9: { chron: { cat: "组织", title: "移交清单", text: "调任前列出未办事项清单并逐条注明进度。", tags: ["调任", "交接"], ch: 8 }, ledger: { type: "decision", title: "移交清单", text: "将未完成事项逐条移交并注明进度。", tags: ["调任"] } } },
      { t: "把最急的那件办完再走", d: "不想留个尾巴。", fx: { achievement: 2, energy: -3 },
        v9: { chron: { cat: "组织", title: "办完再走", text: "调令下达后坚持把最急的一件事办结再赴任。", tags: ["调任", "尽责"], ch: 8 } } },
      { t: "按常规交接，剩下的交给新同志", d: "到了新岗位，还有新的事。", fx: { reputation: 1 },
        v9: { chron: { cat: "组织", title: "常规交接", text: "按常规办理调任交接。", tags: ["调任"], ch: 8 } } }
    ] });

  /* ================= 政治斗争 ================= */
  def({ id: "v9-pol-01", minRank: 4, cat: "政治斗争", theme: "meeting", title: "常委会上的不同意见",
    kicker: "会议 · 分歧", cooldown: 24, weight: 1.4,
    text: "常委会研究一笔大额支出，两种意见顶上了。分管副职把难处说得很直，另一位说机会不等人。\n烟灰缸里摁了三个烟头。分管副职合上账本：“钱花了，明年窟窿谁补？”轮到你表态，一屋子人都看过来。\n纪要等着定调。",
    choices: [
      { t: "先缓一缓，让两方各补一份材料", d: "吵不出结果，就看数字。", fx: { competence: 2 },
        v9: { chron: { cat: "会议", title: "暂缓定调", text: "常委会分歧事项暂缓拍板，要求两方补充可行性材料。", tags: ["常委会", "审慎"] } } },
      { t: "采纳分管副职的意见，先放一放", d: "家底就这些，不能都花光。", fx: { finance: 1, achievement: -1 },
        v9: { chron: { cat: "会议", title: "审慎定调", text: "常委会上采纳审慎意见，放缓大额支出。", tags: ["常委会", "财政"] } } },
      { t: "拍板上项目，责任我来担", d: "机会错过就没了。", fx: { achievement: 3, reputation: -1 },
        v9: { chron: { cat: "会议", title: "拍板上项", text: "常委会上拍板支持大额项目，自担决策责任。", tags: ["常委会", "担当"] }, ledger: { type: "decision", title: "大额支出决策", text: "拍板上马争议项目并承担决策责任。", tags: ["会议", "决策"] } } }
    ] });
  def({ id: "v9-pol-02", minRank: 1, cat: "政治斗争", theme: "night", title: "匿名信上的笔迹",
    kicker: "暗流 · 匿名信", cooldown: 30, weight: 1.3,
    text: "一封匿名信寄到纪检部门，反映你在某个项目上的问题，有真有假，时间和地点都对得上。\n有人劝你找关系压下去，也有人说清者自清。你从柜底翻出那年的工作日志，封皮磨白了。\n夜里台灯下，你一页页对那天的记录。",
    choices: [
      { t: "主动向组织说明，接受核查", d: "自己站出来，比被人查强。", fx: { integrity: 3, reputation: 1 },
        v9: { chron: { cat: "斗争", title: "主动说明", text: "就匿名信反映事项主动向组织说明并接受核查。", tags: ["匿名信", "坦然"] }, ledger: { type: "decision", title: "接受核查", text: "主动向组织说明匿名信反映情况。", tags: ["纪检"] } } },
      { t: "托人打听是谁写的，先把源头按住", d: "不能让人背后捅一刀。", fx: { reputation: 1, integrity: -2 },
        v9: { chron: { cat: "斗争", title: "追查源头", text: "托人打听匿名信来源。", tags: ["匿名信", "私下"] }, regret: { text: "那封匿名信之后，你先想到的是查谁写的，而不是查自己。", w: 2, tag: "pol" } } },
      { t: "不理会，照常上班", d: "查来查去总会清楚。", fx: { reputation: -1, integrity: 1 },
        v9: { chron: { cat: "斗争", title: "不理会", text: "对匿名信未作回应，照常工作。", tags: ["匿名信", "沉默"] } } }
    ] });
  def({ id: "v9-pol-03", minRank: 1, cat: "政治斗争", theme: "meeting", title: "一次站队的饭局",
    kicker: "关系 · 饭局", cooldown: 30, weight: 1.2,
    text: "一位快退下来的老领导做东，请了几个老部下，说是叙旧。酒喝到一半，话题转到某位候选人身上，说的不是好话。\n老领导把酒杯往桌上一顿：“我退下来之前，就想听句实话。”一桌人都低头夹菜。\n过了一会儿，他的目光落到你身上。",
    choices: [
      { t: "说点旧事，把话岔开", d: "饭能吃，队不能站。", fx: { integrity: 2, peers: 1 },
        v9: { chron: { cat: "斗争", title: "岔开话题", text: "老领导饭局上被要求表态，婉转岔开话题。", tags: ["饭局", "分寸"] } } },
      { t: "顺着老领导的意思说两句", d: "老面子总要给。", fx: { peers: 2, integrity: -1 },
        v9: { chron: { cat: "斗争", title: "饭桌表态", text: "在饭局上顺着老领导意思表了态。", tags: ["饭局", "站队"] }, mem: { k: "表态", t: "饭桌上那句附和的话，有人记在了心里。", w: 2 } } },
      { t: "推说身体不舒服，起身告辞", d: "走了，谁也不得罪。", fx: { peers: -1 },
        v9: { chron: { cat: "斗争", title: "借故离席", text: "老领导饭局上借故提前离席。", tags: ["饭局", "回避"] } } }
    ] });
  def({ id: "v9-pol-04", minRank: 2, cat: "政治斗争", theme: "office", title: "那份签字顺序",
    kicker: "公文 · 联签", cooldown: 24, weight: 1.2,
    text: "一份联合上报文件涉及两个部门。谁先签谁担主要责任，谁后签谁好挑毛病。\n两个负责人都不肯先落笔：一个说材料没核完，一个说牵头单位不是自己。文件在你桌上压了三天，页角卷了。有人拿笔在桌上敲了两下：“谁牵头谁先签。”\n上面已经打了两次电话来催。",
    choices: [
      { t: "你先签，写明由你牵头", d: "总得有人先写名字。", fx: { integrity: 2, competence: 1 },
        v9: { chron: { cat: "斗争", title: "率先签字", text: "联合上报文件由自己首先签字并明确牵头责任。", tags: ["联签", "担责"] } } },
      { t: "把两家叫来，把分歧写进文件", d: "有分歧就摊开，别背后扯。", fx: { integrity: 3, competence: 1 },
        v9: { chron: { cat: "斗争", title: "写入分歧", text: "召集两部门会商，将分歧如实写入联合文件。", tags: ["联签", "透明"] } } },
      { t: "让两家继续协调，协调好再报", d: "程序不能跳。", fx: { competence: -1 },
        v9: { chron: { cat: "斗争", title: "继续协调", text: "联合文件交由两部门继续协调。", tags: ["联签", "拖延"] } } }
    ] });

  /* ================= 人物关系 ================= */
  def({ id: "v9-rel-01", minRank: 1, cat: "人物关系", theme: "office", title: "老部下的请托", npc: "any", role: "老部下", cooldown: 22, weight: 1.5,
    text: "{NAME}跟你跑过多年基层，办事踏实。今天头一回开口：孩子毕业想进你分管的单位，笔试过了，面试怕有闪失，想请你帮着说一句。\n他说：“我知道不合规矩，可实在没别的路。”说完低头搓手，没坐，站在门边等你回话。\n桌上的茶还热着。",
    choices: [
      { t: "告诉他不能打招呼，但可以帮着问政策", d: "情分归情分，规矩归规矩。", fx: { integrity: 3, peers: -1 },
        v9: { rel: { trust: 2, like: 1 }, mem: { k: "婉拒请托", t: "他托你为孩子的事打招呼，你讲了规矩，也给了办法。", w: 3 }, chron: { cat: "人情", title: "婉拒请托", text: "对{NAME}为孩子招考的请托，明确不打招呼、帮问政策。", tags: ["请托", "原则"] } } },
      { t: "答应帮着问一句，不算大事", d: "这么多年交情摆在那儿。", fx: { peers: 2, integrity: -2 },
        v9: { rel: { like: 4, favor: 2 }, mem: { k: "应了请托", t: "你答应替他家孩子问一句。", w: 3 }, chron: { cat: "人情", title: "应下请托", text: "答应为{NAME}孩子招考一事打招呼。", tags: ["请托", "人情"], }, regret: { text: "{NAME}孩子招考那次，你终究还是开了口。", w: 2, tag: "rel" } } },
      { t: "没点头也没摇头，让他按程序走", d: "不答应，也别当面驳面子。", fx: { integrity: 1 },
        v9: { rel: { trust: -1 }, mem: { k: "没有回应", t: "他请你关照孩子的事，你没有给准话。", w: 1 } } }
    ] });
  def({ id: "v9-rel-02", minRank: 1, cat: "人物关系", theme: "office", title: "替人背下来的那口锅", npc: "any", role: "下属", cooldown: 24, weight: 1.4,
    text: "一份报表数字对不上，上面追责。承办的{NAME}红着眼站在门口，手里那页纸攥出了褶，说那天孩子发烧，忙中出错。\n签字的负责人也有责任。可要是你开口，板子多半只落在她头上。她低声补了一句：“我认，可这个月绩效……”话没说完咽了回去。\n走廊里有人在等说法。",
    choices: [
      { t: "先把领导责任担下来，再按制度处理", d: "板子不能全打在干活的人身上。", fx: { integrity: 2, peers: 2 },
        v9: { rel: { like: 5, trust: 4 }, mem: { k: "替她担责", t: "报表出错时，你先担了领导责任。", w: 4 }, chron: { cat: "人情", title: "担责护下", text: "报表出错，主动承担领导责任后再按制度处理。", tags: ["担责", "下属"] } } },
      { t: "按制度追责，同时安排人帮她把业务补上", d: "错要认，本事也得长。", fx: { integrity: 2, competence: 1 },
        v9: { rel: { trust: 2 }, mem: { k: "按制度", t: "出了问题你按制度追责，也让人帮她把业务补起来。", w: 2 } } },
      { t: "让她写份检查，把责任厘清", d: "谁承办谁负责。", fx: { reputation: 1 },
        v9: { rel: { trust: -2, fear: 1 }, mem: { k: "检查", t: "那次报表出错，她一个人写了检查。", w: 2 } } }
    ] });
  def({ id: "v9-rel-03", cat: "人物关系", theme: "office", title: "老领导的电话", npc: "boss", role: "老领导", cooldown: 26, weight: 1.5,
    text: "退休多年的{NAME}打来电话，声音比从前低。他以前一个部下的单位遇上麻烦，想请你在“合适的时候”帮着说句话。\n他绕了几圈才说到正题，末了补一句：“为难就当我没打。”话筒里能听见他家挂钟的声。\n你握着话筒，想起第一次下乡镇，他把脚上的胶鞋换给了你。",
    choices: [
      { t: "答应了解情况，但说明只按规矩办", d: "情要还，不能拿原则还。", fx: { integrity: 2, peers: 1 },
        v9: { rel: { trust: 2 }, mem: { k: "讲明原则", t: "老领导来电话说情，你答应了解但讲明按规矩办。", w: 3 }, chron: { cat: "人情", title: "老领导来电", text: "接到{NAME}说情电话，答应了解情况但坚持按规矩办。", tags: ["老领导", "原则"] } } },
      { t: "应下来，回头帮着打个招呼", d: "他开口一次不容易。", fx: { peers: 2, integrity: -2 },
        v9: { rel: { like: 4, favor: 2 }, mem: { k: "还情", t: "他退休多年第一次开口，你应了下来。", w: 3 }, chron: { cat: "人情", title: "应下人情", text: "答应为{NAME}旧部的事打招呼。", tags: ["老领导", "人情"], }, regret: { text: "老领导那个电话，你终究还是应承了不该应承的话。", w: 2, tag: "rel" } } },
      { t: "说现在位置不便插手，婉言推了", d: "少惹一事是一事。", fx: { peers: -1 },
        v9: { rel: { like: -3, trust: -2 }, mem: { k: "被婉拒", t: "他难得开口，你婉言推辞了。", w: -2 } } }
    ] });
  def({ id: "v9-rel-04", cat: "人物关系", theme: "night", title: "深夜送来的那筐土鸡蛋", npc: "any", role: "同事", cooldown: 22, weight: 1.2,
    text: "晚上加班，{NAME}提着一筐土鸡蛋进来，说是老家亲戚带的，不值钱，让你补补。\n他把筐放桌角，手在裤缝上蹭了两下：“自家鸡下的，别嫌弃。”筐底压着一个信封，看着不薄。放下东西他就走，楼道里脚步很急。\n楼道灯坏了一盏。",
    choices: [
      { t: "追出去退信封，鸡蛋按市价买下", d: "鸡蛋收得，信封收不得。", fx: { integrity: 3 },
        v9: { rel: { trust: 1, fear: 1 }, mem: { k: "退回信封", t: "送来的土鸡蛋你买下了，信封追出去退了。", w: 3 }, chron: { cat: "人情", title: "退回信封", text: "退回{NAME}送来的信封，按市价买下土鸡蛋。", tags: ["廉洁", "人情"] } } },
      { t: "鸡蛋留下，信封交办公室登记", d: "按程序走，省得说不清。", fx: { integrity: 3 },
        v9: { rel: { fear: 2 }, mem: { k: "登记上交", t: "那筐鸡蛋留下了，信封交给办公室登记。", w: 3 }, ledger: { type: "decision", title: "上交礼金", text: "将礼金登记上交。", tags: ["廉洁"] } } },
      { t: "都收下，想着以后找机会还", d: "机关里低头不见抬头见。", fx: { integrity: -3, peers: 1 },
        v9: { rel: { like: 2, favor: 2 }, mem: { k: "收下信封", t: "那晚他送来的信封，你收下了。", w: 3 }, regret: { text: "那筐鸡蛋底下的信封，你收下了，后来总想还回去。", w: 3, tag: "rel" } } }
    ] });

  /* ================= 家庭私人 ================= */
  def({ id: "v9-fam-01", cat: "家庭私人", theme: "home", title: "孩子升学填志愿", cooldown: 30, weight: 1.3,
    when: function (c) { return c.kids.length > 0; },
    bind: function (c) { var k = c.kids[0]; return { NAME: k.name || "孩子", KID_ID: k.name || "孩子" }; },
    text: "{NAME}要填志愿，拿报名表来问你的意见。你想让他选个稳妥专业，将来少吃苦；他说想学地质，去野外跑。\n饭桌上一下安静了。{SPOUSE}放下筷子：“你天天忙工作，这会儿倒来拿主意了。”\n报名表要家长签字。",
    choices: [
      { t: "听孩子的，陪他把这条路想清楚", d: "路是他走的，摔了也不怨谁。", fx: { family: 3, bond: 2 },
        v9: { chron: { cat: "家事", title: "升学志愿", text: "孩子填志愿，尊重其学地质的意愿。", tags: ["家庭", "孩子"], ch: 9 }, bond: 2 } },
      { t: "坚持稳妥专业，把自己吃过的亏讲给他", d: "走过的弯路，不想让他再走。", fx: { family: 1 },
        v9: { chron: { cat: "家事", title: "稳妥志愿", text: "为孩子升学志愿与其长谈，建议选择稳妥专业。", tags: ["家庭", "孩子"], ch: 9 } } },
      { t: "让家里人商量着定，自己签字", d: "家里的事，我本来就管得少。", fx: { family: -1 },
        v9: { chron: { cat: "家事", title: "签字", text: "孩子升学志愿交由家人决定，自己只签了字。", tags: ["家庭", "缺席"], ch: 9 }, regret: { text: "孩子填志愿那天，你把决定权推给了家里人。", w: 2, tag: "family" } } }
    ] });
  def({ id: "v9-fam-02", cat: "家庭私人", theme: "home", title: "父母第一次进城", cooldown: 32, weight: 1.3,
    when: function (c) { return c.parents.some(function (p) { return p.alive !== false; }); },
    bind: function (c) { var p = c.parents.filter(function (x) { return x.alive !== false; })[0] || {}; return { NAME: p.name || p.rel || "父亲", REL: p.rel || "父亲" }; },
    text: "{NAME}头一回来你工作的城里，拎着编织袋，装着腌菜和晒干的红薯，袋口用红布扎着。\n站在机关大院门口，老人不肯进去，说鞋上有泥。你在楼上开会，秘书打电话说人在门口站了一会儿，把袋子放台阶上，自己在太阳底下等。\n会还有半小时才散。",
    choices: [
      { t: "请个假下楼，先带老人在城里转转", d: "会能改期，爹娘来不了几回。", fx: { family: 3, energy: -2 },
        v9: { chron: { cat: "家事", title: "陪父母进城", text: "放下手头会议，陪来城里的{NAME}逛了逛。", tags: ["家庭", "父母"], ch: 9 }, bond: 2 } },
      { t: "让秘书先安排老人去食堂吃饭，散会再见", d: "先把会开完。", fx: { family: 1 },
        v9: { chron: { cat: "家事", title: "食堂等候", text: "{NAME}来城里，请人先安排吃饭，散会后才见到。", tags: ["家庭", "父母"], ch: 9 } } },
      { t: "让老人先坐车回去，改日再接", d: "实在走不开。", fx: { family: -2 },
        v9: { chron: { cat: "家事", title: "先让回去", text: "{NAME}来城里未及相见，让其先返回。", tags: ["家庭", "亏欠"], ch: 9 }, regret: { text: "{NAME}第一次来城里，在门口等了一会儿又回去了。", w: 3, tag: "family" } } }
    ] });
  def({ id: "v9-fam-03", cat: "家庭私人", theme: "home", title: "亲戚找上门", cooldown: 26, weight: 1.3,
    text: "老家的表叔带着儿子找上门，说孩子想找个工作，听说你在城里说得上话。\n表叔当年帮过你家不少忙。他在客厅坐了半天，茶喝了半杯，末了放下杯子：“你表弟不挑，什么活都肯干。”\n{SPOUSE}在厨房里没吭声。",
    choices: [
      { t: "帮着打听招聘信息，但不打招呼", d: "消息可以给，后门不能开。", fx: { integrity: 2, family: 1 },
        v9: { chron: { cat: "家事", title: "亲戚求职", text: "亲戚上门求职，只提供招聘信息，未打招呼。", tags: ["家庭", "原则"], ch: 9 }, bond: 1 } },
      { t: "留顿饭，把口子不能开说明白", d: "话讲清楚，比含糊强。", fx: { integrity: 2, family: -1 },
        v9: { chron: { cat: "家事", title: "留饭讲清", text: "亲戚请托求职，留饭并说明不能打招呼。", tags: ["家庭", "原则"], ch: 9 } } },
      { t: "给熟人单位打个电话试试", d: "亲戚一场，能帮就帮。", fx: { family: 2, integrity: -2 },
        v9: { chron: { cat: "家事", title: "帮亲戚打电话", text: "为亲戚求职给熟人单位打了招呼。", tags: ["家庭", "人情"], ch: 9 }, regret: { text: "为表叔家孩子找工作打的那个电话，你后来不太愿提起。", w: 2, tag: "family" } } }
    ] });
  def({ id: "v9-fam-04", cat: "家庭私人", theme: "home", title: "结婚纪念日的那顿饭", cooldown: 34, weight: 1.3,
    when: function (c) { return c.spouse && c.fam && c.fam.marry !== false; },
    text: "今天是你们结婚纪念日。{SPOUSE}提前订了小馆子，中午还打电话问你要不要点那条鱼。\n说好晚上七点。六点半，办公室来电话：下面乡镇出了急事，要你协调。\n你站在窗前，看着桌上那张写着饭店和桌号的纸条，边角已经被手指捻毛了。",
    choices: [
      { t: "先去现场，电话里跟爱人说清楚", d: "日子能补，事不能拖。", fx: { achievement: 2, family: -1 },
        v9: { chron: { cat: "家事", title: "纪念日失约", text: "结婚纪念日因突发情况失约，电话向{SPOUSE}说明。", tags: ["家庭", "工作"], ch: 9 }, bond: -1 } },
      { t: "让副手先去，自己吃完这顿饭再赶过去", d: "一年就这一顿。", fx: { family: 3, competence: -1 },
        v9: { chron: { cat: "家事", title: "纪念日晚饭", text: "结婚纪念日先陪{SPOUSE}吃饭，再赶往现场。", tags: ["家庭", "纪念日"], ch: 9 }, bond: 3 } },
      { t: "直接赶去现场，电话也忘了打", d: "一忙起来就顾不上了。", fx: { achievement: 2, family: -3 },
        v9: { chron: { cat: "家事", title: "失约", text: "结婚纪念日没打招呼就赶去处理突发情况。", tags: ["家庭", "亏欠"], ch: 9 }, bond: -3, regret: { text: "结婚纪念日那顿没吃成的饭，{SPOUSE}再没提过。", w: 2, tag: "family" } } }
    ] });

  /* ================= 生死离别（补充） ================= */
  def({ id: "v9-death-01", cat: "生死离别", theme: "funeral", title: "倒在会议桌旁的同事", npc: "any", role: "同事", cooldown: 40, weight: 1.2,
    when: function (c) { return yrs(c) >= 2; },
    text: "{NAME}连着加了几天班，倒在会议室里，送到医院没救过来。\n他桌上摊着一份没写完的材料，保温杯里的茶还是满的。家里有年迈的父母和一个上中学的孩子，孩子还等着他周末回去开家长会。\n讣告贴在办公楼门口，被雨打湿了一角。办公室在商量后事。",
    choices: [
      { t: "亲自操办后事，按政策把抚恤落实", d: "人能做的，也就这些了。", fx: { peers: 2, integrity: 2, finance: -1 },
        v9: { chron: { cat: "生死", title: "送别{NAME}", text: "{NAME}积劳猝逝，亲自安排后事并落实家属抚恤。", tags: ["送别", "同事"], ch: 9 }, mem: { k: "送别", t: "{NAME}走得太突然，你替他操办了后事。", w: 3 }, ledger: { type: "decision", title: "同事身后事", text: "为{NAME}落实抚恤并办理后事。", tags: ["生死"] } } },
      { t: "推动体检和加班调休整改", d: "不能再有人这么倒下。", fx: { peers: 2, competence: 1 },
        v9: { chron: { cat: "生死", title: "整改加班", text: "{NAME}去世后，推动单位年度体检与加班调休制度整改。", tags: ["送别", "制度"], ch: 9 }, ledger: { type: "decision", title: "体检与调休", text: "建立年度体检与强制调休制度。", tags: ["制度", "生死"] } } },
      { t: "按常规交给办公室处理", d: "单位有单位的规矩。", fx: { reputation: 1 },
        v9: { chron: { cat: "生死", title: "按常规", text: "{NAME}去世后，后事交由办公室按常规办理。", tags: ["送别"], ch: 9 }, regret: { text: "{NAME}倒在会议室那天，你没来得及见他最后一面。", w: 2, tag: "life" } } }
    ] });
  def({ id: "v9-death-02", cat: "生死离别", theme: "memory", title: "老同学的一封信", cooldown: 42, weight: 1.2,
    when: function (c) { return yrs(c) >= 4; },
    text: "老同学群里传来消息：当年睡你下铺的同学病重，想见见大家。你上回见他还是十年前聚会。\n消息是他女儿拿他手机发的，末尾一句：“我爸说想看看你们。”他在老家一所中学教了一辈子书。\n他的头像还是当年那张黑白合影。",
    choices: [
      { t: "请一天假，赶回去看他", d: "有些面，见一次少一次。", fx: { family: 2, energy: -2 },
        v9: { chron: { cat: "生死", title: "探病", text: "专程回老家探望病重的老同学。", tags: ["故人", "探病"], ch: 9 }, regret: { text: "老同学病重那次，你赶回去见了最后一面。", w: 1, tag: "life" } } },
      { t: "先打个电话，约好下周再去", d: "手头的事安排不开。", fx: { reputation: 1 },
        v9: { chron: { cat: "生死", title: "电话相约", text: "给病重老同学打电话，约定下周探望。", tags: ["故人"], ch: 9 }, promise: { who: "老同学", text: "下周回老家探望病重的老同学", years: 1, tag: "friend" } } },
      { t: "录段视频，托同学带过去", d: "人不到，话先到。", fx: { family: 1 },
        v9: { chron: { cat: "生死", title: "视频问候", text: "录制视频托同学带给病重老同学。", tags: ["故人"], ch: 9 } } }
    ] });

  /* ================= 历史特殊 ================= */
  def({ id: "v9-hist-01", cat: "历史特殊", theme: "memory", title: "建县纪念日的旧档案", cooldown: 40, weight: 1.2,
    when: function (c) { return yrs(c) >= 3; },
    text: "县里筹备建县纪念展，档案局翻出一批旧文件：修水库的民工名册、历次灾害记录，还有几份没落实的批示。\n筹备组来问，那些没办成的旧事展不展。名册上的字是蓝黑钢笔写的，不少名字后面画了圈。老馆长在旁边说：“展什么，你定。”\n展柜擦得很亮。",
    choices: [
      { t: "展，没办成的也照实标出来", d: "不能只挑好看的那页给人看。", fx: { integrity: 2, popularity: 1 },
        v9: { chron: { cat: "历史", title: "如实布展", text: "建县纪念展如实展出未落实的旧批示与历史欠账。", tags: ["历史", "档案"], ch: 6 }, ledger: { type: "decision", title: "纪念展", text: "纪念展同时呈现成绩与历史欠账。", tags: ["历史记忆"] } } },
      { t: "只展成绩，旧账另外存档", d: "展览总得有个展览的样子。", fx: { reputation: 1 },
        v9: { chron: { cat: "历史", title: "只展成绩", text: "建县纪念展只展出成绩，旧账另行存档。", tags: ["历史", "取舍"], ch: 6 } } },
      { t: "单开一间小屋，专放这些旧文件", d: "想看的，能找到就行。", fx: { integrity: 2 },
        v9: { chron: { cat: "历史", title: "旧档专室", text: "纪念展另设旧文件专室，保留历史欠账记录。", tags: ["历史", "档案"], ch: 6 } } }
    ] });
  def({ id: "v9-hist-02", cat: "历史特殊", theme: "reunion", title: "老劳模的座谈会", cooldown: 38, weight: 1.2,
    when: function (c) { return yrs(c) >= 2; },
    text: "县里请了几位老劳模来座谈。一位白发老人说，当年修渠落下的腰伤，现在药费报销有人说不合规定，单据在抽屉里压了大半年。\n另一位从头到尾没说话，散会时拉着你的袖子问：“现在年轻人还肯下那样的力气吗？”问完自己笑了笑，松开手。\n墙上奖状褪了色，锦旗边角卷着。",
    choices: [
      { t: "当场记下药费的事，责成部门核实", d: "老劳模的难处，不能老拖着。", fx: { popularity: 2, integrity: 1 },
        v9: { chron: { cat: "历史", title: "劳模座谈", text: "老劳模座谈会上记下老人药费报销困难并责成核实。", tags: ["历史", "劳模"], ch: 5 }, promise: { who: "老劳模", text: "核实并解决老劳模药费报销问题", years: 1, tag: "crowd" } } },
      { t: "认真回老人的话，也讲讲年轻人的难处", d: "两代人都不容易。", fx: { trust: 2 },
        v9: { chron: { cat: "历史", title: "两代人", text: "座谈会上与老劳模谈起两代人的不同难处。", tags: ["历史", "座谈"], ch: 5 } } },
      { t: "说几句客气话，安排合影散会", d: "座谈会总得有个样子。", fx: { reputation: 1 },
        v9: { chron: { cat: "历史", title: "合影", text: "老劳模座谈会按流程结束并合影。", tags: ["历史", "形式"], ch: 5 } } }
    ] });

  /* ================= 隐藏与时代小事件 ================= */
  def({ id: "v9-hid-01", cat: "隐藏事件", theme: "night", title: "档案室最里面那格铁柜", cooldown: 60, weight: 0.8,
    when: function (c) { return yrs(c) >= 3; },
    text: "整理档案室，管理员指给你看最里面那格铁柜：都是些没编号的旧材料，涉及本地一件早没人提的事。\n柜门一开，一股霉纸味。管理员嗓子发干，说了一半又咽回去：“这事……当年经手的人，现在还在。”\n按规矩该销毁，可一直没人签字。钥匙插在锁孔里。",
    choices: [
      { t: "按规定重新编号归档", d: "该留的东西，就留个清清楚楚。", fx: { integrity: 2 },
        v9: { chron: { cat: "旧档", title: "铁柜归档", text: "将档案室无编号旧材料按规定编号归档。", tags: ["档案", "历史"], ch: 6 }, ledger: { type: "decision", title: "旧材料归档", text: "无编号旧材料重新归档保存。", tags: ["档案"] } } },
      { t: "按规定销毁，以后不再提", d: "过去的事就让它过去。", fx: { reputation: 1, integrity: -1 },
        v9: { chron: { cat: "旧档", title: "销毁旧料", text: "按规定销毁档案室无编号旧材料。", tags: ["档案", "封存"], ch: 6 } } },
      { t: "先把柜锁上，等想清楚再说", d: "不急这一时。", fx: { energy: 1 },
        v9: { chron: { cat: "旧档", title: "锁上铁柜", text: "将档案室铁柜重新锁上，暂缓处理。", tags: ["档案"], ch: 6 } } }
    ] });
  def({ id: "v9-hid-02", cat: "隐藏事件", theme: "home", title: "老家院墙上的粉笔字", cooldown: 60, weight: 0.8,
    when: function (c) { return yrs(c) >= 2; },
    text: "回老家，你在老屋外墙看见一行褪色的粉笔字，是很多年前写的：“为民办事，不怕吃亏。”\n字被雨水冲出几道白印，墙根堆着淋黑的柴火。邻居递过来一根烟：“写这字的人走那年也这么说，后来没回来过。”\n母亲在院里喊你吃饭。",
    choices: [
      { t: "把那行字抄在本子上", d: "留着，提醒自己。", fx: { integrity: 2 },
        v9: { chron: { cat: "旧事", title: "墙上粉笔字", text: "在老屋外墙上看见旧日写下的“为民办事，不怕吃亏”。", tags: ["初心", "旧事"], ch: 1 } } },
      { t: "笑了笑，转身走了", d: "小时候的话，当不得真。", fx: { reputation: 1 },
        v9: { chron: { cat: "旧事", title: "旧墙", text: "回老家看见旧日粉笔字，一笑置之。", tags: ["旧事"], ch: 1 } } },
      { t: "让人把墙重新描一遍", d: "留着给后辈看看。", fx: { family: 1 },
        v9: { chron: { cat: "旧事", title: "刷新墙字", text: "请人重新描清老屋外墙上的旧字。", tags: ["初心", "旧事"], ch: 1 } } }
    ] });
})(window);

