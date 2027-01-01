export default async function (page) {
  const B = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(B + "?dev=1");
  await page.waitFor("typeof startGame==='function'&&window.HX&&HX.ancient&&HX.musicdyn", 25000);
  const res = [];
  const ok = (n, v, ev) => { res.push(!!v); if (!v) console.log("FAIL " + n + " " + JSON.stringify(ev).slice(0, 300)); };
  await page.eval(`(function(){
    try{ localStorage.clear(); }catch(e){}
    startGame('town', 515007, 'P06'); G.queue=[]; G.screen=null;
  })()`);
  await new Promise(r => setTimeout(r, 1200));

  // P1 默认是原声；切古风后未点播放 → 不自动响
  const p1 = await page.eval(`(async function(){
    var M=HX.musicdyn;
    var r=M.setLibMode('ancient');
    M.frame();
    await new Promise(function(s){setTimeout(s,300);});
    var st=M.status();
    var dock=document.getElementById('mxDock'); if(dock) dock.classList.add('open');
    var btns=document.querySelectorAll('[data-mus-act="ancPrev"],[data-mus-act="ancNext"],[data-mus-act="ancPlay"],[data-mus-act="ancLoop"]');
    var sel=document.querySelector('[data-mus-ancpick]');
    return {r:r, mode:st.libMode, playing:st.playing, ps:HX.ancient.playerState(), btnN:btns.length, hasSel:!!sel, opts:sel?sel.options.length:0, hint:document.body.textContent.indexOf('不随场景切歌')>=0};
  })()`);
  ok("P1 切到古风未点播放不出声、面板有上一首/播放/下一首/循环与 9 首选曲", p1.r === true && p1.mode === "ancient" && !p1.playing && p1.btnN >= 4 && p1.opts === 9, p1);

  // P2 点播放才响、音乐开关关着也能自动打开播放
  const p2 = await page.eval(`(async function(){
    var M=HX.musicdyn;
    M.setMusicOn(false, {silent:true});
    M.ancPlay(0);
    await new Promise(function(s){setTimeout(s,1200);});
    var s1=M.status();
    return {s1:s1, ps:HX.ancient.playerState(), on:M.enabled()};
  })()`);
  ok("P2 点「播放」自动开声音并播第 1 首真实古风 mp3，时间推进", p2.on && p2.s1.playing && decodeURIComponent(p2.s1.file||'').indexOf('assets/audio/ancient/')>=0 && p2.s1.currentTime >= 0 && p2.ps.playing, p2.s1);

  // P3 切场景/开会/读人物档案都不自动换歌
  const p3 = await page.eval(`(async function(){
    var M=HX.musicdyn, before=M.status().file;
    G.screen='dossier'; M.frame();
    G.screen='meeting'; G.meetState={}; M.frame();
    G.meetState=null;
    G.queue=[{event:{id:'ev_x',cat:'crisis',crisis:true,title:'重大危机'}}];
    M.frame();
    G.queue=[];
    await new Promise(function(s){setTimeout(s,800);});
    return {before:before, after:M.status().file, w:M._want()};
  })()`);
  ok("P3 切屏/会议/普通事件都不强制切走玩家正在听的歌", p3.before === p3.after, p3);

  // P4 下一首 / 上一首 / 指定选曲
  const p4 = await page.eval(`(async function(){
    var M=HX.musicdyn;
    M.ancNext();
    await new Promise(function(s){setTimeout(s,500);});
    var sNext=M.status(), iNext=HX.ancient.playerState().cur;
    M.ancPrev();
    await new Promise(function(s){setTimeout(s,500);});
    var sPrev=M.status(), iPrev=HX.ancient.playerState().cur;
    M.ancPlay(5);
    await new Promise(function(s){setTimeout(s,500);});
    var s5=M.status(), i5=HX.ancient.playerState().cur;
    var domBtn=document.querySelector('#mxDock [data-mus-act="ancNext"]');
    return {iNext:iNext, iPrev:iPrev, i5:i5, s5File:s5.file, s5Play:s5.playing, hasDomBtn:!!domBtn};
  })()`);
  ok("P4 下一首→上一首→指定第6首立即切换并播放对应文件", p4.iNext === 1 && p4.iPrev === 0 && p4.i5 === 5 && p4.s5Play && p4.hasDomBtn, p4);

  // P5 特殊事件彩蛋（ev.bgm）可临时插播，结束后回到手选曲
  const p5 = await page.eval(`(async function(){
    var M=HX.musicdyn;
    M.ancPlay(2);
    await new Promise(function(s){setTimeout(s,400);});
    G.queue=[{event:{id:'ev_egg',title:'特殊彩蛋',bgm:'music/cold-water-event.mp3'}}];
    M.frame();
    await new Promise(function(s){setTimeout(s,600);});
    var during=M.status();
    G.queue=[];
    M.frame();
    await new Promise(function(s){setTimeout(s,600);});
    var after=M.status();
    return {duringFile:during.file, duringId:during.id, afterFile:after.file, ancAfter:decodeURIComponent(after.file||'').indexOf('assets/audio/ancient/')>=0, curIdx:HX.ancient.playerState().cur};
  })()`);
  ok("P5 特殊事件彩蛋（ev.bgm）自动插播，关闭事件后回到玩家所选第3首", (p5.duringFile||'').indexOf('cold-water')>=0 && p5.ancAfter && p5.curIdx === 2, p5);

  // P6 暂停后不再自动响；切回原声恢复自动配乐
  const p6 = await page.eval(`(async function(){
    var M=HX.musicdyn;
    M.ancPause();
    G.screen='dossier'; M.frame();
    await new Promise(function(s){setTimeout(s,800);});
    var paused=M.status();
    var r=M.setLibMode('ost');
    await new Promise(function(s){setTimeout(s,500);});
    var ost=M.status();
    M.setLibMode('ancient',{silent:true});
    return {pausedPlaying:paused.playing, ostMode:ost.libMode, ostFile:ost.file};
  })()`);
  ok("P6 暂停后保持安静；切回游戏原声恢复自动配乐", !p6.pausedPlaying && p6.ostMode === "ost" && /^music\//.test(p6.ostFile||""), p6);
  // P7 慢载看门狗：真出声不打扰；模拟无声卡死 10s 自动重连一次、20s 自动切下一首
  const p7w = await page.eval(`(async function(){
    var M=HX.musicdyn;
    M.setLibMode('ancient',{silent:true});
    M.ancPlay(0);
    var t0=Date.now();
    while(!M._ancSoundingNow() && Date.now()-t0<6000){ await new Promise(function(s){setTimeout(s,150);}); }
    var wasSounding=M._ancSoundingNow();
    var idx0=HX.ancient.playerState().cur;
    var rSound=M._ancStallCheck(Date.now()+60000);
    var idxAfterSound=HX.ancient.playerState().cur;
    M.ancPlay(1);
    await new Promise(function(s){setTimeout(s,500);});
    var idxStall=HX.ancient.playerState().cur;
    var el=M._cur().el; el.pause();
    var w0=M._ancStallCheck(Date.now());
    var r10=M._ancStallCheck(w0.since+10500);
    var elAfterLoad=M._cur().el; elAfterLoad.pause();
    var r20=M._ancStallCheck(w0.since+21000);
    var idxAfterSkip=HX.ancient.playerState().cur;
    M.ancPause();
    return {wasSounding:wasSounding, rSound:rSound.state, idx0:idx0, idxAfterSound:idxAfterSound,
      idxStall:idxStall, wState:w0.state, r10:r10.state, r20:r20.state, idxAfterSkip:idxAfterSkip};
  })()`);
  ok("P7 慢载看门狗：正在出声不打扰；卡死 10s 自动重连一次、20s 仍无声自动切下一首",
    p7w.wasSounding && p7w.rSound === "sounding" && p7w.idx0 === p7w.idxAfterSound
    && p7w.wState === "waiting" && p7w.r10 === "retried" && p7w.r20 === "skipped"
    && p7w.idxAfterSkip === ((p7w.idxStall + 1) % 9), p7w);
  ok("P8 全程无脚本错误", (page.errors || []).length === 0, page.errors);
  console.log("SUMMARY probe-ancmanual " + res.filter(Boolean).length + "/" + res.length);
}
