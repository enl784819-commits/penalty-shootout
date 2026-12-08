'use strict';
/* ============================================================
 * input.js — 输入
 * 管：鼠标移动瞄准 / 点击射门、手指拖动瞄准 / 松手射门、
 * 键盘方向键移动准星 + 空格/回车射门、“射门”按钮。
 * 只改 S.aim、只调 PEN.shoot()，不做判定、不做绘制。
 * ============================================================ */

var Input = (function () {
  var canvas = null;

  function toGameCoords(clientX, clientY) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (clientX - r.left) / r.width * CFG.canvasW,
      y: (clientY - r.top) / r.height * CFG.canvasH
    };
  }

  function setAim(p) {
    if (S.phase !== 'aim') return;
    S.aim.x = Util.clamp(p.x, CFG.aimBounds.xMin, CFG.aimBounds.xMax);
    S.aim.y = Util.clamp(p.y, CFG.aimBounds.yMin, CFG.aimBounds.yMax);
  }

  function bind(canvasEl) {
    canvas = canvasEl;

    // 鼠标：移动瞄准，按下射门
    canvas.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;   // 触摸走下面的拖动逻辑
      setAim(toGameCoords(e.clientX, e.clientY));
    });
    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') {
        setAim(toGameCoords(e.clientX, e.clientY));
        return;                                // 触摸：按下只瞄准，松手才射
      }
      setAim(toGameCoords(e.clientX, e.clientY));
      if (window.PEN) window.PEN.shoot();
    });
    // 手指：拖动瞄准，松手射门
    canvas.addEventListener('pointerup', function (e) {
      if (e.pointerType !== 'touch') return;
      setAim(toGameCoords(e.clientX, e.clientY));
      if (window.PEN) window.PEN.shoot();
    });
    canvas.addEventListener('pointercancel', function () { /* 忽略 */ });
    // 阻止触摸拖动时页面滚动
    canvas.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });

    // 键盘：方向键移动准星，空格 / 回车射门
    window.addEventListener('keydown', function (e) {
      if (S.phase !== 'aim') {
        // 结束画面按回车也能重开，开始画面按回车开始
        if ((e.key === 'Enter' || e.key === ' ') && window.PEN) {
          if (S.phase === 'start') window.PEN.start();
          else if (S.phase === 'end') window.PEN.restart();
        }
        return;
      }
      var step = e.shiftKey ? 26 : 12;
      var moved = true;
      if (e.key === 'ArrowLeft') S.aim.x -= step;
      else if (e.key === 'ArrowRight') S.aim.x += step;
      else if (e.key === 'ArrowUp') S.aim.y -= step;
      else if (e.key === 'ArrowDown') S.aim.y += step;
      else moved = false;
      if (moved) {
        e.preventDefault();
        S.aim.x = Util.clamp(S.aim.x, CFG.aimBounds.xMin, CFG.aimBounds.xMax);
        S.aim.y = Util.clamp(S.aim.y, CFG.aimBounds.yMin, CFG.aimBounds.yMax);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (window.PEN) window.PEN.shoot();
      }
    });
  }

  // “射门”大按钮（手机点按）
  function bindShootButton(btn) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (window.PEN) window.PEN.shoot();
    });
  }

  return { bind: bind, bindShootButton: bindShootButton, setAim: setAim };
})();
