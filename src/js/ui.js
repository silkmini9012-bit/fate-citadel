/* FATE CITADEL — UI, tutorial, input, persistence */
(function (global) {
  'use strict';
  var F = global.FATE;
  var $ = function (id) { return document.getElementById(id); };
  var ASSETS = {};
  var SAVE_KEY = 'fatecitadel.save.v1';
  var save = { best: 0, summons: 0, codex: {}, sound: true, auto: false, tutDone: false, runs: 0 };

  try {
    var raw = global.localStorage && global.localStorage.getItem(SAVE_KEY);
    if (raw) {
      var o = JSON.parse(raw);
      for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) save[k] = o[k];
    }
  } catch (e) { /* ignore */ }

  function persist() {
    try { global.localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
  }

  var G, R, A, last = 0, paused = false, running = false;
  var tut = { active: false, step: 0, timers: [] };
  var lastBoardSig = '';
  var lastGate = -1, lastSouls = -1, lastRunes = -1, lastTag = '';
  var jackpotTimer = null, toastTimer = null, bannerTimer = null, hitstop = 0;
  var selectedSlot = -1;

  /* ---------------- asset loading ---------------- */
  function loadAssets(cb) {
    var src = global.ASSET_SRC || {};
    var keys = Object.keys(src);
    if (!keys.length) { cb(); return; }
    var n = 0, fired = false;
    function tick() { if (++n >= keys.length && !fired) { fired = true; cb(); } }
    keys.forEach(function (key) {
      var im = new Image();
      im.onload = function () { ASSETS[key] = im; tick(); };
      im.onerror = function () { tick(); };
      im.src = src[key];
    });
    setTimeout(function () { if (!fired) { fired = true; cb(); } }, 4000);
  }

  /* ---------------- helpers ---------------- */
  function waveLabel(w) {
    if (w <= 15) return Math.ceil(w / 5) + '-' + (((w - 1) % 5) + 1);
    return '∞-' + (w - 15);
  }
  function chapterName(w) {
    if (w > 15) return '끝없는 밤';
    return F.CHAPTERS[Math.min(2, Math.floor((w - 1) / 5))].name;
  }
  function heroArt(h) {
    if (h.tint === 'cyan') return ASSETS.hero_abyss_cyan || ASSETS.hero_abyss;
    if (h.tint === 'gold') return ASSETS.hero_abyss_gold || ASSETS.hero_abyss;
    return ASSETS[h.art] || null;
  }
  function artFor(heroId) {
    var h = F.HEROES[heroId];
    return h ? heroArt(h) : null;
  }
  function heroImgSrc(heroId) { return (global.ASSET_SRC || {})[tintKey(heroId)] || ''; }
  function tintKey(heroId) {
    var h = F.HEROES[heroId];
    if (!h) return '';
    if (h.tint === 'cyan') return 'hero_abyss_cyan';
    if (h.tint === 'gold') return 'hero_abyss_gold';
    return h.art;
  }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 1900);
  }
  function sfx(n) { if (A) A.play(n); }
  function vibrate(ms) {
    try { if (navigator.vibrate && save.sound) navigator.vibrate(ms); } catch (e) { /* ignore */ }
  }
  function setText(el, v) { if (el && el.textContent !== String(v)) el.textContent = v; }

  /* ---------------- board ---------------- */
  function ensureBoardDom() {
    var b = $('board');
    if (b.childElementCount === 12) return;
    b.innerHTML = '';
    for (var i = 0; i < 12; i++) {
      var d = document.createElement('div');
      d.className = 'card empty';
      d.dataset.slot = i;
      b.appendChild(d);
    }
  }

  function boardSignature() {
    var s = '';
    for (var i = 0; i < 12; i++) {
      var u = G.board[i];
      s += u ? (u.hero + u.rank) : '.';
    }
    return s;
  }

  function updateBoard(force) {
    var sig = boardSignature();
    if (!force && sig === lastBoardSig) return;
    var prev = lastBoardSig;
    lastBoardSig = sig;
    ensureBoardDom();
    var b = $('board');
    for (var i = 0; i < 12; i++) {
      var u = G.board[i];
      var cell = b.children[i];
      if (!u) {
        cell.className = 'card empty';
        cell.innerHTML = '';
        continue;
      }
      var h = F.HEROES[u.hero];
      var rq = F.RARITY[F.unitRarity(u)];
      var isNew = prev.charAt(i) !== sig.charAt(i) && prev.charAt(i) === '.';
      cell.className = 'card has' + (isNew ? ' fly' : '') + (selectedSlot === i ? ' sel' : '');
      cell.style.setProperty('--rc', rq.color);
      cell.style.setProperty('--rg', rq.glow);
      var stars = '';
      for (var s = 0; s < u.rank; s++) stars += '★';
      var src = heroImgSrc(u.hero);
      cell.innerHTML =
        '<img class="art" src="' + src + '" alt="">' +
        '<div class="rk">' + stars + '</div>' +
        '<div class="rq"></div>' +
        '<div class="nm">' + (u.rank >= 4 ? '★' : '') + h.short + (u.rank >= 5 ? ' MAX' : '') + '</div>';
    }
  }

  /* ---------------- HUD ---------------- */
  function syncHud(force) {
    var w = waveLabel(G.wave);
    if (force || w !== lastTag) { setText($('stageTag'), w); lastTag = w; }
    if (force || G.souls !== lastSouls) { setText($('souls'), Math.floor(G.souls)); lastSouls = G.souls; }
    if (force || G.runes !== lastRunes) { setText($('runes'), Math.floor(G.runes)); lastRunes = G.runes; }
    if (force || G.gate !== lastGate) {
      $('gateFill').style.width = Math.max(0, Math.min(100, G.gate / G.gateMax * 100)) + '%';
      setText($('gateNum'), '성문 ' + Math.max(0, Math.ceil(G.gate)));
      lastGate = G.gate;
    }
    var cost = G.summonCost();
    var sub = $('btnSummon').querySelector('.sub');
    if (sub) {
      var txt = String(cost);
      if (sub.lastChild && sub.lastChild.nodeType === 3) sub.lastChild.nodeValue = txt;
      else sub.appendChild(document.createTextNode(txt));
      sub.classList.toggle('no', G.souls < cost);
    }
    var groups = G.mergeGroups();
    var canMerge = groups.length > 0;
    $('btnMerge').classList.toggle('ready', canMerge);
    var cnt = 0;
    for (var i = 0; i < groups.length; i++) cnt += Math.floor(groups[i].length / 3);
    setText($('mergeBadge'), cnt);
    setText($('mergeSub'), canMerge ? '즉시 승급' : '같은 영웅 3');
    var cheapest = 1;
    setText($('gambleCost'), cheapest);
    $('btnGamble').classList.toggle('ready', G.runes >= 1);

    // boss bar
    var bb = $('bossBar');
    if (G.boss && G.boss.hp > 0) {
      bb.classList.add('show');
      setText($('bossName'), F.MONSTERS[G.boss.kind].name);
      var pct = Math.max(0, G.boss.hp / G.boss.maxHp);
      $('bossFill').style.transform = 'scaleX(' + pct.toFixed(3) + ')';
      setText($('bossHp'), Math.ceil(pct * 100) + '%');
    } else bb.classList.remove('show');

    // combo
    var cb = $('combo');
    if (G.combo >= 3 && G.phase === 'play') {
      cb.classList.add('show');
      setText(cb.querySelector('.n'), G.combo);
    } else cb.classList.remove('show');

    // recipe
    updateRecipe();
    // auto
    var ab = $('autoBtn');
    if (!save.auto) {
      ab.classList.add('locked'); ab.classList.remove('on');
      setText(ab.querySelector('.lk'), '1-5 잠금');
    } else {
      ab.classList.remove('locked');
      ab.classList.toggle('on', !!G.autoSummon);
      setText(ab.querySelector('.lk'), G.autoSummon ? '가동' : '대기');
    }
  }

  function updateRecipe() {
    var prog = G.recipeProgress();
    var ready = null, best = null;
    for (var i = 0; i < prog.length; i++) {
      if (prog[i].ready && !ready) ready = prog[i];
      if (!best || prog[i].have > best.have) best = prog[i];
    }
    var bar = $('recipeBar');
    if (ready) {
      bar.classList.add('ready');
      setText($('recipeText'), '각성 가능 · ' + ready.recipe.name);
      setText($('recipeCount'), '터치');
      bar.dataset.recipe = ready.recipe.id;
    } else {
      bar.classList.remove('ready');
      bar.dataset.recipe = '';
      var src = best || prog[0];
      if (!src) return;
      var miss = src.need.length ? F.HEROES[src.need[0]].short : '';
      setText($('recipeText'), '각성 · ' + F.HEROES[src.recipe.out].name + (miss ? ' · ' + miss + ' 필요' : ''));
      setText($('recipeCount'), src.have + '/' + src.total);
    }
  }

  /* ---------------- banners & overlays ---------------- */
  function banner(big, small, boss) {
    var el = $('waveBanner');
    el.querySelector('.big').textContent = big;
    el.querySelector('.small').textContent = small;
    el.classList.toggle('boss', !!boss);
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  function showCutIn(opt) {
    var jp = $('jackpot');
    jp.classList.toggle('myth', !!opt.myth);
    setText($('jpTag'), opt.tag || 'LEGENDARY');
    setText($('jpName'), opt.name || '');
    setText($('jpSub'), opt.sub || '');
    var src = opt.hero ? heroImgSrc(opt.hero) : '';
    var img = $('jpImg');
    if (src) { img.src = src; img.style.display = ''; } else { img.style.display = 'none'; }
    jp.classList.add('show');
    sfx(opt.myth ? 'myth' : 'jackpot');
    vibrate(opt.myth ? [30, 40, 60] : 30);
    clearTimeout(jackpotTimer);
    jackpotTimer = setTimeout(function () { jp.classList.remove('show'); }, opt.myth ? 2100 : 1500);
  }

  function showBlessing() {
    var pool = F.BLESSINGS.slice();
    var picks = [];
    for (var i = 0; i < 3 && pool.length; i++) {
      var idx = Math.floor(Math.random() * pool.length);
      picks.push(pool.splice(idx, 1)[0]);
    }
    var row = $('blessRow');
    row.innerHTML = '';
    picks.forEach(function (b) {
      var btn = document.createElement('button');
      btn.className = 'bl';
      btn.innerHTML = '<div class="ic">' + b.icon + '</div><div class="bd"><div class="bn">' + b.name + '</div><div class="bx">' + b.desc + '</div></div>';
      btn.onclick = function () {
        G.setBlessing(b.id);
        $('blessing').classList.remove('show');
        sfx('click');
        syncHud(true);
        banner('운명이 바뀐다', b.name);
      };
      row.appendChild(btn);
    });
    $('blessing').classList.add('show');
    sfx('unlock');
    if (global.DEV_AUTO) {
      setTimeout(function () {
        var first = row.querySelector('.bl');
        if (first && $('blessing').classList.contains('show')) first.click();
      }, 400);
    }
  }

  function hideTransient() {
    $('jackpot').classList.remove('show');
    $('gambleSheet').classList.remove('show');
    $('cardSheet').classList.remove('show');
    paused = false;
  }

  function showVictory(e) {
    hideTransient();
    save.best = Math.max(save.best || 0, 15);
    persist();
    setText($('vicKills'), e.kills);
    setText($('vicSummons'), e.summons);
    setText($('vicMyth'), e.mythics);
    $('victory').classList.add('show');
    sfx('clear');
    vibrate([40, 60, 40, 60]);
  }

  function showGameOver() {
    hideTransient();
    save.runs = (save.runs || 0) + 1;
    var reached = G.wave;
    if (reached > (save.best || 0)) { save.best = reached; }
    persist();
    setText($('goSub'), waveLabel(reached) + ' 에서 성문이 무너졌다');
    setText($('goWave'), waveLabel(reached));
    setText($('goKills'), G.kills);
    setText($('goSummons'), G.stats.summons);
    setText($('goMyth'), G.stats.mythics);
    $('gameover').classList.add('show');
    sfx('over');
  }

  /* ---------------- game event reaction ---------------- */
  function onGameEvents(evs) {
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i];
      switch (e.t) {
        case 'wave':
          banner('웨이브 ' + waveLabel(e.w), chapterName(e.w), false);
          sfx('click');
          break;
        case 'bossWarn':
          banner('심연이 깨어났다', '성문을 부수는 자', true);
          sfx('boss');
          break;
        case 'clear':
          banner('웨이브 클리어', '+' + e.reward + ' 소울' + (e.runes ? ' · 마석 +' + e.runes : ''));
          sfx('clear');
          if (e.w === 5 && !save.auto) {
            save.auto = true; persist();
            setTimeout(function () {
              banner('보스 격파', '자동 전투 해금 · 상단 자동을 켜라');
              sfx('unlock');
              toast('자동 소환·합성이 해금됐다!');
            }, 700);
          }
          break;
        case 'bless':
          showBlessing();
          break;
        case 'over':
          showGameOver();
          break;
        case 'summon':
          sfx('summon');
          if (!save.codex[e.hero]) { save.codex[e.hero] = 1; persist(); }
          if (e.rarity >= 3) {
            showCutIn({ tag: F.RARITY[e.rarity].name, name: F.HEROES[e.hero].name, sub: e.rarity >= 4 ? '신화 소환!' : '전설 소환!', hero: e.hero, myth: e.rarity >= 4 });
          }
          updateBoard();
          break;
        case 'merge':
          sfx('merge');
          if (e.rank >= 3) setTimeout(function () { sfx('rank'); }, 120);
          vibrate(12);
          updateBoard();
          if (G.stats.merges === 1) toast('합성 성공! 마석 +1 · 도박으로 더 높은 등급에 도전');
          break;
        case 'awaken':
          showCutIn({ tag: 'MYTHIC AWAKEN', name: e.name, sub: '세 영혼이 하나로 공명했다', hero: e.hero, myth: true });
          updateBoard();
          break;
        case 'leak':
          sfx('gate');
          vibrate(20);
          break;
        case 'replace':
          toast('소환진 교체 · +' + e.gain + ' 소울');
          updateBoard(true);
          break;
        case 'sell':
          sfx('click');
          updateBoard();
          toast('정화 +' + e.gain + ' 소울');
          break;
        case 'streak':
          toast('연속 처치 ' + e.n + '! 보상 획득');
          sfx('unlock');
          break;
        case 'hit':
          if (e.crit) { hitstop = Math.max(hitstop, 0.045); sfx('crit'); }
          else if (Math.random() < 0.1) sfx('hit');
          break;
        case 'kill':
          if (e.boss) hitstop = Math.max(hitstop, 0.16);
          if (e.treasure) { toast('황금 고블린 처치! 마석 +2'); sfx('unlock'); }
          break;
        case 'boss':
          sfx('boss');
          vibrate([20, 30, 40]);
          break;
        case 'siegeHit':
          sfx('gate');
          break;
        case 'victory':
          showVictory(e);
          break;
        case 'lastStand':
          banner('성채가 버틴다', '마지막 가호 · 성문 20 · 마석 +3');
          sfx('myth');
          vibrate([20, 40, 20]);
          break;
      }
    }
  }

  /* ---------------- tutorial ---------------- */
  function clearTutTimers() {
    tut.timers.forEach(function (t) { clearTimeout(t); });
    tut.timers = [];
  }

  function tutTarget(sel) {
    ['btnSummon', 'btnMerge', 'btnGamble', 'pauseBtn', 'autoBtn'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.classList.remove('tut-target');
      el.style.pointerEvents = '';
    });
    if (sel) {
      var t = $(sel);
      if (t) { t.classList.add('tut-target'); t.style.pointerEvents = 'auto'; }
      ['btnSummon', 'btnMerge', 'btnGamble'].forEach(function (id) {
        if (id !== sel) { var x = $(id); if (x) x.style.pointerEvents = 'none'; }
      });
    }
  }

  function setTutStep(step) {
    tut.step = step;
    var c = $('coach');
    c.classList.add('show');
    c.querySelector('.step').textContent = 'STEP ' + step + ' / 3';
    if (step === 1) {
      c.querySelector('.txt').innerHTML = '<b>소환</b>을 눌러 영웅을 불러라.<br>같은 영웅 3명이 모이면 합성할 수 있다.';
      tutTarget('btnSummon');
    } else if (step === 2) {
      c.querySelector('.txt').innerHTML = '영웅이 모였다! <b>합성</b>을 눌러<br>한 단계 위 등급으로 승급하라.';
      tutTarget('btnMerge');
    } else if (step === 3) {
      c.querySelector('.txt').innerHTML = '마석으로 <b>도박</b>을 돌려라.<br>운명을 걸면 전설이 나올지도 모른다.';
      tutTarget('btnGamble');
    } else {
      c.classList.remove('show');
      tutTarget(null);
    }
  }

  function endTutorial(silent) {
    clearTutTimers();
    tut.active = false;
    save.tutDone = true; persist();
    tutTarget(null);
    $('coach').classList.remove('show');
    if (!silent) toast('전투 개시!');
    if (!G.waveActive && !G.pendingWave) G.startWave(1);
  }

  function beginTutorial() {
    tut.active = true;
    G.phase = 'play';
    G.souls = 50; G.runes = 3;
    G.tutorial = true;
    // two slow goblins for immediate life on the bridge
    try {
      var g1 = G.spawnEnemy('goblin', false, { hp: 0.5, dmg: 0.15 });
      var g2 = G.spawnEnemy('goblin', false, { hp: 0.5, dmg: 0.15 });
      if (g1) { g1.x = 330; g1.spd = 13; g1.hp = 16; g1.maxHp = 16; }
      if (g2) { g2.x = 280; g2.spd = 13; g2.hp = 16; g2.maxHp = 16; }
    } catch (e) { /* ignore */ }
    setTutStep(1);
    syncHud(true);
  }

  function tutorialSummon() {
    if (!tut.active || tut.step !== 1) return false;
    if (G.emptySlots().length < 3) return false;
    G.souls -= G.summonCost();
    G.forceSummon('apprentice');
    updateBoard(true);
    sfx('summon');
    tut.timers.push(setTimeout(function () {
      G.forceSummon('apprentice');
      updateBoard(true);
      tut.timers.push(setTimeout(function () {
        G.forceSummon('apprentice');
        updateBoard(true);
        syncHud(true);
        setTutStep(2);
      }, 260));
    }, 260));
    syncHud(true);
    return true;
  }

  /* ---------------- actions ---------------- */
  function doSummon() {
    A.resume();
    if (tut.active && tut.step === 1) { tutorialSummon(); return; }
    if (tut.active) return;
    var r = G.summon();
    if (!r.ok) {
      if (r.why === 'souls') toast('소울이 부족하다');
      else if (r.why === 'full') toast('소환진이 가득 찼다 · 정화하거나 합성하라');
      sfx('click');
      return;
    }
    save.summons = (save.summons || 0) + 1;
    syncHud(true);
    updateBoard();
  }

  function doMerge() {
    A.resume();
    if (tut.active && tut.step === 2) {
      var r0 = G.mergeAll();
      if (r0.ok) {
        G.runes += 1;
        syncHud(true);
        updateBoard(true);
        setTutStep(3);
      }
      return;
    }
    if (tut.active) return;
    var r = G.mergeAll();
    if (!r.ok) { toast('합성할 영웅 3명이 없다'); sfx('click'); return; }
    updateBoard(true);
    syncHud(true);
    if (!tut.active && G.stats.merges === 0) toast('같은 영웅 3명을 모으면 합성! 마석이 쌓인다');
  }

  function openGamble() {
    A.resume();
    if (tut.active && tut.step !== 3) return;
    renderGamble();
    $('gambleSheet').classList.add('show');
    paused = true;
    sfx('click');
  }

  function renderGamble() {
    var row = $('gambleRow');
    var tiers = G.gambleInfo;
    row.innerHTML = '';
    tiers.forEach(function (t) {
      var cls = t.key;
      var odds = t.key === 'safe' ? '영웅 60%<br>희귀 40%' : t.key === 'venture' ? '전설 25%<br>영웅 45%<br>희귀 30%' : '신화 8%<br>전설 30%<br>영웅 62%';
      var b = document.createElement('button');
      b.className = 'gt ' + cls + (G.runes < t.cost ? ' no' : '');
      b.innerHTML = '<div class="gn">' + t.name + '</div>' +
        '<div class="gp">' + (t.key === 'abyss' ? '8' : t.key === 'venture' ? '25' : '60') + '<small>%</small></div>' +
        '<div class="gd">' + odds + '</div>' +
        '<div class="gc"></div>' +
        '<div class="sub" style="font-size:9px;color:#ffd479;margin-top:4px">마석 ' + t.cost + '</div>';
      b.onclick = function () { doGamble(t.key); };
      row.appendChild(b);
    });
  }

  function doGamble(key) {
    var r = G.gamble(key);
    if (!r.ok) {
      toast(r.why === 'runes' ? '마석이 부족하다' : '지금은 걸 수 없다');
      sfx('click');
      return;
    }
    sfx('gamble');
    $('gambleSheet').classList.remove('show');
    syncHud(true);
    updateBoard(true);
    if (!save.codex[r.hero]) { save.codex[r.hero] = 1; persist(); }
    if (r.rarity >= 3) {
      showCutIn({
        tag: r.rarity >= 4 ? 'MYTHIC' : 'LEGENDARY',
        name: F.HEROES[r.hero].name,
        sub: r.rarity >= 4 ? '운명이 뒤집혔다!' : '전설의 계약 성공',
        hero: r.hero, myth: r.rarity >= 4
      });
    } else {
      toast((r.rarity === 2 ? '영웅' : '희귀') + ' · ' + F.HEROES[r.hero].name + (r.placed ? '' : ' · 소울 +26'));
    }
    if (tut.active && tut.step === 3) {
      setTimeout(function () { endTutorial(); }, 420);
    }
  }

  function openCard(slot) {
    var u = G.board[slot];
    if (!u) return;
    var h = F.HEROES[u.hero];
    var rq = F.RARITY[F.unitRarity(u)];
    selectedSlot = slot;
    var im = artFor(u.hero);
    $('csImg').src = heroImgSrc(u.hero);
    setText($('csName'), (u.rank >= 4 ? '★ ' : '') + h.name);
    $('csRank').textContent = rq.name + ' · RANK ' + u.rank + (u.rank >= 5 ? ' MAX' : '');
    $('csRank').style.color = rq.color;
    setText($('csTag'), h.tag);
    setText($('csDesc'), h.desc);
    setText($('csAtk'), Math.round(F.unitAtk(u) * (1 + G.bless.atk)));
    var cd = h.cd / (1 + G.bless.aspd);
    setText($('csCd'), cd.toFixed(2) + 's');
    setText($('csDps'), Math.round(F.unitAtk(u) * (1 + G.bless.atk) / cd));
    setText($('csSell'), '정화 +' + (8 + u.rank * 4) + ' 소울');
    $('cardSheet').classList.add('show');
    paused = true;
    updateBoard(true);
    sfx('click');
  }

  function closeCard() {
    $('cardSheet').classList.remove('show');
    paused = $('pause').classList.contains('show');
    selectedSlot = -1;
    updateBoard(true);
  }

  /* ---------------- title / run ---------------- */
  function showTitle() {
    running = false;
    $('title').classList.remove('hide');
    setText($('bestRec'), save.best ? waveLabel(save.best) : '1-1');
    setText($('sumRec'), save.summons || 0);
    syncSoundButtons();
  }

  function startRun() {
    A.resume();
    if (A.on) A.startBgm();
    $('title').classList.add('hide');
    setTimeout(function () { if (R) R.resize(); }, 30);
    G.reset();
    G.mercy = !(save.best > 0);
    G.phase = 'play';
    lastBoardSig = '';
    selectedSlot = -1;
    updateBoard(true);
    syncHud(true);
    running = true;
    if (!save.tutDone) {
      beginTutorial();
    } else {
      G.startWave(1);
    }
  }

  function syncSoundButtons() {
    var label = A && A.on ? '소리 켜짐' : '소리 꺼짐';
    setText($('soundBtn'), label);
    setText($('soundBtn2'), label);
  }

  function restart() {
    $('gameover').classList.remove('show');
    $('pause').classList.remove('show');
    $('blessing').classList.remove('show');
    paused = false;
    startRun();
  }

  /* ---------------- codex ---------------- */
  function openCodex() {
    var grid = $('codexGrid');
    grid.innerHTML = '';
    F.HERO_LIST.concat(['frostlord', 'judge']).forEach(function (id) {
      var h = F.HEROES[id];
      var unlocked = !!save.codex[id];
      var d = document.createElement('div');
      d.className = 'c' + (unlocked ? '' : ' lock') + (h.rarity >= 4 ? ' myth' : '');
      d.innerHTML = '<img src="' + heroImgSrc(id) + '" alt=""><div class="n">' + (unlocked ? h.name : '???') + '</div>' +
        '<div class="r" style="color:' + F.RARITY[h.rarity].color + '">' + F.RARITY[h.rarity].name + '</div>';
      grid.appendChild(d);
    });
    $('codex').classList.add('show');
    sfx('click');
  }

  /* ---------------- main loop ---------------- */
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = (now - last) / 1000;
    last = now;
    if (!isFinite(dt) || dt < 0) dt = 0.016;
    if (dt > 0.12) dt = 0.12;
    if (hitstop > 0) { hitstop -= dt; dt *= 0.15; }
    if (running && !paused && G.phase !== 'over' && !document.hidden) {
      G.advance(dt);
      var evs = G.drain();
      if (evs.length) { onGameEvents(evs); R.onEvents(evs); }
    } else {
      var ev2 = G.drain();
      if (ev2.length) R.onEvents(ev2);
    }
    R.render(dt, now / 1000);
    syncHud(false);
    updateBoard(false);
  }

  function bind() {
    $('startBtn').onclick = function () { sfx('click'); startRun(); };
    $('btnSummon').onclick = doSummon;
    $('btnMerge').onclick = doMerge;
    $('btnGamble').onclick = openGamble;
    $('gambleClose').onclick = function () { $('gambleSheet').classList.remove('show'); paused = $('pause').classList.contains('show'); sfx('click'); };
    $('gambleSheet').addEventListener('click', function (e) { if (e.target === this) this.classList.remove('show'); });
    $('board').addEventListener('click', function (e) {
      var cell = e.target.closest ? e.target.closest('.card') : null;
      if (!cell || cell.classList.contains('empty')) return;
      openCard(parseInt(cell.dataset.slot, 10));
    });
    $('csClose').onclick = closeCard;
    $('csSell').onclick = function () {
      if (selectedSlot < 0) return;
      G.sell(selectedSlot);
      closeCard();
      syncHud(true);
    };
    $('cardSheet').addEventListener('click', function (e) { if (e.target === this) closeCard(); });
    $('recipeBar').onclick = function () {
      if (!this.dataset.recipe) { sfx('click'); return; }
      var r = G.awaken(this.dataset.recipe);
      if (r.ok) { syncHud(true); updateBoard(true); }
    };
    $('autoBtn').onclick = function () {
      if (!save.auto) { toast('1-5 보스를 깨면 자동 소환이 해금된다'); sfx('click'); return; }
      G.autoSummon = !G.autoSummon;
      if (G.autoSummon) G.autoMerge = true;
      sfx('click'); syncHud(true);
      toast(G.autoSummon ? '자동 소환 가동' : '자동 소환 정지');
    };
    $('pauseBtn').onclick = function () {
      paused = true;
      setText($('pauseInfo'), '웨이브 ' + waveLabel(G.wave) + ' · 성문 ' + Math.max(0, Math.ceil(G.gate)));
      $('pause').classList.add('show');
      sfx('click');
    };
    $('resumeBtn').onclick = function () { paused = false; $('pause').classList.remove('show'); last = performance.now(); sfx('click'); };
    $('restartBtn').onclick = restart;
    $('retryBtn').onclick = restart;
    $('endlessBtn').onclick = function () {
      $('victory').classList.remove('show');
      G.endlessOn();
      save.endless = (save.endless || 0) + 1;
      persist();
      sfx('unlock');
    };
    $('vicRestart').onclick = function () { $('victory').classList.remove('show'); restart(); };
    $('goTitle').onclick = function () { $('gameover').classList.remove('show'); showTitle(); };
    $('pauseTitle').onclick = function () { $('pause').classList.remove('show'); paused = false; showTitle(); };
    $('jackpot').onclick = function () { this.classList.remove('show'); clearTimeout(jackpotTimer); };
    $('codexBtn').onclick = openCodex;
    $('codexClose').onclick = function () { $('codex').classList.remove('show'); };
    $('codex').addEventListener('click', function (e) { if (e.target === this) this.classList.remove('show'); });
    $('soundBtn').onclick = function () { A.setEnabled(!A.on); save.sound = A.on; persist(); syncSoundButtons(); if (A.on) A.play('click'); };
    $('soundBtn2').onclick = $('soundBtn').onclick;
    $('coach').querySelector('.skip').onclick = function () { endTutorial(); };
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) last = performance.now();
    });
    window.addEventListener('blur', function () { last = performance.now(); });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    $('jackpot').addEventListener('animationend', function () { /* noop */ });
  }

  /* ---------------- boot ---------------- */
  function devBoot() {
    try {
      var q = global.location.search || '';
      if (q.indexOf('dev=1') < 0) return false;
      save.tutDone = q.indexOf('tut=1') < 0;
      save.auto = true;
      startRun();
      if (q.indexOf('tut=1') >= 0) return true;
      var m = /[?&]w=(\d+)/.exec(q);
      var w = m ? Math.max(1, Math.min(60, parseInt(m[1], 10))) : 1;
      G.souls = 900; G.runes = 60; global.DEV_AUTO = true;
      G.autoSummon = true; G.autoMerge = true;
      G.startWave(w);
      G.phase = 'play';
      if (q.indexOf('boost=') >= 0) {
        var pool = ['apprentice', 'shield', 'flame', 'frost', 'storm', 'shadow', 'angel', 'dragon'];
        G.board = new Array(12).fill(null);
        for (var bi = 0; bi < 12; bi++) {
          G.addUnit(pool[bi % pool.length], q.indexOf('boost=2') >= 0 ? 5 : 3);
        }
        G.gate = 100;
      }
      setTimeout(function () {
        if (w >= 5) { G.spawnEnemy('boss', false, F.waveInfo(w)); }
      }, 1200);
      if (q.indexOf('win=1') >= 0) {
        setTimeout(function () { showVictory({ kills: 418, summons: 176, mythics: 3 }); }, 1500);
      }
      return true;
    } catch (e) { return false; }
  }

  function boot() {
    loadAssets(function () {
      global.ASSETS = ASSETS;
      A = new global.SFX();
      A.setEnabled(save.sound !== false);
      G = new global.FateGame({ seed: (Date.now() ^ 0x9e3779b9) >>> 0 });
      R = new global.FateRenderer($('cv'), G);
      bind();
      ensureBoardDom();
      updateBoard(true);
      syncHud(true);
      var ta = $('titleArt');
      if ((global.ASSET_SRC || {}).title_art) ta.src = global.ASSET_SRC.title_art;
      $('icoSoul').src = (global.ASSET_SRC || {}).icon_soul || '';
      $('icoRune').src = (global.ASSET_SRC || {}).icon_rune || '';
      var sc = document.querySelectorAll('.sico'); for (var i = 0; i < sc.length; i++) sc[i].src = (global.ASSET_SRC || {}).icon_soul || '';
      var rc = document.querySelectorAll('.rico'); for (var j = 0; j < rc.length; j++) rc[j].src = (global.ASSET_SRC || {}).icon_rune || '';
      syncSoundButtons();
      if (!devBoot()) showTitle();
      last = performance.now();
      requestAnimationFrame(frame);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof globalThis !== 'undefined' ? globalThis : this);
