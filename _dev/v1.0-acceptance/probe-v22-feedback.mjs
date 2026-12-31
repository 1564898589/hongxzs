// probe-v22-feedback.mjs —— V22 试玩反馈修复验证：直辖市级别 / 明升暗降 / 任命仪式折叠与固定按钮 / 路线沿用 / 工程待办与托管 / 说话人职位
// 用法：HX_BASE=http://127.0.0.1:8871/index.html node _dev/cdp.mjs _dev/v1.0-acceptance/probe-v22-feedback.mjs
// 输出：_dev/v1.0-acceptance/out/v22_feedback.json
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT = "_dev/v1.0-acceptance/out";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  fs.mkdirSync(OUT, { recursive: true });
  const res = [];
  const detail = {};
  const rec = (n, ok, d) => { res.push(ok); if (d !== undefined) detail[n] = d; console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? "  :: " + JSON.stringify(d).slice(0, 420) : "")); };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 420, height: 860, deviceScaleFactor: 2, mobile: true });
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start') && typeof startGame==='function'");
  await page.eval(`(function(){
    window.__errs=[];
    window.onerror=function(m,s,l,c,e){window.__errs.push(String(m));};
    window.addEventListener('unhandledrejection',function(ev){window.__errs.push('rej:'+String(ev&&ev.reason));});
    window.confirm=function(){return true;};
    startGame('county',515101,'P06');
    G.queue.length=0; G.screen=null; render();
    return true;
  })()`);
  await sleep(300);

  /* A. 直辖市级别：市长正部级 / 副市长副部级 / 区长正厅级 / 副区长副厅级；普通省仍按原表 */
  const a = await page.eval(`(function(){
    try{
      var saved=G.place2;
      G.place2={town:WORLD.town,county:"和平区",city:"天岚市",prov:"天岚市"};
      var muni={isMuni:jurisIsMuni(),r6:gradeOf(6),r5:gradeOf(5),r4:gradeOf(4),r3:gradeOf(3)};
      G.place2={town:WORLD.town,county:WORLD.county,city:WORLD.city,prov:WORLD.province};
      var prov={isMuni:jurisIsMuni(),r6:gradeOf(6),r5:gradeOf(5),r4:gradeOf(4),r3:gradeOf(3)};
      G.place2=saved;
      return {muni:muni,prov:prov};
    }catch(e){return {err:String(e)};}
  })()`);
  rec("V22-A 直辖市高配：市长正部级/副市长副部级/区长正厅级/副区长副厅级，普通省口径不变",
    !a.err && a.muni.isMuni && a.muni.r6 === "正部级" && a.muni.r5 === "副部级" && a.muni.r4 === "正厅级" && a.muni.r3 === "副厅级"
    && !a.prov.isMuni && a.prov.r6 === "正厅级" && a.prov.r5 === "副厅级" && a.prov.r4 === "正处级" && a.prov.r3 === "副处级", a);

  /* B. 职级阶梯级别不倒挂：省长(正部级)→常务副部长(正部级) 为平级调动，仪式写明「平级调动」不写提拔；全程无级别下调 */
  const b = await page.eval(`(function(){
    try{
      var ladder=[],drops=[];
      for(var r=0;r<14;r++){ ladder.push([ROLES[r].title,ROLES[r].grade]); if(gradeLevelRaw(r+1)<gradeLevelRaw(r))drops.push(ROLES[r].title+"→"+ROLES[r+1].title); }
      G.queue.length=0; G.screen=null; G.autoPick=false;
      G.rank=8; G.tenure=3; G.ministry=null; G.dept=null; G.track="party"; G.trackHistory=["fiscal","party"]; G.trackPick={7:"party"};
      var lv={old:gradeLevelRaw(8),next:gradeLevelRaw(9),oldG:gradeOf(8),nextG:gradeOf(9)};
      var log0=(G.log||[]).length;
      promote({trackPicked:"drc"});
      var lg=(G.log||[]).slice(0,Math.max(0,(G.log||[]).length-log0)).map(function(x){return (x.text||x.t||JSON.stringify(x));}).join("|");
      var cq=(G.queue||[]).filter(function(q){return q&&q.ceremony;})[0];
      var h=cq&&cq.ceremony;
      var html=h?ceremonyHtml(cq):"";
      var out={lv:lv,drops:drops,rank:G.rank,title:titleOf(G.rank),grade:gradeOf(G.rank),down:!!(h&&h.gradeDown),flat:!!(h&&h.gradeFlat),note:h&&h.gradeNote,
        hasTiaoren:lg.indexOf("调任")>=0, hasFlatLog:lg.indexOf("平级调动")>=0, hasTisheng:lg.indexOf("晋升：")>=0,
        hasFlatTxt:html.indexOf("这次是平级调动")>=0, hasDownTxt:html.indexOf("下调")>=0, hasGradeRow:html.indexOf("级别变化")>=0, hasFocusRow:html.indexOf("考核主责")>=0};
      return out;
    }catch(e){return {err:String(e)};}
  })()`);
  rec("V22-B 职级阶梯级别不倒挂：省长→常务副部长(正部级)按平级调动写日志与仪式（不写提拔、不写下调、列出级别变化与考核主责）",
    !b.err && b.drops.length === 0 && b.lv.old === 8 && b.lv.next === 8 && b.rank === 9 && b.title === "常务副部长" && b.grade === "正部级"
    && b.down === false && b.flat === true && b.hasTiaoren && b.hasFlatLog && b.hasTisheng === false
    && b.hasFlatTxt && b.hasDownTxt === false && b.hasGradeRow && b.hasFocusRow && /平级/.test(String(b.note || "")), b);

  /* C. 任命仪式：阶段三~五折叠、按钮栏固定在底部(bottom:0)、跳过动画仍保留印章静置 */
  const c = await page.eval(`(function(){
    try{
      while(G.queue.length&&!(G.queue[0]&&G.queue[0].ceremony))G.queue.shift();
      var head=G.queue[0];
      var html=head?ceremonyHtml(head):"";
      var css=(document.querySelector('style')?document.querySelector('style').textContent:"")+"";
      var st=[].map.call(document.querySelectorAll('style'),function(x){return x.textContent;}).join("\\n");
      var before=html;
      ceremonySkip();
      var head2=G.queue[0];
      var html2=head2?ceremonyHtml(head2):"";
      var out={hasFold:html.indexOf("cer-fold")>=0,hasSummary:html.indexOf("阶段三~五")>=0,
        hasBtns:html.indexOf("cer-btns")>=0, sticky0:/\.cer-btns\\{[^}]*bottom:0/.test(st),
        fastSkip:!!(head2&&head2.ceremony&&head2.ceremony.fast),
        stampStill:html2.indexOf("cer-stamp")>=0, stampNoDelay:!/cer-stamp"[^>]*animation-delay/.test(html2),
        keepContent:html2.indexOf("阶段三 · 权力变化")>=0&&html2.indexOf("阶段五 · 任职落地")>=0};
      return out;
    }catch(e){return {err:String(e)};}
  })()`);
  rec("V22-C 任命仪式折叠阶段三~五、按钮栏 bottom:0 固定可见、跳过动画后内容仍在且印章静置",
    !c.err && c.hasFold && c.hasSummary && c.hasBtns && c.sticky0 && c.fastSkip && c.stampStill && c.stampNoDelay && c.keepContent, c);

  /* D. 路线沿用：选线屏给出「沿用现在的路线」入口，applyTrackPick 可沿现路线不新增走过的线 */
  const d = await page.eval(`(function(){
    try{
      G.queue.length=0; G.screen=null; G.rank=6; G.tenure=3;
      var c0=trackCandidates(7).filter(function(x){return x.ok;})[0];
      if(!c0)return {err:"no ok candidate at 7"};
      G.track=c0.k; G.trackHistory=[c0.k]; G.trackPick={5:c0.k};
      G.pickState={decision:{action:"promote"},target:7};
      G.queue=[{pickTrack:true}];
      var html=pickTrackHtml(G.queue[0]);
      var cur=curTrackKey();
      var cand=trackCandidates(7).filter(function(x){return x.k===cur;})[0];
      var auto=autoPickTrack(7);
      var out={cur:cur,candOk:!!(cand&&cand.ok),hasKeep:html.indexOf("沿用现在的路线")>=0,hasBtn:html.indexOf("沿用这条线")>=0,auto:auto};
      if(cand&&cand.ok){
        applyTrackPick(cur,null);
        out.afterTrack=G.track; out.histN=(G.trackHistory||[]).length; out.pick7=(G.trackPick||{})[7]; out.rank=G.rank;
      }
      return out;
    }catch(e){return {err:String(e)};}
  })()`);
  rec("V22-D 选线屏提供「沿用现在的路线」，沿用后路线与走过的线不新增、托管优先不换线",
    !d.err && d.candOk && d.hasKeep && d.hasBtn && d.auto === d.cur && d.afterTrack === d.cur && d.histN === 1 && d.pick7 === d.cur && d.rank === 7, d);

  /* E. 工程：超期待办升级为 must/prio2；托管自动办结关口并留痕；跨月默认落地也留痕 */
  const e = await page.eval(`(function(){
    try{
      G.queue.length=0; G.screen=null; setPace("full");
      G.projects=G.projects||[];
      var p={id:"pv22",name:"测试超期工程",done:false,overrun:2,risk:10,cost:1000,spent:0,funded:0,progress:30,dueMonths:12,startYear:G.year,startMonth:G.month,elapsed:14};
      G.projects.push(p);
      var td=decisionTodoList().filter(function(x){return x.id==="proj-ov-pv22";})[0];
      var g0=PROJ_GATES[0];
      p.gatePending=g0.id;
      var pend0=decProjPendingGates().length;
      var log0=(G.log||[]).length;
      var drv=paceProjDrive();
      var pend1=decProjPendingGates().length;
      var lg=(G.log||[]).slice(0,Math.max(0,(G.log||[]).length-log0)).map(function(x){return (x.text||x.t||JSON.stringify(x));}).join("|");
      p.gatePending=g0.id;
      var log1=(G.log||[]).length;
      projGateFlush();
      var lg2=(G.log||[]).slice(0,Math.max(0,(G.log||[]).length-log1)).map(function(x){return (x.text||x.t||JSON.stringify(x));}).join("|");
      G.projects=G.projects.filter(function(x){return x.id!=="pv22";});
      return {todo:td&&{must:!!td.must,prio:td.prio,title:td.title},pend0:pend0,drv:drv,pend1:pend1,
        autoLog:lg.indexOf("智能托管：工程关口")>=0, flushLog:lg2.indexOf("按默认口径落地")>=0};
    }catch(e){return {err:String(e)};}
  })()`);
  rec("V22-E 工程超期进 must 待办；托管推进自动办结关口并留痕；跨月默认落地写日志",
    !e.err && e.todo && e.todo.must === true && e.todo.prio === 2 && e.pend0 >= 1 && e.drv === true && e.pend1 === 0 && e.autoLog && e.flushLog, e);

  /* F. 事件说话人：卡片标出姓名/职务/关系 */
  const f = await page.eval(`(function(){
    try{
      var n=(G.npc&&(G.npc.boss||G.npc.disc||(G.npc.peers||[])[0]))||null;
      if(!n)return {skip:"no npc"};
      var bar=eventSpeakerBar({npc:n},null);
      var bar2=eventSpeakerBar({npc:{wid:n.wid||n.id,name:n.name}},null);
      var ev={id:"pv22ev",title:"测试",text:"正文",choices:[{t:"好"}],npc:n.wid||n.id};
      var html=eventHtml({event:ev});
      return {name:n.name,title:(typeof npcTitleOf==="function")?npcTitleOf(n):"",bar:bar,bar2:bar2,
        hasWho:bar.indexOf("说话人")>=0&&bar.indexOf(n.name)>=0,hasTitle:bar.indexOf(npcTitleOf(n))>=0||!npcTitleOf(n),
        evHas:html.indexOf("说话人")>=0&&html.indexOf(n.name)>=0};
    }catch(e){return {err:String(e)};}
  })()`);
  rec("V22-F 事件卡片标出说话人姓名与当前职位（npc 字符串/对象两种写法）",
    !f.err && f.hasWho && f.hasTitle && f.evHas, f);

  /* G. 运行时错误 */
  const errs = await page.eval("window.__errs||[]");
  rec("V22-G 全程无 JS 运行时错误", Array.isArray(errs) && errs.length === 0, errs.slice(0, 3));

  const passed = res.filter(Boolean).length;
  console.log("SUMMARY " + passed + "/" + res.length);
  fs.writeFileSync(OUT + "/v22_feedback.json", JSON.stringify({ passed, total: res.length, detail }, null, 2));
}
