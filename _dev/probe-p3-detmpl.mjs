// 文本去模板（0.93.152）：新闻次稿导语/按语轮换、快讯因果句改自然叙述、后台口吻清零
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval("(function(){try{G.observe={on:true};G.ended='retire';}catch(e){}return 1;})()");
  const r = await page.eval(`(function(){
    var y0 = G.startYear ? (G.startYear + G.year - 1) : (2000 + G.year - 1);
    try{
      var Wwc = HX.worldClock.ensure(G);
      if(Wwc && Wwc.watch){ Object.keys(Wwc.watch).forEach(function(k){ Wwc.watch[k] = false; }); }
      for(var fi=0; fi<2; fi++){ HX.worldClock.fastForward(G, 120, {allowEnded:true}); }
    }catch(e){ return {err:String(e)}; }
    var y1 = G.startYear ? (G.startYear + G.year - 1) : (2000 + G.year - 1);
    var items=((G.news&&G.news.items)||[]).concat(((G.worldArc&&G.worldArc.news)||[]));
    var all=[], alt=[], seenT={};
    items.forEach(function(x){
      var b=(x.body||[]).map(function(s){return String(s);});
      var k=(x.title||'')+'|'+(x.abs||'')+'|'+b[0];
      if(seenT[k]) return; seenT[k]=1;
      var rec={t:x.title||'',b:b,same:x.same||''};
      all.push(rec); if(x.same) alt.push(rec);
    });
    function cnt(re){ var c=0; all.forEach(function(x){ if(x.b.some(function(s){return re.test(s);})) c++; }); return c; }
    function uniq(arr){ var m={},n=0; arr.forEach(function(s){ if(!m[s]){m[s]=1;n++;} }); return n; }
    var leadArr=alt.map(function(x){return x.b[0]||'';});
    var tailArr=alt.map(function(x){return x.b[x.b.length-1]||'';});
    var MV=((G.multiVoice&&G.multiVoice.events)||[]);
    var foreignMV=MV.filter(function(e){return /王国|共和国|联盟|制裁|通讯社|外电|央行/.test(e.title||'');}).length;
    var domMV=MV.filter(function(e){return e.voices&&e.voices.length===4;}).length;
    var badMVT=MV.filter(function(e){return /督办台账|办理情况通报|工作情况通报/.test(e.title||'');}).length;
    var gazPl=(G.gazette||[]).filter(function(g){return g&&g.type==='plenum';}).map(function(g){return String(g.text||g.title||'');});
    var plArr=all.filter(function(x){return /全体会议公报/.test(x.t);}).map(function(x){return x.b[0]||'';}).concat(gazPl);
    var plenumU=uniq(plArr);
    var ann=(typeof annalsAll==='function'?annalsAll(G):(G.annals||[]));
    var econA=ann.filter(function(e){return e.k==='econ';});
    var facA=ann.filter(function(e){return e.k==='fac';});
    var econNew=econA.filter(function(e){return /^全国 GDP [\\d.]+ 万亿元/.test(e.t)&&e.t.indexOf('；在营企业 ')>=0&&e.t.slice(-1)==='。';}).length;
    var econDot=econA.filter(function(e){return e.t.indexOf(' · ')>=0||/^全国GDP /.test(e.t);}).length;
    /* 隔离直测一次派系编年生成器（快照引用后还原，不留痕） */
    var facSynNew=0, facSynOld=0, facSynTxt='';
    try{
      var bakA=G.annals, bakM=G.annalsMeta, bakFL=G.factionLedger, bakArc=G.annalsArc;
      try{
        G.annals=bakA.slice();
        G.annalsMeta=Object.assign({},bakM);
        G.factionLedger=(bakFL||[]).concat([{y:G.year,act:'转投'},{y:G.year,act:'转投'},{y:G.year,act:'散伙'}]);
        if(bakArc)G.annalsArc=Object.assign({},bakArc,{chunks:(bakArc.chunks||[]).slice()});
        hxAnnalsYear();
        var syn=G.annals.filter(function(e){return e.k==='fac';});
        facSynTxt=syn.length?syn[syn.length-1].t:'';
        if(/^派系这年动静：/.test(facSynTxt)&&facSynTxt.indexOf('转投 ')>=0&&facSynTxt.indexOf('散伙 ')>=0&&facSynTxt.slice(-1)==='。')facSynNew=1;
        if(/ · |^派系动向：/.test(facSynTxt))facSynOld=1;
      }finally{
        G.annals=bakA; G.annalsMeta=bakM; G.factionLedger=bakFL; G.annalsArc=bakArc;
      }
    }catch(eF){ facSynTxt='ERR:'+String(eF); }
    var facOld=facA.filter(function(e){return e.t.indexOf(' · ')>=0||/^派系动向：/.test(e.t);}).length;
    var badSamples=[];
    all.forEach(function(x){ if(badSamples.length<5 && x.b.some(function(s){return /undefined|NaN|\\[object/.test(s);})) badSamples.push({t:x.t, s:x.b.filter(function(s){return /undefined|NaN|\\[object/.test(s);})[0]}); });
    /* 企业月度简讯：四套标题骨架的种类（0.93.167 去套） */
    var entRe=/经营承压：风险指数|订单走弱：风险指数|已停产：风险指数|^风险指数 [0-9]+：|月度观察：风险 [0-9]+|产销平稳：员工|产销两稳：|本月运行平稳|月度观察：营收约/;
    var entTitles=all.filter(function(x){return entRe.test(x.t);}).map(function(x){return x.t;});
    function entType(s){
      if(/经营承压：风险指数/.test(s))return 'b0';
      if(/订单走弱：风险指数|已停产：风险指数/.test(s))return 'b1';
      if(/^风险指数 [0-9]+：/.test(s))return 'b2';
      if(/月度观察：风险 [0-9]+/.test(s))return 'b3';
      if(/产销平稳：员工/.test(s))return 'o0';
      if(/产销两稳：/.test(s))return 'o1';
      if(/本月运行平稳/.test(s))return 'o2';
      if(/月度观察：营收约/.test(s))return 'o3';
      return '';
    }
    var entT={}; entTitles.forEach(function(s){ var k=entType(s); if(k)entT[k]=1; });
    var entTypeN=Object.keys(entT).length;
    var entBad=entTitles.filter(function(s){return /undefined|NaN/.test(s);}).length;
    var natEcon=econA.filter(function(e){return /^全国 GDP /.test(e.t);});
    var natEconNew=natEcon.filter(function(e){return /^全国 GDP [\\d.]+ 万亿元/.test(e.t)&&e.t.indexOf('；在营企业 ')>=0&&e.t.slice(-1)==='。';}).length;
    return {
      badSamples:badSamples, natEconN:natEcon.length, natEconNew:natEconNew,
      advYears:y1-y0, n:all.length, altN:alt.length, mvN:MV.length, foreignMV:foreignMV, domMV:domMV, badMVT:badMVT, plenumN:plArr.length, plenumU:plenumU,
      econN:econA.length, econNew:econNew, econDot:econDot, econSample:econA.slice(-2).map(function(e){return e.t;}),
      facN:facA.length, facOld:facOld, facSynNew:facSynNew, facSynOld:facSynOld, facSynTxt:facSynTxt,
      entN:entTitles.length, entTypeN:entTypeN, entBad:entBad, entSample:entTitles.slice(0,5),
      legacy:cnt(/把目光放在了别处/),
      meta:cnt(/本条由真实市场|真实市场与经营状态触发|本条为督办回应稿/),
      causeLabel:cnt(/成因：/),
      naturalCE:cnt(/起因是|事情起于|缘由在|这是起因|影响是：|落到结果上/),
      badTxt:cnt(/undefined|NaN|\\[object/),
      meta2:cnt(/本条来自|本条据年度公报整理|实施范围：|本年度记录：/),
      gazN:cnt(/年度公报整理|公报摘编|公报汇编/),
      emptyHead:all.filter(function(x){return !x.b.length||!x.b[0].trim();}).length,
      leadU:uniq(leadArr), tailU:uniq(tailArr),
      leadSample:leadArr.slice(0,3), tailSample:tailArr.slice(0,3)
    };
  })()`);
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  if (r.err) { console.log("FAIL 探针运行 :: " + JSON.stringify(r)); console.log("SUMMARY 0/8"); return; }
  ok("P3T-1 有次稿且正文齐全", r.altN >= 3 && r.emptyHead === 0, { n: r.n, altN: r.altN, emptyHead: r.emptyHead });
  ok("P3T-2 旧套句「把目光放在了别处」清零", r.legacy === 0, { legacy: r.legacy });
  ok("P3T-3 后台口吻（本条由…触发 / 本条为督办回应稿）清零", r.meta === 0, { meta: r.meta });
  ok("P3T-4 次稿导语不雷同（去重数 ≥ min(3, 次稿数)）", r.leadU >= Math.min(3, r.altN), { leadU: r.leadU, sample: r.leadSample });
  ok("P3T-5 文末按语不雷同（去重数 ≥ min(2, 次稿数)）", r.tailU >= Math.min(2, r.altN), { tailU: r.tailU, sample: r.tailSample });
  ok("P3T-6 快讯因果句用自然叙述且无「成因：」标签", r.causeLabel === 0 && r.naturalCE >= 1, { causeLabel: r.causeLabel, naturalCE: r.naturalCE });
  ok("P3T-7 正文无 undefined/NaN/[object 字样", r.badTxt === 0, { badTxt: r.badTxt, samples: r.badSamples });
  ok("P3T-8 采样量足够（推进 ≥18 年且新闻 ≥ 20 条）", r.advYears >= 18 && r.n >= 20, { advYears: r.advYears, n: r.n });
  ok("P3T-9 政策/公报稿无「本条来自/本条据年度公报整理」台账口吻且公报稿有新写法", r.meta2 === 0 && r.gazN >= 1, { meta2: r.meta2, gazN: r.gazN });
  ok("P3T-10 涉外稿件不再套国内四份自述", r.foreignMV === 0, { mvN: r.mvN, foreignMV: r.foreignMV });
  ok("P3T-11 国内事件四份自述仍齐全", r.domMV >= 1, { domMV: r.domMV });
  ok("P3T-12 全会公报不再年年一字不差（≥3 份且去重 ≥2）", r.plenumN >= 3 && r.plenumU >= 2, { plenumN: r.plenumN, plenumU: r.plenumU });
  ok("P3T-13 全国经济编年为完整句式且无「 · 」拼接", r.natEconN >= 18 && r.econDot === 0 && r.natEconNew === r.natEconN, { natEconN: r.natEconN, natEconNew: r.natEconNew, econN: r.econN, econDot: r.econDot, sample: r.econSample });
  ok("P3T-14 编年派系条为完整句式且无中点拼接（含生成器隔离直测）", r.facOld === 0 && r.facSynNew === 1 && r.facSynOld === 0, { facN: r.facN, facOld: r.facOld, facSynTxt: r.facSynTxt });
  ok("P3T-15 督办台账/办理情况通报不再配人事自述", r.badMVT === 0, { mvN: r.mvN, badMVT: r.badMVT });
  ok("P3T-16 企业月度简讯标题按企业+年份轮换（≥4 条、命中 ≥3 种骨架、无 undefined）", r.entN >= 4 && r.entTypeN >= 3 && r.entBad === 0, { entN: r.entN, entTypeN: r.entTypeN, entBad: r.entBad, sample: r.entSample });
  out.forEach(function (s) { console.log(s); });
  console.log("SUMMARY " + out.filter(function (s) { return s.indexOf("PASS ") === 0; }).length + "/" + out.length);
  return r;
}
