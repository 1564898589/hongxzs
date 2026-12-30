// 0.93.107「结缘」探针：婚姻说亲与走动中深化 + rom.log 公元年修复
import { writeFileSync } from "node:fs";

export default async function (page) {
  let pass = 0, fail = 0;
  const ok = (name, cond, ev) => {
    if (cond) { pass++; console.log("PASS " + name); }
    else { fail++; console.log("FAIL " + name + " :: " + JSON.stringify(ev).slice(0, 900)); }
  };
  const base = "http://127.0.0.1:8780/index.html";
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',515107,'P06');G.queue=[];openScreen('family');return true;})()");
  await page.waitFor("G && window.HX && HX.romance");

  const A = await page.eval(`(function(){
    var pn=(PATCHNOTES||[]).filter(function(x){return x&&x.v==='0.93.107';})[0];
    return {v:GAME_VERSION, pnV:pn&&pn.v, name:pn&&pn.name, lead:pn&&pn.lead||''};
  })()`);
  ok("A1 0.93.107 结缘版本与公告", /^(0\.93\.\d+|1\.\d+\.\d+)$/.test(A.v) && A.pnV === "0.93.107" && A.name === "结缘" && A.lead.endsWith("。"), A);

  // B1 未婚页：底牌卡、相性、三笔账展开、排序切换、在筛胶囊与旧探针计数约束
  const B = await page.eval(`(function(){
    var R=HX.romance;R.resetF();R.uiSort('default');
    G.fam.spouse=null;G.fam.rom=null;G.fam.stage='';
    G.screen='family';render();
    var h0=R.screenHtml();
    var selN=(h0.match(/class="rom-sel"/g)||[]).length;
    var recN=(h0.match(/class="rom-rec"/g)||[]).length;
    var tabN=(h0.match(/class="rom-tab[ "]/g)||[]).length;
    var hand=h0.indexOf('你的说亲底牌')>=0&&h0.indexOf('门第账')>=0&&h0.indexOf('家风给环境账的加减')>=0;
    var c1=R.pool(G).slice(0,8);
    var candsBefore=[...document.querySelectorAll('#app .rom-cand-h b')].map(function(b){return b.textContent;});
    R.uiSort('compat');
    var cs=[...document.querySelectorAll('#app .rom-cand')];
    var firstScores=cs.slice(0,5).map(function(el){
      var m=el.querySelector('.rm-cm b');return m?parseInt(m.textContent,10):-1;
    });
    R.uiSort('default');
    var candsAfter=[...document.querySelectorAll('#app .rom-cand-h b')].map(function(b){return b.textContent;});
    // 展开第一个候选的三笔账
    R.uiPeek(R.pool(G).filter(function(n){return document.querySelector('[onclick*="'+n.id+'"]');})[0].id);
    var peekOk=document.body.innerText.indexOf('还没走动前，按引见起点好感')>=0;
    // 在筛胶囊：设年龄筛选再点胶囊摘除
    var pl=R.pool(G);
    var someAge=pl.length?R.ageBand(pl[0].age):'';
    R.setF('age',someAge);
    var chipBtn=document.querySelector('#app .rm-fchip');
    var chipShown=!!chipBtn;
    if(chipBtn)chipBtn.click();
    var fAfter=R.filters();
    return {selN:selN,recN:recN,tabN:tabN,hand:hand,
      recFit:(h0.match(/class="rm-recfit"/g)||[]).length,
      sortOk:firstScores.length>=3&&firstScores.every(function(v,i,a){return i===0||a[i-1]>=v;}),
      defSame:candsBefore.join('|')===candsAfter.join('|'),
      peekOk:peekOk,chipShown:chipShown,chipCleared:!fAfter.age, someAge:someAge};
  })()`);
  ok("B1 说亲底牌/相性与起点好感/三笔账预估/相性排序/在筛胶囊全可用且旧计数不变",
    B.selN === 9 && B.recN === 3 && B.tabN === 2 && B.hand && B.recFit === 3 && B.sortOk && B.defSame && B.peekOk && B.chipShown && B.chipCleared, B);

  // C1 propose 写持久 romHist 与公元年修复、断线入账、翻档案按钮
  const C = await page.eval(`(function(){
    var R=HX.romance;
    R.resetF();
    G.fam.spouse=null;G.fam.rom=null;G.fam.romHist=[];G.fam.stage='';
    G.month=3;G.year=1; // 公元 2000 年 3 月
    var pl=R.pool(G), tries=0, failGot=false, okGot=false, targetName='';
    for(var i=0;i<pl.length&&tries<pl.length;i++){
      tries++;
      var p=R.propose(pl[i].id);
      if(!p.ok)failGot=true;
      if(p.ok){okGot=true;targetName=pl[i].name;break;}
      G.month++;if(G.month>12){G.month=1;G.year++;}
    }
    var hGot=G.fam.romHist||[];
    var logY=(G.fam.rom&&G.fam.rom.log[0]&&G.fam.rom.log[0].y)||0;
    // 断线入账
    R.stopPursuit();
    var endGot=(G.fam.romHist||[]).some(function(e){return e.k==='end';});
    G.screen='family';render();
    var html=R.screenHtml();
    var htmlHasEnd=html.indexOf('线断了')>=0&&html.indexOf('牵线回访簿')>=0;
    var retryBtn=html.indexOf('再托一次')>=0;
    // 构一条进行中 rom 测 2001 年日志显示
    G.year=2;G.month=5;
    var pl2=R.pool(G);
    for(var j=0;j<pl2.length;j++){
      if(R.propose(pl2[j].id).ok)break;
      G.month++;if(G.month>12){G.month=1;G.year++;}
    }
    var inRomHtml='';
    if(G.fam.rom){inRomHtml=R.screenHtml();}
    return {tries:tries,failGot:failGot,okGot:okGot,len:hGot.length,logY:logY,
      endGot:endGot,htmlHasEnd:htmlHasEnd,retryBtn:retryBtn,
      inRom:!!G.fam.rom, calShown:inRomHtml.indexOf('年')>=0&&inRomHtml.indexOf('<em>200')>=0,
      roundtrip:JSON.parse(JSON.stringify(G.fam.romHist)).length===G.fam.romHist.length,
      noRomLogInCards:document.querySelectorAll('#app .rom-cand').length};
  })()`);
  ok("C1 引见成败与断线写入持久回访簿、rom.log 公元年修正、再托一次入口与 JSON 往返",
    C.failGot && C.okGot && C.len >= 2 && C.logY >= 2000 && C.endGot && C.htmlHasEnd && C.retryBtn && C.inRom && C.calShown && C.roundtrip, C);

  // D1 走动中策略卡：met 月度状态、nego 推进区间与 55 情分/把握、旧 marEv 年份显示
  const D = await page.eval(`(function(){
    var R=HX.romance,f=G.fam;
    if(!f.rom){G.fam.rom={id:R.pool(G)[0].id,stage:'met',sinceY:2001,sinceM:25,aff:20,talk:0,famMeet:0,agree:0,refuseN:0,refuseAt:0,lastAt:0,log:[]};}
    var rom=f.rom;rom.stage='met';rom.aff=10;rom.lastAt=G.year*12+G.month;
    G.screen='family';render();
    var hMet=R.screenHtml();
    var metOk=hMet.indexOf('本月已走动过（含被回绝），下月才能再办')>=0&&hMet.indexOf('下一关是')>=0;
    rom.stage='nego';rom.aff=48;rom.agree=30;
    render();var hNego=R.screenHtml();
    var negoOk=hNego.indexOf('个百分点')>=0&&hNego.indexOf('把握')>=0&&hNego.indexOf('还差')>=0;
    // 事件簿旧年份换算：插入一条模拟旧档 y=2 的 rom.log
    rom.log=[{y:2,m:4,t:'旧档走动记录测试'}];
    render();var hEv=R.screenHtml();
    R.uiTab('tree');
    var treeTxt=document.getElementById('app').innerText;
    var treeHas2001=treeTxt.indexOf('2001年4月')>=0&&treeTxt.indexOf('2年4月')<0;
    R.uiTab('marry');
    return {metOk:metOk,negoOk:negoOk,treeHas2001:treeHas2001};
  })()`);
  ok("D1 走动中本月节奏提示、协商推进与领证情分门槛策略、族谱事件簿旧日志年份正确换算",
    D.metOk && D.negoOk && D.treeHas2001, D);

  // E1 截图与 390 无溢出：未婚桌面一张、390 一张（清弹窗与队列）
  await page.eval(`(function(){
    G.queue=[];document.querySelectorAll('.overlay').forEach(function(o){o.remove();});
    document.body.classList.remove('modal-lock');
    G.fam.spouse=null;G.fam.rom=null;G.fam.stage='';G.screen='family';HX.romance.resetF();HX.romance.uiSort('default');
    return true;
  })()`);
  await new Promise(r => setTimeout(r, 150));
  const shotD = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("_dev/_shot_rom107_d.png", Buffer.from(shotD.data, "base64"));
  const swD = await page.eval(`(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth};})()`);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 150));
  const shotM = await page.send("Page.captureScreenshot", { format: "png" });
  writeFileSync("_dev/_shot_rom107_390.png", Buffer.from(shotM.data, "base64"));
  const swM = await page.eval(`(function(){return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,hand:document.body.innerText.indexOf('你的说亲底牌')>=0};})()`);
  ok("E1 未婚底牌桌面与 390 均无横向溢出并出截图",
    swD.sw <= swD.iw + 1 && swM.sw <= swM.iw + 1 && swM.hand, { swD: swD, swM: swM });

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
