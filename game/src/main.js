'use strict';
/* ============================================================
 * main.js — 状态机与比赛流程
 * 管：开始 → 瞄准 → 射门飞行 → 结算 → 结束；记分牌、比赛时钟、
 * 10 秒限时、轮次推进、突然死亡、最佳射手小结、重开。
 * 绘制交给 render.js / world.js，判定交给 shots.js。
 * ============================================================ */

var PEN = (function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var el = {
    scoreRed: document.getElementById('score-red'),
    scoreBlue: document.getElementById('score-blue'),
    roundLabel: document.getElementById('round-label'),
    clockLabel: document.getElementById('clock-label'),
    timerNum: document.getElementById('timer-num'),
    timerBar: document.getElementById('timer-bar'),
    kickerLabel: document.getElementById('kicker-label'),
    history: document.getElementById('history'),
    banner: document.getElementById('banner'),
    bannerLabel: document.getElementById('banner-label'),
    bannerSub: document.getElementById('banner-sub'),
    startScreen: document.getElementById('start-screen'),
    endScreen: document.getElementById('end-screen'),
    endTitle: document.getElementById('end-title'),
    endScore: document.getElementById('end-score'),
    endSummary: document.getElementById('end-summary'),
    startBtn: document.getElementById('start-btn'),
    againBtn: document.getElementById('again-btn'),
    shootBtn: document.getElementById('shoot-btn'),
    muteBtn: document.getElementById('mute-btn')
  };

  /* ---------- 赛程 ---------- */

  function buildQueue() {
    S.queue = [];
    for (var r = 0; r < CFG.rounds; r++) {
      S.queue.push('RED');
      S.queue.push('BLUE');
    }
  }

  function resetState() {
    S.scores = { RED: 0, BLUE: 0 };
    S.kicks = { RED: 0, BLUE: 0 };
    S.round = 1;
    S.suddenDeath = false;
    S.sdRound = 0;
    S.kicker = 'RED';
    S.kickCount = 0;
    S.clockSec = 0;
    S.shooterGoals = {};
    S.log = [];
    S.confetti = [];
    S.winner = null;
    S.lastResult = null;
    S.shot = null;
    buildQueue();
  }

  function currentShooterName() {
    var team = CFG.teams[S.kicker];
    var idx = S.kicks[S.kicker]; // 该队第几次主罚（0-based）
    return team.shooters[idx % team.shooters.length];
  }

  function setupKick(now) {
    S.phase = 'aim';
    S.timeLeft = CFG.shotTimeLimit;
    S.kickStartedAt = now;
    // 球回罚球点，守门员回门线中央
    S.ball = { x: CFG.spot.x, y: CFG.spot.y, scale: 1, rot: 0,
               shadowX: CFG.spot.x, shadowY: CFG.spot.y, shadowScale: 1 };
    S.keeper = { x: CFG.keeper.baseX, y: CFG.keeper.baseY,
                 diveX: CFG.keeper.baseX, diveY: CFG.keeper.baseY - 30,
                 diving: false, progress: 0, lean: 0,
                 gloveX: CFG.keeper.baseX, gloveY: CFG.keeper.baseY - 42 };
    S.aim = { x: 480, y: 235 };
    S.shot = null;
    hideBanner();
    updateHUD();
  }

  function start() {
    AudioSys.ensure();
    AudioSys.click();
    resetState();
    el.startScreen.classList.add('hidden');
    el.endScreen.classList.add('hidden');
    S.phase = 'aim';
    S.kicker = S.queue.shift();
    setupKick(performance.now());
    AudioSys.whistle();
    updateHUD();
  }

  function restart() { start(); }

  /* ---------- 射门 ---------- */

  function shoot() {
    if (S.phase !== 'aim') return;
    var target = { x: S.aim.x, y: S.aim.y };
    var dive = Shots.decideKeeper();
    var outcome = Shots.judge(target, dive);
    S.shot = { target: target, outcome: outcome, dive: dive,
               start: performance.now(), duration: CFG.flightMs };
    S.phase = 'flight';
    S.keeper.diving = true;
    S.keeper.diveX = dive.diveX;
    S.keeper.diveY = dive.diveY;
    AudioSys.kick();
  }

  // 超时：不等球飞，直接按失手结算
  function timeoutKick(now) {
    finishKick('timeout', now);
  }

  function finishKick(outcome, now) {
    var team = S.kicker;
    var shooter = currentShooterName();
    S.kicks[team]++;
    S.kickCount++;
    if (outcome === 'goal') {
      S.scores[team]++;
      S.shooterGoals[shooter] = (S.shooterGoals[shooter] || 0) + 1;
    }
    var t = Shots.OUTCOME_TEXT[outcome];
    S.lastResult = {
      outcome: outcome, team: team, shooter: shooter,
      label: t.label, en: t.en, cls: t.cls
    };
    S.log.push({ round: S.suddenDeath ? 'SD' + S.sdRound : S.round,
                 team: team, shooter: shooter, outcome: outcome });

    if (outcome === 'goal') {
      Render.spawnConfetti(CFG.goal.x + CFG.goal.w / 2, CFG.goal.y + 60, 130);
      S.shakeUntil = now + 350;
      S.cheerUntil = now + 1600;
      AudioSys.cheer();
    } else if (outcome === 'saved') {
      AudioSys.thud();
    } else {
      AudioSys.whistleShort();
    }

    showBanner(t.label + ' ' + t.en,
      CFG.teams[team].name + ' · ' + shooter + '（' + S.scores.RED + ' - ' + S.scores.BLUE + '）',
      t.cls);
    S.phase = 'result';
    S.resultUntil = now + 1500;
    updateHUD();
  }

  /* ---------- 轮次推进 ---------- */

  function nextKick(now) {
    if (S.queue.length === 0) {
      if (S.scores.RED === S.scores.BLUE) {
        // 平局：突然死亡，一轮定胜负（每队各罚一球）
        S.suddenDeath = true;
        S.sdRound++;
        S.queue.push('RED');
        S.queue.push('BLUE');
      } else {
        endMatch();
        return;
      }
    }
    S.kicker = S.queue.shift();
    if (!S.suddenDeath) {
      S.round = Math.min(CFG.rounds,
        Math.floor((S.kicks.RED + S.kicks.BLUE) / 2) + 1);
    }
    setupKick(now);
  }

  function bestShooterLine() {
    var names = Object.keys(S.shooterGoals);
    if (names.length === 0) return '本场无人破门，最佳射手空缺。';
    var best = names[0];
    for (var i = 1; i < names.length; i++) {
      if (S.shooterGoals[names[i]] > S.shooterGoals[best]) best = names[i];
    }
    return '最佳射手：' + best + '（' + S.shooterGoals[best] + ' 球）';
  }

  function endMatch() {
    S.phase = 'end';
    hideBanner();
    S.winner = S.scores.RED > S.scores.BLUE ? 'RED' : 'BLUE';
    var w = CFG.teams[S.winner];
    var l = CFG.teams[S.winner === 'RED' ? 'BLUE' : 'RED'];
    el.endTitle.textContent = '🏆 ' + w.name + '获胜！';
    el.endTitle.style.color = w.color;
    el.endScore.textContent = S.scores.RED + ' - ' + S.scores.BLUE;
    var conv = function (team) {
      var k = S.kicks[team] || 1;
      return Math.round(S.scores[team] / k * 100) + '%';
    };
    el.endSummary.innerHTML =
      '<p>' + bestShooterLine() + '</p>' +
      '<p>红队：' + S.scores.RED + ' / ' + S.kicks.RED + ' 罚进，命中率 ' + conv('RED') + '</p>' +
      '<p>蓝队：' + S.scores.BLUE + ' / ' + S.kicks.BLUE + ' 罚进，命中率 ' + conv('BLUE') + '</p>' +
      (S.suddenDeath ? '<p>本场打入突然死亡，第 ' + S.sdRound + ' 轮分出胜负。</p>'
                     : '<p>常规 5 轮结束，未进入突然死亡。</p>') +
      '<p class="dim">败方 ' + l.name + ' 下次再战！</p>';
    el.endScreen.classList.remove('hidden');
    AudioSys.whistle();
    AudioSys.cheer();
    updateHUD();
  }

  /* ---------- HUD ---------- */

  function showBanner(label, sub, cls) {
    el.bannerLabel.textContent = label;
    el.bannerSub.textContent = sub || '';
    el.banner.className = 'banner show ' + (cls || '');
    el.banner.classList.remove('hidden');
  }
  function hideBanner() {
    el.banner.classList.add('hidden');
    el.banner.className = 'banner hidden';
  }

  function updateHUD() {
    el.scoreRed.textContent = S.scores.RED;
    el.scoreBlue.textContent = S.scores.BLUE;
    el.roundLabel.textContent = S.suddenDeath
      ? '突然死亡 · 第 ' + S.sdRound + ' 轮'
      : '第 ' + S.round + ' / ' + CFG.rounds + ' 轮';
    el.clockLabel.textContent = Util.fmtClock(S.clockSec);
    var team = CFG.teams[S.kicker];
    el.kickerLabel.textContent = '主罚：' + team.name;
    el.kickerLabel.style.color = team.color;
    el.timerNum.textContent = Math.ceil(S.timeLeft);
    el.timerBar.style.width = (S.timeLeft / CFG.shotTimeLimit * 100) + '%';
    el.timerBar.style.background = S.timeLeft <= 3 ? '#ef4444' : '#22c55e';
    el.shootBtn.disabled = S.phase !== 'aim';
    // 罚球记录：● 进球 / ✕ 失手（扑出、打偏、门框、超时）
    var dots = '';
    for (var i = 0; i < S.log.length; i++) {
      var e = S.log[i];
      var c = e.team === 'RED' ? '#e63946' : '#2563eb';
      dots += '<span class="dot" style="color:' + c + '" title="' +
        e.shooter + '：' + Shots.OUTCOME_TEXT[e.outcome].label + '">' +
        (e.outcome === 'goal' ? '●' : '✕') + '</span>';
    }
    el.history.innerHTML = dots || '<span class="dim">尚未罚球</span>';
  }

  /* ---------- 主循环 ---------- */

  var lastNow = performance.now();
  var lastClockSec = -1;

  function loop(now) {
    var rawDt = (now - lastNow) / 1000;
    var dt = Math.min(0.05, rawDt);
    lastNow = now;

    // 比赛时钟：用真实流逝时间累积（不受帧率抖动/慢帧影响）
    if (S.phase === 'aim' || S.phase === 'flight' || S.phase === 'result') {
      S.clockSec += rawDt;
      var cs = Math.floor(S.clockSec);
      if (cs !== lastClockSec) {
        lastClockSec = cs;
        el.clockLabel.textContent = Util.fmtClock(S.clockSec);
      }
    }

    if (S.phase === 'aim') {
      // 10 秒限时
      S.timeLeft = CFG.shotTimeLimit - (now - S.kickStartedAt) / 1000;
      if (S.timeLeft <= 0) {
        S.timeLeft = 0;
        updateHUD();
        timeoutKick(now);
      } else {
        el.timerNum.textContent = Math.ceil(S.timeLeft);
        el.timerBar.style.width = (S.timeLeft / CFG.shotTimeLimit * 100) + '%';
        el.timerBar.style.background = S.timeLeft <= 3 ? '#ef4444' : '#22c55e';
      }
    } else if (S.phase === 'flight' && S.shot) {
      var elapsed = now - S.shot.start;
      var t = Util.clamp(elapsed / S.shot.duration, 0, 1);
      var bp = Shots.ballAt(t, CFG.spot, S.shot.target);
      S.ball.x = bp.x; S.ball.y = bp.y;
      S.ball.scale = bp.scale; S.ball.rot = bp.rot;
      S.ball.shadowX = bp.shadowX; S.ball.shadowY = bp.shadowY;
      S.ball.shadowScale = bp.shadowScale;
      var kp = Shots.keeperAt(elapsed, S.shot.dive);
      S.keeper.x = kp.x; S.keeper.y = kp.y;
      S.keeper.lean = kp.lean;
      S.keeper.gloveX = kp.gloveX; S.keeper.gloveY = kp.gloveY;
      S.keeper.progress = kp.progress;
      if (t >= 1) {
        var outcome = S.shot.outcome;
        S.shot = null;
        finishKick(outcome, now);
      }
    } else if (S.phase === 'result') {
      if (now >= S.resultUntil) nextKick(now);
    }

    Render.updateConfetti(dt);
    Render.draw(ctx, now);
    requestAnimationFrame(loop);
  }

  /* ---------- 接线 ---------- */

  el.startBtn.addEventListener('click', start);
  el.againBtn.addEventListener('click', restart);
  el.muteBtn.addEventListener('click', function () {
    AudioSys.ensure();
    var m = AudioSys.toggleMuted();
    el.muteBtn.textContent = m ? '🔇 已静音' : '🔊 音效开';
    if (!m) AudioSys.click();
  });
  Input.bind(canvas);
  Input.bindShootButton(el.shootBtn);
  updateHUD();
  requestAnimationFrame(loop);

  // 供自动化验证读取状态（不影响玩法）
  window.__penalty = {
    S: S, CFG: CFG, PEN: null, // PEN 在 return 后补
    phase: function () { return S.phase; },
    scores: function () { return { RED: S.scores.RED, BLUE: S.scores.BLUE }; },
    aim: function (x, y) {
      S.aim.x = Util.clamp(x, CFG.aimBounds.xMin, CFG.aimBounds.xMax);
      S.aim.y = Util.clamp(y, CFG.aimBounds.yMin, CFG.aimBounds.yMax);
    }
  };

  var api = { start: start, shoot: shoot, restart: restart,
              toggleMute: AudioSys.toggleMuted };
  window.__penalty.PEN = api;
  return api;
})();
