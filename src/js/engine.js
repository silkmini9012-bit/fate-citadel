/* FATE CITADEL — deterministic combat engine (no DOM) */
(function (global) {
  'use strict';
  var F = global.FATE;

  function mulberry32(a) {
    a = a >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function fin(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }

  var RARITY_W = [0.52, 0.30, 0.13, 0.044, 0.006];

  function Game(opts) {
    opts = opts || {};
    this.seed = (opts.seed || Date.now()) >>> 0;
    this.rng = mulberry32(this.seed);
    this.events = [];
    this.onEvent = opts.onEvent || null;
    this.reset();
  }

  Game.prototype.reset = function () {
    this.phase = 'title';         // title | play | clear | bless | over | pause
    this.wave = 1;
    this.souls = 50;
    this.runes = 3;
    this.gate = 100;
    this.gateMax = 100;
    this.board = new Array(12).fill(null);
    this.uid = 1;
    this.enemies = [];
    this.shots = [];
    this.spawnQueue = [];
    this.spawnT = 0;
    this.boss = null;
    this.bossPending = false;
    this.bossIntro = 0;
    this.waveActive = false;
    this.nextWaveT = 0;
    this.time = 0;
    this.pityRare = 0;
    this.pityLegend = 0;
    this.gambleFail = 0;
    this.bless = { atk: 0, aspd: 0, soul: 0, crit: 0, cost: 0, rune: 0 };
    this.autoSummon = false;
    this.autoMerge = false;
    this.autoTimer = 0;
    this.mergeTimer = 0;
    this.kills = 0;
    this.waveKills = 0;
    this.streak = 0;
    this.streakT = 0;
    this.combo = 0;
    this.comboT = 0;
    this.rewarded = {};
    // v1.5 돌발 이벤트 (원터치)
    this.chest = null;      // { x, y, life, maxLife }
    this.chestPlan = null;  // { t } 웨이브 중 등장 예약
    this.chestCount = 0;    // 이번 판에서 등장한 상자 수 (최대 3)
    this.deal = null;       // { life, maxLife }
    this.dealCd = 0;
    this.dealCount = 0;
    this.synSig = '';
    this.stats = { summons: 0, merges: 0, mythics: 0, best: 0, dmg: 0, leaked: 0, chests: 0, deals: 0 };
    this.tutorial = false;
    this.lastStand = false;
    this.mercy = false;
    this.paused = false;
    this.events.length = 0;
  };

  Game.prototype.emit = function (e) {
    this.events.push(e);
    if (this.onEvent) { try { this.onEvent(e); } catch (err) { /* ignore */ } }
  };

  Game.prototype.drain = function () {
    var out = this.events;
    this.events = [];
    return out;
  };

  Game.prototype.summonCost = function () {
    return Math.max(4, 9 - this.bless.cost);
  };

  Game.prototype.emptySlots = function () {
    var a = [];
    for (var i = 0; i < 12; i++) if (!this.board[i]) a.push(i);
    return a;
  };

  Game.prototype.boardCount = function () {
    var n = 0;
    for (var i = 0; i < 12; i++) if (this.board[i]) n++;
    return n;
  };

  Game.prototype.rollRarity = function () {
    this.pityRare++; this.pityLegend++;
    var r;
    if (this.pityLegend >= 40) { r = 3; this.pityLegend = 0; this.pityRare = 0; }
    else if (this.pityRare >= 10) {
      r = this.rng() < 0.28 ? 3 : (this.rng() < 0.45 ? 2 : 1);
      if (r === 3) this.pityLegend = 0;
      this.pityRare = 0;
    } else {
      r = 0;
      var x = this.rng();
      if (x < RARITY_W[4]) r = 4;
      else if (x < RARITY_W[4] + RARITY_W[3]) r = 3;
      else if (x < RARITY_W[4] + RARITY_W[3] + RARITY_W[2]) r = 2;
      else if (x < RARITY_W[4] + RARITY_W[3] + RARITY_W[2] + RARITY_W[1]) r = 1;
      else r = 0;
      if (r >= 3) this.pityLegend = 0;
      if (r >= 1) this.pityRare = 0;
    }
    return r;
  };

  Game.prototype.pickHero = function (rarity) {
    var pool = F.SUMMON_POOL[clamp(rarity, 0, 4)];
    return pool[Math.floor(this.rng() * pool.length) % pool.length];
  };

  Game.prototype.addUnit = function (heroId, rank, slot) {
    slot = (typeof slot === 'number' && slot >= 0 && slot < 12) ? slot : null;
    if (slot === null) {
      var e = this.emptySlots();
      if (!e.length) return null;
      slot = e[Math.floor(this.rng() * e.length) % e.length];
    }
    if (this.board[slot]) return null;
    var u = {
      uid: this.uid++, hero: heroId, rank: rank || 1, slot: slot,
      cd: 0.25 + this.rng() * 0.4, born: this.time, atkAnim: 0, fxT: 0
    };
    this.board[slot] = u;
    return u;
  };

  Game.prototype.weakestSlot = function () {
    var best = -1, score = 1e9;
    for (var i = 0; i < 12; i++) {
      var u = this.board[i];
      if (!u || u.rank > 1) continue;
      var sc = F.unitRarity(u) * 10 + (u.hero === 'shield' ? -0.5 : 0);
      if (sc < score) { score = sc; best = i; }
    }
    return best;
  };

  Game.prototype.summon = function () {
    if (this.phase !== 'play' && this.phase !== 'title') return { ok: false, why: 'phase' };
    if (this.souls < this.summonCost()) return { ok: false, why: 'souls' };
    if (!this.emptySlots().length) {
      var ws = this.weakestSlot();
      if (ws < 0) return { ok: false, why: 'full' };
      var removed = this.board[ws];
      this.board[ws] = null;
      var refund = 0;
      this.souls += refund;
      var pp = F.slotPos(ws);
      this.emit({ t: 'replace', slot: ws, hero: removed.hero, gain: refund, x: pp.x, y: pp.y });
    }
    var r = this.rollRarity();
    var heroId = this.pickHero(r);
    var u = this.addUnit(heroId, 1);
    if (!u) return { ok: false, why: 'full' };
    this.souls -= this.summonCost();
    this.stats.summons++;
    this.emit({ t: 'summon', hero: heroId, rarity: F.unitRarity(u), slot: u.slot, uid: u.uid });
    return { ok: true, unit: u, rarity: F.unitRarity(u) };
  };

  Game.prototype.forceSummon = function (heroId) {
    if (!this.emptySlots().length) return null;
    var u = this.addUnit(heroId, 1);
    if (u) { this.stats.summons++; this.emit({ t: 'summon', hero: heroId, rarity: F.unitRarity(u), slot: u.slot, uid: u.uid }); }
    return u;
  };

  Game.prototype.sell = function (slot) {
    var u = this.board[slot];
    if (!u) return false;
    var gain = 8 + u.rank * 4;
    this.board[slot] = null;
    this.souls += gain;
    this.emit({ t: 'sell', slot: slot, gain: gain, x: F.slotPos(slot).x, y: F.slotPos(slot).y });
    return true;
  };

  Game.prototype.mergeGroups = function () {
    var groups = {};
    for (var i = 0; i < 12; i++) {
      var u = this.board[i];
      if (!u || u.rank >= 5) continue;
      var k = u.hero + '|' + u.rank;
      (groups[k] = groups[k] || []).push(u);
    }
    var ready = [];
    for (var g in groups) if (groups[g].length >= 3) ready.push(groups[g]);
    return ready;
  };

  Game.prototype.mergePossible = function () {
    return this.mergeGroups().length > 0;
  };

  /* ---------- v1.5 시너지 ---------- */
  Game.prototype.synergyList = function () {
    var counts = {};
    for (var i = 0; i < 12; i++) {
      var u = this.board[i];
      if (!u) continue;
      var h = F.HEROES[u.hero];
      if (h && h.syn) counts[h.syn] = (counts[h.syn] || 0) + 1;
    }
    var out = [];
    for (var j = 0; j < F.SYNERGIES.length; j++) {
      var s = F.SYNERGIES[j];
      var n = counts[s.tag] || 0;
      if (n >= s.need) out.push({ def: s, n: n });
    }
    return out;
  };

  Game.prototype.synergySig = function () {
    var list = this.synergyList();
    var s = '';
    for (var i = 0; i < list.length; i++) s += list[i].def.id + ':' + list[i].n + ';';
    return s;
  };

  Game.prototype.syn = function (kind) {
    var list = this.synergyList(), v = 0;
    for (var i = 0; i < list.length; i++) if (list[i].def.kind === kind) v += list[i].def.v;
    return v;
  };

  Game.prototype.mergeAll = function () {
    var groups = this.mergeGroups();
    if (!groups.length) return { ok: false, count: 0 };
    var merges = 0;
    for (var gi = 0; gi < groups.length; gi++) {
      var list = groups[gi].sort(function (a, b) { return a.slot - b.slot; });
      while (list.length >= 3) {
        var a = list.shift(), b = list.shift(), c = list.shift();
        this.board[b.slot] = null; this.board[c.slot] = null;
        a.rank += 1;
        a.cd = Math.min(a.cd, 0.3);
        a.fxT = 1.0;
        merges++;
        this.stats.merges++;
        this.runes += 1 + this.bless.rune;
        var p = F.slotPos(a.slot);
        this.emit({ t: 'merge', slot: a.slot, from: [b.slot, c.slot], rank: a.rank, hero: a.hero,
          rarity: F.unitRarity(a), x: p.x, y: p.y });
      }
    }
    if (merges) {
      this.combo = Math.min(9, this.combo + merges);
      this.comboT = 3.0;
      this.emit({ t: 'combo', n: this.combo });
    }
    return { ok: merges > 0, count: merges };
  };

  Game.prototype.recipeProgress = function () {
    var out = [];
    for (var i = 0; i < F.RECIPES.length; i++) {
      var r = F.RECIPES[i], got = [], need = [];
      var used = {};
      for (var j = 0; j < r.parts.length; j++) {
        var pid = r.parts[j], found = null;
        for (var k = 0; k < 12; k++) {
          var u = this.board[k];
          if (u && u.hero === pid && u.rank >= 2 && !used[k]) { found = u; used[k] = 1; break; }
        }
        if (found) got.push(found); else need.push(pid);
      }
      out.push({ recipe: r, have: got.length, total: r.parts.length, need: need, units: got, ready: need.length === 0 });
    }
    return out;
  };

  Game.prototype.awaken = function (recipeId) {
    var prog = this.recipeProgress();
    for (var i = 0; i < prog.length; i++) {
      if (prog[i].recipe.id !== recipeId || !prog[i].ready) continue;
      var units = prog[i].units;
      var slot = units[0].slot;
      var minRank = 9;
      for (var j = 0; j < units.length; j++) { minRank = Math.min(minRank, units[j].rank); this.board[units[j].slot] = null; }
      var rank = minRank >= 3 ? 2 : 1;
      var u = this.addUnit(prog[i].recipe.out, rank, slot);
      this.stats.mythics++;
      var p = F.slotPos(slot);
      this.emit({ t: 'awaken', hero: prog[i].recipe.out, name: F.HEROES[prog[i].recipe.out].name, x: p.x, y: p.y, rank: rank });
      return { ok: true, unit: u };
    }
    return { ok: false };
  };

  var GAMBLE = [
    { key: 'safe',     name: '안전한 계약', cost: 1, table: [[2, 0.60], [1, 0.40]] },
    { key: 'venture',  name: '모험가의 계약', cost: 2, table: [[3, 0.25], [2, 0.45], [1, 0.30]] },
    { key: 'abyss',    name: '심연의 계약', cost: 3, table: [[4, 0.08], [3, 0.30], [2, 0.62]] }
  ];
  Game.prototype.gambleInfo = GAMBLE;

  Game.prototype.gamble = function (key) {
    var tier = null;
    for (var i = 0; i < GAMBLE.length; i++) if (GAMBLE[i].key === key) tier = GAMBLE[i];
    if (!tier) return { ok: false, why: 'tier' };
    if (this.runes < tier.cost) return { ok: false, why: 'runes' };
    if (this.phase !== 'play') return { ok: false, why: 'phase' };
    this.runes -= tier.cost;
    var x = this.rng(), acc = 0, rarity = 0;
    for (var j = 0; j < tier.table.length; j++) {
      acc += tier.table[j][1];
      if (x <= acc) { rarity = tier.table[j][0]; break; }
      rarity = tier.table[j][0];
    }
    if (key === 'abyss') {
      if (this.gambleFail >= 5 && this.rng() < 0.04) rarity = 4;
      if (rarity === 4) this.gambleFail = 0; else this.gambleFail++;
    }
    var heroId = this.pickHero(rarity);
    var placed = null;
    if (this.emptySlots().length) placed = this.addUnit(heroId, 1);
    if (!placed) { this.souls += 26; }
    this.emit({ t: 'gamble', key: key, rarity: rarity, hero: heroId, won: true, souls: placed ? 0 : 26 });
    return { ok: true, rarity: rarity, hero: heroId, placed: !!placed };
  };

  Game.prototype.setBlessing = function (id) {
    for (var i = 0; i < F.BLESSINGS.length; i++) {
      var b = F.BLESSINGS[i];
      if (b.id !== id) continue;
      if (b.kind === 'atk') this.bless.atk += b.v;
      else if (b.kind === 'aspd') this.bless.aspd += b.v;
      else if (b.kind === 'soul') this.bless.soul += b.v;
      else if (b.kind === 'crit') this.bless.crit += b.v;
      else if (b.kind === 'cost') this.bless.cost += b.v;
      else if (b.kind === 'heal') this.gate = Math.min(this.gateMax, this.gate + b.v);
      else if (b.kind === 'rune') { this.runes += b.v; this.bless.rune += 1; }
      break;
    }
    this.phase = 'play';
    this.nextWaveT = 2.2;
    this.pendingWave = this.wave + 1;
  };

  Game.prototype.startWave = function (w) {
    w = Math.max(1, Math.floor(fin(w, 1)));
    var info = F.waveInfo(w);
    this.wave = w;
    this.waveActive = true;
    this.chest = null;
    this.deal = null;
    this.chestPlan = null;
    if (this.chestCount < 3 && w >= 2 && this.rng() < (this.mercy ? 0.34 : 0.28)) {
      this.chestPlan = { t: 3.5 + this.rng() * 6 };
    }
    this.waveKills = 0;
    this.rewarded = {};
    this.spawnQueue = [];
    var pool = F.wavePool(w);
    var n = info.n;
    for (var i = 0; i < n; i++) {
      var kind = pool[Math.floor(this.rng() * pool.length) % pool.length];
      this.spawnQueue.push({ kind: kind, elite: (w >= 5 && i > 2 && i % 6 === 0), info: info });
    }
    if (this.rng() < 0.42) {
      var ti = Math.floor(this.rng() * Math.max(1, this.spawnQueue.length));
      this.spawnQueue.splice(ti, 0, { kind: 'goblin', treasure: true, info: info });
    }
    this.spawnT = 1.2;
    this.bossPending = !!info.boss;
    this.bossIntro = 0;
    this.emit({ t: 'wave', w: w, boss: !!info.boss });
    if (info.boss) this.emit({ t: 'bossWarn' });
  };

  Game.prototype.spawnEnemy = function (kind, elite, info, treasure) {
    var m = F.MONSTERS[kind] || F.MONSTERS.goblin;
    var hp = m.hp * (info ? info.hp : 1) * (elite ? 1.9 : 1) * (F.BAL ? F.BAL.hp : 1) * (this.mercy ? 0.86 : 1);
    var e = {
      uid: this.uid++, kind: kind, elite: !!elite,
      hp: hp, maxHp: hp, x: 408 + this.rng() * 40,
      y: F.STAGE.enemyY + (this.rng() * 10 - 5),
      spd: m.spd * (elite ? 0.9 : 1), dmg: m.dmg, size: m.size * (elite ? 1.18 : 1),
      slow: 0, hitT: 0, boss: !!m.boss, armor: m.armor || 1, souls: m.souls, treasure: !!treasure
    };
    if (treasure) { e.hp = e.maxHp = hp * 0.55; e.spd = m.spd * 1.55; e.size = m.size * 0.82; e.souls = 6; }
    if (m.boss) { e.y = F.STAGE.bossY; e.x = 440; this.boss = e; this.emit({ t: 'boss', name: m.name }); }
    this.enemies.push(e);
    return e;
  };

  Game.prototype.damage = function (e, amount, crit, src) {
    if (!e || e.hp <= 0) return 0;
    var dmg = amount * (e.armor || 1);
    if (!isFinite(dmg) || dmg < 0) dmg = 0;
    e.hp -= dmg;
    e.hitT = 0.12;
    if (!e.boss && !(F.MONSTERS[e.kind] || {}).siege) e.x = Math.min(430, e.x + (crit ? 5 : 1.6));
    this.stats.dmg += dmg;
    this.emit({ t: 'hit', x: e.x, y: e.y - e.size * 0.72, amount: dmg, crit: crit });
    if (e.hp <= 0) this.kill(e);
    return dmg;
  };

  Game.prototype.kill = function (e) {
    if (e.dead) return;
    e.dead = true;
    this.kills++; this.waveKills++;
    var gain = Math.round(e.souls * (1 + this.bless.soul));
    this.souls += gain;
    this.streak++; this.streakT = 1.6;
    this.combo = Math.min(99, this.combo + 1); this.comboT = 1.8;
    if (e.treasure) { this.runes += 2; gain += 4; this.souls += 4; }
    this.emit({ t: 'kill', x: e.x, y: e.y, kind: e.kind, souls: gain, boss: e.boss, elite: e.elite, combo: this.combo, treasure: !!e.treasure });
    if (e.boss) this.boss = null;
    if (this.waveKills === 5 && !this.rewarded.k5) { this.rewarded.k5 = 1; this.souls += 2; this.emit({ t: 'streak', n: 5 }); }
    if (this.waveKills === 10 && !this.rewarded.k10) { this.rewarded.k10 = 1; this.souls += 4; this.emit({ t: 'streak', n: 10 }); }
    if (this.waveKills === 20 && !this.rewarded.k20) { this.rewarded.k20 = 1; this.runes += 1; this.emit({ t: 'streak', n: 20 }); }
  };

  Game.prototype.targetsNear = function (target, radius, max) {
    var list = [];
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.hp <= 0) continue;
      var dx = e.x - target.x, dy = (e.y - 20) - (target.y - 20);
      if (dx * dx + dy * dy <= radius * radius) list.push(e);
    }
    list.sort(function (a, b) { return a.x - b.x; });
    return max ? list.slice(0, max) : list;
  };

  Game.prototype.frontEnemies = function (max) {
    var list = this.enemies.filter(function (e) { return e.hp > 0; });
    list.sort(function (a, b) { return a.x - b.x; });
    return max ? list.slice(0, max) : list;
  };

  Game.prototype.heroAttack = function (u) {
    var h = F.HEROES[u.hero];
    if (!h) return;
    var target = this.frontEnemies(1)[0];
    if (!target) return;
    var base = F.unitAtk(u) * (1 + this.bless.atk) * (1 + this.syn('atk'));
    var critC = 0.08 + (u.hero === 'shadow' ? 0.25 : 0) + this.bless.crit;
    var crit = this.rng() < critC;
    var critMult = 2 + this.syn('critdmg');
    var dmg = base * (crit ? critMult : 1);
    var p = F.slotPos(u.slot);
    var ex = target.x, ey = target.y - target.size * 0.55;
    var heavy = (h.fx === 'pierce' || h.fx === 'meteor' || h.fx === 'judgement' || h.fx === 'blizzard');
    u.atkAnim = crit ? 0.16 : (heavy ? 0.13 : 0.09);
    u.atkAmt = crit ? 9 : (heavy ? 6 : 3);
    u.atkDur = u.atkAnim;
    this.emit({ t: 'shot', style: h.fx, x: p.x, y: p.y - 24, tx: ex, ty: ey, crit: crit, hero: u.hero, amt: u.atkAmt, dur: u.atkDur });

    switch (h.fx) {
      case 'slash':
      case 'bash':
        this.damage(target, dmg, crit);
        this.emit({ t: 'slash', x: ex, y: ey, crit: crit });
        break;
      case 'fire': {
        var list = this.targetsNear(target, 46, 9);
        this.emit({ t: 'blast', x: ex, y: ey, style: 'fire' });
        for (var i = 0; i < list.length; i++) this.damage(list[i], dmg * (list[i] === target ? 1 : 0.62), crit && list[i] === target);
        break;
      }
      case 'ice': {
        var l2 = this.targetsNear(target, 34, 6);
        this.emit({ t: 'blast', x: ex, y: ey, style: 'ice' });
        for (var j = 0; j < l2.length; j++) {
          this.damage(l2[j], dmg * (l2[j] === target ? 1 : 0.45), crit && l2[j] === target);
          if (!F.MONSTERS[l2[j].kind].noSlow) l2[j].slow = Math.max(l2[j].slow, 2.2);
        }
        break;
      }
      case 'chain': {
        var l3 = this.targetsNear(target, 150, 3);
        if (!l3.length) l3 = [target];
        this.emit({ t: 'chain', pts: l3.map(function (e) { return { x: e.x, y: e.y - e.size * 0.55 }; }), x: p.x, y: p.y - 24 });
        var share = [1, 0.75, 0.55];
        for (var k = 0; k < l3.length; k++) this.damage(l3[k], dmg * share[Math.min(k, 2)], crit && k === 0);
        break;
      }
      case 'holy': {
        var l4 = this.targetsNear(target, 64, 9);
        this.emit({ t: 'blast', x: ex, y: ey, style: 'holy' });
        for (var m = 0; m < l4.length; m++) this.damage(l4[m], dmg * 0.9, crit);
        this.gate = Math.min(this.gateMax, this.gate + 2);
        break;
      }
      case 'pierce': {
        var l5 = this.frontEnemies(2);
        this.emit({ t: 'pierce', x: p.x, y: p.y - 26, tx: l5.length ? l5[l5.length - 1].x : ex, ty: ey });
        for (var n = 0; n < l5.length; n++) this.damage(l5[n], dmg * (n === 0 ? 1 : 0.7), crit && n === 0);
        break;
      }
      case 'meteor': {
        var l6 = this.targetsNear(target, 78, 10);
        this.emit({ t: 'meteor', x: ex, y: ey, big: true });
        for (var q = 0; q < l6.length; q++) this.damage(l6[q], dmg, crit);
        break;
      }
      case 'blizzard': {
        this.emit({ t: 'blizzard', x: ex, y: ey });
        for (var r2 = 0; r2 < this.enemies.length; r2++) {
          var e2 = this.enemies[r2];
          if (e2.hp <= 0) continue;
          this.damage(e2, dmg * 0.5, false);
          if (!F.MONSTERS[e2.kind].noSlow) e2.slow = Math.max(e2.slow, 2.7);
        }
        break;
      }
      case 'judgement': {
        var l7 = this.targetsNear(target, 96, 12);
        this.emit({ t: 'judgement', x: ex, y: ey });
        for (var s = 0; s < l7.length; s++) this.damage(l7[s], dmg * 0.85, crit && s === 0);
        this.gate = Math.min(this.gateMax, this.gate + 3);
        break;
      }
      default:
        this.damage(target, dmg, crit);
    }
  };

  Game.prototype.updateWave = function (dt) {
    if (this.spawnQueue.length && !this.bossPending) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        var pack = 2 + (this.wave >= 4 ? 1 : 0) + (this.wave >= 10 ? 1 : 0);
        var firstInfo = this.spawnQueue[0].info || F.waveInfo(this.wave);
        for (var p = 0; p < pack && this.spawnQueue.length; p++) {
          var item = this.spawnQueue.shift();
          this.spawnEnemy(item.kind, item.elite, item.info || F.waveInfo(this.wave), item.treasure);
        }
        var baseGap = clamp(2.5 - this.wave * 0.06, 1.25, 2.5);
        this.spawnT = baseGap * (0.82 + this.rng() * 0.4);
        void firstInfo;
      }
    } else if (this.bossPending) {
      this.bossIntro += dt;
      if (this.bossIntro > 1.6) {
        this.bossPending = false;
        this.spawnEnemy('boss', false, F.waveInfo(this.wave));
        this.emit({ t: 'bossSpawn' });
      }
    }
  };

  Game.prototype.tick = function (dtRaw) {
    var dt = fin(dtRaw, 0);
    dt = clamp(dt, 0, 0.06);
    if (this.phase !== 'play') return;
    this.time += dt;

    if (this.autoSummon) {
      this.autoTimer -= dt;
      if (this.autoTimer <= 0) {
        this.autoTimer = 0.6;
        if (this.souls >= this.summonCost() && this.emptySlots().length) this.summon();
        if (this.autoMerge) this.mergeAll();
      }
    }

    this.updateWave(dt);
    this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    this.streakT -= dt; if (this.streakT <= 0) this.streak = 0;

    // v1.5 synergy signature (activation feedback)
    var synNow = this.synergySig();
    if (synNow !== this.synSig) {
      var was = {};
      var prevParts = this.synSig.split(';');
      for (var sp0 = 0; sp0 < prevParts.length; sp0++) {
        var kv = prevParts[sp0].split(':');
        if (kv[0]) was[kv[0]] = 1;
      }
      this.synSig = synNow;
      var listNow = this.synergyList();
      for (var sq = 0; sq < listNow.length; sq++) {
        if (!was[listNow[sq].def.id]) this.emit({ t: 'synergy', id: listNow[sq].def.id, name: listNow[sq].def.name });
      }
    }

    // v1.5 cursed chest / abyss deal timers
    var synSlow = this.syn('slow');
    if (this.chestPlan) {
      this.chestPlan.t -= dt;
      if (this.chestPlan.t <= 0) {
        this.chestPlan = null;
        if (!this.chest && this.chestCount < 3) {
          this.chest = { x: 250 + this.rng() * 90, y: 196 + this.rng() * 8, life: 4.0, maxLife: 4.0, wob: this.rng() * 6 };
          this.chestCount++;
          this.stats.chests = (this.stats.chests || 0) + 1;
          this.emit({ t: 'chestSpawn', x: this.chest.x, y: this.chest.y, life: this.chest.life });
        }
      }
    }
    if (this.chest) {
      this.chest.life -= dt;
      if (this.chest.life <= 0) {
        this.emit({ t: 'chestGone', x: this.chest.x, y: this.chest.y });
        this.chest = null;
      }
    }
    if (this.dealCd > 0) this.dealCd -= dt;
    if (this.deal) {
      this.deal.life -= dt;
      if (this.deal.life <= 0) {
        this.emit({ t: 'dealGone' });
        this.deal = null;
        this.dealCd = 12;
      }
    } else if (this.gate <= 35 && this.gate > 0 && this.runes >= 3 && this.dealCd <= 0 && !this.lastStand && this.phase === 'play') {
      this.deal = { life: 5.0, maxLife: 5.0 };
      this.dealCount++;
      this.stats.deals = (this.stats.deals || 0) + 1;
      this.emit({ t: 'dealShow', life: this.deal.life });
    }

    // enemies
    for (var i = this.enemies.length - 1; i >= 0; i--) {
      var e = this.enemies[i];
      if (e.dead || e.hp <= 0) { this.enemies.splice(i, 1); continue; }
      e.hitT = Math.max(0, e.hitT - dt);
      var sp = e.spd * (e.slow > 0 ? 0.45 : 1) * (1 - synSlow);
      if (e.slow > 0) e.slow -= dt;
      var mdef = F.MONSTERS[e.kind] || {};
      if (mdef.siege && e.x <= mdef.siege.range) {
        e.siegeT = (e.siegeT === undefined ? 1.0 : e.siegeT) - dt;
        if (e.siegeT <= 0) {
          e.siegeT = mdef.siege.every;
          var sd = Math.ceil(mdef.siege.dmg * F.waveInfo(this.wave).dmg * (1 - this.syn('guard')));
          this.emit({ t: 'siegeHit', x: e.x, y: e.y, amount: sd });
          if (!this.damageGate(sd)) return;
        }
        if (!mdef.siege.move) continue;
      }
      e.x -= sp * dt;
      if (e.x <= F.STAGE.gateX) {
        var dmg = Math.ceil((e.boss ? (this.mercy ? 26 : 32) : e.dmg) * F.waveInfo(this.wave).dmg * (1 - this.syn('guard')));
        this.enemies.splice(i, 1);
        if (e.boss) this.boss = null;
        this.stats.leaked++;
        this.emit({ t: 'leak', x: F.STAGE.gateX, y: e.y, amount: dmg, boss: e.boss });
        if (!this.damageGate(dmg)) return;
      }
    }

    // heroes
    for (var s = 0; s < 12; s++) {
      var u = this.board[s];
      if (!u) continue;
      u.atkAnim = Math.max(0, u.atkAnim - dt);
      u.fxT = Math.max(0, u.fxT - dt);
      u.cd -= dt;
      if (u.cd <= 0) {
        var before = this.enemies.length;
        this.heroAttack(u);
        var h = F.HEROES[u.hero];
        var iv = h.cd / ((1 + this.bless.aspd) * (1 + this.syn('aspd')));
        u.cd = this.enemies.length ? iv : 0.2;
        if (u.hero === 'shield' && this.time - (u.lastRepair || 0) > 9) {
          u.lastRepair = this.time;
          this.gate = Math.min(this.gateMax, this.gate + 1);
          this.emit({ t: 'repair', x: F.slotPos(s).x, y: F.slotPos(s).y });
        }
      }
    }

    if (this.waveActive && !this.spawnQueue.length && !this.bossPending && !this.enemies.length && !this.boss) {
      this.waveClear();
    }
  };

  Game.prototype.waveClear = function () {
    this.waveActive = false;
    if (this.chest) { this.emit({ t: 'chestGone', x: this.chest.x, y: this.chest.y }); this.chest = null; }
    if (this.deal) { this.emit({ t: 'dealGone' }); this.deal = null; this.dealCd = 8; }
    var reward = 22 + Math.floor(this.wave * 1.5);
    this.souls += reward;
    var isBoss = this.wave % 5 === 0;
    if (isBoss) { this.runes += 5; }
    this.emit({ t: 'clear', w: this.wave, reward: reward, runes: isBoss ? 5 : 0 });
    if (this.wave >= 15) this.stats.best = Math.max(this.stats.best, 15);
    if (this.wave === 15) {
      this.phase = 'victory';
      this.emit({ t: 'victory', w: this.wave, kills: this.kills, summons: this.stats.summons, mythics: this.stats.mythics });
      return;
    }
    if (this.wave % 3 === 0) {
      this.phase = 'bless';
      this.emit({ t: 'bless' });
    } else {
      this.phase = 'play';
      this.nextWaveT = 3.0;
      this.waveActive = false;
      this.pendingWave = this.wave + 1;
    }
  };

  Game.prototype.damageGate = function (amount) {
    this.gate -= amount;
    if (this.gate <= 0) {
      if (!this.lastStand) {
        this.lastStand = true;
        this.gate = 20;
        this.runes += 3;
        this.emit({ t: 'lastStand', gate: this.gate });
        return true;
      }
      this.gate = 0;
      this.gameOver();
      return false;
    }
    return true;
  };

  /* ---------- v1.5 원터치 돌발 이벤트 ---------- */
  Game.prototype.openChest = function () {
    if (this.phase !== 'play' || !this.chest) return { ok: false };
    var c = this.chest;
    this.chest = null;
    var boon = this.rng() < 0.5;
    if (boon) {
      this.runes += 3;
      this.souls += 30;
      this.emit({ t: 'chestResult', boon: true, x: c.x, y: c.y, runes: 3, souls: 30 });
    } else {
      var hurt = Math.ceil(6 * (1 - this.syn('guard')));
      if (this.gate <= 20) hurt = Math.max(1, Math.ceil(hurt * 0.5));   // 성문 20 이하: 6→3
      if (this.gate <= 10 && !this.lastStand) hurt = Math.min(hurt, Math.max(1, this.gate - 1)); // 마지막 가호 보호
      this.emit({ t: 'chestResult', boon: false, x: c.x, y: c.y, amount: hurt });
      if (!this.damageGate(hurt)) return { ok: true, boon: false };
    }
    return { ok: true, boon: boon };
  };

  Game.prototype.acceptDeal = function () {
    if (this.phase !== 'play' || !this.deal) return { ok: false };
    if (this.runes < 3) return { ok: false };
    this.runes -= 3;
    this.gate = Math.min(this.gateMax, this.gate + 25);
    this.deal = null;
    this.dealCd = 18;
    this.emit({ t: 'dealAccept', gate: this.gate });
    return { ok: true };
  };

  Game.prototype.declineDeal = function () {
    if (!this.deal) return false;
    this.deal = null;
    this.dealCd = 20;
    this.emit({ t: 'dealGone' });
    return true;
  };

  Game.prototype.gameOver = function () {
    this.phase = 'over';
    this.emit({ t: 'over', wave: this.wave });
  };

  Game.prototype.endlessOn = function () {
    this.phase = 'play';
    this.pendingWave = 16;
    this.nextWaveT = 2.0;
  };

  Game.prototype.resumeNextWave = function () {
    if (this.pendingWave) {
      var w = this.pendingWave;
      this.pendingWave = null;
      this.startWave(w);
    }
  };

  Game.prototype.tickBetween = function (dt) {
    dt = fin(dt, 0);
    if (this.phase !== 'play' || this.waveActive) return;
    if (!this.pendingWave) return;
    this.nextWaveT -= dt;
    if (this.nextWaveT <= 0) this.resumeNextWave();
  };

  Game.prototype.advance = function (dt) {
    if (this.phase !== 'play') return;
    this.tick(dt);
    if (!this.waveActive) this.tickBetween(dt);
  };

  global.FateGame = Game;
  global.FATE_GAMBLE = GAMBLE;
})(typeof globalThis !== 'undefined' ? globalThis : this);
