'use strict';
/* ============================================================
 * audio.js — WebAudio 合成音效
 * 管：哨声、踢球声、欢呼声、扑救闷响、按钮音、静音开关。
 * 全部用 Oscillator / Noise 合成，零外部音频文件。
 * AudioContext 在第一次用户手势时创建（浏览器自动播放策略）。
 * ============================================================ */

var AudioSys = (function () {
  var ctx = null;
  var master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = S.muted ? 0 : 0.9;
      master.connect(ctx.destination);
      return true;
    } catch (e) {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure() || S.muted) return;
    var t0 = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, filterFreq, vol, delay, q) {
    if (!ensure() || S.muted) return;
    var t0 = ctx.currentTime + (delay || 0);
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq || 1000;
    f.Q.value = q || 0.8;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.4, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  // 哨声：两短一长（开场哨）
  function whistle() {
    tone(2200, 0.22, 'square', 0.12);
    tone(2200, 0.22, 'square', 0.12, null, 0.28);
    tone(2350, 0.55, 'square', 0.14, null, 0.56);
  }
  // 短哨（单声，判罚/结束用）
  function whistleShort() { tone(2200, 0.3, 'square', 0.12); }

  // 踢球声：低频下坠 + 噪声冲击
  function kick() {
    tone(160, 0.14, 'sine', 0.5, 55);
    noiseBurst(0.09, 900, 0.35);
  }

  // 欢呼声：人群噪声 swell + 零星口哨
  function cheer() {
    noiseBurst(1.4, 1100, 0.5, 0, 0.5);
    noiseBurst(1.1, 1600, 0.25, 0.15, 0.6);
    tone(1800, 0.3, 'sine', 0.05, 2400, 0.2);
    tone(2100, 0.25, 'sine', 0.04, 1700, 0.55);
  }

  // 扑救闷响
  function thud() {
    tone(95, 0.18, 'sine', 0.5, 45);
    noiseBurst(0.12, 300, 0.3);
  }

  // 按钮音
  function click() { tone(660, 0.07, 'sine', 0.18); }

  function setMuted(m) {
    S.muted = !!m;
    if (master) master.gain.value = S.muted ? 0 : 0.9;
  }
  function toggleMuted() { setMuted(!S.muted); return S.muted; }

  return {
    ensure: ensure,
    whistle: whistle,
    whistleShort: whistleShort,
    kick: kick,
    cheer: cheer,
    thud: thud,
    click: click,
    setMuted: setMuted,
    toggleMuted: toggleMuted
  };
})();
