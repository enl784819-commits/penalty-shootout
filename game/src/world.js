'use strict';
/* ============================================================
 * world.js — 静态球场绘制
 * 管：看台 + 灯光、远端小球门、条纹草皮、中线、禁区线、
 * 罚球点、主球门（含球网）。不含球员/球/粒子。
 * crowd 预先生成一次，欢呼时整体起伏（不闪烁）。
 * ============================================================ */

var World = (function () {
  var crowd = [];
  var seed = 20261207;
  function srnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

  var crowdColors = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6',
                     '#e5e7eb', '#fb923c', '#a78bfa', '#facc15', '#38bdf8'];

  // 预生成看台观众点：行列排布，颜色随机，位置固定
  (function buildCrowd() {
    for (var row = 0; row < 5; row++) {
      for (var i = 0; i < 90; i++) {
        crowd.push({
          x: 28 + i * 10.4 + srnd() * 6,
          y: 22 + row * 18 + srnd() * 8,
          r: 3 + srnd() * 2.2,
          c: crowdColors[Math.floor(srnd() * crowdColors.length)],
          ph: srnd() * Math.PI * 2   // 欢呼起伏相位
        });
      }
    }
  })();

  function drawStands(ctx, now) {
    // 看台底色
    var g = ctx.createLinearGradient(0, 0, 0, 118);
    g.addColorStop(0, '#1e293b');
    g.addColorStop(1, '#334155');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CFG.canvasW, 118);

    // 看台横向隔档
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (var y = 18; y < 118; y += 18) ctx.fillRect(0, y, CFG.canvasW, 2);

    // 观众：进球欢呼时上下起伏
    var cheering = now < S.cheerUntil;
    for (var i = 0; i < crowd.length; i++) {
      var p = crowd[i];
      var dy = cheering ? Math.abs(Math.sin(now / 130 + p.ph)) * -7 : 0;
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y + dy, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 泛光灯柱 + 光晕
    drawFloodlight(ctx, 70, 0);
    drawFloodlight(ctx, 890, 0);
  }

  function drawFloodlight(ctx, x, y) {
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, 62); ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x - 26, 58, 52, 14);
    var glow = ctx.createRadialGradient(x, 66, 4, x, 66, 90);
    glow.addColorStop(0, 'rgba(255,255,200,0.55)');
    glow.addColorStop(1, 'rgba(255,255,200,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, 66, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef9c3';
    for (var i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.arc(x + i * 15, 65, 4, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 画一个带球网的球门（主/远端共用）
  function drawGoal(ctx, r, scale) {
    var postW = Math.max(3, 6 * scale);
    // 球网底：略深的半透明网面
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    // 网格
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    var step = 22 * scale;
    var x, y;
    for (x = r.x; x <= r.x + r.w + 1; x += step) {
      ctx.beginPath(); ctx.moveTo(x, r.y); ctx.lineTo(x, r.y + r.h); ctx.stroke();
    }
    for (y = r.y; y <= r.y + r.h + 1; y += step) {
      ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w, y); ctx.stroke();
    }
    // 门柱 + 横梁
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = postW;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r.x, r.y + r.h); ctx.lineTo(r.x, r.y);
    ctx.lineTo(r.x + r.w, r.y); ctx.lineTo(r.x + r.w, r.y + r.h);
    ctx.stroke();
    // 门柱底座阴影
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(r.x - 4, r.y + r.h - 2, 10, 4);
    ctx.fillRect(r.x + r.w - 6, r.y + r.h - 2, 10, 4);
  }

  function drawPitch(ctx) {
    // 条纹草皮：纵向交替绿条
    var stripeW = CFG.canvasW / 12;
    for (var i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#3aa655' : '#31984b';
      ctx.fillRect(i * stripeW, 118, stripeW + 1, CFG.canvasH - 118);
    }
    // 顶部光晕（灯光洒在草皮上）
    var sheen = ctx.createLinearGradient(0, 118, 0, 320);
    sheen.addColorStop(0, 'rgba(255,255,220,0.10)');
    sheen.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 118, CFG.canvasW, 202);

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;

    // 外边界
    ctx.strokeRect(28, 132, CFG.canvasW - 56, CFG.canvasH - 132 - 14);
    // 中线（横贯球场，位于罚球点后方，符合“中线”要求）
    ctx.beginPath(); ctx.moveTo(28, 566); ctx.lineTo(CFG.canvasW - 28, 566); ctx.stroke();

    // 禁区（大禁区）
    ctx.strokeRect(210, 350, 540, 210);
    // 小禁区
    ctx.strokeRect(330, 350, 300, 100);
    // 罚球弧：以罚球点为圆心，禁区线外的半圆弧
    ctx.beginPath();
    ctx.ellipse(480, 520, 120, 46, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // 球门线（加粗）
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(270, 350); ctx.lineTo(690, 350); ctx.stroke();
    ctx.lineWidth = 3;

    // 罚球点
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(CFG.spot.x, CFG.spot.y, 5, 0, Math.PI * 2); ctx.fill();
  }

  function draw(ctx, now) {
    drawStands(ctx, now);
    drawPitch(ctx);
    drawGoal(ctx, CFG.farGoal, 0.45);   // 远端小球门
    drawGoal(ctx, CFG.goal, 1);         // 主球门
  }

  return { draw: draw, drawGoal: drawGoal };
})();
