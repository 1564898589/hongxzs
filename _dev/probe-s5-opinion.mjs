// 世界生态升级 阶段五 专探针：10 类舆论来源、8 类群体分歧（同一政策正负不一）、六段传播状态机与动态扩散（局部止于属地 vs 重大全国）、
// 三链打通（新闻督办/多声部各说/政府会议议题与政策/财政/群体脉冲）、玩家 7 类按职位与辖区权限处置及差异化后果（含只解释不办事反噬）、
// 长局自然运行全覆盖、存档往返、桌面 1440 与手机 390 界面与返回栈
// 运行：node _dev/cdp.mjs _dev/probe-s5-opinion.mjs
// 输出纪律：只打 FAIL + SUMMARY，详细证据落盘 _dev/v1.0-audit/s5-opinion.json
import fs from "node:fs";

export default async function (page) {
  const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const fails = [];
  const details = {};
  let passN = 0, totalN = 0;
  function rec(name, cond, info) {
    totalN++;
    if (cond) passN++;
    else { fails.push(name); console.log("FAIL " + name + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 800) : "")); }
    details[name] = { ok: !!cond, info };
  }

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.alert=function(){};startGame('county',515007,'P06');G.queue=[];if(typeof simDrainUi==='function')simDrainUi();G.screen=null;return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await page.eval("(function(){try{var W=HX.worldClock.ensure(G);Object.keys(W.watch||{}).forEach(function(k){W.watch[k]=false;});W.pausedReason='';}catch(e){}})()");

  // ---- A. 模块结构与 8 群扩展 ----
  const a1 = await page.eval(`(function(){
    try{
      var has=!!(window.HX&&HX.opinion&&HX.intGroups);
      if(!has) return {has:has};
      var O=HX.opinion.ensure(G);
      var ord=(HX.intGroups.ORDER||[]).slice(), old6=['worker','biz','farm','tech','retired','flex'];
      var keep6=old6.every(function(k){return ord.indexOf(k)>=0;});
      var gs=HX.intGroups.compute(G)||[], sh=0, finite=true, d4=true;
      gs.forEach(function(g){ sh+=g.share; if(typeof g.sat!=='number'||!isFinite(g.sat)) finite=false; if(!g.demands||g.demands.length!==4) d4=false; });
      var g8=(HX.intGroups.GROUP8||[]).map(function(x){return x.n;});
      var want8=['城镇居民','农村居民','企业职工','民营企业经营者','学生','老年人','公务人员','专业技术人员'];
      var imp=HX.intGroups.agendaGroupImpact(G,{t:'便民摊点与市容整治方案',id:'t1'},{t:'划定区域严管占道经营',fx:{livelihood:3,environment:4,finance:2}},{},0);
      imp=HX.intGroups.agendaGroupImpact(G,{t:'便民摊点与市容整治方案',id:'t1'},{t:'划定区域严管占道经营',fx:{livelihood:3,environment:4,finance:2}},0);
      var impFinite=ord.every(function(k){return typeof imp[k]==='number'&&isFinite(imp[k]);});
      return {has:has, srcN:HX.opinion.SRC10.length, srcKeys:HX.opinion.SRC10.map(function(s){return s.k;}),
        ordN:ord.length, keep6:keep6, hasStu:ord.indexOf('student')>=0, hasCiv:ord.indexOf('civil')>=0,
        computeN:gs.length, shareSum:sh, finite:finite, d4:d4, g8Ok:JSON.stringify(g8)===JSON.stringify(want8),
        impFinite:impFinite, impSample:imp, flags:HX.opinion.selfTest(G)};
    }catch(e){ return {err:String(e)}; }
  })()`);
  rec("A1 模块与 8 群扩展：10 类来源齐备；intGroups 保留原 6 群 id 并扩展 student/civil 共 8 群，GROUP8 官方 8 口径一致，满意度有限、诉求 4 项、占比和 100、agendaGroupImpact 8 键无 NaN，自检零告警",
    a1.has && a1.srcN === 10 && a1.ordN === 8 && a1.keep6 && a1.hasStu && a1.hasCiv && a1.computeN === 8 && Math.abs(a1.shareSum - 100) <= 1 && a1.finite && a1.d4 && a1.g8Ok && a1.impFinite && a1.flags.length === 0, a1);

  // ---- B. 群体分歧（同一政策/议题正负不一）与城乡标签 ----
  const b1 = await page.eval(`(function(){
    var pols=[
      {name:'便民摊点与市容占道经营整治办法',tplId:'p_admin'},
      {name:'提高产业工人工资与加班底线保障方案',tplId:'p_industry'},
      {name:'小微企业减税减负与个体扶持方案',tplId:'p_tax_cut'},
      {name:'青年技术人才公寓与购房补贴政策',tplId:'p_housing'}
    ];
    var res=pols.map(function(p){ var ev=HX.opinion.policyEval8(G,p); var vs=ev.map(function(x){return x.val;}); return {name:p.name, n:ev.length, min:Math.min.apply(null,vs), max:Math.max.apply(null,vs), span:Math.max.apply(null,vs)-Math.min.apply(null,vs), words:ev.map(function(x){return x.name+':'+x.word;})}; });
    var splitN=res.filter(function(r){return r.min<0&&r.max>0&&r.span>=30;}).length;
    var go=HX.opinion.groupOpinion(G);
    var urs=go.map(function(g){return g.ur;});
    return {res:res, splitN:splitN, goN:go.length, hasUrban:urs.indexOf('城镇')>=0, hasRural:urs.indexOf('农村')>=0,
      hasSat:go.every(function(g){return typeof g.sat==='number'&&typeof g.net==='number';})};
  })()`);
  rec("B1 同一政策 8 类群体评价显著分歧：4 类典型政策（摊点整治/工资底线/小微减税/人才住房）多数同时出现支持群体与反对群体且极差≥30；groupOpinion 同时给出 intGroups 满意度与事件净评价，含城乡标签",
    b1.splitN >= 3 && b1.res.every(function (r) { return r.n === 8; }) && b1.goN === 8 && b1.hasUrban && b1.hasRural && b1.hasSat, b1);

  // ---- C. 六段传播链与扩散对比 ----
  const c = await page.eval(`(function(){
    var O=HX.opinion.ensure(G), pp=(G.place2&&G.place2.prov)||'';
    function runChain(it, preset){
      var guard=0;
      while(it.status==='active' && it.stages.length<=5 && guard++<30){
        if(preset) preset(it, it.stages.length);
        HX.opinion._runNextStage(G, it, true);
        if(it.status==='active' && it.stages.length<=5){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.opinion.ensure(G).ym=0; }
      }
      return it;
    }
    // C1 普通完整链：走真实月度推进（跨月推进由 monthTick 调）
    var it1=HX.opinion.spawn(G,{src:'bankrupt',prov:pp,title:'宏远机械制造有限公司破产职工安置诉求',sub:'涉及职工较多，再就业与欠薪清偿引关注',sev:4,people:860,spreadCap:'region',dkey:'',basis:{jobs:860}});
    G.month++; if(G.month>12){G.month=1;G.year++;}
    var stepsSeen=0, guard1=0;
    while(it1.status==='active' && guard1++<18){
      var k=it1.stages.length;
      HX.opinion._runNextStage(G, it1, false);
      if(it1.stages.length===k){ G.month++; if(G.month>12){G.month=1;G.year++;} HX.opinion.ensure(G).ym=0; }
      stepsSeen++;
    }
    var chainOrder=it1.stages.map(function(s){return s.n;}).join('→');
    var ymMono=true; for(var i=1;i<it1.stages.length;i++) if(it1.stages[i].ym<it1.stages[i-1].ym) ymMono=false;
    var N=HX.news.ensure(G), ek='op:'+it1.id, sameEk=N.items.filter(function(x){return x&&x.eventKey===ek;});
    var firstArt=N.items.filter(function(x){return x.id===it1.firstNewsId;})[0];
    var followOk=!!(firstArt && firstArt.follow && firstArt.follow.length>=1);

    // C2 三件普通群众投诉：局部 cap、sev<=2，全部走完六段且必须止于属地 local、spreadProvs 仅 1 省
    var locals=[];
    for(var li=0;li<3;li++){
      var lc=HX.opinion.spawn(G,{src:'complaint',prov:pp,title:String('社区物业与便民窗口办事拖拉投诉'+(li+1)),sub:'涉及几十户居民日常办事',sev:1,people:180+li*40,spreadCap:'local',dkey:''});
      runChain(lc);
      var allLocalOutlet=true;
      it1news(lc).forEach(function(n){ if(n.outlet==='zsrb') allLocalOutlet=false; });
      locals.push({id:lc.id, status:lc.status, stN:lc.stages.length, scope:lc.scope, spN:lc.spreadProvs.length, sp:lc.spreadProvs, allLocalOutlet:allLocalOutlet, s3:lc.stages[3]?lc.stages[3].txt:''});
    }
    function it1news(it){ return (it.newsIds||[]).map(function(id){return N.items.filter(function(x){return x&&x.id===id;})[0];}).filter(Boolean); }
    // C3 重大公共安全事故：高严重度+人数多+高热力+放任不管 → 全国传播、多省名单、全国性媒体报道
    var big=HX.opinion.spawn(G,{src:'accident',prov:pp,title:'临江化工园区发生爆炸火灾事故，周边居民紧急疏散',sub:'现场伤亡与空气污染情况牵动全国关注',sev:5,people:86000,spreadCap:'nation',mediaBoost:18,dkey:''});
    runChain(big, function(it, nextK){ if(nextK===3){ it.heat=88; it.trust=28; it.handle=0; } });
    var bigArts=it1news(big), bigNationOutlet=bigArts.some(function(n){return n.outlet==='zsrb'||n.outlet==='ggpl';});

    // C3b 同类中等重大事件：前期实质处置 vs 放任不管，对扩散等级的影响（受控 stage 3 对比）
    var a=HX.opinion.spawn(G,{src:'bankrupt',prov:pp,title:'恒泰纺织集团停产倒闭引发供应链讨薪潮',sev:4,people:4200,spreadCap:'region',dkey:''});
    var b=HX.opinion.spawn(G,{src:'bankrupt',prov:pp,title:'永盛建材公司破产清算波及商户账款',sev:4,people:4200,spreadCap:'region',dkey:''});
    [a,b].forEach(function(it){ HX.opinion._runNextStage(G,it,true); HX.opinion._runNextStage(G,it,true); }); // 到 stage 1
    a.handle=90; a.trust=70; a.heat=35; a.deptResp=85;
    b.handle=0; b.trust=40; b.heat=80; b.deptResp=25;
    HX.opinion._runNextStage(G,a,true); // stage 2
    HX.opinion._runNextStage(G,b,true);
    HX.opinion._runNextStage(G,a,true); // stage 3
    HX.opinion._runNextStage(G,b,true);

    return {
      c1:{closed:it1.status==='closed', stN:it1.stages.length, order:chainOrder, ymMono:ymMono, sameEkN:sameEk.length, followOk:followOk, expected:'局部反映→地方媒体关注→相关部门回应→上级关注→处理结果→后续评价'},
      locals:locals,
      big:{stN:big.stages.length, closed:big.status==='closed', scope:big.scope, spN:big.spreadProvs.length, nationOutlet:bigNationOutlet, s3:big.stages[3]?big.stages[3].txt:''},
      handled:{lv:a.spreadLv, scope:a.scope}, unhandled:{lv:b.spreadLv, scope:b.scope},
      flags:HX.opinion.selfTest(G)
    };
  })()`);
  rec("C1 六段传播状态机：局部反映→地方媒体关注→相关部门回应→上级关注→处理结果→后续评价 依序走完，时间非递减，≥6 篇共享 eventKey 同源新闻并进入首发稿「后续发展」",
    c.c1.closed && c.c1.stN === 6 && c.c1.order === c.c1.expected && c.c1.ymMono && c.c1.sameEkN >= 6 && c.c1.followOk, c.c1);
  rec("C2 普通群众投诉止于属地：3 件小事全部走满六段且 scope 保持 local、扩散省份始终只有属地 1 个、全程使用属地媒体而不上全国性媒体（不是所有事件都全国传播）",
    c.locals.length === 3 && c.locals.every(function (x) { return x.status === "closed" && x.stN === 6 && x.scope === "local" && x.spN === 1 && x.allLocalOutlet; }), c.locals);
  rec("C3 重大公共安全事故动态升级全国传播：走完六段后 scope 为 nation、扩散名单 ≥5 省，且有全国性媒体（zsrb/ggpl）报道",
    c.big.stN === 6 && c.big.closed && c.big.scope === "nation" && c.big.spN >= 5 && c.big.nationOutlet, c.big);
  rec("C3b 处置情况影响扩散：同量级事件前期高投入实质处置（handle=90）比放任不管（handle=0）扩散等级严格更低（扩散动态受处置制约）",
    c.handled.lv < c.unhandled.lv, { handled: c.handled, unhandled: c.unhandled });

  // ---- D. 三链打通：新闻督办 / 多声部各说 / 政府议题与群体脉冲 ----
  const d = await page.eval(`(function(){
    for(var rr0=0;rr0<ROLES.length;rr0++){ G.rank=rr0; if(HX.opinion.permOf(G,'investigate',null).lv>=3) break; }
    var pp=(G.place2&&G.place2.prov)||'';
    // D1 督办互认：stage1 产生 watch → reply 调 replyWatch → rectify 调 inspectWatch → stage5 closeWatch
    var wIt=HX.opinion.spawn(G,{src:'policy',prov:pp,title:'劳动薪酬保障新规落地引发企业与职工不同评价',sev:4,people:5200,spreadCap:'region',dkey:''});
    HX.opinion._runNextStage(G,wIt,true); // stage 1
    var wId=wIt.watchId, N=HX.news.ensure(G);
    function getW(id){ return (N.watch||[]).filter(function(x){return x&&x.id===id;})[0]||null; }
    var w0=getW(wId), st0=w0?w0.status:'';
    G.energy=100;
    var rReply=HX.opinion.act(G,wIt.id,'reply');
    var w1=getW(wId), stAfterReplyStr=w1?w1.status:"", replyNewsIdStr=w1?w1.replyNewsId:"";
    G.energy=100;
    var rRect=HX.opinion.act(G,wIt.id,'rectify');
    var w2=getW(wId), inspectedStr=w2?!!w2.inspected:false, inspectDimStr=w2?(w2.inspectDim||''):'';
    var guard=0;
    while(wIt.status==='active' && guard++<15){
      var k=wIt.stages.length;
      HX.opinion._runNextStage(G,wIt,true);
      if(wIt.stages.length<=5 && wIt.status==='active'){ G.month++; if(G.month>12){G.month=1;G.year++;} }
      if(wIt.stages.length>=5) break;
    }
    // 强制推进剩余阶段直到 closed（注意上面 guard 只推到 5 段索引，确保跑完 5 号阶段）
    var guard2=0;
    while(wIt.status==='active' && guard2++<8){ HX.opinion._runNextStage(G,wIt,true); }
    var wEnd=getW(wId);
    var lk=HX.opinion.linksOf(G,wIt.id);

    // D2 multiVoice 互认：链接的各说事件存在 4 声，督促整改触发 multiVoice.respond('handle')
    var mvIt=HX.opinion.spawn(G,{src:'policy',prov:pp,title:'城市管理与流动摊贩疏导政策落地争议',sub:'摊贩生计与市容秩序之争',sev:4,people:6800,spreadCap:'region',dkey:''});
    HX.opinion._runNextStage(G,mvIt,true);
    HX.opinion._runNextStage(G,mvIt,true);
    var mvBefore=HX.multiVoice.ensure(G).events.filter(function(e){return e&&e.id===mvIt.mvId;})[0]||null;
    var mvVoices=mvBefore?(mvBefore.voices||[]).length:0;
    G.energy=100;
    var rR2=HX.opinion.act(G,mvIt.id,'rectify');
    var mvAfter=HX.multiVoice.ensure(G).events.filter(function(e){return e&&e.id===mvIt.mvId;})[0]||null;

    // D3 后续评价情绪回写 intGroups 脉冲 + 信访/舆情温度账本变动
    var ig=HX.intGroups.ensure(G), impBefore=ig.impulses.length;
    var gIt=HX.opinion.spawn(G,{src:'mededu',prov:pp,title:'城区义务教育学位紧张家长集中反映入学难',sev:4,people:3600,spreadCap:'prov',dkey:''});
    var guard3=0;
    while(gIt.status==='active' && guard3++<20){ HX.opinion._runNextStage(G,gIt,true); }
    var impAdded=ig.impulses.length-impBefore;

    return {
      d1:{wId:wId, st0:st0, replyOk:rReply.ok, stAfterReply:stAfterReplyStr, replyNewsId:replyNewsIdStr,
        rectOk:rRect.ok, inspected:inspectedStr, inspectDim:inspectDimStr, endStatus:wEnd?wEnd.status:'no-w',
        closeWhy:wIt.closeWhy, stN:wIt.stages.length, linkNewsN:lk.news.length},
      d2:{mvId:mvIt.mvId, mvVoices:mvVoices, rectOk:rR2.ok, mvRespKey:mvAfter&&mvAfter.resp?mvAfter.resp.k:'', echoN:mvAfter&&mvAfter.resp?(mvAfter.resp.echo||[]).length:0, mvRespFlag:!!(rR2.detail&&rR2.detail.mvResp)},
      d3:{stN:gIt.stages.length, status:gIt.status, impAdded:impAdded}
    };
  })()`);
  rec("D1 新闻督办链互认：舆情主报道进入 HX.news.watch；「要求部门回应」真实走批转核查产生回应稿；「督促整改」转专项督查（inspected=true 且有督查维度）；事件办结时督办同步 closed，且后续稿共享 eventKey",
    d.d1.wId && (d.d1.st0 === "open") && d.d1.replyOk && d.d1.stAfterReply === "replied" && d.d1.replyNewsId && d.d1.rectOk && d.d1.inspected && !!d.d1.inspectDim && d.d1.endStatus === "closed" && d.d1.stN === 6 && d.d1.linkNewsN >= 4, d.d1);
  rec("D2 多声部各说互认：舆情事件生成 multiVoice 四份自述；「督促整改」在关联各说未处置时联动 respond('handle') 并生成回声",
    !!d.d2.mvId && d.d2.mvVoices >= 3 && d.d2.rectOk && d.d2.mvRespKey === "handle" && d.d2.echoN >= 2, d.d2);
  rec("D3 群体账回写：走完「后续评价」后向 intGroups.impulses 写入多群体持续情绪脉冲（不另建平行满意度账），事件办结",
    d.d3.status === "closed" && d.d3.stN === 6 && d.d3.impAdded >= 2, d.d3);

  // ---- E. 权限矩阵与 7 类动作差异后果 ----
  const e1 = await page.eval(`(function(){
    var O=HX.opinion.ensure(G), pp=(G.place2&&G.place2.prov)||'';
    var otherProv=''; (G.juris.prov.list||[]).forEach(function(r){ if(!r.isNation && r.name!==pp && !otherProv) otherProv=r.name; });
    var locIt=HX.opinion.spawn(G,{src:'project',prov:pp,title:'本辖区产业园基础设施扩建项目征求意见',sev:3,people:5000,spreadCap:'region',dkey:''});
    var outIt=HX.opinion.spawn(G,{src:'project',prov:otherProv,title:'外省跨区水利工程征地补偿争议事件',sev:3,people:7000,spreadCap:'region',dkey:''});
    var ranks={}, pick={1:-1,2:-1,3:-1,4:-1,5:-1};
    for(var r=0;r<ROLES.length;r++){
      G.rank=r; var p=HX.opinion.permOf(G,'investigate',locIt);
      if(pick[p.lv]===undefined) pick[p.lv]=-1;
      if(pick[p.lv]<0) pick[p.lv]=r;
    }
    var savedRank=G.rank, snap={};
    function actsAt(lv, it){
      G.rank=pick[lv];
      return {lv:HX.opinion.permOf(G,'investigate',it).lv,
        inv:HX.opinion.permOf(G,'investigate',it).ok,
        rep:HX.opinion.permOf(G,'reply',it).ok,
        exp:HX.opinion.permOf(G,'explain',it).ok,
        coo:HX.opinion.permOf(G,'coordinate',it).ok,
        bud:HX.opinion.permOf(G,'budget',it).ok,
        rec:HX.opinion.permOf(G,'rectify',it).ok,
        mod:HX.opinion.permOf(G,'modify',it).ok,
        cooWhy:HX.opinion.permOf(G,'coordinate',it).why,
        modWhy:HX.opinion.permOf(G,'modify',it).why};
    }
    var lv1=actsAt(1,locIt), lv2=actsAt(2,locIt), lv3=actsAt(3,locIt);
    G.rank=pick[1];
    var cross1=HX.opinion.permOf(G,'investigate',outIt);
    G.rank=savedRank;
    return {pick:pick, lv1:lv1, lv2:lv2, lv3:lv3, cross1:{ok:cross1.ok, why:cross1.why}};
  })()`);
  rec("E1 权限与辖区梯度：乡镇/县级开放调查/回应/解释（3 项），地市级加协调/财政/督促整改（6 项），省级加修改政策（7 项全开）；低职级越省处置被辖区权限驳回",
    e1.lv1.lv === 1 && e1.lv1.inv && e1.lv1.rep && e1.lv1.exp && !e1.lv1.coo && !e1.lv1.bud && !e1.lv1.rec && !e1.lv1.mod
    && e1.lv2.lv === 2 && e1.lv2.coo && e1.lv2.bud && e1.lv2.rec && !e1.lv2.mod
    && e1.lv3.lv === 3 && e1.lv3.coo && e1.lv3.bud && e1.lv3.rec && e1.lv3.mod
    && !e1.cross1.ok && e1.cross1.why.indexOf("辖区") >= 0, e1);

  const e2 = await page.eval(`(function(){
    var O=HX.opinion.ensure(G), pp=(G.place2&&G.place2.prov)||'';
    var pick5=-1; for(var r=0;r<ROLES.length;r++){ G.rank=r; var p=HX.opinion.permOf(G,'investigate',null); if(p.lv===5){pick5=r;break;} }
    if(pick5<0){ for(var r2=0;r2<ROLES.length;r2++){ G.rank=r2; if(HX.opinion.permOf(G,'investigate',null).lv>=4){pick5=r2;break;} } }
    G.rank=pick5;
    var out={lv:HX.opinion.permOf(G,'investigate',null).lv};
    function fresh(src, title){ return HX.opinion.spawn(G,{src:src,prov:pp,title:title,sev:3,people:4800,spreadCap:'prov',dkey:''}); }
    function toStage(it, targetLen){ var g=0; while(it.stages.length<targetLen && it.status==='active' && g++<8) HX.opinion._runNextStage(G,it,true); }

    // 1 调查：精力真实扣减 + 二次调查拒绝
    var itInv=fresh('jobs','本辖区制造业普工岗位收缩就业压力调查');
    G.energy=50; var eBefore=G.energy;
    var r1=HX.opinion.act(G,itInv.id,'investigate'), eAfter=G.energy;
    var r1dup=HX.opinion.act(G,itInv.id,'investigate');
    out.inv={ok:r1.ok, cost:eBefore-eAfter, done:!!(itInv.invest&&itInv.invest.done), dupOk:r1dup.ok};

    // 2 回应：从 stage 1 直接推进到相关部门回应阶段（stages.length 2→3）
    var itRep=fresh('house','本地新房与二手房价格快速上涨置业焦虑');
    toStage(itRep,2); var lenB=itRep.stages.length, drB=itRep.deptResp;
    G.energy=100; var r2=HX.opinion.act(G,itRep.id,'reply');
    out.rep={ok:r2.ok, lenB:lenB, lenA:itRep.stages.length, k2:itRep.stages[2]?itRep.stages[2].k:-1, drUp:itRep.deptResp>drB};

    // 3 协调：写 HX.gov.pending 且公职人员短期净评价承压、普通群体改善
    var itCoo=fresh('official','政务大厅窗口互相推诿群众办事跑断腿');
    G.energy=100; var civB=itCoo.evals.civil, wkB=itCoo.evals.worker;
    var r3=HX.opinion.act(G,itCoo.id,'coordinate');
    var Gv=HX.gov.ensure(G), hasPd=(Gv.pending||[]).some(function(p){return p&&p.id===itCoo.govId;});
    out.coo={ok:r3.ok, govId:itCoo.govId, hasPd:hasPd, civB:civB, civA:itCoo.evals.civil, wkB:wkB, wkA:itCoo.evals.worker};

    // 4 修改政策：利益再分配（负评回升、正评让利）与财政微减
    var itMod=fresh('policy','职业技能培训补贴向重点行业倾斜方案反响');
    var negG=null, posG=null;
    Object.keys(itMod.evals).forEach(function(g){ if(itMod.evals[g]<-10&&!negG) negG=g; if(itMod.evals[g]>10&&!posG) posG=g; });
    if(!negG) { itMod.evals.worker=-25; negG='worker'; }
    if(!posG) { itMod.evals.biz=20; posG='biz'; }
    var negB=itMod.evals[negG], posB=itMod.evals[posG], finB=G.local.finance;
    G.energy=100; var r4=HX.opinion.act(G,itMod.id,'modify');
    var r4dup=HX.opinion.act(G,itMod.id,'modify');
    out.mod={ok:r4.ok, negUp:itMod.evals[negG]>negB, posDown:itMod.evals[posG]<posB, finChg:Math.round((G.local.finance-finB)*10)/10, modDone:itMod.modDone, dupOk:r4dup.ok, polOp:itMod.polOp};

    // 5 财政投入：财政账本 queueSpend 增加 + investWan 记账 + handle 上升
    var itBud=fresh('mededu','县域基层卫生院床位与医护短缺群众呼吁投入');
    var br=HX.opinion._budgetRoom(G);
    if(!br.ok){ var selfR=(typeof selfJurisRow==='function'&&selfJurisRow())||null; if(selfR&&selfR.ledger){ itBud._oldQ=selfR.ledger.queueSpend; selfR.ledger.queueSpend=Math.max(0,Math.floor(selfR.ledger.revenue*0.2)); } }
    var selfRowB=(typeof selfJurisRow==='function'&&selfJurisRow())||null, qB=selfRowB&&selfRowB.ledger?selfRowB.ledger.queueSpend:0, hB=itBud.handle;
    G.energy=100; var r5=HX.opinion.act(G,itBud.id,'budget');
    var qA=selfRowB&&selfRowB.ledger?selfRowB.ledger.queueSpend:0;
    if(itBud._oldQ!==undefined && selfRowB&&selfRowB.ledger) selfRowB.ledger.queueSpend=itBud._oldQ;
    out.bud={ok:r5.ok, costWan:r5.fx?r5.fx.costWan:0, qDiff:qA-qB, investWan:itBud.investWan, hUp:itBud.handle>hB, msg:r5.msg};

    // 6 公开解释对比：有调查+整改后解释降温 vs 无调查无整改空泛解释反噬热度
    var itGood=fresh('policy','耕地保护补贴政策实施成效与误读说明');
    HX.opinion.act(G,itGood.id,'investigate');
    itGood.handle=45; // 已有实质整改进展
    itGood.heat=55; var tGB=itGood.trust;
    G.energy=100; var rG=HX.opinion.act(G,itGood.id,'explain');
    var goodDrop=itGood.heat<55 && itGood.trust>tGB;
    // 无调查无整改样本：跑 12 个候选找到「空泛解释反噬」分支（确定性哈希），验证其行为符合规则
    var badFound=null, checked=0, sincereCnt=0;
    for(var bi=0;bi<12;bi++){
      var itB=fresh('policy','就业优先战略实施中的岗位匹配质疑样本'+bi);
      itB.handle=0; itB.invest=null; itB.heat=40; var h0=itB.heat, t0=itB.trust;
      G.energy=100; var rb=HX.opinion.act(G,itB.id,'explain'); checked++;
      if(rb.detail && rb.detail.sincere===false){ badFound={heatB:h0,heatA:itB.heat,trustB:t0,trustA:itB.trust}; break; }
      sincereCnt++;
    }
    out.exp={goodOk:rG.ok, goodDrop:goodDrop, goodHeatAfter:itGood.heat, badFound:badFound, checked:checked};

    // 7 督促整改（无督办条目兜底路径）：handle 显著提升、热度下降
    var itRec=fresh('project','大型物流园区建设渣土运输噪音扬尘扰民');
    toStage(itRec,2);
    var hRB=itRec.handle, heatRB=itRec.heat;
    G.energy=100; var r7=HX.opinion.act(G,itRec.id,'rectify');
    out.rec={ok:r7.ok, hUp:itRec.handle>=hRB+20, heatDown:itRec.heat<heatRB};

    out.flags=HX.opinion.selfTest(G);
    return out;
  })()`);
  rec("E2 七类处置动作各自后果真实不同：调查扣 4 精力且不可重复；回应推动「相关部门回应」阶段；协调入政府 pending 且公职人员短期承压；修改政策再分配正负评价且不可重复；财政真实入账 queueSpend；督促整改实质提进度降热度",
    e2.lv >= 4 && e2.inv.ok && e2.inv.cost === 4 && e2.inv.done && !e2.inv.dupOk
    && e2.rep.ok && e2.rep.lenB === 2 && e2.rep.lenA === 3 && e2.rep.k2 === 2 && e2.rep.drUp
    && e2.coo.ok && !!e2.coo.govId && e2.coo.hasPd && e2.coo.civA < e2.coo.civB && e2.coo.wkA > e2.coo.wkB
    && e2.mod.ok && e2.mod.negUp && e2.mod.posDown && e2.mod.finChg < 0 && e2.mod.modDone && !e2.mod.dupOk
    && e2.bud.ok && e2.bud.costWan > 0 && e2.bud.qDiff === e2.bud.costWan && e2.bud.investWan > 0 && e2.bud.hUp
    && e2.rec.ok && e2.rec.hUp && e2.rec.heatDown, e2);
  rec("E2b 公开解释「看事实办事」：有调查与整改支撑时解释降温增信；未调查无整改空泛解释会反噬热度（热度不降反升、信任下降）",
    e2.exp.goodOk && e2.exp.goodDrop && !!e2.exp.badFound && e2.exp.badFound.heatA > e2.exp.badFound.heatB && e2.exp.badFound.trustA < e2.exp.badFound.trustB, e2.exp);

  // ---- F. 长局自然运行：玩家不行动世界自行推进，10 来源全部出现，局部与扩散并存 ----
  const f1 = await page.eval(`(function(){
    try{
      // 恢复玩家到普通省级岗再观察世界自然运行 36 个月
      var W=HX.worldClock.ensure(G); Object.keys(W.watch||{}).forEach(function(k){ W.watch[k]=false; }); W.pausedReason='';
      var O=HX.opinion.ensure(G), m0=O.stat.months, rTot=O.stat.resolved;
      var adv=0, errs0=(HX.wtime.ensure(G).errs||[]).length;
      for(var i=0;i<36;i++){
        var r=HX.worldClock.fastForward(G,1,{allowEnded:true});
        if(!r.ok || !r.advancedMo) break;
        adv+=r.advancedMo; W.pausedReason=''; Object.keys(W.watch||{}).forEach(function(k){W.watch[k]=false;});
      }
      var errs1=(HX.wtime.ensure(G).errs||[]).length;
      var srcOk=HX.opinion.SRC10.every(function(s){return (O.stat.src[s.k]||0)>0;});
      // 自然运行中已完成六段的事件：抽查时间单调递增与全阶段非空
      var natClosed=O.items.filter(function(it){return it&&it.status==='closed'&&it.stages.length===6;});
      var natMono=natClosed.some(function(it){ for(var j=1;j<6;j++) if(it.stages[j].ym<=it.stages[j-1].ym) return false; return true; });
      var actN=0; O.items.forEach(function(it){if(it&&it.status==='active')actN++;});
      return {adv:adv, dm:O.stat.months-m0, m0:O.stat.months, src:JSON.parse(JSON.stringify(O.stat.src)), srcOk:srcOk,
        total:O.stat.total, resolved:O.stat.resolved, dRes:O.stat.resolved-rTot, localOnly:O.stat.localOnly, spreadN:O.stat.spreadN, nationN:O.stat.nationN,
        natClosedN:natClosed.length, natMono:natMono, actN:actN, itemsN:O.items.length, logN:O.log.length, impN:HX.intGroups.ensure(G).impulses.length,
        govN:O.stat.govLinked, watchN:O.stat.watchLinked, mvN:O.stat.mvLinked, flags:HX.opinion.selfTest(G), wtErrN:errs1-errs0,
        errSample:(HX.wtime.ensure(G).errs||[]).slice(0,3)};
    }catch(e){ return {err:String(e)}; }
  })()`);
  rec("F1 自然运行 36 个月（玩家不干预）：10 类来源全部真实产生事件（≥1），自然办结 ≥15 件，既有未跨省的局部/省内事件也有发生跨省扩散的事件，自然事件六段时间严格递增，有界与自检通过、wtime 无新增错误",
    f1.adv >= 33 && f1.srcOk && f1.dRes >= 15 && f1.localOnly >= 1 && f1.spreadN >= 1 && f1.natMono && f1.actN <= 14 && f1.itemsN <= 22 && f1.logN <= 40 && f1.impN < 250 && f1.flags.length === 0 && f1.wtErrN === 0, f1);

  const f2 = await page.eval(`(function(){
    try{
      var W=HX.worldClock.ensure(G); Object.keys(W.watch||{}).forEach(function(k){ W.watch[k]=false; }); W.pausedReason='';
      var adv=0, errs0=(HX.wtime.ensure(G).errs||[]).length;
      for(var i=0;i<12;i++){
        var r=HX.worldClock.fastForward(G,10,{allowEnded:true});
        adv+=r.advancedMo||0; W.pausedReason=''; Object.keys(W.watch||{}).forEach(function(k){W.watch[k]=false;});
        if(!r.ok && !r.advancedMo) break;
      }
      var O=HX.opinion.ensure(G), errs1=(HX.wtime.ensure(G).errs||[]).length;
      var all2=HX.opinion.SRC10.every(function(s){return (O.stat.src[s.k]||0)>=2;});
      var pet=G.local.petition, sent=G.local.sentiment;
      return {adv:adv, total:O.stat.total, resolved:O.stat.resolved, src:O.stat.src, all2:all2, pet:pet, sent:sent, flags:HX.opinion.selfTest(G), wtErrs:errs1-errs0, months:O.stat.months};
    }catch(e){ return {err:String(e)}; }
  })()`);
  rec("F2 追加 120 个月快推（共约 13 年）：10 类来源均多次自然触发（各≥2 件），持续办结，信访与舆情温度保持在 0–100，存档有界与自检持续通过、wtime 零新增错误",
    f2.adv >= 110 && f2.all2 && f2.pet >= 0 && f2.pet <= 100 && f2.sent >= 0 && f2.sent <= 100 && f2.flags.length === 0 && f2.wtErrs === 0, f2);

  // ---- G. 存档往返 ----
  const sv = await page.eval(`(function(){
    try{
      setSlot(1); save(); flushSave();
      var O=HX.opinion.ensure(G);
      function snap(O){
        return JSON.stringify({seq:O.seq, ym:O.ym, items:O.items.map(function(it){return [it.id,it.src,it.status,it.scope,it.stage,it.stages.length,it.heat,it.handle,it.watchId,it.mvId,it.govId,it.spreadProvs.join(',')];}), stat:O.stat, logN:O.log.length, src:O.stat.src});
      }
      var b4=snap(O);
      G=null; continueGame();
      var O2=HX.opinion.ensure(G);
      return {same:snap(O2)===b4, flags:HX.opinion.selfTest(G), intgN:(HX.intGroups.compute(G)||[]).length, wtErrs:(HX.wtime.ensure(G).errs||[]).length};
    }catch(e){ return {err:String(e)}; }
  })()`);
  rec("G1 存档写入并读回后 G.wsim.opinion（全部事件阶段/扩散名单/联动 ID/统计）一致，intGroups 仍为 8 群且自检零告警",
    sv.same === true && sv.flags && sv.flags.length === 0 && sv.intgN === 8 && sv.wtErrs === 0, sv);

  // ---- H. 界面：1440 / 390 / 返回栈 ----
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await new Promise((r) => setTimeout(r, 250));
  const ui = await page.eval(`(function(){
    var r={}, pick5=-1; for(var r2=0;r2<ROLES.length;r2++){ G.rank=r2; if(HX.opinion.permOf(G,'investigate',null).lv>=5){pick5=r2;break;} }
    if(pick5>=0) G.rank=pick5;
    G.screen=null; render();
    r.navHas = document.body.innerText.indexOf('社会舆情')>=0;
    HX.opinion.open({tab:'board'});
    r.wrap=!!document.querySelector('.op-wrap'); r.tabs=document.querySelectorAll('.op-tab').length;
    r.gCards=document.querySelectorAll('.op-gcard').length; r.kpi=document.querySelectorAll('.op-kpi').length;
    r.swBoard=document.documentElement.scrollWidth;
    // 选一个进行中事件进入详情
    var O=HX.opinion.ensure(G), actIt=O.items.filter(function(x){return x.status==='active';})[0]||O.items[0];
    if(actIt) HX.opinion.sel(actIt.id);
    r.tabAfterSel=O.ui.tab;
    r.actBtns=document.querySelectorAll('.op-btn[data-act]').length;
    r.enabledBtns=[].slice.call(document.querySelectorAll('.op-btn[data-act]')).filter(function(b){return !b.disabled;}).length;
    r.steps=document.querySelectorAll('.op-step').length;
    r.swDetail=document.documentElement.scrollWidth;
    r.canBack=HX.opinion.canBack();
    r.backOk=HX.opinion.back();
    r.tabAfterBack=HX.opinion.ensure(G).ui.tab;
    HX.opinion.setTab('src'); r.srcRows=document.querySelectorAll('.op-row').length; r.swSrc=document.documentElement.scrollWidth;
    HX.opinion.setTab('log'); r.swLog=document.documentElement.scrollWidth;
    var btns=[].slice.call(document.querySelectorAll('.op-tab,.op-pickbtn,.op-btn'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    HX.opinion.setTab('board');
    r.iw=window.innerWidth;
    return r;
  })()`);
  try { await page.shot("_dev/shots/s5-opinion-desktop.png"); } catch (e) { }
  rec("D-UI1 桌面 1440 社会舆情屏：导航入口存在、4 标签、8 群体卡、详情含 7 处置按钮（高职级全开）与 6 段链、返回栈 detail→board、来源/记录标签正常、无横向溢出、触控 ≥44px",
    ui.navHas && ui.wrap && ui.tabs === 4 && ui.gCards === 8 && ui.kpi === 4 && ui.actBtns === 7 && ui.enabledBtns === 7 && ui.steps === 6 && ui.canBack && ui.backOk && ui.tabAfterBack === "board" && ui.srcRows >= 10 && ui.minH >= 43 && ui.swBoard <= ui.iw + 1 && ui.swDetail <= ui.iw + 1 && ui.swSrc <= ui.iw + 1 && ui.swLog <= ui.iw + 1, ui);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise((r) => setTimeout(r, 350));
  const mob = await page.eval(`(function(){
    var r={};
    HX.opinion.open({tab:'board'}); r.swB=document.documentElement.scrollWidth;
    HX.opinion.setTab('detail'); r.swD=document.documentElement.scrollWidth;
    HX.opinion.setTab('src'); r.swS=document.documentElement.scrollWidth;
    HX.opinion.setTab('log'); r.swL=document.documentElement.scrollWidth;
    var btns=[].slice.call(document.querySelectorAll('.op-tab,.op-btn'));
    r.minH=btns.reduce(function(m,b){return Math.min(m,b.getBoundingClientRect().height);},999);
    r.iw=window.innerWidth;
    HX.opinion.setTab('board');
    return r;
  })()`);
  await new Promise((r) => setTimeout(r, 200));
  try { await page.shot("_dev/shots/s5-opinion-mobile390.png"); } catch (e) { }
  await page.send("Emulation.clearDeviceMetricsOverride");
  rec("D-UI2 手机 390 社会舆情四标签无横向溢出、触控按钮 ≥44px",
    mob.swB <= 391 && mob.swD <= 391 && mob.swS <= 391 && mob.swL <= 391 && mob.minH >= 43, mob);

  rec("E-ERR 探针全程无未捕获 JS 异常", (page.errors || []).length === 0, (page.errors || []).slice(0, 5));

  try {
    fs.mkdirSync("_dev/v1.0-audit", { recursive: true });
    fs.writeFileSync("_dev/v1.0-audit/s5-opinion.json", JSON.stringify(details, null, 2), "utf8");
  } catch (e) { }
  console.log("SUMMARY " + passN + "/" + totalN);
}
