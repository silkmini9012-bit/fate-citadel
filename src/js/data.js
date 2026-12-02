/* FATE CITADEL — data definitions (no DOM) */
(function (global) {
  'use strict';

  var RARITY = [
    { key: 'common', name: '일반', color: '#a7adc0', glow: 'rgba(150,160,185,.55)', mult: 1.0 },
    { key: 'rare',   name: '희귀', color: '#5cb8ff', glow: 'rgba(70,170,255,.8)',  mult: 1.3 },
    { key: 'epic',   name: '영웅', color: '#c07bff', glow: 'rgba(180,110,255,.9)', mult: 1.75 },
    { key: 'legend', name: '전설', color: '#ffcf5c', glow: 'rgba(255,205,90,.95)', mult: 2.35 },
    { key: 'myth',   name: '신화', color: '#ff6070', glow: 'rgba(255,70,110,.95)', mult: 3.1 }
  ];

  var HEROES = {
    apprentice: { id: 'apprentice', name: '견습 검사', short: '검사', rarity: 0, atk: 7,  cd: 0.82, fx: 'slash',  art: 'hero_apprentice', flip: false, syn: 'blade',
      tag: '근접 · 연격', desc: '낡은 검을 쥔 마지막 지원병. 빠른 연격으로 앞선 적을 베어낸다.' },
    shield:     { id: 'shield',     name: '수호 방패병', short: '방패', rarity: 0, atk: 5,  cd: 1.0,  fx: 'bash',   art: 'hero_shield', flip: false, syn: 'guard',
      tag: '근접 · 성벽 수리', desc: '성문을 등지고 선 방패. 9초마다 성벽을 1 수리한다.' },
    flame:      { id: 'flame',      name: '화염 술사', short: '화염', rarity: 1, atk: 12, cd: 1.32, fx: 'fire',   art: 'hero_flame', flip: false, syn: 'flame',
      tag: '광역 · 폭발', desc: '성문을 태워버린 자의 불꽃을 다룬다. 착탄점 주변을 태운다.' },
    frost:      { id: 'frost',      name: '서리 궁수', short: '서리', rarity: 1, atk: 10, cd: 1.02, fx: 'ice',    art: 'hero_frost', flip: true, syn: 'frost',
      tag: '감속 · 관통', desc: '얼어붙은 화살로 적을 늦춘다. 느려진 적은 성문에 늦게 닿는다.' },
    storm:      { id: 'storm',      name: '번개 성기사', short: '번개', rarity: 2, atk: 20, cd: 1.42, fx: 'chain',  art: 'hero_storm', flip: false, syn: 'storm',
      tag: '연쇄 · 3인', desc: '창끝의 번개가 적 3인을 꿰뚫는다.' },
    shadow:     { id: 'shadow',     name: '암흑 암살자', short: '암살', rarity: 2, atk: 16, cd: 0.82, fx: 'slash',  art: 'hero_shadow', flip: false, syn: 'shadow',
      tag: '치명 25%', desc: '그림자에서 나타나 급소를 노린다. 치명타 확률이 두 배다.' },
    angel:      { id: 'angel',      name: '천상 대천사', short: '천사', rarity: 3, atk: 34, cd: 1.5,  fx: 'holy',   art: 'hero_angel', flip: false, syn: 'holy',
      tag: '광역 · 성벽 회복', desc: '성광이 적을 태우고 성문을 2 수리한다.' },
    dragon:     { id: 'dragon',     name: '용사냥꾼', short: '용사', rarity: 3, atk: 46, cd: 1.68, fx: 'pierce', art: 'hero_dragon', flip: false, syn: 'blade',
      tag: '관통 · 2인', desc: '용의 뼈로 벼린 대검. 앞선 적 둘을 한 번에 가른다.' },
    abyss:      { id: 'abyss',      name: '심연의 파멸자', short: '파멸', rarity: 4, atk: 74, cd: 1.45, fx: 'meteor', art: 'hero_abyss', flip: false, tint: 'red', syn: 'shadow',
      tag: '신화 · 유성 낙하', desc: '심연이 보낸 파멸. 모든 공격이 유성처럼 떨어진다.' },
    frostlord:  { id: 'frostlord',  name: '서리의 군주', short: '빙군', rarity: 4, atk: 66, cd: 1.45, fx: 'blizzard', art: 'hero_abyss', flip: false, tint: 'cyan', syn: 'frost',
      tag: '신화 · 빙결 폭풍', desc: '전장을 얼려버리는 군주. 맞은 적은 모두 얼어붙는다.' },
    judge:      { id: 'judge',      name: '황금의 심판자', short: '심판', rarity: 4, atk: 70, cd: 1.35, fx: 'judgement', art: 'hero_abyss', flip: false, tint: 'gold', syn: 'holy',
      tag: '신화 · 심판의 빛', desc: '빛의 기둥이 적을 심판하고 성문을 3 수리한다.' }
  };

  var HERO_LIST = ['apprentice', 'shield', 'flame', 'frost', 'storm', 'shadow', 'angel', 'dragon', 'abyss'];
  var SUMMON_POOL = [
    ['apprentice', 'shield'],
    ['flame', 'frost'],
    ['storm', 'shadow'],
    ['angel', 'dragon'],
    ['abyss']
  ];

  var MONSTERS = {
    goblin:   { id: 'goblin',   name: '고블린 약탈자', art: 'mon_goblin',   hp: 88,   spd: 58, dmg: 4,  size: 54, souls: 2, flip: true,  armor: 1 },
    skeleton: { id: 'skeleton', name: '해골 기사',   art: 'mon_skeleton', hp: 140,  spd: 48, dmg: 6,  size: 64, souls: 3, flip: true,  armor: 1 },
    wraith:   { id: 'wraith',   name: '망령',       art: 'mon_wraith',   hp: 100,  spd: 72, dmg: 4,  size: 52, souls: 3, flip: true,  armor: 1, noSlow: true, siege: { range: 386, every: 3.4, dmg: 2, move: true } },
    golem:    { id: 'golem',    name: '어둠의 골렘', art: 'mon_golem',    hp: 380,  spd: 30, dmg: 12, size: 78, souls: 6, flip: false, armor: 0.72 },
    boss:     { id: 'boss',     name: '심연의 마왕', art: 'mon_boss',     hp: 950, spd: 26, dmg: 20, size: 132, souls: 30, flip: false, armor: 0.88, boss: true }
  };

  var RECIPES = [
    { id: 'r1', out: 'abyss',     parts: ['flame', 'storm', 'shadow'],  name: '심연의 파멸자' },
    { id: 'r2', out: 'frostlord', parts: ['frost', 'shield', 'angel'],  name: '서리의 군주' },
    { id: 'r3', out: 'judge',     parts: ['apprentice', 'dragon', 'angel'], name: '황금의 심판자' }
  ];

  // ---- v1.5 영웅 시너지 (같은 계열 2기부터) ----
  var SYNERGIES = [
    { id: 'flame',  name: '화염 연쇄',   icon: '🔥', need: 2, tag: 'flame',  kind: 'atk',     v: 0.03, color: '#ff8a3a', desc: '모든 아군 공격력 +3%' },
    { id: 'storm',  name: '번개의 공명', icon: '⚡', need: 2, tag: 'storm',  kind: 'aspd',    v: 0.03, color: '#9fd4ff', desc: '모든 아군 공격 속도 +3%' },
    { id: 'frost',  name: '서리의 속박', icon: '❄', need: 2, tag: 'frost',  kind: 'slow',    v: 0.04, color: '#8fe6ff', desc: '적 이동 속도 -4%' },
    { id: 'holy',   name: '천상의 가호', icon: '✦', need: 2, tag: 'holy',   kind: 'guard',   v: 0.05, color: '#ffe9a0', desc: '성문 피해 -5%' },
    { id: 'shadow', name: '심연의 사냥', icon: '☠', need: 2, tag: 'shadow', kind: 'critdmg', v: 0.08, color: '#ff6070', desc: '치명타 피해 +8%' },
    { id: 'guard',  name: '철벽 진형',   icon: '▣', need: 2, tag: 'guard',  kind: 'guard',   v: 0.04, color: '#b9aed6', desc: '성문 피해 -4%' },
    { id: 'blade',  name: '검의 합창',   icon: '⚔', need: 2, tag: 'blade',  kind: 'atk',     v: 0.02, color: '#ded4f5', desc: '모든 아군 공격력 +2%' }
  ];

  var BLESSINGS = [
    { id: 'wrath',  name: '광전사의 맹세', icon: '⚔', desc: '모든 아군 공격력 +22%', kind: 'atk', v: 0.22 },
    { id: 'haste',  name: '질풍의 서약',   icon: '≫', desc: '모든 아군 공격 속도 +18%', kind: 'aspd', v: 0.18 },
    { id: 'greed',  name: '영혼의 탐욕',   icon: '◈', desc: '처치 소울 +50%', kind: 'soul', v: 0.5 },
    { id: 'wall',   name: '불멸의 성벽',   icon: '▣', desc: '성문 HP +18 즉시 회복', kind: 'heal', v: 18 },
    { id: 'thrift', name: '황금의 손길',   icon: '✧', desc: '소환 비용 -2', kind: 'cost', v: 2 },
    { id: 'fate',   name: '신의 가호',     icon: '✶', desc: '치명타 확률 +12%', kind: 'crit', v: 0.12 },
    { id: 'forge',  name: '합성의 축복',   icon: '⊕', desc: '즉시 마석 +2, 이번 판 합성 마석 +1', kind: 'rune', v: 2 }
  ];

  var BAL = { hp: 1.0, dmg: 1 };

  var CHAPTERS = [
    { name: '잿빛 성채', en: 'ASHEN CITADEL', tint: '#7b6bff' },
    { name: '핏빛 회랑', en: 'CRIMSON HALLS', tint: '#ff6a4a' },
    { name: '심연의 문', en: 'ABYSS GATE', tint: '#ff4d8d' }
  ];

  // wave: 1..15, then endless
  var HPM =    [1.00, 1.35, 1.80, 2.40, 3.30, 4.70, 6.00, 7.20, 8.10, 8.20, 9.20, 10.30, 10.90, 11.30, 11.60];
  var COUNT =  [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 21];
  var DMGM =   [0.50, 0.55, 0.60, 0.65, 0.80, 0.85, 0.90, 1.00, 1.05, 1.20, 1.25, 1.30, 1.40, 1.50, 1.70];

  function waveInfo(w) {
    if (w <= 15) {
      return { n: COUNT[w - 1], hp: HPM[w - 1], dmg: DMGM[w - 1], boss: (w % 5 === 0) };
    }
    var k = w - 15;
    return { n: 21 + k * 3, hp: 11.6 * Math.pow(1.20, k), dmg: 1.7 * Math.pow(1.04, k), boss: true, endless: true };
  }

  function wavePool(w) {
    if (w <= 2) return ['goblin'];
    if (w <= 4) return ['goblin', 'goblin', 'skeleton'];
    if (w <= 6) return ['goblin', 'skeleton', 'skeleton', 'wraith'];
    if (w <= 9) return ['skeleton', 'wraith', 'golem', 'goblin'];
    return ['skeleton', 'wraith', 'golem', 'golem', 'wraith'];
  }

  // stage coordinate helpers (logical 390x312 stage)
  var STAGE = { w: 390, h: 360, gateX: 84, enemyY: 190, bossY: 198 };
  function slotPos(slot) {
    var row = Math.floor(slot / 4), col = slot % 4;
    return { x: 78 + col * 84, y: 238 + row * 50 };
  }
  function rankPower(rank) { return 1 + 1.0 * (Math.max(1, rank) - 1); }
  function unitRarity(u) {
    var base = HEROES[u.hero] ? HEROES[u.hero].rarity : 0;
    return Math.min(4, base + (u.rank - 1));
  }
  function unitAtk(u) {
    var h = HEROES[u.hero];
    return h.atk * rankPower(u.rank);
  }

  global.FATE = {
    RARITY: RARITY, HEROES: HEROES, HERO_LIST: HERO_LIST, SUMMON_POOL: SUMMON_POOL,
    MONSTERS: MONSTERS, RECIPES: RECIPES, BLESSINGS: BLESSINGS, CHAPTERS: CHAPTERS, SYNERGIES: SYNERGIES,
    waveInfo: waveInfo, wavePool: wavePool, BAL: BAL, STAGE: STAGE, slotPos: slotPos,
    unitRarity: unitRarity, unitAtk: unitAtk, rankPower: rankPower
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
