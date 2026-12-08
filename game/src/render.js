'use strict';
/* ============================================================
 * render.js — 动态绘制
 * 管：守门员（含鱼跃姿态）、罚球队员、球（旋转+影子）、
 * 准星、彩带粒子、GOAL! 大字、屏幕震动。
 * 静态球场在 world.js；本文件只画“会动的东西”。
 * ============================================================ */

var Render = (function () {
  var CONFETTI_COLORS = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6',
                         '#a855f7', '#ec4899', '#facc15', '#ffffff'];

  function spawnConfetti(x, y, n) {
    for (var i = 0; i < n; i++) {
      S.confetti.push({
        x: x + Util.rand(-60, 60), y: y + Util.rand(-20, 20),
        vx: Util.rand(-260, 260), vy: Util.rand(-380, -60),
        w: Util.rand(6, 12), h: Util.rand(4, 8),
        rot: Util.rand(0, Math.PI * 2), vr: Util.rand(-9, 9),
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        life: Util.rand(0.9, 1.6), age: 0
      });
    }
  }

  function updateConfetti(dt) {
    var arr = S.confetti;
    for (var i = arr.length - 1; i >= 0; i--) {
      var p = arr[i];
      p.age += dt;
      if (p.age >= p.life) { arr.splice(i, 1); continue; }
      p.vy += 620 * dt;
      p.vx *= (1 - 0.6 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.y > CFG.canvasH - 6) { p.y = CFG.canvasH - 6; p.vy *= -0.35; }
    }
  }

  function drawConfetti(ctx) {
    for (var i = 0; i < S.confetti.length; i++) {
      var p = S.confetti[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Util.clamp(1 - p.age / p.life, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // 守门员：黄色球衣，鱼跃时身体倾侧、手套伸向扑救点
  function drawKeeper(ctx) {
    var k = S.keeper;
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate(k.lean || 0);

    var diving = k.progress > 0.05;
    // 腿
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -34); ctx.lineTo(diving ? -14 : -9, 0);
    ctx.moveTo(6, -34); ctx.lineTo(diving ? 16 : 9, 0);
    ctx.stroke();
    // 身体（球衣）
    ctx.fillStyle = CFG.keeperColor;
    ctx.strokeStyle = CFG.keeperDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-17, -72, 34, 42, 8);
    ctx.fill(); ctx.stroke();
    // 球衣号码
    ctx.fillStyle = CFG.keeperDark;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('1', 0, -46);
    // 手臂：平时张开，鱼跃时双臂伸向扑救方向
    ctx.strokeStyle = CFG.keeperColor;
    ctx.lineWidth = 8;
    var armSpread = diving ? 0.9 : 0.55;
    var reach = diving ? 30 : 20;
    ctx.beginPath();
    ctx.moveTo(-14, -64); ctx.lineTo(-14 - reach * armSpread, -84);
    ctx.moveTo(14, -64); ctx.lineTo(14 + reach * armSpread, -84);
    ctx.stroke();
    // 手套
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-14 - reach * armSpread, -84, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14 + reach * armSpread, -84, 7, 0, Math.PI * 2); ctx.fill();
    // 头
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath(); ctx.arc(0, -82, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.arc(0, -86, 11, Math.PI, Math.PI * 2); ctx.fill(); // 头发
    ctx.restore();

    // 扑救落点处的手套光标（鱼跃进行中，提示扑救方向）
    if (k.diving && k.progress < 1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(k.gloveX, k.gloveY, 10, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // 罚球队员：站在球后，按当前主罚队着色的小人
  function drawShooter(ctx) {
    var team = CFG.teams[S.kicker];
    var bx = CFG.spot.x + 52, by = CFG.spot.y + 26;
    ctx.save();
    ctx.translate(bx, by);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -30); ctx.lineTo(-8, 0); ctx.moveTo(5, -30); ctx.lineTo(10, 0); ctx.stroke();
    ctx.fillStyle = team.color;
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-13, -58, 26, 32, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('9', 0, -36);
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath(); ctx.arc(0, -66, 9, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 球：白色带黑斑，飞行时旋转；影子在地面
  function drawBall(ctx) {
    var b = S.ball;
    // 影子
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(b.shadowX, b.shadowY, 20 * b.shadowScale, 6 * b.shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // 球体
    var r = 15 * b.scale;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
    for (var i = 0; i < 5; i++) {
      var a = i * Math.PI * 2 / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 准星：红圈 + 十字，仅瞄准阶段显示
  function drawCrosshair(ctx, now) {
    if (S.phase !== 'aim') return;
    var x = S.aim.x, y = S.aim.y;
    var pulse = 1 + Math.sin(now / 240) * 0.12;
    var r = 17 * pulse;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r - 7, y); ctx.lineTo(x - r + 3, y);
    ctx.moveTo(x + r - 3, y); ctx.lineTo(x + r + 7, y);
    ctx.moveTo(x, y - r - 7); ctx.lineTo(x, y - r + 3);
    ctx.moveTo(x, y + r - 3); ctx.lineTo(x, y + r + 7);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  }

  // 进球大字：GOAL! 闪烁放大
  function drawCelebration(ctx, now) {
    if (S.phase !== 'result' || !S.lastResult || S.lastResult.outcome !== 'goal') return;
    if (now > S.resultUntil) return;
    var t = 1 - (S.resultUntil - now) / 1500;   // 0→1
    var scale = t < 0.25 ? 0.6 + (t / 0.25) * 0.6 : 1.2 - (t - 0.25) * 0.12;
    ctx.save();
    ctx.translate(CFG.canvasW / 2, 250);
    ctx.scale(scale, scale);
    ctx.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 1;
    ctx.font = '900 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#7f1d1d';
    ctx.strokeText('GOAL!', 0, 0);
    ctx.fillStyle = '#fde047';
    ctx.fillText('GOAL!', 0, 0);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('进球！', 0, 46);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // 主绘制入口：main.js 每帧调用
  function draw(ctx, now) {
    ctx.save();
    // 屏幕震动
    if (now < S.shakeUntil) {
      var m = 9;
      ctx.translate(Util.rand(-m, m), Util.rand(-m, m));
    }
    World.draw(ctx, now);
    drawShooter(ctx);
    drawKeeper(ctx);
    drawBall(ctx);
    drawCrosshair(ctx, now);
    drawConfetti(ctx);
    drawCelebration(ctx, now);
    ctx.restore();
  }

  return {
    draw: draw,
    spawnConfetti: spawnConfetti,
    updateConfetti: updateConfetti
  };
})();
