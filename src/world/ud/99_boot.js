/* 《红线之上》终极深度扩展 · 启动与时间钩子（UD boot）
   只挂时间推进与读档/开局后的初始化驱动，不改主函数体；所有异常记入 U.errors 不阻断主流程。 */
(function () {
  "use strict";
  var U = window.HX && window.HX.ud;
  if (!U || U.__booted) return;
  U.__booted = true;

  function initWorldState() {
    if (!window.G || !window.G.world) return;
    U.ensure();
    var g = window.G;
    if (!U.ensure().pcFirsts.entered) {
      U.logPcFirst("entered", "初入仕途", (U.absY()) + "年，你以「" + (U.call("titleOf", [g.rank], "干部")) + "」的身份开始了仕途生涯。");
    }
  }

  U.wrap("startGame", null, function () { initWorldState(); });
  U.wrap("continueGame", null, function () { initWorldState(); });
  U.wrap("loadGame", null, function () { initWorldState(); });

  // 同月幂等的扩展月度推进（直接调 advanceMonth 或直接调 livingTickMonthWorld 都只跑一次）
  var coreMonthTick = U.tickMonth;
  U._lastTickYm = -1;
  U.tickMonth = function () {
    var ym = U.ym();
    if (U._lastTickYm === ym) return;
    U._lastTickYm = ym;
    coreMonthTick();
    if (U.power && U.power.trackPowerChanges) {
      try { U.power.trackPowerChanges(); } catch (e) { U.noteErr("trackPowerChanges", e); }
    }
  };

  U.wrap("advanceMonth", null, function (ret) {
    try { U.tickMonth(); } catch (e) { U.noteErr("advanceMonth.after", e); }
    return ret;
  });
  U.wrap("livingTickMonthWorld", null, function (ret) {
    try { U.tickMonth(); } catch (e) { U.noteErr("livingTickMonthWorld.after", e); }
    return ret;
  });

  window.HX.strife = U;
  if (document.readyState !== "loading") setTimeout(initWorldState, 0);
  else document.addEventListener("DOMContentLoaded", function () { setTimeout(initWorldState, 0); });
})();
