// 0.44.0 工作总结：以单位名义印发的年度总结 —— 指标、台账、实绩、困难、打算
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await sleep(200);

  // 摆一份真底账：区长任上，批办台账、在办件、指标、竣工项目、获表彰日志都在
  const prep = await page.eval(`(function(){
    G.pcName="林秋白";G.gender="男";G.age=47;G.rank=4;G.track="drc";
    G.year=2;G.month=1;G.tenure=2;
    G.stats.achievement=78;G.stats.integrity=74;G.stats.trust=70;G.stats.popularity=72;G.stats.peers=63;
    G.local.economy=64;G.local.finance=52;G.local.livelihood=59;G.local.environment=61;
    G.local.safety=66;G.local.petition=58;G.local.sentiment=44;G.local.debt=85;
    G.hidden.discipline=10;G.hidden.audit=12;G.expose.heat=15;
    G.facts=[{id:"fx_sev",kind:"severe",title:"防汛堤段隐患"}];
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:15,overdue:2,tasks:10};
    G.admin.issues=[
      {no:1,t:"重点项目用地卡壳",track:"drc",stage:"closed"},
      {no:2,t:"招商承诺兑现不到位",track:"drc",stage:"inst"},
      {no:3,t:"医保报销窗口排长队",track:"social",stage:"inst"}
    ];
    G.log=[{when:"2000年9月",text:"县城供水改造工程顺利竣工",cls:"good"},
           {when:"2001年6月",text:"年度考核获市政府通报表彰",cls:"good"},
           {when:"2001年9月",text:"今年的另一件事",cls:""}];
    G.projects=[{name:"滨河路拓宽",done:true,doneYear:1},
                {name:"城区污水厂",done:true,doneYear:1,ruined:true},
                {name:"新二中",done:false}];
    var a=HX.sumdoc.docFor({}), b=HX.sumdoc.docFor({});
    var j=JSON.stringify(a);
    return {id:a.id,ay:a.ay,org:a.org,short:a.short,office:a.office,scope:a.scope,no:a.no,title:a.title,
      signer:a.signer,date:a.date,opening:a.opening,idx:a.index.length,idxFirst:a.index[0].l,
      data:a.dataLines,gaps:a.gaps,next:a.nextSteps,
      signOrg:a.sign.org,signStamp:a.sign.stamp,
      same:j===JSON.stringify(b),hasFn:j.indexOf("function")>=0};
  })()`);
  chk("DOC 表头：岭山区人民政府、「岭山府〔年〕第 1 号」、标题「岭山区人民政府+年+年度工作总结」、起草机关办公室、签发人、全区口径",
    prep.id === "sm" + prep.ay && prep.org === "岭山区人民政府" && prep.short === "区政府"
      && prep.office === "岭山区人民政府办公室" && prep.scope === "全区"
      && prep.no === "岭山府〔" + prep.ay + "〕第 1 号"
      && prep.title === "岭山区人民政府" + prep.ay + "年度工作总结"
      && prep.signer === "林秋白" && prep.date === prep.ay + "年12月"
      && prep.opening.indexOf("一年来") >= 0 && prep.opening.indexOf("岭山区人民政府") >= 0
      && prep.opening.indexOf("全区") >= 0, prep);

  chk("DOC 实际数据：台账 120/110/70/25/15/逾期 2 入文并算出办实率 64%；上年竣工与完工项目入成效；受表彰日志取当年；来年与烂尾不混入",
    prep.data.some(s => s.indexOf("120") >= 0 && s.indexOf("110") >= 0 && s.indexOf("逾期 2 件次") >= 0)
      && prep.data.some(s => s.indexOf("办实率 64%") >= 0)
      && prep.data.some(s => s.indexOf("供水") >= 0)
      && prep.data.some(s => s.indexOf("滨河路") >= 0)
      && prep.data.some(s => s.indexOf("通报表彰") >= 0)
      && !prep.data.some(s => s.indexOf("污水厂") >= 0 || s.indexOf("另一件事") >= 0)
      && prep.idx === 8 && prep.idxFirst === "经济活力", { data: prep.data, gaps: prep.gaps, next: prep.next });

  chk("DOC 困难与打算：真实短板（经济/财政/生态等）与批办件逾期入困难；打算按年度目标分解到责任部门",
    prep.gaps.some(s => s.indexOf("逾期 2 件次") >= 0)
      && prep.gaps.some(s => /调查失业率|财政收支缺口|生态环境|民生|债务率/.test(s))
      && prep.next.some(s => s.indexOf("责任部门") >= 0)
      && prep.next.some(s => /地区生产总值增长|失业率控制在|人均可支配收入/.test(s)), { gaps: prep.gaps, next: prep.next });

  chk("DOC 重放逐字一致、无函数（可存档），落款机关与印章随单位",
    prep.same === true && prep.hasFn === false
      && prep.signOrg === prep.org && prep.signStamp === "区政府", { same: prep.same, hasFn: prep.hasFn, sign: prep.signStamp });

  // 清爽状态：无台账无在办时，不编数字、困难退到泛论、打算写保持节奏
  const clean = await page.eval(`(function(){
    G.admin.tally={opened:0,closed:0,real:0,half:0,empty:0,overdue:0,tasks:0};
    G.admin.issues=[];
    G.facts=[];
    G.log=[];
    G.projects=[];
    G.hidden.discipline=5;G.hidden.audit=5;G.expose.heat=0;
    G.local.economy=70;G.local.finance=70;G.local.livelihood=70;G.local.environment=70;
    G.local.safety=70;G.local.petition=10;G.local.sentiment=10;G.local.debt=10;
    var a=HX.sumdoc.docFor({});
    return {data:a.dataLines.join("|"),gaps:a.gaps.join("|"),next:a.nextSteps.join("|")};
  })()`);
  chk("DOC 清爽状态不编数：仍按真实底稿写经济民生数据、不编批办台账数字；困难写还有差距；打算按目标到责任部门不编在办件",
    clean.data.indexOf("经济发展") >= 0 && clean.data.indexOf("办实率") < 0 && clean.data.indexOf("批办台账") < 0
      && clean.gaps.indexOf("工作还有差距") >= 0
      && clean.next.indexOf("责任部门") >= 0 && clean.next.indexOf("在办") < 0 && clean.next.indexOf("回炉") < 0, clean);

  // 各单位名与口径随层级
  const orgs = await page.eval(`(function(){
    G.pcName="林秋白";G.dept="drc";G.track="drc";
    var t=HX.sumdoc.unitOf(2), c=HX.sumdoc.unitOf(3), city=HX.sumdoc.unitOf(6),
        p=HX.sumdoc.unitOf(8), n=HX.sumdoc.unitOf(10), s=HX.sumdoc.unitOf(12);
    return {t:t,c:c,city:city,p:p,n:n,s:s};
  })()`);
  chk("ORG 单位名随层级：镇/区/市/省/部委/政务院各单位名、办公室与口径自洽（职级起点走 origin 轨道）",
    /人民政府$/.test(orgs.t.unit) && (orgs.t.short === "镇政府" || orgs.t.short === "区政府" || orgs.t.short === "县政府")
      && /(党政办公室|政府办公室)$/.test(orgs.t.office) && /^(全镇|全区|全县)$/.test(orgs.t.scope)
      && orgs.c.unit === "岭山区人民政府" && /政府办公室$/.test(orgs.c.office) && orgs.c.scope === "全区"
      && /市人民政府$/.test(orgs.city.unit) && orgs.city.short === "市政府" && orgs.city.scope === "全市"
      && /省人民政府$/.test(orgs.p.unit) && /政府办公厅$/.test(orgs.p.office) && orgs.p.scope === "全省"
      && orgs.s.unit === "政务院" && orgs.s.scope === "全国"
      && orgs.n.unit.length > 0 && /办公厅$/.test(orgs.n.office), orgs);

  // 界面
  const ui0 = await page.eval(`(function(){
    location.hash="#/game";
    G.track="drc";G.rank=4;G.year=2;G.month=1;G.queue=[];G.screen=null;
    G.admin.tally={opened:120,closed:110,real:70,half:25,empty:15,overdue:2,tasks:10};
    G.admin.issues=[{no:2,t:"招商承诺兑现不到位",track:"drc",stage:"inst"}];
    G.facts=[];G.log=[{when:"2001年6月",text:"年度考核获市政府通报表彰",cls:"good"}];
    G.projects=[{name:"滨河路拓宽",done:true,doneYear:1}];
    G.hidden.discipline=5;G.hidden.audit=5;G.expose.heat=0;
    G.sumDocs=[];G.invDocs=[];
    var d=HX.sumdoc.docFor({});
    G.sumDocs.push(d);
    G.queue=[{yearReport:true,reports:["这一年，手上的几件事都收了口。"],appr:76,
      decision:{action:"stay",rating:"称职"},deptDoc:null,dutyDoc:null,talkDoc:null,apDoc:null,invDoc:null,sumDoc:d}];
    render();
    return {ay:d.ay,title:d.title,org:d.org};
  })()`);
  await page.waitFor("document.querySelector('.modal')");
  await sleep(300);
  const yr = await page.eval(`(function(){
    var b=[].filter.call(document.querySelectorAll('.modal button'),function(x){return x.textContent.indexOf("工作总结")>=0;});
    return {has:!!b.length,html:b.length?b[0].textContent:"",sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 年报上出现「工作总结 · 区政府」入口，桌面无横向溢出",
    yr.has && yr.html.indexOf("区政府") >= 0 && yr.sw <= yr.iw + 1, yr);
  await page.shot("_dev/shots/sumdoc-year.png");

  await page.eval(`openSumDoc('__live')`);
  await page.waitFor("document.querySelector('.lvd-modal')");
  await sleep(350);
  const ui = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      red:(document.querySelector('.lvd-red')||{}).textContent||"",
      no:(document.querySelector('.lvd-no')||{}).textContent||"",
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      secs:["一、主要指标完成情况","二、主要工作及成效","三、存在的困难和问题","四、下一年度工作打算"].filter(function(x){return t.indexOf(x)>=0;}).length,
      rows:document.querySelectorAll('.lvd-modal .lvd-row').length,
      lis:document.querySelectorAll('.lvd-modal .lvd-li').length,
      tally:t.indexOf("120")>=0&&t.indexOf("办实率 64%")>=0,
      honor:t.indexOf("通报表彰")>=0,
      gap:t.indexOf("逾期 2 件次")>=0,
      next:t.indexOf("责任部门")>=0,
      scope:t.indexOf("全区主要指标")>=0,
      name:t.indexOf("林秋白")>=0,
      stamp:!!document.querySelector('.lvd-modal .lvd-stamp'),
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 工作总结整页：红头+文号+标题、六格信息栏、四段齐、八项指标行、台账与表彰入文、困难与打算在位、印章在位，桌面无溢出",
    ui.has && ui.paper && ui.red === "岭山区人民政府" && ui.no.indexOf("岭山府〔") === 0
      && ui.title === ui0.title && ui.cells === 6 && ui.secs === 4 && ui.rows === 8 && ui.lis >= 4
      && ui.tally && ui.honor && ui.gap && ui.next && ui.scope && ui.name && ui.stamp
      && ui.sw <= ui.iw + 1, ui);
  await page.shot("_dev/shots/sumdoc-desk.png");

  await page.eval(`(function(){var b=document.querySelector('.lvd-modal .card-b');if(b)b.scrollTop=b.scrollHeight;return true;})()`);
  await sleep(250);
  const foot = await page.eval(`(function(){
    var sg=document.querySelector('.lvd-modal .lvd-sign'),pp=document.querySelector('.lvd-modal .lvd-paper');
    var r1=sg?sg.getBoundingClientRect():null,r2=pp?pp.getBoundingClientRect():null;
    var inside=r1&&r2&&r1.left>=r2.left-2&&r1.right<=r2.right+2&&r1.bottom<=r2.bottom+2&&r1.top>=r2.top-2;
    var t=sg?sg.textContent:"";
    return {sign:!!sg,inside:!!inside,hasDate:/[0-9]{4}年[0-9]+月/.test(t),hasOrg:t.indexOf("岭山区人民政府")>=0};
  })()`);
  chk("UI 落款与印章在位且落在纸张范围内，落款写单位全称与日期",
    foot.sign && foot.inside && foot.hasDate && foot.hasOrg, foot);
  await page.shot("_dev/shots/sumdoc-bottom.png");

  await page.eval("closeSumDoc()");
  await sleep(200);
  const back = await page.eval(`(function(){
    return {doc:!!document.querySelector('.lvd-modal'),rep:!!document.querySelector('.modal')};
  })()`);
  chk("UI 关闭工作总结回到年报", back.doc === false && back.rep === true, back);

  // 档案翻看
  const nav = await page.eval(`(function(){
    G.year=3;
    var d2=HX.sumdoc.docFor({});
    G.year=2;
    G.sumDocs=[G.sumDocs[0],d2];
    openSumDoc(G.sumDocs[0].id);
    var n1=(document.querySelector('.lvd-no')||{}).textContent||"";
    sumDocStep(1);
    var n2=(document.querySelector('.lvd-no')||{}).textContent||"";
    sumDocStep(-1);
    var n3=(document.querySelector('.lvd-no')||{}).textContent||"";
    return {n1:n1,n2:n2,n3:n3,moved:n1!==n2,back:n1===n3};
  })()`);
  chk("UI 档案里两份工作总结能前后翻，翻回来还是那一年", nav.moved && nav.back, nav);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(450);
  const m390 = await page.eval(`(function(){
    var m=document.querySelector('.lvd-modal'),p=document.querySelector('.lvd-paper');
    var t=m?m.textContent:"";
    return {has:!!m,paper:!!p,
      title:(document.querySelector('.lvd-title')||{}).textContent||"",
      cells:document.querySelectorAll('.lvd-modal .lvd-cell').length,
      rows:document.querySelectorAll('.lvd-modal .lvd-row').length,
      secs:t.indexOf("一、主要指标完成情况")>=0&&t.indexOf("四、下一年度工作打算")>=0,
      org:t.indexOf("岭山区人民政府")>=0,
      sw:document.documentElement.scrollWidth,iw:window.innerWidth};
  })()`);
  chk("UI 390 窄屏：工作总结整页完整、信息栏与四段在位、八项指标行在位、无横向溢出",
    m390.has && m390.paper && m390.title.indexOf("年度工作总结") >= 0
      && m390.cells === 6 && m390.rows === 8 && m390.secs && m390.org && m390.sw <= m390.iw + 1, m390);
  await page.shot("_dev/shots/sumdoc-390.png");
  await page.send("Emulation.clearDeviceMetricsOverride");
  await sleep(200);
  await page.eval("closeSumDoc()");
  await sleep(200);

  // 近况栏
  const side = await page.eval(`(function(){
    G.queue=[];render();
    var s=trSideHtml();
    return {has:s.indexOf("工作总结")>=0,yr:s.indexOf("年度 区政府")>=0,bad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("UI 近况栏出现「工作总结 · 年度 区政府」回看链接且无脏字", side.has && side.yr && side.bad === false, side);

  // 真实沙箱：两年年报各带一份工作总结 → 确认落档一年一份、逐字一致、不撞号
  const run = await page.eval(`(function(){
    return simSandbox(function(){
      _simPersona=SIM_PERSONAS.balanced;
      startGame('county',515007,'P06');
      simDrainUi();
      var found=0,ids={};
      for(var i=0;i<2;i++){
        if(G.ended)break;
        G.month=12;G.year++;G.age++;livingTickYear();yearEnd();
        var qi=-1;
        for(var q=0;q<G.queue.length;q++)if(G.queue[q]&&G.queue[q].yearReport){qi=q;break;}
        if(qi<0){simDrainUi();continue;}
        var head=G.queue[qi],sm=head.sumDoc;
        if(!sm)return "年报没带上工作总结";
        if(sm.id!=="sm"+sm.ay)return "编号与年度对不上";
        if(!sm.org||!sm.title||sm.title.indexOf("年度工作总结")<0)return "机关或标题缺失";
        if(!sm.gaps.length||!sm.nextSteps.length||!sm.dataLines.length)return "成效/困难/打算为空";
        if(!sm.index||sm.index.length!==8)return "辖区指标不是八项";
        G.queue=G.queue.slice(qi);
        var live=JSON.stringify(sm);
        confirmYear();
        if(!Array.isArray(G.sumDocs))return "G.sumDocs 不是数组";
        var last=G.sumDocs[G.sumDocs.length-1];
        if(!last||last.id!==sm.id)return "确认后没落档这一年";
        if(JSON.stringify(last)!==live)return "落档内容与年报上的不一致";
        if(JSON.stringify(last).indexOf("function")>=0)return "落档里混进了函数";
        ids[sm.id]=1;found++;
        simDrainUi();
      }
      if(found<1)return "两年都没走到年报";
      if(G.sumDocs.length!==found)return "落档份数对不上:"+G.sumDocs.length+"/"+found;
      if(Object.keys(ids).length!==G.sumDocs.length)return "两份撞了号";
      return 1;
    });
  })()`);
  chk("ARCH 沙箱真实推演两年：年报带工作总结 → 确认落档一年一份、内容逐字一致、编号不撞且可序列化",
    run === 1, run);

  // 旧档兼容
  const old = await page.eval(`(function(){
    G.queue=[];
    delete G.sumDocs;
    backfillSave();
    var ok=Array.isArray(G.sumDocs)&&G.sumDocs.length===0;
    var opened=true;
    try{opened=HX.sumdoc.open();}catch(e){return "旧档回看抛错："+e;}
    var s="";
    try{s=String(trSideHtml());}catch(e){return "近况栏抛错："+e;}
    return {ok:ok,opened:opened,sideHas:s.indexOf("工作总结")>=0,sideBad:/undefined|NaN|\\[object/.test(s)};
  })()`);
  chk("ARCH 旧档兼容：缺 sumDocs 补空表；没有工作总结时回看返回 false、近况栏不画链接也不抛错",
    old.ok === true && old.opened === false && old.sideHas === false && old.sideBad === false, old);

  const errs = page.errors.filter(e => String(e).indexOf("favicon") < 0);
  chk("ERRORS 无运行时报错", errs.length === 0, errs.slice(0, 3));
  console.log(bad ? ("SUMMARYDOC FAILED " + bad) : "SUMMARYDOC ALL OK");
  return true;
}