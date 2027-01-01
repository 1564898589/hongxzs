// 内置修改器（HX.console）· 玩家真实任免与调任验收：DOM 操作 + API + 权力联动 + 撤销重做 + 存读档
import { writeFileSync, mkdirSync } from "node:fs";

export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const OUT = "_dev/v1.0-acceptance/out";
  mkdirSync(OUT, { recursive: true });
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&typeof render==='function'&&window.HX&&HX.console&&HX.ud", 25000);

  const detail = [], res = [];
  const rec = (name, ok, ev) => {
    res.push(!!ok); detail.push({ name, ok: !!ok, ev });
    if (!ok) console.log("FAIL " + name + " " + JSON.stringify(ev).slice(0, 300));
  };

  await page.eval(`(function(){
    window.confirm=function(){return true;};
    try{ localStorage.clear(); }catch(e){}
    startGame('county', 515007, 'P06');
    G.queue=[]; G.screen=null;
    render();
    return true;
  })()`);

  // P1 引擎就位，信息与游戏口径一致
  const p1 = await page.eval(`(function(){
    var L=HX.life, ok=!!(L&&L.playerPostApply&&L.playerPostInfo&&L.playerPostPlaces);
    var info=L.playerPostInfo();
    var match = info.rank===G.rank && info.title===titleOf(G.rank) && info.place===placeOf(G.rank) && info.tier===postTier() && info.track===curTrackKey();
    var pl=L.playerPostPlaces();
    return {ok:ok, match:match, info:info, provN:pl.prov.length, cityN:pl.city.length, countyN:pl.county.length, townN:pl.town.length};
  })()`);
  rec("P1 任免引擎就位，当前任职信息与 titleOf/placeOf/postTier/curTrackKey 同口径，地区选项来自真实榜单", p1.ok && p1.match && p1.provN >= 30 && p1.cityN >= 5 && p1.countyN >= 5 && p1.townN >= 5, p1);

  // P2 修改器 UI：玩家仕途面板（DOM）控件齐全
  const p2 = await page.eval(`(function(){
    HX.console.open();
    HX.console.act('cat','person'); HX.console.act('sel','pc');
    var root=document.querySelector('.scr-sbx');
    if(!root) return {noRoot:true};
    var q=function(s){return root.querySelector(s);};
    var prank=q('[data-sbx-in="prank"]'), ptitle=q('[data-sbx-in="ptitlePc"]'), ptrack=q('[data-sbx-in="ptrack"]'), ppick=q('[data-sbx-in="ppick"]'), punit=q('[data-sbx-in="punit"]'), btn=q('[data-sbx="post"][data-a="pc"]');
    var txt=root.textContent||'';
    return {
      hasRank:!!prank, rankOpts:prank?prank.options.length:0,
      hasTitle:!!ptitle, titleOpts:ptitle?ptitle.options.length:0,
      hasTrack:!!ptrack, hasPick:!!ppick, hasUnit:!!punit, hasBtn:!!btn,
      hasCurrent:txt.indexOf('当前任职')>=0, hasNote:txt.indexOf('执行任免 / 调任')>=0,
      btnText:btn?btn.textContent:''
    };
  })()`);
  rec("P2 玩家仕途面板控件齐全：职级（15 档真实职务名）、职务称谓、主责路线、副职分管、单位名、执行按钮与当前任职摘要",
    p2.hasRank && p2.rankOpts === 15 && p2.hasTitle && p2.titleOpts >= 5 && p2.hasTrack && p2.hasPick && p2.hasUnit && p2.hasBtn && p2.hasCurrent && p2.hasNote, p2);

  // P3 DOM 实操：选 6 级（市长）→ 面板切到地市选项 → 选清川市 → 两次点击执行 → 真实生效
  const p3 = await page.eval(`(function(){
    var root=document.querySelector('.scr-sbx');
    var sel=root.querySelector('[data-sbx-in="prank"]');
    sel.value='6';
    sel.dispatchEvent(new Event('input',{bubbles:true}));
    sel.dispatchEvent(new Event('change',{bubbles:true}));
    root=document.querySelector('.scr-sbx');
    var citySel=root.querySelector('[data-sbx-in="pcity"]');
    if(!citySel) return {noCitySel:true, html:(root.textContent||'').slice(0,200)};
    var cityOpts=Array.prototype.map.call(citySel.options,function(o){return o.value;});
    citySel.value='清川市';
    citySel.dispatchEvent(new Event('input',{bubbles:true}));
    citySel.dispatchEvent(new Event('change',{bubbles:true}));
    var btn=document.querySelector('.scr-sbx [data-sbx="post"][data-a="pc"]');
    btn.click(); // 第一次：弹二次确认
    var msg1=(HX.console._ui()&&HX.console._ui().msg)||'';
    var conf=HX.console._ui().confirm;
    var rankAfterClick1=G.rank;
    btn=document.querySelector('.scr-sbx [data-sbx="post"][data-a="pc"]');
    btn.click(); // 第二次：确认执行
    var P=HX.ud.power.powerOf('pc');
    var msg2=(HX.console._ui()&&HX.console._ui().msg)||'';
    var info=HX.life.playerPostInfo();
    return {
      cityOpts:cityOpts, hadConfirm:!!conf, rankAfterClick1:rankAfterClick1,
      rank:G.rank, title:titleOf(G.rank), place:placeOf(G.rank), tier:postTier(),
      place2:G.place2, selfCity:(G.juris.city.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;}),
      pTitle:P&&P.title, pHead:P&&P.isHead, pJur:P&&P.jur, pDecide:P&&P.formal&&P.formal.decide,
      info:info, msg1:msg1, msg2:msg2,
      bossOk:!!(G.npc&&G.npc.boss&&G.npc.boss.name), hist:G.history.length, used:G.sbxUsed
    };
  })()`);
  rec("P3 DOM 实操调任：改职级后按新层级出现地市榜单选项，二次确认生效，市长·清川市人民政府·榜单主官行/权力校验/身边人/履历同步",
    p3.hadConfirm === true && p3.rankAfterClick1 === 0 && p3.rank === 6 && p3.title === '市长' && p3.place === '清川市人民政府'
    && p3.place2 && p3.place2.city === '清川市' && p3.selfCity && p3.selfCity.length === 1 && p3.selfCity[0] === '清川市'
    && p3.pTitle === '市长' && p3.pHead === true && p3.pJur === '清川市' && p3.pDecide >= 50 && p3.bossOk && p3.hist === 2 && p3.used === true
    && /市长/.test(p3.msg2) && p3.msg2.indexOf('undefined') < 0 && p3.msg1.indexOf('undefined') < 0, p3);

  // P4 中央部委：选部委真实落账、权力口径按部委/条线变；换部委权限随之变
  const p4 = await page.eval(`(function(){
    var C=HX.console;
    function go(k,a,b,c){ var r=C.act(k,a,b,c); if(r&&r.silent) r=C.act(k,a,b,c); return r; }
    function snap(){ var P=HX.ud.power.powerOf('pc'); return {dept:String(G.dept||''),ministry:String((G.ministry&&G.ministry.n)||''),track:String(curTrackKey()||''),place:String(placeOf(G.rank)||''),pTrack:String((P&&P.track)||''),pDept:String((P&&P.deptKey)||''),pFiscal:Number(P&&P.formal&&P.formal.fiscal)}; }
    var r1=go('post','pc',JSON.stringify({rank:10, dept:'mof'}));
    var mof=snap();
    var r2=go('post','pc',JSON.stringify({rank:10, dept:'edu'}));
    var edu=snap();
    return {r1ok:!!(r1&&r1.ok), r2ok:!!(r2&&r2.ok), mof:mof, edu:edu};
  })()`);
  rec("P4 中央部委任免：选财政部→部长·政务院·财政部·fiscal 条线；换教育部后部委/单位/权力口径全部跟着变",
    p4.r1ok && p4.r2ok && p4.mof.dept === 'mof' && p4.mof.ministry === '财政部' && p4.mof.track === 'fiscal' && p4.mof.pDept === 'mof' && p4.mof.pTrack === 'fiscal' && p4.mof.pFiscal >= 70
    && p4.edu.dept === 'edu' && p4.edu.ministry === '教育部' && p4.edu.place === '政务院·教育部' && p4.edu.pDept === 'edu' && p4.edu.pFiscal < p4.mof.pFiscal, p4);

  // P5 属地调任：区县榜单切换 + 地方态势按新辖区重算
  const p5 = await page.eval(`(function(){
    var C=HX.console;
    function go(k,a,b,c){ var r=C.act(k,a,b,c); if(r&&r.silent) r=C.act(k,a,b,c); return r; }
    var localBefore=JSON.stringify(G.local);
    var r=go('post','pc',JSON.stringify({rank:4, county:'瑞泉县'}));
    var P=HX.ud.power.powerOf('pc');
    var row=(G.juris.county.list||[]).filter(function(x){return x.self;})[0]||null;
    var r2=go('post','pc',JSON.stringify({rank:4, county:'岭山区'}));
    var t2=String(titleOf(G.rank)), pl2=String(placeOf(G.rank));
    var r3=go('post','pc',JSON.stringify({rank:4, county:'瑞泉县'}));
    return {r2ok:!!(r2&&r2.ok),r3ok:!!(r3&&r3.ok),t2:t2,pl2:pl2,ok:!!(r&&r.ok),msg:String(r&&r.msg),rank:G.rank,title:String(titleOf(G.rank)),place:String(placeOf(G.rank)),tier:String(postTier()),
      place2:JSON.parse(JSON.stringify(G.place2||{})), selfCounty:(G.juris.county.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;}),
      localChanged:localBefore!==JSON.stringify(G.local),
      localMatch: row ? RANK_DIM.every(function(d){return Math.abs(G.local[d.k]-Math.round(row.dims[d.k]))<=0;}) : false,
      dept:G.dept===null||G.dept===undefined, ministry:G.ministry===null||G.ministry===undefined, pDept:(P&&P.deptKey)||null, pTrack:P&&P.track, pTitle:P&&P.title, pHead:P&&P.isHead, pDeputy:P&&P.isDeputy, pTier:(P&&P.tier)};
  })()`);
  rec("P5 属地调任（区县）：县长/区长岗位在区县榜内切换主官行，单位/权力口径/地方态势随新辖区重算，部委残留被清",
    p5.ok && p5.rank === 4 && p5.place === '瑞泉县人民政府' && p5.tier === 'county' && p5.place2 && p5.place2.county === '瑞泉县'
    && p5.selfCounty && p5.selfCounty.length === 1 && p5.selfCounty[0] === '瑞泉县'
    && p5.localChanged && p5.localMatch && p5.dept && p5.ministry && p5.pDept === null && p5.pTitle === '县长' && p5.pHead === true && p5.pDeputy === false && p5.pTier === 'county'
    && p5.r2ok && p5.t2 === '区长' && p5.pl2 === '岭山区人民政府' && p5.r3ok, p5);

  // P6 自定义职务称谓：真实影响称谓与权力口径（一把手/副职），清除后回到默认
  const p6 = await page.eval(`(function(){
    var C=HX.console;
    function go(k,a,b,c){ var r=C.act(k,a,b,c); if(r&&r.silent) r=C.act(k,a,b,c); return r; }
    var r1=go('post','pc',JSON.stringify({rank:4, title:'县委书记'}));
    var P1=HX.ud.power.powerOf('pc');
    var s1={t:String(titleOf(G.rank)),ov:String((G.postName&&G.postName.title)||''),pTitle:String((P1&&P1.title)||''),pHead:P1&&P1.isHead,pDep:P1&&P1.isDeputy};
    var r2=go('post','pc',JSON.stringify({rank:4, title:''}));
    var P2=HX.ud.power.powerOf('pc');
    var s2={t:String(titleOf(G.rank)),ov:!!G.postName,pTitle:String((P2&&P2.title)||'')};
    var r3=go('post','pc',JSON.stringify({rank:3, title:'副县长'}));
    var P3=HX.ud.power.powerOf('pc');
    var s3={t:String(titleOf(G.rank)),pHead:P3&&P3.isHead,pDep:P3&&P3.isDeputy};
    return {r1ok:!!(r1&&r1.ok),s1:s1,r2ok:!!(r2&&r2.ok),s2:s2,r3ok:!!(r3&&r3.ok),s3:s3};
  })()`);
  rec("P6 自定义职务称谓：设为县委书记后称谓与权力口径（一把手）真实生效；清除后回默认；副县长仍按副职算",
    p6.r1ok && p6.s1.t === '县委书记' && p6.s1.ov === '县委书记' && p6.s1.pTitle === '县委书记' && p6.s1.pHead === true && p6.s1.pDep === false
    && p6.r2ok && p6.s2.t === '县长' && p6.s2.ov === true && p6.s2.pTitle === '县长'
    && p6.r3ok && p6.s3.t === '副县长' && p6.s3.pHead === false && p6.s3.pDep === true, p6);

  // P7 单位名覆盖 + 副职分管方向 + 主责路线
  const p7 = await page.eval(`(function(){
    var C=HX.console;
    function go(k,a,b,c){ var r=C.act(k,a,b,c); if(r&&r.silent) r=C.act(k,a,b,c); return r; }
    var r1=go('post','pc',JSON.stringify({rank:4, unit:'中共瑞泉县委'}));
    var s1={pl:String(placeOf(G.rank)),ov:String((G.rolePlaceOverride&&G.rolePlaceOverride[4])||'')};
    var r2=go('post','pc',JSON.stringify({rank:4, unit:''}));
    var s2={pl:String(placeOf(G.rank)),ov:!!(G.rolePlaceOverride&&G.rolePlaceOverride[4])};
    var r3=go('post','pc',JSON.stringify({rank:5, pick:'law'}));
    var P3=HX.ud.power.powerOf('pc');
    var s3={pick:String((G.trackPick&&G.trackPick[5])||''),track:String(curTrackKey()||''),pTrack:String((P3&&P3.track)||'')};
    var r4=go('post','pc',JSON.stringify({rank:5, pick:'', track:'fiscal'}));
    var P4=HX.ud.power.powerOf('pc');
    var s4={pick:String((G.trackPick&&G.trackPick[5])||''),track:String(curTrackKey()||''),pTrack:String((P4&&P4.track)||'')};
    return {r1ok:!!(r1&&r1.ok),s1:s1,r2ok:!!(r2&&r2.ok),s2:s2,r3ok:!!(r3&&r3.ok),s3:s3,r4ok:!!(r4&&r4.ok),s4:s4};
  })()`);
  rec("P7 单位名覆盖与条线：自定义单位真实进 placeOf，清空回模板；副职分管方向写 trackPick 并进权力口径；主责路线可单独指定",
    p7.r1ok && p7.s1.pl === '中共瑞泉县委' && p7.s1.ov === '中共瑞泉县委' && p7.r2ok && p7.s2.pl === '瑞泉县人民政府' && p7.s2.ov === false
    && p7.r3ok && p7.s3.pick === 'law' && p7.s3.track === 'law' && p7.s3.pTrack === 'law'
    && p7.r4ok && p7.s4.pick === '' && p7.s4.track === 'fiscal' && p7.s4.pTrack === 'fiscal', p7);

  // P8 省级跨省调任
  const p8 = await page.eval(`(function(){
    var C=HX.console;
    function go(k,a,b,c){ var r=C.act(k,a,b,c); if(r&&r.silent) r=C.act(k,a,b,c); return r; }
    var r=go('post','pc',JSON.stringify({rank:8, prov:'天岚市'}));
    return {ok:r&&r.ok, msg:r&&r.msg, rank:G.rank, title:titleOf(G.rank), place:placeOf(G.rank), place2:G.place2,
      selfProv:(G.juris.prov.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;})};
  })()`);
  rec("P8 省级跨省调任：省长赴天岚市，省榜主官行切换、单位与辖区链级联",
    p8.ok && p8.rank === 8 && p8.title === '省长' && p8.place === '天岚市人民政府' && p8.place2 && p8.place2.prov === '天岚市'
    && p8.selfProv && p8.selfProv.length === 1 && p8.selfProv[0] === '天岚市', p8);

  // P9 非法/无变化请求不改变任何状态
  const p9 = await page.eval(`(function(){
    var C=HX.console;
    function go(k,a,b,c){ var r=C.act(k,a,b,c); if(r&&r.silent) r=C.act(k,a,b,c); return r; }
    var snap=JSON.stringify({r:G.rank,p:placeOf(G.rank),p2:G.place2,sp:(G.juris.prov.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;}),h:(G.history||[]).length,t:G.tenure});
    var r1=go('post','pc',JSON.stringify({rank:4, county:'不存在县'}));
    var snap1=JSON.stringify({r:G.rank,p:placeOf(G.rank),p2:G.place2,sp:(G.juris.prov.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;}),h:(G.history||[]).length,t:G.tenure});
    var r2=go('post','pc',JSON.stringify({rank:G.rank}));
    var snap2=JSON.stringify({r:G.rank,p:placeOf(G.rank),p2:G.place2,sp:(G.juris.prov.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;}),h:(G.history||[]).length,t:G.tenure});
    var r3=go('post','pc',JSON.stringify({rank:8, prov:'天岚市'}));
    var snap3=JSON.stringify({r:G.rank,p:placeOf(G.rank),p2:G.place2,sp:(G.juris.prov.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;}),h:(G.history||[]).length,t:G.tenure});
    var r4=go('post','pc',JSON.stringify({rank:4, dept:'nope'}));
    var snap4=JSON.stringify({r:G.rank,p:placeOf(G.rank),p2:G.place2,sp:(G.juris.prov.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;}),h:(G.history||[]).length,t:G.tenure});
    return {r1ok:r1&&r1.ok, m1:r1&&r1.msg, same1:snap===snap1, r2ok:r2&&r2.ok, m2:r2&&r2.msg, same2:snap===snap2, r3ok:r3&&r3.ok, same3:snap===snap3, r4ok:r4&&r4.ok, same4:snap===snap4};
  })()`);
  rec("P9 非法与无变化请求被拒且不改任何状态（不在榜单的区县/重复同职/同省同职/不存在的部委）",
    p9.r1ok === false && p9.same1 && p9.r2ok === false && p9.same2 && p9.r3ok === false && p9.same3 && p9.r4ok === false && p9.same4
    && /榜单/.test(p9.m1 || '') && /现在就是这个/.test(p9.m2 || ''), p9);

  // P10 撤销/重做：整段还原（含榜单主官行、单位、部委、称谓）并可重做
  const p10 = await page.eval(`(function(){
    var C=HX.console;
    function go(k,a,b,c){ var r=C.act(k,a,b,c); if(r&&r.silent) r=C.act(k,a,b,c); return r; }
    var before={r:G.rank,t:titleOf(G.rank),p:placeOf(G.rank),p2:JSON.stringify(G.place2),sp:(G.juris.prov.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;}).join(','),h:G.history.length};
    var r=go('post','pc',JSON.stringify({rank:4, county:'海平县', title:'县委书记', unit:'中共海平县委'}));
    var mid={r:G.rank,t:titleOf(G.rank),p:placeOf(G.rank),sp:(G.juris.county.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;}).join(','),ov:G.postName&&G.postName.title,unit:G.rolePlaceOverride&&G.rolePlaceOverride[4],h:G.history.length};
    var u=go('undo');
    var after={r:G.rank,t:titleOf(G.rank),p:placeOf(G.rank),p2:JSON.stringify(G.place2),sp:(G.juris.prov.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;}).join(','),h:G.history.length,ov:!!G.postName,unit:G.rolePlaceOverride&&G.rolePlaceOverride[4]};
    var rd=go('redo');
    var redone={r:G.rank,t:titleOf(G.rank),p:placeOf(G.rank),sp:(G.juris.county.list||[]).filter(function(x){return x.self;}).map(function(x){return x.name;}).join(','),h:G.history.length};
    return {rok:r&&r.ok, mid:mid, uok:u&&u.ok, after:after, before:before, rdok:rd&&rd.ok, redone:redone};
  })()`);
  rec("P10 撤销/重做：调任（区县+称谓+单位）撤销后职级/称谓/单位/辖区链/榜单主官行/履历全部还原，重做再次生效",
    p10.rok && p10.mid.r === 4 && p10.mid.t === '县委书记' && p10.mid.p === '中共海平县委' && p10.mid.sp === '海平县' && p10.mid.ov === '县委书记' && p10.mid.unit === '中共海平县委' && p10.mid.h === p10.before.h + 1
    && p10.uok && p10.after.r === p10.before.r && p10.after.t === p10.before.t && p10.after.p === p10.before.p && p10.after.p2 === p10.before.p2 && p10.after.sp === p10.before.sp && p10.after.h === p10.before.h && p10.after.ov === false && !p10.after.unit
    && p10.rdok && p10.redone.r === 4 && p10.redone.t === '县委书记' && p10.redone.p === '中共海平县委' && p10.redone.sp === '海平县', p10);

  // P11 存读档往返：调任结果（含自定义称谓/单位/辖区链/部委/条线）读档后完整保留
  const p11 = await page.eval(`(function(){
    var C=HX.console;
    function go(k,a,b,c){ var r=C.act(k,a,b,c); if(r&&r.silent) r=C.act(k,a,b,c); return r; }
    var r=go('post','pc',JSON.stringify({rank:10, dept:'mof', track:'', pick:'', title:'', unit:'政务院·财政部（特派）'}));
    var snap={r:G.rank,t:titleOf(G.rank),p:placeOf(G.rank),d:G.dept,m:G.ministry&&G.ministry.k,tr:curTrackKey(),p2:G.place2?JSON.stringify(G.place2):''};
    setSlot(3); save(); flushSave();
    G=null; continueGame(); render();
    var G2=window.G;
    var P=HX.ud.power.powerOf('pc');
    var snap2={r:G2.rank,t:titleOf(G2.rank),p:placeOf(G2.rank),d:G2.dept,m:G2.ministry&&G2.ministry.k,tr:curTrackKey(),p2:G2.place2?JSON.stringify(G2.place2):'',pT:P&&P.title,pTrack:P&&P.track,pDept:P&&P.deptKey,ov:G2.rolePlaceOverride&&G2.rolePlaceOverride[10]};
    return {ok:r&&r.ok, snap:snap, snap2:snap2};
  })()`);
  rec("P11 存读档往返：职级/称谓/单位覆盖/部委/条线/辖区链读档后一致，权力校验读档后同样成立",
    p11.ok && p11.snap.r === 10 && p11.snap2.r === 10 && p11.snap2.t === '部长' && p11.snap2.p === '政务院·财政部（特派）'
    && p11.snap2.d === 'mof' && p11.snap2.m === 'mof' && p11.snap2.tr === 'fiscal' && p11.snap2.ov === '政务院·财政部（特派）'
    && p11.snap2.pT === '部长' && p11.snap2.pTrack === 'fiscal' && p11.snap2.pDept === 'mof', p11);

  // P12 运行时错误为零
  const p12 = await page.eval(`(function(){ return {uErr:(window.HX&&HX.ud&&HX.ud.errors)?HX.ud.errors.length:0, uList:(window.HX&&HX.ud&&HX.ud.errors)?HX.ud.errors.slice(0,3):[]}; })()`);
  rec("P12 全程无运行时错误（HX.ud.errors 与页面异常均为空）", p12.uErr === 0 && page.errors.length === 0, { p12, pageErrors: page.errors.slice(0, 3) });

  writeFileSync(OUT + "/console_post.json", JSON.stringify({ pass: res.filter(Boolean).length, total: res.length, detail, pageErrors: page.errors.slice(0, 5) }, null, 2), "utf8");
  console.log("SUMMARY probe-console-post " + res.filter(Boolean).length + "/" + res.length);
}
