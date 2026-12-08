'use strict';
/* ============================================================
 * shots.js — 射门物理 + 守门员 AI + 结果判定
 * 管：守门员扑救方向/反应速度的随机决策、球的抛物线飞行、
 * 进球 / 被扑出 / 打偏 / 击中门框 / 超时的判定。
 * 不碰 DOM、不画画面，只算数、只返回结果。
 * ============================================================ */

var Shots = (function () {

  /* 守门员 AI：每球随机选一个扑救落点 + 反应延迟。
   * 落点按左/中/右三区随机，带上下随机，反应越慢扑得越晚。 */
  function decideKeeper() {
    var g = CFG.goal;
    var zone = Math.random();
    var cx;
    if (zone < 0.34) cx = g.x + g.w * 0.16 + Util.rand(-30, 30);       // 左区
    else if (zone < 0.66) cx = g.x + g.w * 0.50 + Util.rand(-40, 40); // 中区
    else cx = g.x + g.w * 0.84 + Util.rand(-30, 30);                  // 右区
    return {
      diveX: Util.clamp(cx, g.x + 10, g.x + g.w - 10),
      diveY: Util.clamp(g.y + Util.rand(30, g.h - 25), g.y + 15, g.y + g.h - 10),
      reactMs: Util.rand(CFG.keeper.reactMin, CFG.keeper.reactMax) * 1000
    };
  }

  /* 判定：target 为准星落点，dive 为守门员扑救落点。
   * 返回 'goal' | 'saved' | 'miss' | 'post' */
  function judge(target, dive) {
    var g = CFG.goal;
    var inside = target.x >= g.x && target.x <= g.x + g.w &&
                 target.y >= g.y && target.y <= g.y + g.h;
    if (!inside) {
      // 门框外：离门框很近算击中门框，否则打偏
      var dx = target.x < g.x ? g.x - target.x
             : target.x > g.x + g.w ? target.x - (g.x + g.w) : 0;
      var dy = target.y < g.y ? g.y - target.y
             : target.y > g.y + g.h ? target.y - (g.y + g.h) : 0;
      var dEdge = Math.max(dx, dy);
      return dEdge <= CFG.keeper.postMargin ? 'post' : 'miss';
    }
    // 死角：离左右门柱很近，守门员够不到
    var toPost = Math.min(target.x - g.x, g.x + g.w - target.x);
    if (toPost < CFG.difficulty.cornerSafe && target.y < g.y + g.h * 0.75) {
      return 'goal';
    }
    // 扑救：扑救落点离球落点小于有效半径即扑出
    var d = Util.dist(target.x, target.y, dive.diveX, dive.diveY);
    return d < CFG.keeper.reach ? 'saved' : 'goal';
  }

  /* 球在飞行进度 t (0..1) 时的位置/大小/旋转/影子。
   * 轨迹：起点→落点直线 + 正弦抛物线拱起；越飞越小；带旋转。 */
  function ballAt(t, from, to) {
    var arcH = 95;
    var x = Util.lerp(from.x, to.x, t);
    var y = Util.lerp(from.y, to.y, t) - Math.sin(Math.PI * t) * arcH;
    var scale = Util.lerp(1, 0.58, t);
    var rot = t * Math.PI * 3.2;   // 约 1.6 圈
    // 影子贴地：从罚球点沿直线滑向球门线，越飞越小越淡
    var shadowX = Util.lerp(from.x, to.x, t);
    var shadowY = Util.lerp(from.y, Math.min(to.y + 40, CFG.goal.y + CFG.goal.h + 6), t);
    var shadowScale = Util.lerp(1, 0.55, t);
    return { x: x, y: y, scale: scale, rot: rot,
             shadowX: shadowX, shadowY: shadowY, shadowScale: shadowScale };
  }

  /* 守门员鱼跃进度：反应延迟后按 easeOutCubic 扑向落点。
   * 返回 { x, y, lean, gloveX, gloveY, progress } */
  function keeperAt(elapsedMs, dive) {
    var k = CFG.keeper;
    var sinceReact = elapsedMs - dive.reactMs;
    var p = Util.clamp(sinceReact / k.diveMs, 0, 1);
    var e = Util.easeOutCubic(p);
    var x = Util.lerp(k.baseX, dive.diveX, e);
    var y = Util.lerp(k.baseY, dive.diveY + 30, e * 0.55);
    var lean = Math.sign(dive.diveX - k.baseX) * e * 1.05; // 身体倾侧弧度
    var gloveX = Util.lerp(k.baseX, dive.diveX, e);
    var gloveY = Util.lerp(k.baseY - 42, dive.diveY, e);
    return { x: x, y: y, lean: lean, gloveX: gloveX, gloveY: gloveY, progress: p };
  }

  var OUTCOME_TEXT = {
    goal:    { label: '进球！',    en: 'GOAL!',       cls: 'goal' },
    saved:   { label: '被扑出！',  en: 'SAVED!',      cls: 'saved' },
    miss:    { label: '打偏了！',  en: 'MISS!',       cls: 'miss' },
    post:    { label: '击中门框！', en: 'OFF THE POST!', cls: 'miss' },
    timeout: { label: '超时失手！', en: 'TIME OUT!',  cls: 'miss' }
  };

  return {
    decideKeeper: decideKeeper,
    judge: judge,
    ballAt: ballAt,
    keeperAt: keeperAt,
    OUTCOME_TEXT: OUTCOME_TEXT
  };
})();
