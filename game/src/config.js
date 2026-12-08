'use strict';
/* ============================================================
 * config.js — 全局配置与共享状态
 * 只放“数值 + 状态 + 纯工具函数”，不含任何绘制/逻辑。
 * 其他模块都通过全局 CFG / S / Util 访问。
 * ============================================================ */

var CFG = {
  canvasW: 960,
  canvasH: 600,

  // 球队
  teams: {
    RED: {
      key: 'RED', name: '红队', short: '红',
      color: '#e63946', dark: '#a91f2b', light: '#ff6b76',
      shooters: ['红队 7号', '红队 9号', '红队 10号', '红队 11号', '红队 8号']
    },
    BLUE: {
      key: 'BLUE', name: '蓝队', short: '蓝',
      color: '#2563eb', dark: '#1d4ed8', light: '#60a5fa',
      shooters: ['蓝队 7号', '蓝队 9号', '蓝队 10号', '蓝队 11号', '蓝队 8号']
    }
  },
  keeperColor: '#facc15',      // 守门员球衣：黄色，好认
  keeperDark: '#a16207',

  // 赛制
  rounds: 5,                   // 常规轮次：每队 5 轮
  shotTimeLimit: 10,           // 每轮射门限时（秒），超时算失手
  flightMs: 580,               // 球飞行时长（毫秒）

  // 场地坐标（画布 960x600）
  goal:    { x: 270, y: 170, w: 420, h: 180 },  // 主球门：底线 y=350
  farGoal: { x: 405, y: 126, w: 150, h: 48 },   // 远端小球门
  spot:    { x: 480, y: 520 },                  // 罚球点
  aimBounds: { xMin: 215, xMax: 745, yMin: 140, yMax: 405 }, // 准星活动范围

  // 守门员 AI 难度参数
  keeper: {
    baseX: 480, baseY: 330,     // 门线站位
    reach: 78,                  // 扑救有效半径（像素）
    reactMin: 0.12,             // 反应延迟下限（秒）
    reactMax: 0.42,             // 反应延迟上限（秒）
    diveMs: 520,                // 鱼跃耗时（毫秒）
    postMargin: 14              // 距门框多近算“击中门框”
  },
  difficulty: {
    cornerSafe: 46              // 距门柱 <46px 的死角，守门员基本够不到
  }
};

/* 共享状态 S：整场比赛唯一事实来源，main.js 拥有推进权 */
var S = {
  phase: 'start',              // start | aim | flight | result | end
  scores: { RED: 0, BLUE: 0 },
  kicks:  { RED: 0, BLUE: 0 }, // 各队已罚球数
  round: 1,                    // 常规轮次 1..5
  suddenDeath: false,
  sdRound: 0,                  // 突然死亡轮次
  kicker: 'RED',               // 当前主罚队
  queue: [],                   // 待罚顺序，元素为 'RED' | 'BLUE'
  kickCount: 0,

  aim: { x: 480, y: 235 },     // 准星位置
  ball: { x: 480, y: 520, scale: 1, rot: 0,
          shadowX: 480, shadowY: 520, shadowScale: 1 },
  keeper: { x: 480, y: 330, diveX: 480, diveY: 300,
            diving: false, progress: 0, lean: 0,
            gloveX: 480, gloveY: 290 },

  shot: null,                  // { target, outcome, dive, start, duration }
  timeLeft: CFG.shotTimeLimit,
  kickStartedAt: 0,
  clockSec: 0,                 // 比赛时钟（秒），从 00:00 往上走
  lastResult: null,            // { outcome, team, shooter, label, sub }
  resultUntil: 0,

  confetti: [],                // 彩带粒子
  shakeUntil: 0,               // 屏幕震动截止时间戳
  cheerUntil: 0,               // 看台欢呼截止时间戳
  muted: false,
  shooterGoals: {},            // 射手名 -> 进球数
  log: [],                     // 每罚记录 { round, team, shooter, outcome }
  winner: null                 // 'RED' | 'BLUE' | null
};

/* 纯工具函数 */
var Util = {
  clamp: function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); },
  rand: function (lo, hi) { return lo + Math.random() * (hi - lo); },
  randi: function (lo, hi) { return Math.floor(Util.rand(lo, hi + 1)); },
  pick: function (arr) { return arr[Math.floor(Math.random() * arr.length)]; },
  lerp: function (a, b, t) { return a + (b - a) * t; },
  easeOutCubic: function (t) { return 1 - Math.pow(1 - t, 3); },
  easeOutQuad: function (t) { return 1 - (1 - t) * (1 - t); },
  dist: function (x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); },
  fmtClock: function (sec) {
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return (m < 10 ? '0' + m : '' + m) + ':' + (s < 10 ? '0' + s : '' + s);
  }
};
