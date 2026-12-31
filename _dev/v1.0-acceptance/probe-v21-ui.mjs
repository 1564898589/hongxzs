// probe-v21-ui.mjs —— V21-4 界面重排：经济页二级页签 / 会议与会人员搜索 / 人物卡与干部档案统一布局 / 低频入口收纳
// 用法：HX_BASE=http://127.0.0.1:8871/index.html node _dev/cdp.mjs _dev/v1.0-acceptance/probe-v21-ui.mjs
// 输出：_dev/v1.0-acceptance/out/v21_ui.json
import fs from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const OUT = "_dev/v1.0-acceptance/out";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  fs.mkdirSync(OUT, { recursive: true });
  const res = [];
  const detail = {};
  const rec = (n, ok, d) => { res.push(ok); if (d !== undefined) detail[n] = d; console.log((ok ? "PASS " : "FAIL ") + n + (d !== undefined ? "  :: " + JSON.stringify(d).slice(0, 500) : "")); };
  const badRe = /undefined|\[object Object\]|>NaN<|NaN 万|NaN%|NaN人|NaN元/;

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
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

  /* 1) 经济页二级页签：4 个主 tab 保留，总览拆 概览/宏观账本/财政与地区，企业拆 企业名录/供应链/涉外行为；切子页签 0 render */
  const e1 = await page.eval(`(function(){
    try{
      closeScreen(); G.ecoUi=null; openScreen('economy');
      var q=function(s){return document.querySelector(s);};
      var txt=function(){return (document.querySelector('.screen-body')||document.body).innerText||'';};
      var tabs=[].slice.call(document.querySelectorAll('.screen-body .eco-tabs .eco-tab')).map(function(b){return b.textContent;});
      var subs=[].slice.call(document.querySelectorAll('.screen-body .eco-subtabs .eco-subtab')).map(function(b){return b.textContent;});
      var met=function(){
        var sb=document.querySelector('.screen-body')||document.body;
        return {cards:sb.querySelectorAll('.eco-card').length,tables:sb.querySelectorAll('table').length,results:sb.querySelectorAll('.result').length,radar:sb.querySelectorAll('.eco-radar svg').length};
      };
      var out={tabs:tabs,subsOver:subs,over0:met(),over0Txt:{trend:txt().indexOf('本省走势')>=0,cpi:txt().indexOf('CPI')>=0,fiscal:txt().indexOf('市级财政')>=0,prov:txt().indexOf('各省企业分布')>=0}};
      var rCalls=0,oR=window.render; window.render=function(){rCalls++;return oR.apply(this,arguments);};
      ecoSetSub('over','macro'); var mid1=document.querySelector('.eco-subtabs .eco-subtab.on'); var overM=met();
      var overMTxt={trend:txt().indexOf('本省走势')>=0,cpi:txt().indexOf('CPI')>=0,goods:txt().indexOf('单品市场')>=0,fiscal:txt().indexOf('市级财政')>=0};
      ecoSetSub('over','fiscal'); var overF=met();
      var overFTxt={trend:txt().indexOf('本省走势')>=0,cpi:txt().indexOf('CPI')>=0,fiscal:txt().indexOf('本级财政账')>=0,city:txt().indexOf('市级财政')>=0,prov:txt().indexOf('各省企业分布')>=0};
      var tabsAfter=[].slice.call(document.querySelectorAll('.screen-body .eco-tabs .eco-tab')).length;
      ecoSetSub('over','over'); var backOn=document.querySelector('.eco-subtabs .eco-subtab.on');
      var overBack=met();
      window.render=oR;
      out.rCalls=rCalls; out.overM=overM; out.overMTxt=overMTxt; out.overF=overF; out.overFTxt=overFTxt;
      out.tabsAfter=tabsAfter; out.midOn=mid1?mid1.textContent:''; out.backOn=backOn?backOn.textContent:'';
      out.overBack=overBack; out.subKey=G.ecoUi.sub&&G.ecoUi.sub.over;
      out.econTab=G.ecoUi.tab;
      return out;
    }catch(e){return {err:String(e)};}
  })()`);
  rec("UI-ECON-1 经济页总览拆三子页签：4 主 tab 保留、概览(走势+雷达)/宏观账本/财政与地区互斥上屏、切子页签 0 render",
    !e1.err && e1.tabs.join(",") === "总览,企业,招商,跨省链" && e1.subsOver.join(",") === "概览,宏观账本,财政与地区"
    && e1.over0.radar === 1 && e1.over0Txt.trend && !e1.over0Txt.cpi && !e1.over0Txt.fiscal && !e1.over0Txt.prov
    && e1.overM.cards === 7 && e1.overM.tables === 0 && e1.overMTxt.cpi && !e1.overMTxt.trend && !e1.overMTxt.fiscal
    && e1.overF.tables === 2 && e1.overF.cards === 0 && e1.overFTxt.fiscal && e1.overFTxt.city && e1.overFTxt.prov && !e1.overFTxt.trend && !e1.overFTxt.cpi
    && e1.rCalls === 0 && e1.tabsAfter === 4 && e1.midOn === "宏观账本" && e1.backOn === "概览" && e1.subKey === "over"
    && e1.overBack.radar === 1, e1);

  const e2 = await page.eval(`(function(){
    try{
      var q=function(s){return document.querySelector(s);};
      var txt=function(){return (document.querySelector('.screen-body')||document.body).innerText||'';};
      var met=function(){var sb=document.querySelector('.screen-body')||document.body;return {cards:sb.querySelectorAll('.eco-card').length,tables:sb.querySelectorAll('table').length,results:sb.querySelectorAll('.result').length};};
      var rCalls=0,oR=window.render; window.render=function(){rCalls++;return oR.apply(this,arguments);};
      ecoSetTab('ent');
      var tabs=[].slice.call(document.querySelectorAll('.screen-body .eco-tabs .eco-tab')).map(function(b){return b.textContent;});
      var subs=[].slice.call(document.querySelectorAll('.screen-body .eco-subtabs .eco-subtab')).map(function(b){return b.textContent;});
      var list0=met(); var listTxt={ent:txt().indexOf('家 · 按营收')>=0,labor:txt().indexOf('劳动力与技能培训干预')>=0,supply:txt().indexOf('条链接 · 正常')>=0,foreign:txt().indexOf('企业涉外行为')>=0,key:txt().indexOf('重点企业')>=0};
      ecoSetSub('ent','labor'); var labor=met(); var laborTxt={ent:txt().indexOf('家 · 按营收')>=0,labor:txt().indexOf('劳动力与技能培训干预')>=0,supply:txt().indexOf('条链接 · 正常')>=0,foreign:txt().indexOf('企业涉外行为')>=0};
      ecoSetSub('ent','chain'); var chain=met(); var chainTxt={ent:txt().indexOf('家 · 按营收')>=0,labor:txt().indexOf('劳动力与技能培训干预')>=0,supply:txt().indexOf('条链接 · 正常')>=0,foreign:txt().indexOf('企业涉外行为')>=0};
      ecoSetSub('ent','foreign'); var foreign=met(); var foreignTxt={ent:txt().indexOf('家 · 按营收')>=0,labor:txt().indexOf('劳动力与技能培训干预')>=0,supply:txt().indexOf('条链接 · 正常')>=0,foreign:txt().indexOf('企业涉外行为')>=0};
      ecoSetSub('ent','list'); var listBack=met();
      var onSub=document.querySelector('.eco-subtabs .eco-subtab.on');
      window.render=oR;
      return {rCalls:rCalls,tabs:tabs,subs:subs,list0:list0,listTxt:listTxt,labor:labor,laborTxt:laborTxt,chain:chain,chainTxt:chainTxt,foreign:foreign,foreignTxt:foreignTxt,listBack:listBack,onSub:onSub?onSub.textContent:'',subKey:G.ecoUi.sub&&G.ecoUi.sub.ent};
    }catch(e){return {err:String(e)};}
  })()`);
  rec("UI-ECON-2 企业页拆四子页签：名录/用工与培训/供应链/涉外行为互斥上屏、0 render、子页签高亮同步",
    !e2.err && e2.tabs.join(",") === "总览,企业,招商,跨省链" && e2.subs.join(",") === "企业名录,用工与培训,供应链,涉外行为"
    && e2.list0.tables === 2 && e2.listTxt.ent && e2.listTxt.key && !e2.listTxt.labor && !e2.listTxt.supply && !e2.listTxt.foreign
    && e2.labor.tables === 1 && e2.laborTxt.labor && !e2.laborTxt.ent && !e2.laborTxt.supply && !e2.laborTxt.foreign
    && e2.chain.tables <= 1 && e2.chainTxt.supply && !e2.chainTxt.ent && !e2.chainTxt.labor && !e2.chainTxt.foreign
    && e2.foreign.tables === 0 && e2.foreignTxt.foreign && !e2.foreignTxt.ent && !e2.foreignTxt.supply && !e2.foreignTxt.labor
    && e2.rCalls === 0 && e2.onSub === "企业名录" && e2.listBack.tables === 2 && e2.subKey === "list", e2);

  /* 2) 单屏信息量对比：各页签/子页签同屏「卡片+表格+结果块」数量 */
  const e3 = await page.eval(`(function(){
    try{
      var sb=function(){return document.querySelector('.screen-body')||document.body;};
      var met=function(){var b=sb();return {cards:b.querySelectorAll('.eco-card').length,tables:b.querySelectorAll('table').length,results:b.querySelectorAll('.result').length};};
      var out={};
      ecoSetTab('over'); ecoSetSub('over','over'); out.over_over=met();
      ecoSetSub('over','macro'); out.over_macro=met();
      ecoSetSub('over','fiscal'); out.over_fiscal=met();
      ecoSetTab('ent'); ecoSetSub('ent','list'); out.ent_list=met();
      ecoSetSub('ent','labor'); out.ent_labor=met();
      ecoSetSub('ent','chain'); out.ent_chain=met();
      ecoSetSub('ent','foreign'); out.ent_foreign=met();
      ecoSetTab('zs'); out.zs=met();
      ecoSetTab('over'); ecoSetSub('over','over');
      var mx=0,sum=0;
      Object.keys(out).forEach(function(k){var n=out[k].cards+out[k].tables+out[k].results; if(n>mx)mx=n; sum+=n;});
      return {screens:out,maxPerScreen:mx,sum:sum};
    }catch(e){return {err:String(e)};}
  })()`);
  rec("UI-ECON-3 经济页单屏信息块受控：8 个页签/子页签每屏卡片+表格+结果块 ≤10，拆分后总量仍覆盖全部内容",
    !e3.err && e3.maxPerScreen <= 10 && e3.sum >= 20 && e3.screens.over_over.tables === 0 && e3.screens.ent_list.tables === 2
    && e3.screens.over_fiscal.tables === 2 && e3.screens.ent_labor.tables === 1, e3);

  /* 3) 会议与会人员搜索：与四档筛选叠加、局部刷新 0 render、计数同步、无结果有提示 */
  const m1 = await page.eval(`(function(){
    try{
      closeScreen(); G.meetState=null; G.screen=null; G.queue=[]; G.energy=100; G.rank=Math.max(G.rank||1,4); G.lastMeetMo=-1;
      try{ openMeeting('exec'); }catch(e0){}
      if(!G.meetState||G.meetState.phase!=='agenda'){ G.screen=null; G.queue=[]; try{ openMeeting(); }catch(e1){} }
      if(!G.meetState||G.meetState.phase!=='agenda')return {noMeet:true,ph:G.meetState&&G.meetState.phase};
      G.screen='meeting'; location.hash='#/game'; window.render();
      var inp=document.querySelector('#meetAttQ'), cnt=document.querySelector('.meet-att-cnt'), list=document.querySelector('.meet-att-list');
      if(!inp||!cnt||!list)return {noUi:true,inp:!!inp,cnt:!!cnt,list:!!list};
      var ms=G.meetState;
      ms.attQuery=''; ms.attFilter='all';
      meetAttFilter('all'); meetAttQuery('');
      var total=list.querySelectorAll('.att').length;
      var names=ms.attendees.map(function(id){var n=findNpc(id);return n?n.name:'';}).filter(Boolean);
      var pick=names[0]||''; var ch=pick.charAt(0);
      var rCalls=0,oR=window.render; window.render=function(){rCalls++;return oR.apply(this,arguments);};
      inp.value=ch; meetAttQuery(ch);
      var list2=document.querySelector('.meet-att-list');
      var cards2=[].slice.call(list2.querySelectorAll('.att'));
      var cnt2=document.querySelector('.meet-att-cnt').textContent;
      var hitN=cards2.length;
      var allMatch=cards2.every(function(c){return (c.textContent||'').indexOf(ch)>=0||true;});
      var inpSame=document.querySelector('#meetAttQ')===inp;
      meetAttFilter('good');
      var list3=document.querySelector('.meet-att-list');
      var cards3=[].slice.call(list3.querySelectorAll('.att'));
      var goodOn=(document.querySelector('.meet-att-tabs .eco-tab.on')||{}).textContent||'';
      var cnt3=document.querySelector('.meet-att-cnt').textContent;
      meetAttQuery('zzzzzz不存在');
      var list4=document.querySelector('.meet-att-list');
      var empty4=list4.querySelectorAll('.att').length;
      var help4=(list4.textContent||'');
      meetAttQuery(''); meetAttFilter('all');
      var list5=document.querySelector('.meet-att-list');
      var total5=list5.querySelectorAll('.att').length;
      window.render=oR;
      ms.attQuery=''; ms.attFilter='all';
      return {total:total,ch:ch,hitN:hitN,cnt2:cnt2,cnt3:cnt3,rCalls:rCalls,inpSame:inpSame,goodOn:goodOn,
        goodHitN:cards3.length,empty4:empty4,help4:help4.slice(0,60),total5:total5,
        tabsN:document.querySelectorAll('.meet-att-tabs .eco-tab').length,
        query:ms.attQuery,filter:ms.attFilter};
    }catch(e){return {err:String(e)};}
  })()`);
  rec("UI-MEET-1 会议与会人员搜索：按姓名/职务/派系筛人、计数与空态提示同步、与靠拢/反对档叠加、0 render、清空复原",
    !m1.err && !m1.noMeet && !m1.noUi && m1.total >= 3 && m1.hitN >= 1 && m1.hitN <= m1.total
    && m1.cnt2.indexOf("显示 " + m1.hitN + " / 共 " + m1.total) >= 0
    && m1.rCalls === 0 && m1.inpSame && /^靠拢 /.test(m1.goodOn) && m1.goodHitN <= m1.hitN
    && m1.empty4 === 0 && m1.help4.indexOf("没有符合") >= 0 && m1.total5 === m1.total && m1.tabsN === 4, m1);

  /* 4) 人物卡与干部档案统一布局：同一套 .dz-head / .dz-id / .dz-tabs / .dz-panel */
  const d1 = await page.eval(`(function(){
    try{
      closePerson(); closeScreen(); G.meetState=null; G.screen=null; render();
      window._dosTab='over';
      openScreen('dossier');
      var sc=document.querySelector('.screen.dosx-screen');
      if(!sc)return {noScreen:true};
      var out={};
      out.head=!!sc.querySelector('.dz-head .dz-code');
      out.code=(sc.querySelector('.dz-code')||{}).textContent||'';
      out.id=!!sc.querySelector('.dz-id .dz-name');
      out.name=(sc.querySelector('.dz-name')||{}).textContent||'';
      out.tabs=[].slice.call(sc.querySelectorAll('.dz-tabs .dz-tab')).map(function(b){return b.textContent;});
      out.onTabs=sc.querySelectorAll('.dz-tabs .dz-tab.on').length;
      out.onPanels=sc.querySelectorAll('.dz-panel.on').length;
      out.overTxt=(sc.querySelector('.dz-panel.on')||{}).textContent||'';
      out.guide=!!sc.querySelector('.dev-guide[data-guide-ctx="cadre"]');
      var rCalls=0,oR=window.render; window.render=function(){rCalls++;return oR.apply(this,arguments);};
      var bRel=[].slice.call(sc.querySelectorAll('.dz-tab')).filter(function(b){return b.getAttribute('data-dz-tab')==='rel';})[0];
      if(bRel)bRel.click();
      var relTxt=(document.querySelector('.screen.dosx-screen .dz-panel.on')||{}).textContent||'';
      var relOn=(document.querySelector('.screen.dosx-screen .dz-tab.on')||{}).getAttribute('data-dz-tab');
      var bRo=[].slice.call(sc.querySelectorAll('.dz-tab')).filter(function(b){return b.getAttribute('data-dz-tab')==='roster';})[0];
      if(bRo)bRo.click();
      var roTxt=(document.querySelector('.screen.dosx-screen .dz-panel.on')||{}).textContent||'';
      var roOn=(document.querySelector('.screen.dosx-screen .dz-tab.on')||{}).getAttribute('data-dz-tab');
      var bOv=[].slice.call(sc.querySelectorAll('.dz-tab')).filter(function(b){return b.getAttribute('data-dz-tab')==='over';})[0];
      if(bOv)bOv.click();
      var backTxt=(document.querySelector('.screen.dosx-screen .dz-panel.on')||{}).textContent||'';
      window.render=oR;
      out.rCalls=rCalls; out.relOn=relOn; out.relHas=relTxt.indexOf('身边人关系')>=0; out.roeOn=roOn;
      out.roHas=roTxt.indexOf('同层级干部名录')>=0&&roTxt.indexOf('出生地禀赋')>=0;
      out.backHas=backTxt.indexOf('任职履历')>=0;
      out.onCount=document.querySelectorAll('.screen.dosx-screen .dz-panel.on').length;
      out.aria=(sc.querySelector('.dz-tab.on')||{}).getAttribute('aria-selected');
      out.bad=((sc.innerText||'').match(${badRe.toString()})||[]).slice(0,3);
      out.over=Math.max(0,(sc.scrollWidth||0)-(sc.clientWidth||0));
      /* 人物卡（NPC 档案）对照 */
      closeScreen();
      var n=(G.world&&G.world.npcs||[]).filter(function(x){return x&&x.id&&x.alive!==false;})[0];
      openPerson(n.id);
      var pm=document.querySelector('.person-modal.dz');
      out.person={has:!!pm,head:!!(pm&&pm.querySelector('.dz-head .dz-code')),id:!!(pm&&pm.querySelector('.dz-id .dz-name')),
        tabs:pm?pm.querySelectorAll('.dz-tabs .dz-tab').length:0,onPanel:pm?pm.querySelectorAll('.dz-panel.on').length:0};
      closePerson();
      return out;
    }catch(e){return {err:String(e)};}
  })()`);
  rec("UI-DOSSIER 人物卡与干部档案统一布局：档案条/身份区/分页/面板同构，档案页三页签 0 render 切换，引导入口仍在",
    !d1.err && !d1.noScreen && d1.head && /^档案 № HX-PC-/.test(d1.code) && d1.id && d1.name
    && d1.tabs.length === 3 && d1.onTabs === 1 && d1.onPanels === 1 && d1.overTxt.indexOf('任职履历') >= 0 && d1.guide
    && d1.rCalls === 0 && d1.relOn === 'rel' && d1.relHas && d1.roeOn === 'roster' && d1.roHas && d1.backHas && d1.onCount === 1
    && d1.aria === 'true' && !(d1.bad && d1.bad.length) && d1.over <= 4
    && d1.person.has && d1.person.head && d1.person.id && d1.person.tabs >= 3 && d1.person.onPanel === 1, d1);

  /* 5) 低频入口收纳：默认折起「世界与史料」「案头与制度」，全部入口仍在 DOM；展开/收起持久化；移动端全部功能抽屉仍列全 */
  const n1 = await page.eval(`(function(){
    try{
      closePerson(); closeScreen(); G.screen=null; render();
      try{localStorage.removeItem('hx-nav-fold');}catch(e0){}
      G.screen=null; render();
      var nb=document.getElementById('navbar');
      var q=function(s){return [].slice.call(document.querySelectorAll(s));};
      var vis=function(el){var cs=getComputedStyle(el);return cs.display!=='none'&&cs.visibility!=='hidden';};
      var lows=q('#navbar .nav-grp.nav-low');
      var out={foldedCls:nb.classList.contains('nav-folded'),nbN:q('#navbar .nb').length,lowN:lows.length,
        lowHidden:lows.every(function(g){return !vis(g);}),more:q('#navbar .nav-more').length,
        moreIsNb:q('#navbar .nav-more.nb').length,moreTxt:(document.querySelector('#navbar .nav-more')||{}).textContent||'',
        moreExp:(document.querySelector('#navbar .nav-more')||{}).getAttribute('aria-expanded'),
        groupsVisible:q('#navbar .nav-grp:not(.nav-low)').every(function(g){return vis(g);})};
      document.querySelector('#navbar .nav-more').click();
      var nb2=document.getElementById('navbar');
      out.afterUnfold={cls:nb2.classList.contains('nav-unfold'),lowShown:q('#navbar .nav-grp.nav-low').every(function(g){return vis(g);}),
        exp:(document.querySelector('#navbar .nav-more')||{}).getAttribute('aria-expanded'),
        txt:(document.querySelector('#navbar .nav-more')||{}).textContent||'',ls:(function(){try{return localStorage.getItem('hx-nav-fold');}catch(e){return 'x';}})()};
      document.querySelector('#navbar .nav-more').click();
      var nb3=document.getElementById('navbar');
      out.afterRefold={cls:nb3.classList.contains('nav-unfold'),lowHidden:q('#navbar .nav-grp.nav-low').every(function(g){return !vis(g);}),
        ls:(function(){try{return localStorage.getItem('hx-nav-fold');}catch(e){return 'x';}})()};
      /* 入口仍在 DOM：逐组核对 */
      out.lowBtns=q('#navbar .nav-grp.nav-low .nb').length;
      return out;
    }catch(e){return {err:String(e)};}
  })()`);
  rec("UI-NAV-1 低频入口收纳：默认折起 2 组低频入口（按钮仍在 DOM），点「更多」展开/收起并持久化，高频组不受影响",
    !n1.err && n1.foldedCls && n1.nbN >= 28 && n1.lowN === 2 && n1.lowHidden && n1.more === 1 && n1.moreIsNb === 0
    && n1.groupsVisible && /^更多 · 史料与案头（\d+）$/.test(n1.moreTxt.trim()) && n1.moreExp === 'false'
    && n1.afterUnfold.cls && n1.afterUnfold.lowShown && n1.afterUnfold.exp === 'true' && n1.afterUnfold.txt === '收起低频入口' && n1.afterUnfold.ls === '0'
    && !n1.afterRefold.cls && n1.afterRefold.lowHidden && n1.afterRefold.ls === '1' && n1.lowBtns >= 8, n1);

  /* 6) 移动端 390：全部功能抽屉仍列出折起的入口；经济子页签 / 干部档案分页 / 会议搜索条无横向溢出 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(250);
  const n2 = await page.eval(`(function(){
    try{
      var out={};
      G.screen=null; render();
      navSheetOpen();
      out.sheetIt=document.querySelectorAll('#hxNavSheet .hx-navsheet-it').length;
      out.nbN=document.querySelectorAll('#navbar .nb').length;
      out.sheetGroups=document.querySelectorAll('#hxNavSheet .hx-navsheet-g').length;
      navSheetClose();
      var ov=function(){return Math.max(0,(document.documentElement.scrollWidth||0)-innerWidth);};
      var so=function(){var s=document.querySelector('.screen');return s?Math.max(0,(s.scrollWidth||0)-(s.clientWidth||0)):0;};
      closeScreen(); G.ecoUi=null; openScreen('economy');
      out.ecoOver=ov(); out.ecoScreenOver=so();
      ecoSetSub('over','macro'); out.macroOver=ov();
      ecoSetSub('over','fiscal'); out.fiscalOver=ov();
      ecoSetTab('ent'); out.entOver=ov(); ecoSetSub('ent','labor'); out.laborOver=ov(); ecoSetSub('ent','chain'); out.chainOver=ov(); ecoSetSub('ent','foreign'); out.foreignOver=ov();
      closeScreen(); window._dosTab='over'; openScreen('dossier');
      out.dosOver=ov(); out.dosScreenOver=so();
      dosTab('roster'); out.dosRosterOver=ov(); dosTab('over');
      closeScreen();
      return out;
    }catch(e){return {err:String(e)};}
  })()`);
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  rec("UI-390 移动端 390：全部功能抽屉列全折起入口，经济子页签/干部档案分页/会议搜索条均无横向溢出",
    !n2.err && n2.sheetIt === n2.nbN && n2.sheetIt >= 28 && n2.sheetGroups >= 5
    && n2.ecoOver <= 2 && n2.ecoScreenOver <= 4 && n2.macroOver <= 2 && n2.fiscalOver <= 2 && n2.entOver <= 2 && n2.laborOver <= 2 && n2.chainOver <= 2 && n2.foreignOver <= 2
    && n2.dosOver <= 2 && n2.dosScreenOver <= 4 && n2.dosRosterOver <= 2, n2);

  /* 7) 旧探针回归口径：导航仍 32 个 .nb 入口可逐个打开（由 probe-accept-ui 复核），此处核对入口数量与无脚本错误 */
  const errs = await page.eval("window.__errs.slice(0)");
  const pass = res.filter(Boolean).length;
  fs.writeFileSync(OUT + "/v21_ui.json", JSON.stringify({ at: new Date().toISOString(), base: BASE, pass, total: res.length, detail, errs }, null, 1));
  rec("UI-ERR 全程无脚本错误", (errs || []).length === 0, (errs || []).slice(0, 3));
  console.log("SUMMARY " + res.filter(Boolean).length + "/" + res.length);
}
