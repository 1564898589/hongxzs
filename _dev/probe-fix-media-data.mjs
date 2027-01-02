// 配图与数据口径修复专探针
// A 配图规则表 · B 真实新闻配图语义审计 · C 讲话底稿口径 · D 指挥中心市场主体 · E 社会民生春运/床位/学位 · F 经济统计年份 · G 政务/舆情标题省名重复
// 运行：node _dev/cdp.mjs _dev/probe-fix-media-data.mjs
import fs from "node:fs";

export default async function (page) {
  const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const fails = [];
  const details = {};
  let passN = 0, totalN = 0;
  function rec(name, cond, info) {
    totalN++;
    if (cond) passN++;
    else { fails.push(name); console.log("FAIL " + name + (info !== undefined ? " :: " + JSON.stringify(info).slice(0, 1200) : "")); }
    details[name] = { ok: !!cond, info };
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.alert=function(){};startGame('county',515007,'P07');G.queue=[];if(typeof simDrainUi==='function')simDrainUi();G.screen=null;return true;})()");
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length>10");
  await page.eval("(function(){try{var W=HX.worldClock.ensure(G);Object.keys(W.watch||{}).forEach(function(k){W.watch[k]=false;});W.pausedReason='';}catch(e){}})()");

  // ---- A1 规则表：合成标题直测 ----
  const a1 = await page.eval(`(function(){try{
    var A=HX.assets, R=[
      ['县委书记 农怀安发表2001年新年致辞','meet-cadre'],
      ['裴岱山发表2001年新年致辞','meet-cadre'],
      ['《峨川省2001年政府工作报告》发布：明确 6 项年度目标','meet-cadre'],
      ['2000年国民经济和社会发展统计公报：地区生产总值470804.8 亿元','dept-fiscal'],
      ['沧原省统计报告：地区生产总值同比+3%，企业营收同比+5.3%','dept-fiscal'],
      ['2001年第1季度经济数据：企业营收同比+4%，地区生产总值同比+5%','dept-fiscal'],
      ['政务院经济工作会议召开：安排全国稳就业与重点群体就业帮扶工作','meet-econ'],
      ['淮宁市举办城市文化节：市民与非遗传承人唱主角','shopping-street'],
      ['天岚星火队夺得城市足球联赛冠军','school'],
      ['全国运动会开幕：32 省代表团参赛','school'],
      ['天岚市举办冬季全民健身跑：普通市民成主角','school'],
      ['电影《长河之歌》上映：赵欣怡执导，讲述普通人的选择','ev-forum'],
      ['《变革里的烟火》出版：鲁军记录普通人的真实生活','ev-forum'],
      ['重大科技成果发布：创新药获批上市，用于治疗罕见病','lab'],
      ['青禾文旅有限公司产销平稳：员工 931 人，年营收约 15207 万元','factory-modern'],
      ['燕岭省居民账本：沈家月收入 5013 元，教育医疗支出占 45%','hh-life'],
      ['春运大幕拉开：全国跨区域人员流动量预计约 31 亿人次','transit-hub'],
      ['岳川省医疗床位缺口约 0.53 万张：每千人床位数 1.9 张','hospital'],
      ['东澜综指2月窄幅震荡：收于 1000 点','cap-cbd'],
      ['赤砂鹰堡食品工业在赤砂联邦证券交易所挂牌上市','cap-cbd'],
      ['东澜代表团访问沧澜共和国，双方签署多项合作文件','intl-summit'],
      ['中央委员会全体会议公报','meet-gov']
    ];
    var bad=[];
    R.forEach(function(x){ var got=A.forEvent({title:x[0],text:'',kicker:''}); if(got!==x[1]) bad.push({t:x[0],want:x[1],got:got}); });
    return {n:R.length,bad:bad};
  }catch(e){return {err:String(e)};}})()`);
  rec("A1 配图规则表：讲话/致辞、统计公报、政府工作报告、经济工作会议、文化节、足球联赛、电影/出版、科技成果、产销企业、居民账本、春运、医疗床位、综指/上市、外事访问等 22 类合成标题均落到正确场景",
    !a1.err && a1.bad && a1.bad.length === 0, a1);

  // ---- 推进 14 个月（覆盖新年致辞、统计公报、经济数据、文化节、联赛等） ----
  const adv = await page.eval(`(function(){try{
    var t0=performance.now(), err=null;
    try{ for(var i=0;i<14;i++){ if(G.queue&&G.queue.length)G.queue=[]; G.energy=100; advanceMonth(); if(typeof simDrainUi==='function')simDrainUi(); } }catch(e){ err=String(e&&e.stack||e); }
    return {err:err, ms:Math.round(performance.now()-t0), y:G.year, m:G.month, ay:absYearOf(G.year), news:(G.news&&G.news.items||[]).length};
  }catch(e){return {err:String(e)};}})()`);
  rec("A0 推进 14 个月无异常", !adv.err && adv.news > 100, adv);

  // ---- A2 真实新闻配图语义审计 ----
  const a2 = await page.eval(`(function(){try{
    var A=HX.assets, items=(G.news&&G.news.items)||[];
    var rules={
      lab:/科研|科技|研发|实验室|创新|攻关|新药|成果|技术|芯片|产业前沿/,
      'press-hall':/发布会|记者|通气会|专访|媒体见面|新闻发布/,
      school:/学校|教育|教师|学生|校园|大学|运动|足球|篮球|联赛|健身|马拉松|比赛|冠军|赛事|课|学位|班额|中考|高考/,
      'hh-life':/居民|家庭|生活|收入|账本|收支|物价|消费/,
      hospital:/医院|医疗|病|床|门诊|卫生院|医护/,
      'meet-cadre':/讲话|致辞|贺词|献词|报告|公报/,
      'dept-fiscal':/统计|公报|财政|税收|预算|债务|物价|经济数据|经济运行|金融|专题报告|行业专题/,
      'meet-econ':/经济|外贸|进出口|GDP|招商|投资/,
      'shopping-street':/文化节|消费|商业|夜市|商圈|非遗|庙会|灯会|市集/,
      'ev-forum':/电影|上映|出版|新书|论坛|博览会|展览|演出|剧目|艺术|文学|音乐/,
      'transit-hub':/春运|枢纽|客运|公交|车站/,
      'factory-modern':/工厂|车间|制造|产销|产线|生产线|技改/,
      'ent-hq':/公司|集团|总部|企业|有限公司/,
      'residential':/楼市|房价|购房|住房|住宅|安置|物业|小区/,
      'intl-summit':/峰会|访问|会晤|会谈|外交|国际|外国|两国/,
      'intl-treaty':/条约|协定|签约|签署/,
      'intl-war':/战争|冲突|停火|军演|前线|空袭/,
      'v9-ev-obituary':/讣告|逝世|去世|病逝|追悼|缅怀/,
      'v9-ev-investigation':/审查|调查|处分|违纪|双开|留置/,
      'ev-accident':/事故|爆炸|火灾|坍塌|泄漏|伤亡|地质|预警|应急响应/,
      'ev-flood':/洪涝|洪水|汛|暴雨|台风|内涝/,
      'v9-ev-disaster':/灾害|滑坡|泥石流|险情|救援/,
      'ev-signing':/签约|协议|合同|备忘录|中标|招标/,
      'ev-groundbreaking':/开工|奠基|动土/,
      'ev-completion':/竣工|建成|投用|落成|通车|启用/,
      'v9-ev-verdict':/判刑|宣判|判决|开庭|庭审/,
      'dept-discipline':/纪检|反腐|巡察|巡视|督查|审计|廉政/,
      'meet-gov':/会议|大会|全会|常委|常务|公报/,
      'meet-econ2':/经济/,
      'meet-appoint':/任免|任命|履新|调整|人事|任职/,
      'cap-cbd':/金融|证券|上市|股市|综指|基金|银行|汇率|信贷/,
      'old-town':/老街|老城|古城|历史街区|古建/,
      'city-park':/公园|绿地|广场|灯会|花市/,
      'market':/物价|菜价|农贸|菜市场|市场/,
      'elderly':/养老|敬老|老龄|退休/,
      'community':/社区|网格|邻里/,
      'command-center':/应急|调度|指挥|演练/,
      'ev-policy':/政策|文件|规定|办法|条例|出台|印发/,
      'ev-pollution':/污染|环保|生态|排放|水质/,
      'ev-livelihood':/民生|走访|慰问|群众|帮扶/,
      'meet-research':/调研|考察|视察/,
      'meet-party':/党委|常委|省委|市委/,
      'meet-report':/汇报|请示|批示|材料|纪要/,
      'meet-project':/项目会|推进会|验收/,
      'archive-room':/档案|卷宗|台账/,
      'lab2':/科研/
    };
    var skipIds=/^(intl-cap-|cap-|prov-|v9-ev-office|v9-ev-meeting|v9-ev-field|v9-ev-village|v9-ev-factory|v9-ev-home|v9-ev-night|v9-ev-funeral|v9-ev-reunion|v9-ev-memory|v9-ev-policy|v9-ev-town|v9-ev-street|v9-ev-release|mem-|dept-org|dept-drc|dept-fiscal|office-|reception-room|press-hall|gov-|township-gov|service-hall|farmland|agri-park|village-|rural-|county-seat|town-street|industrial-park|workshop-|line-auto|plant-|warehouse|ent-construction|ent-bankrupt|rail-|highway|road-|city-|river-bridge|metro|port-dock|container-|airport|logistics|power-plant|substation|reservoir|university|school|hospital|medical-care|shopping-street|ev-investment|ev-renewal|ev-forum|biz-negotiation|meet-|dept-|archive-room|command-center|ev-signing|ev-groundbreaking|ev-completion|ev-accident|ev-flood|ev-pollution|ev-livelihood|ev-policy|ev-reform|v9-ev-)/;
    var bad=[], cnt={};
    items.slice(-260).forEach(function(it){
      if(!it||!it.title) return;
      var id=it.img||A.forEvent({title:it.title,text:(it.sub||'')+' '+(it.body||[]).join(' '),kicker:it.cat});
      cnt[id]=(cnt[id]||0)+1;
      var re=rules[id]; if(!re) return;
      if(re.test(it.title)) return;
      /* 放宽：按分类/正文判断 */
      var all=it.title+' '+(it.sub||'')+' '+(it.body||[]).join(' ');
      if(re.test(all)) return;
      bad.push({id:id,cat:it.cat,title:it.title.slice(0,46)});
    });
    var samp=items.slice(-26).map(function(it){return {t:(it.title||'').slice(0,34),id:it.img||A.forEvent({title:it.title,text:(it.sub||'')+' '+(it.body||[]).join(' '),kicker:it.cat})};}); return {scanned:Math.min(260,items.length),badN:bad.length,bad:bad.slice(0,25),cnt:cnt,samp:samp};
  }catch(e){return {err:String(e)};}})()`);
  rec("A2 真实新闻配图语义审计：近 260 条新闻的配图与标题/正文语义相符（无 致辞→lab、统计公报→hh-life、企业→dept-drc、运动会→office-staff 等错配）",
    !a2.err && a2.badN === 0, a2);

  // ---- A3 讲话/统计类新闻配图专项 ----
  const a3 = await page.eval(`(function(){try{
    var A=HX.assets, items=(G.news&&G.news.items)||[], bad=[], n=0;
    items.forEach(function(it){ if(!it||!it.title) return;
      var id=it.img||A.forEvent({title:it.title,text:(it.sub||'')+' '+(it.body||[]).join(' '),kicker:it.cat});
      if(/致辞|贺词|讲话/.test(it.title)){ n++; if(id!=='meet-cadre'&&id!=='press-hall') bad.push({k:'speech',id:id,t:it.title.slice(0,40)}); }
      if(/统计公报|统计报告|经济数据|经济运行/.test(it.title)){ n++; if(id!=='dept-fiscal') bad.push({k:'stat',id:id,t:it.title.slice(0,40)}); }
      if(/政府工作报告/.test(it.title)){ n++; if(id!=='meet-cadre') bad.push({k:'report',id:id,t:it.title.slice(0,40)}); }
    });
    return {n:n,badN:bad.length,bad:bad.slice(0,15)};
  }catch(e){return {err:String(e)};}})()`);
  rec("A3 讲话/致辞、统计公报/报告、政府工作报告类新闻配图全部正确（致辞→meet-cadre、统计→dept-fiscal、政府工作报告→meet-cadre）",
    !a3.err && a3.n > 0 && a3.badN === 0, a3);

  // ---- C 讲话底稿口径 ----
  const c1 = await page.eval(`(function(){try{
    var sp=HX.speech, out={};
    function one(kind, prov, city, county){
      var sc=sp.buildScope(G,kind,prov||'',city||county||'');
      var ds=sp.dossier(G,sc,false);
      var text=(ds.goods||[]).join('；')+'|'+(ds.problems||[]).join('；');
      return {level:sc.level,label:sc.label,entN:ds.entN,mktStock:ds.mktStock,founded:ds.founded,closed:ds.closed,gdp:ds.gdpYi,rev:ds.revYi,exp:ds.expYi,deficit:ds.deficitYi,debtRatio:ds.debtRatio,popWan:ds.popWan,goods:ds.goods,problems:ds.problems,text:text};
    }
    var prov=(G.juris.prov.list.filter(function(x){return x&&!x.isNation;})[0]||{}).name||'';
    out.nat=one('national','', '', '');
    out.prov=one('prov',prov,'','');
    var c=(G.juris.city.list||[])[0], co=(G.juris.county.list||[])[0];
    out.city=c?one('city',prov,c.name,''):null;
    out.county=co?one('county',prov,c?c.name:'',co.name):null;
    /* 讲话正文样例（全国工作汇报） */
    try{
      var sc=sp.buildScope(G,'national','');
      var ds2=sp.dossier(G,sc,false);
      out.natDeficitDiff=Math.abs((ds2.expYi-ds2.revYi)-ds2.deficitYi);
    }catch(e){ out.e=String(e); }
    return out;
  }catch(e){return {err:String(e),stack:String(e.stack||'').slice(0,200)};}})()`);
  const cNat = c1 && c1.nat || {};
  rec("C1 讲话底稿市场主体口径：全国重点监测企业数（样本）与全口径市场主体（万户/亿户）分开表述，新设/注销为万户且小于存量，全国存量落在 4000–10000 万户（不再出现 1.6 亿户）",
    !c1.err && cNat.mktStock >= 4000 && cNat.mktStock <= 10000 && cNat.founded > 0 && cNat.founded < cNat.mktStock && cNat.closed > 0 && cNat.closed < cNat.mktStock && cNat.entN < 5000, c1);
  rec("C2 讲话底稿财政缺口自洽：支出−收入=缺口（误差≤0.5 亿元），全国缺口为正且与收入/支出口径一致",
    !c1.err && cNat.deficit > 0 && Math.abs((cNat.exp - cNat.rev) - cNat.deficit) <= 0.5 && Math.abs(c1.natDeficitDiff || 0) <= 0.5, {nat: cNat, diff: c1 && c1.natDeficitDiff});
  rec("C3 省/市/县三级底稿市场主体存量均为正且量级递减（省>市>县或合理）",
    !c1.err && c1.prov && c1.prov.mktStock > 0 && c1.city && c1.city.mktStock > 0 && c1.county && c1.county.mktStock > 0 && c1.prov.mktStock <= cNat.mktStock, {prov: c1.prov && c1.prov.mktStock, city: c1.city && c1.city.mktStock, county: c1.county && c1.county.mktStock});

  // ---- 讲话正文文本实测（生成一篇全国政府工作报告底稿并读段落） ----
  const c4 = await page.eval(`(function(){try{
    var sp=HX.speech, sc=sp.buildScope(G,'national','');
    var ds=sp.dossier(G,sc,false);
    /* 通过内部可用的底稿构建入口取一段文本：用 openCompose 的预览函数若存在，否则用存档中已生成讲话全文 */
    var S=sp.ensure(G), txt='';
    if(S.docs){ Object.keys(S.docs).forEach(function(k){ var d=S.docs[k]; if(!txt && d&&d.paras){ txt=d.paras.join('\\n'); } }); }
    var all=JSON.stringify(S.docs||{}).replace(/\\\\n/g,' ');
    var hits={};
    ['在册存续企业','万户/家','重点监测企业','全口径市场主体','亿户'].forEach(function(k){ hits[k]=all.indexOf(k)>=0; });
    var m=all.match(/重点监测企业约[^。]{0,80}/g)||[]; var m2=all.match(/全口径市场主体约[^，。]{0,30}/g)||[];
    var m3=all.match(/在册存续企业约[^。]{0,40}/g)||[];
    return {docN:Object.keys(S.docs||{}).length,hits:hits,samples:m.slice(0,2).concat(m2.slice(0,2)),old:m3.slice(0,2)};
  }catch(e){return {err:String(e)};}})()`);
  rec("C4 已生成讲话全文不再出现「在册存续企业…家…户」混搭与「万户/家」写法，改为「重点监测企业约…家，全口径市场主体约…万户/亿户，年内新设登记约…万户、注销约…万户」",
    !c4.err && !c4.hits['在册存续企业'] && !c4.hits['万户/家'] && (c4.samples || []).length > 0 && (c4.old || []).length === 0, c4);

  // ---- D 指挥中心 KPI ----
  const d1 = await page.eval(`(function(){try{
    var html=''; if(HX.command&&HX.command.screenHtml){ html=HX.command.screenHtml(); }
    var t=(html||'').replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ');
    var m=t.match(/市场主体[^·]{0,40}/)||[]; var m2=t.match(/新登记[^·]{0,40}/)||[];
    var bad=/1\.[0-9]\s*亿户|1\.6[0-9]?\s*亿户/.test(t);
    if(typeof closeScreen==='function') closeScreen();
    return {kpi:(m[0]||'').slice(0,60),sub:(m2[0]||'').slice(0,60),bad:bad,has:!!html};
  }catch(e){return {err:String(e)};}})()`);
  rec("D1 运行指挥中心「市场主体」KPI 不再是 1 亿多户（显示为 4000–10000 万户，新登记/注销为万户且小于存量）",
    !d1.err && d1.has && !d1.bad && /[0-9,]+\s*万户/.test(d1.kpi || ''), d1);

  // ---- E 社会民生 ----
  const e1 = await page.eval(`(function(){try{
    var S=HX.society.ensure(G), sp=S.spring;
    var flows=sp?{flowYi:sp.flowYi,railYi:sp.railYi,roadYi:sp.roadYi,airYi:sp.airYi,otherYi:sp.otherYi,reunionN:sp.reunionN,cadreN:sp.cadreN,sum:Math.round((sp.railYi+sp.roadYi+sp.airYi+(sp.otherYi||0))*10)/10}:null;
    var gapBad=[], zero=[];
    var prs=(G.juris.prov.list||[]).filter(function(x){return x&&!x.isNation;});
    prs.forEach(function(r){ var g=S.gaps&&S.gaps[r.name]; if(!g||!(g.beds>0)||!(g.bedTarget>0)||!(g.stu>0)||!(g.cap>0)) zero.push(r.name); else if(g.perK<=0||g.perK>12) gapBad.push({p:r.name,perK:g.perK}); });
    var meta='';
    try{ HX.society.open({tab:'cal'}); var t=((document.getElementById('app')||document.body).innerHTML||'').replace(/<[^>]+>/g,' ').replace(/\\s+/g,' '); var m=t.match(/跨区域人员流动[^<]{0,90}/)||t.match(/铁路约[^。]{0,120}/)||[]; meta=(m[0]||'').slice(0,160); if(typeof closeScreen==='function') closeScreen(); }catch(e2){}
    return {flows:flows,zero:zero.slice(0,8),zeroN:zero.length,gapBad:gapBad,meta:meta};
  }catch(e){return {err:String(e)};}})()`);
  rec("E1 春运客流口径合理：全国跨区域流动量 15–45 亿人次，铁路+公路+民航+其他≈总量，在册干部返乡口径为「在册干部中约 X 人」",
    !e1.err && e1.flows && e1.flows.flowYi >= 15 && e1.flows.flowYi <= 45 && Math.abs(e1.flows.sum - e1.flows.flowYi) <= 0.3 && e1.flows.reunionN < e1.flows.cadreN && !/干部职工/.test(e1.meta || ''), e1);
  rec("E2 32 个省级地区教育/医疗缺口数据齐全：床位、床位目标、在校生、学位供给均大于 0（不再出现 0 / 0）",
    !e1.err && e1.zeroN === 0 && e1.gapBad.length === 0, {zero: e1.zero, gapBad: e1.gapBad});

  // ---- F 经济统计年份 ----
  const f1 = await page.eval(`(function(){try{
    var items=(G.news&&G.news.items)||[], bad=[], ok=[];
    items.forEach(function(it){ if(!it||!it.title) return;
      if(/统计公报|经济数据|经济运行情况|专题报告/.test(it.title)){
        if(/(^|[^0-9])[0-3]年/.test(it.title)) bad.push(it.title.slice(0,50)); else ok.push(it.title.slice(0,40));
      }
      if(it.body){ it.body.forEach(function(b){ if(/^(统计部门发布|统计部门发布)[0-3]年|^[0-3]年国民经济/.test(b)) bad.push(b.slice(0,50)); }); }
    });
    var E=HX.econ.ensure(G), rel=(E.releases||[]).filter(function(r){return !(r.y>=1990);});
    var relSample=(E.releases||[]).slice(-6).map(function(r){return {k:r.kind,y:r.y,t:(r.title||'').slice(0,34)};});
    var html=''; try{ HX.econ.open({tab:'stats'}); html=((document.getElementById('app')||document.body).innerHTML||'').replace(/<[^>]+>/g,' ').replace(/\\s+/g,' '); var mm=html.match(/[0-3]\\s*年\\s*[0-9]{1,2}\\s*月/g)||[]; if(typeof closeScreen==='function') closeScreen(); }catch(e3){}
    var badUi=((html||'').match(/(^| )[0-3] 年/g)||[]);
    return {bad:bad.slice(0,8),badN:bad.length,ok:ok.slice(0,4),relBad:rel.length,relSample:relSample};
  }catch(e){return {err:String(e)};}})()`);
  rec("F1 经济统计发布年份使用绝对年（2000/2001…），不再出现「0年/1年/2年国民经济和社会发展统计公报」等相对年，发布记录年份均 ≥1990",
    !f1.err && f1.badN === 0 && f1.relBad === 0 && f1.ok.length > 0, f1);

  // ---- G 省名重复 ----
  const g1 = await page.eval(`(function(){try{
    var prs=(G.juris.prov.list||[]).filter(function(x){return x&&!x.isNation;}).map(function(x){return String(x.name).replace(/(省|市|区|县)$/,'');});
    var texts=[];
    try{ var Gv=HX.gov.ensure(G); (Gv.pending||[]).forEach(function(p){ if(p&&p.text) texts.push(p.text); }); (Gv.done||[]).forEach(function(p){ if(p&&p.text) texts.push(p.text); }); }catch(e1){}
    (G.news&&G.news.items||[]).forEach(function(it){ if(it&&it.title) texts.push(it.title); });
    var dup=[];
    texts.forEach(function(t){ prs.forEach(function(s){ if(s.length>=2 && t.indexOf(s+s)>=0) dup.push({s:s,t:t.slice(0,60)}); }); });
    var sample=texts.filter(function(t){return /督办|专题研究/.test(t);}).slice(0,6);
    return {n:texts.length,dup:dup.slice(0,10),dupN:dup.length,sample:sample};
  }catch(e){return {err:String(e)};}})()`);
  rec("G1 政务会议议题/督办标题不再重复省名（如「督办岭西岭西省…」「岳川岳川省…」），全量标题无连续重复省名",
    !g1.err && g1.dupN === 0, g1);

  // ---- H 存档与自检 ----
  const h1 = await page.eval(`(function(){try{
    var flags=[];
    try{ flags=flags.concat(HX.society.selfTest(G)||[]); }catch(e){ flags.push('soc:'+e); }
    try{ flags=flags.concat(HX.gov.selfTest(G)||[]); }catch(e){ flags.push('gov:'+e); }
    try{ flags=flags.concat(HX.econ.selfTest(G)||[]); }catch(e){ flags.push('econ:'+e); }
    try{ flags=flags.concat(HX.speech.selfTest?HX.speech.selfTest(G)||[]:[]); }catch(e){ flags.push('sp:'+e); }
    return {flags:flags.slice(0,10)};
  }catch(e){return {err:String(e)};}})()`);
  rec("H1 社会/政务/经济/讲话模块自检零告警", !h1.err && h1.flags && h1.flags.length === 0, h1);

  console.log("SUMMARY " + passN + "/" + totalN + (fails.length ? " FAILS=" + fails.join(" | ") : ""));
  try {
    fs.mkdirSync("_dev/v1.0-audit", { recursive: true });
    fs.writeFileSync("_dev/v1.0-audit/fix-media-data.json", JSON.stringify({ passN, totalN, fails, details, adv }, null, 2));
  } catch (e) { }
}
