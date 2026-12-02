/* FATE CITADEL — canvas renderer */
(function (global) {
  'use strict';
  var F = global.FATE;
  var S = F.STAGE;
  var W = S.w, H = S.h;

  function num(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function Renderer(canvas, game) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.game = game;
    this.dpr = 1;
    this.scale = 1;
    this.time = 0;
    this.parts = [];
    this.nums = [];
    this.projs = [];
    this.beams = [];
    this.rings = [];
    this.shake = 0;
    this.flash = 0;
    this.flashColor = '#fff';
    this.bg = null;
    this.images = global.ASSETS || {};
    this.sil = {};
    this.snowT = 0;
    this.ready = false;
    this.resize();
    var self = this;
    window.addEventListener('resize', function () { self.resize(); });
    this.buildSilhouettes();
  }

  Renderer.prototype.resize = function () {
    var rect = this.cv.getBoundingClientRect();
    var cw = rect.width || 390;
    var ch = rect.height || Math.round(cw * H / W);
    if (!(cw > 20)) cw = 390;
    if (!(ch > 20)) ch = Math.round(cw * H / W);
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    this.dpr = dpr;
    this.cv.width = Math.round(cw * dpr);
    this.cv.height = Math.round(ch * dpr);
    this.scale = Math.min(cw / W, ch / H);
    this.offX = (cw - W * this.scale) / 2;
    this.offY = (ch - H * this.scale) / 2;
    this.bg = null;
  };

  Renderer.prototype.buildSilhouettes = function () {
    var imgs = this.images;
    for (var k in imgs) {
      if (!imgs[k] || !imgs[k].width) continue;
      try {
        var c = document.createElement('canvas');
        c.width = imgs[k].width; c.height = imgs[k].height;
        var x = c.getContext('2d');
        x.drawImage(imgs[k], 0, 0);
        x.globalCompositeOperation = 'source-in';
        x.fillStyle = '#fff';
        x.fillRect(0, 0, c.width, c.height);
        this.sil[k] = c;
      } catch (e) { /* ignore */ }
    }
  };

  Renderer.prototype.img = function (name) {
    var im = this.images[name];
    return (im && im.width) ? im : null;
  };

  /* ---------- static background ---------- */
  Renderer.prototype.buildBg = function () {
    var dpr = this.dpr, sc = this.scale;
    var c = document.createElement('canvas');
    c.width = Math.round(W * sc * dpr); c.height = Math.round(H * sc * dpr);
    var x = c.getContext('2d');
    x.setTransform(sc * dpr, 0, 0, sc * dpr, 0, 0);

    // ---- sky
    var sky = x.createLinearGradient(0, 0, 0, 215);
    sky.addColorStop(0, '#05040b');
    sky.addColorStop(0.4, '#0f0b1c');
    sky.addColorStop(0.75, '#241838');
    sky.addColorStop(1, '#33203f');
    x.fillStyle = sky; x.fillRect(0, 0, W, 215);

    for (var i = 0; i < 54; i++) {
      var sx = (i * 97.13) % W, sy = (i * 53.7) % 118;
      var a = 0.10 + ((i * 37) % 10) / 24;
      x.fillStyle = 'rgba(210,220,255,' + a.toFixed(3) + ')';
      x.fillRect(sx, sy, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
    }

    // ---- moon
    var mx = 320, my = 44, mr = 25;
    var mg = x.createRadialGradient(mx, my, 2, mx, my, 72);
    mg.addColorStop(0, 'rgba(226,232,255,.5)');
    mg.addColorStop(0.35, 'rgba(180,190,240,.15)');
    mg.addColorStop(1, 'rgba(120,130,200,0)');
    x.fillStyle = mg; x.beginPath(); x.arc(mx, my, 72, 0, Math.PI * 2); x.fill();
    var mface = x.createRadialGradient(mx - 8, my - 9, 2, mx, my, mr);
    mface.addColorStop(0, '#f6f2e4');
    mface.addColorStop(0.7, '#d2cde2');
    mface.addColorStop(1, '#9d98bc');
    x.fillStyle = mface; x.beginPath(); x.arc(mx, my, mr, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(120,116,150,.32)';
    x.beginPath(); x.arc(mx - 6, my + 3, 5, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.arc(mx + 8, my - 5, 3.6, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.arc(mx + 2, my + 12, 2.8, 0, Math.PI * 2); x.fill();

    // ---- clouds
    for (var ci = 0; ci < 8; ci++) {
      var cx = (ci * 67) % (W + 130) - 46, cy = 16 + (ci * 31) % 74;
      var cg = x.createRadialGradient(cx, cy, 4, cx, cy, 66);
      cg.addColorStop(0, 'rgba(58,48,88,.4)');
      cg.addColorStop(1, 'rgba(30,25,50,0)');
      x.fillStyle = cg;
      x.beginPath(); x.ellipse(cx, cy, 72, 19, 0, 0, Math.PI * 2); x.fill();
    }

    // ---- distant citadel
    x.fillStyle = '#090713';
    x.beginPath();
    x.moveTo(0, 172);
    var spires = [[8, 74], [20, 122], [32, 92], [44, 136], [56, 110], [72, 150], [86, 100], [102, 142], [118, 114], [138, 154], [158, 126], [176, 158], [198, 134], [218, 160], [246, 132], [268, 154], [290, 120], [310, 152], [332, 132], [350, 158], [370, 140], [390, 164]];
    for (var si = 0; si < spires.length; si++) x.lineTo(spires[si][0], spires[si][1]);
    x.lineTo(W, 180); x.lineTo(0, 180); x.closePath(); x.fill();
    x.fillStyle = 'rgba(140,100,220,.2)';
    for (var wi = 0; wi < 7; wi++) {
      var wx = 34 + wi * 52;
      x.fillRect(wx, 132 + (wi % 2) * 8, 2, 3);
    }

    // ---- rampart walkway
    var wallTop = 126, wallFoot = 212;
    var wg = x.createLinearGradient(0, wallTop, 0, wallFoot);
    wg.addColorStop(0, '#4a4160');
    wg.addColorStop(0.3, '#3d3453');
    wg.addColorStop(0.72, '#241e33');
    wg.addColorStop(1, '#1a1524');
    x.fillStyle = wg;
    x.beginPath();
    x.moveTo(0, wallTop + 4); x.lineTo(W, wallTop - 6); x.lineTo(W, wallFoot - 4); x.lineTo(0, wallFoot + 6);
    x.closePath(); x.fill();

    // walkway cobbles (the road the horde charges down)
    x.save();
    x.beginPath();
    x.moveTo(0, 150); x.lineTo(W, 142); x.lineTo(W, 206); x.lineTo(0, 212);
    x.closePath(); x.clip();
    var road = x.createLinearGradient(0, 148, 0, 210);
    road.addColorStop(0, 'rgba(120,110,150,.18)');
    road.addColorStop(0.5, 'rgba(90,80,120,.10)');
    road.addColorStop(1, 'rgba(40,34,60,.05)');
    x.fillStyle = road; x.fillRect(0, 140, W, 74);
    var rtex = this.img('tex_road');
    if (rtex) {
      x.globalAlpha = 0.9;
      for (var tx = -14; tx < W + 20; tx += 128) {
        x.drawImage(rtex, 0, 44, 256, 168, tx, 140, 128, 74);
      }
      x.globalAlpha = 1;
      var rt = x.createLinearGradient(0, 140, 0, 212);
      rt.addColorStop(0, 'rgba(18,12,30,.72)');
      rt.addColorStop(0.5, 'rgba(30,22,52,.58)');
      rt.addColorStop(1, 'rgba(10,8,18,.8)');
      x.fillStyle = rt; x.fillRect(0, 138, W, 76);
    }
    x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 1;
    for (var ry = 156; ry < 206; ry += 15) {
      x.beginPath(); x.moveTo(0, ry + 3); x.lineTo(W, ry - 3); x.stroke();
      for (var rxv = (ry % 30); rxv < W; rxv += 38) {
        x.beginPath(); x.moveTo(rxv, ry); x.lineTo(rxv - 5, ry + 15); x.stroke();
      }
    }
    x.restore();

    // stone joints on the wall face
    x.save();
    x.beginPath();
    x.moveTo(0, wallTop + 4); x.lineTo(W, wallTop - 6); x.lineTo(W, wallFoot - 4); x.lineTo(0, wallFoot + 6);
    x.closePath(); x.clip();
    for (var row = 0; row < 3; row++) {
      var yy = wallTop + 8 + row * 26;
      x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy - 6); x.stroke();
      for (var bx = (row % 2) * 23; bx < W; bx += 46) {
        x.beginPath(); x.moveTo(bx, yy); x.lineTo(bx - 5, yy + 26); x.stroke();
      }
    }
    x.restore();

    // ---- crenellations
    for (var ci2 = 0; ci2 < 16; ci2++) {
      var bx2 = ci2 * 27 - 8, by2 = wallTop - 15 - ci2 * 0.36;
      x.fillStyle = '#3b3350';
      x.fillRect(bx2, by2, 17, 14);
      x.fillStyle = '#544769';
      x.fillRect(bx2, by2, 17, 3.5);
      x.fillStyle = 'rgba(0,0,0,.3)';
      x.fillRect(bx2 + 14, by2, 3, 14);
    }

    // ---- banners on the wall
    for (var bi = 0; bi < 2; bi++) {
      var bxp = 232 + bi * 74, byp = 158;
      x.fillStyle = '#3a1220';
      x.beginPath();
      x.moveTo(bxp, byp); x.lineTo(bxp + 22, byp); x.lineTo(bxp + 22, byp + 30);
      x.lineTo(bxp + 11, byp + 24); x.lineTo(bxp, byp + 30); x.closePath(); x.fill();
      x.fillStyle = '#7d2438';
      x.beginPath();
      x.moveTo(bxp + 2, byp + 1); x.lineTo(bxp + 20, byp + 1); x.lineTo(bxp + 20, byp + 27);
      x.lineTo(bxp + 11, byp + 22); x.lineTo(bxp + 2, byp + 27); x.closePath(); x.fill();
      x.fillStyle = 'rgba(255,180,90,.5)';
      x.fillRect(bxp + 10, byp + 8, 2, 8);
      x.fillRect(bxp + 7, byp + 11, 8, 2);
    }

    // ---- courtyard
    var fg = x.createLinearGradient(0, 206, 0, H);
    fg.addColorStop(0, '#171122');
    fg.addColorStop(0.45, '#120e1b');
    fg.addColorStop(1, '#090710');
    x.fillStyle = fg; x.fillRect(0, 204, W, H - 204);

    var ftex = this.img('tex_floor');
    if (ftex) {
      x.globalAlpha = 0.85;
      for (var fy2 = 206; fy2 < H; fy2 += 116) {
        for (var fx3 = -20; fx3 < W + 10; fx3 += 116) {
          x.drawImage(ftex, fx3, fy2, 116, 116);
        }
      }
      x.globalAlpha = 1;
      var ft = x.createLinearGradient(0, 206, 0, H);
      ft.addColorStop(0, 'rgba(22,14,38,.78)');
      ft.addColorStop(0.4, 'rgba(18,12,30,.7)');
      ft.addColorStop(1, 'rgba(8,6,14,.86)');
      x.fillStyle = ft; x.fillRect(0, 204, W, H - 204);
    }

    x.save();
    x.strokeStyle = 'rgba(110,98,150,.13)';
    x.lineWidth = 1;
    for (var fy = 218; fy < H; fy += 24) {
      x.beginPath(); x.moveTo(0, fy); x.lineTo(W, fy + (fy - 206) * 0.1); x.stroke();
    }
    for (var fx2 = 6; fx2 < W; fx2 += 48) {
      x.beginPath(); x.moveTo(fx2, 206); x.lineTo(fx2 - (fx2 - 195) * 0.34, H); x.stroke();
    }
    x.restore();

    // rune circle under the formation
    x.save();
    x.translate(238, 316);
    x.scale(1, 0.4);
    var rg = x.createRadialGradient(0, 0, 10, 0, 0, 140);
    rg.addColorStop(0, 'rgba(110,70,200,.14)');
    rg.addColorStop(0.7, 'rgba(90,60,170,.07)');
    rg.addColorStop(1, 'rgba(60,40,120,0)');
    x.fillStyle = rg; x.beginPath(); x.arc(0, 0, 140, 0, Math.PI * 2); x.fill();
    x.strokeStyle = 'rgba(160,120,255,.3)'; x.lineWidth = 1.6;
    x.beginPath(); x.arc(0, 0, 108, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(0, 0, 78, 0, Math.PI * 2); x.stroke();
    for (var a = 0; a < 12; a++) {
      var ang = a / 12 * Math.PI * 2;
      x.beginPath();
      x.moveTo(Math.cos(ang) * 78, Math.sin(ang) * 78);
      x.lineTo(Math.cos(ang) * 108, Math.sin(ang) * 108);
      x.stroke();
    }
    x.restore();

    // wall foot shadow
    var sg = x.createLinearGradient(0, 204, 0, 238);
    sg.addColorStop(0, 'rgba(0,0,0,.55)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = sg; x.fillRect(0, 204, W, 34);

    // formation rim light
    var fl2 = x.createLinearGradient(0, 224, 0, 360);
    fl2.addColorStop(0, 'rgba(120,90,200,0)');
    fl2.addColorStop(0.45, 'rgba(110,80,190,.10)');
    fl2.addColorStop(1, 'rgba(80,50,140,0)');
    x.fillStyle = fl2; x.fillRect(0, 220, W, 140);

    // ---- courtyard pillars
    for (var pi = 0; pi < 2; pi++) {
      var px = 300 + pi * 46, py = 250 + pi * 26;
      var pg2 = x.createLinearGradient(px - 9, 0, px + 9, 0);
      pg2.addColorStop(0, '#161020');
      pg2.addColorStop(0.45, '#2c2438');
      pg2.addColorStop(1, '#100c18');
      x.fillStyle = pg2;
      x.fillRect(px - 9, py - 66, 18, 66);
      x.fillStyle = '#39304a';
      x.fillRect(px - 12, py - 72, 24, 8);
      x.fillRect(px - 11, py - 4, 22, 6);
      x.strokeStyle = 'rgba(150,110,255,.35)';
      x.lineWidth = 1;
      x.beginPath(); x.moveTo(px, py - 56); x.lineTo(px, py - 30); x.stroke();
      x.beginPath(); x.arc(px, py - 24, 3, 0, Math.PI * 2); x.stroke();
    }

    // ---- gate
    var gate = this.img('prop_gate');
    if (gate) {
      var gh = 152, gw = gh * gate.width / gate.height;
      var gx = -gw * 0.26, gy = 300 - gh;
      x.save();
      x.drawImage(gate, gx, gy, gw, gh);
      x.restore();
      var glow = x.createRadialGradient(gx + gw * 0.52, gy + gh * 0.5, 6, gx + gw * 0.52, gy + gh * 0.5, 100);
      glow.addColorStop(0, 'rgba(190,120,255,.18)');
      glow.addColorStop(1, 'rgba(120,60,255,0)');
      x.fillStyle = glow; x.beginPath(); x.arc(gx + gw * 0.52, gy + gh * 0.5, 100, 0, Math.PI * 2); x.fill();
    }

    // gate sparks when low (static hint)
    // ---- vignette
    var vg = x.createRadialGradient(W / 2, H * 0.46, 70, W / 2, H * 0.5, 330);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.66)');
    x.fillStyle = vg; x.fillRect(0, 0, W, H);

    this.bg = c;
  };

  /* ---------- effects ---------- */
  Renderer.prototype.add = function (o) {
    if (this.parts.length > 340) this.parts.splice(0, 40);
    o.life = num(o.life, 0.5); o.max = o.life;
    this.parts.push(o);
  };

  Renderer.prototype.burst = function (x, y, n, color, speed, life, grav, size) {
    if (!isFinite(x) || !isFinite(y)) return;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = rnd(speed * 0.35, speed);
      this.add({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rnd(0, speed * 0.4),
        life: rnd(life * 0.6, life), color: color, g: num(grav, 90), s: num(size, 2.2) });
    }
  };

  Renderer.prototype.onEvents = function (evs) {
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i];
      switch (e.t) {
        case 'shot':
          if (Math.random() < 0.6) this.burst(e.x, e.y, 2, '#ffe0a8', 40, 0.18, 0, 1.6);
          this.projs.push({ x1: e.x, y1: e.y, x2: e.tx, y2: e.ty, t: 0, dur: e.style === 'bash' || e.style === 'slash' ? 0.07 : 0.16, style: e.style, crit: e.crit });
          break;
        case 'slash':
          this.add({ type: 'slash', x: e.x, y: e.y, life: 0.24, color: e.crit ? '#ffe9a8' : '#dff0ff', s: e.crit ? 34 : 26 });
          if (e.crit) { this.burst(e.x, e.y, 7, '#ffd479', 150, 0.35, 40, 2); this.shake = Math.max(this.shake, 3.5); }
          break;
        case 'blast':
          this.rings.push({ x: e.x, y: e.y, r: 4, max: e.style === 'fire' ? 44 : e.style === 'holy' ? 60 : 36, life: 0.42, maxLife: 0.42, color: e.style === 'fire' ? '#ff9a3c' : e.style === 'holy' ? '#ffe9a0' : '#8fe6ff' });
          this.burst(e.x, e.y, e.style === 'fire' ? 18 : 12, e.style === 'fire' ? '#ff8a3a' : e.style === 'holy' ? '#ffe9a0' : '#9fe8ff', 150, 0.5, 120, 2.4);
          if (e.style === 'fire') this.shake = Math.max(this.shake, 2);
          break;
        case 'chain':
          this.beams.push({ type: 'chain', pts: e.pts || [], x: e.x, y: e.y, life: 0.28, color: '#9fd4ff' });
          for (var c = 0; c < (e.pts || []).length; c++) this.burst(e.pts[c].x, e.pts[c].y, 5, '#bfe4ff', 110, 0.3, 20, 2);
          break;
        case 'pierce':
          this.beams.push({ type: 'pierce', x: e.x, y: e.y, x2: e.tx, y2: e.ty, life: 0.22, color: '#ffb066' });
          break;
        case 'meteor':
          this.rings.push({ x: e.x, y: e.y, r: 6, max: 82, life: 0.55, maxLife: 0.55, color: '#c07bff' });
          this.burst(e.x, e.y, 26, '#c07bff', 200, 0.7, 130, 3);
          this.burst(e.x, e.y, 12, '#ffb066', 150, 0.5, 100, 2.4);
          this.shake = Math.max(this.shake, 7);
          this.flash = 0.18; this.flashColor = '#7a3bd0';
          break;
        case 'blizzard':
          this.flash = 0.25; this.flashColor = '#8fe6ff';
          this.snowT = 1.6;
          this.burst(e.x, e.y, 22, '#c8f4ff', 180, 0.8, 60, 2.2);
          break;
        case 'judgement':
          this.beams.push({ type: 'pillar', x: e.x, y: e.y, life: 0.45, color: '#ffe9a0' });
          this.burst(e.x, e.y, 14, '#ffe9a0', 130, 0.6, 50, 2.4);
          this.shake = Math.max(this.shake, 4);
          break;
        case 'hit': {
          if (this.nums.length > 26) this.nums.splice(0, 6);
          var amt = Math.max(1, Math.round(e.amount));
          if (e.crit) {
            this.nums.push({ x: clamp(e.x + rnd(-6, 6), 24, W - 24), y: e.y, vy: -95, life: 0.9, max: 0.9, text: 'CRIT ' + amt, color: '#ffd479', size: 19 });
          } else if (amt >= 18) {
            this.nums.push({ x: clamp(e.x + rnd(-8, 8), 22, W - 22), y: e.y, vy: -78, life: 0.62, max: 0.62, text: String(amt), color: '#ffe9d0', size: 13 });
          }
          break;
        }
        case 'kill':
          this.burst(e.x, e.y - 14, e.treasure ? 22 : (e.boss ? 40 : 10), e.treasure ? '#ffd479' : (e.boss ? '#ff9a3c' : '#9fd4ff'), e.boss ? 240 : 110, 0.6, 60, 2.2);
          this.nums.push({ x: e.x, y: e.y - 30, vy: -30, life: 0.7, max: 0.7, text: '+' + e.souls, color: '#8fe6ff', size: 11 });
          if (e.boss) { this.shake = 10; this.flash = 0.3; this.flashColor = '#ff9a3c'; }
          break;
        case 'leak':
          this.shake = Math.max(this.shake, e.boss ? 9 : 4);
          this.flash = 0.16; this.flashColor = '#ff2d4a';
          this.burst(e.x + 8, 160, 16, '#ff3b4e', 150, 0.6, 60, 2.6);
          break;
        case 'siegeHit':
          this.beams.push({ type: 'pierce', x: e.x, y: 150, x2: 70, y2: 160, life: 0.3, color: '#b57bff' });
          this.burst(e.x, 150, 8, '#c08bff', 90, 0.5, 30, 2.2);
          this.flash = Math.max(this.flash, 0.10); this.flashColor = '#7a2cff';
          this.shake = Math.max(this.shake, 2.5);
          break;
        case 'repair':
          this.burst(e.x, e.y - 10, 8, '#8dffa8', 60, 0.7, -40, 2);
          break;
        case 'merge':
          this.rings.push({ x: e.x, y: e.y - 14, r: 8, max: 46, life: 0.5, maxLife: 0.5, color: '#ffd479' });
          this.burst(e.x, e.y - 20, 14, '#ffd479', 120, 0.6, 30, 2.4);
          this.nums.push({ x: e.x, y: e.y - 40, vy: -34, life: 1.0, max: 1.0, text: 'RANK ' + e.rank, color: '#ffd479', size: 11 });
          this.shake = Math.max(this.shake, 3);
          break;
        case 'awaken':
          this.rings.push({ x: e.x, y: e.y - 20, r: 10, max: 150, life: 0.9, maxLife: 0.9, color: '#ff6070' });
          this.beams.push({ type: 'pillar', x: e.x, y: e.y - 20, life: 1.0, color: '#ff8090' });
          this.burst(e.x, e.y - 30, 46, '#ff6070', 260, 1.0, 40, 3);
          this.shake = 12; this.flash = 0.42; this.flashColor = '#ff4d6d';
          break;
        case 'gamble':
          if (e.rarity >= 3) { this.flash = 0.3; this.flashColor = e.rarity >= 4 ? '#ff6070' : '#ffcf5c'; this.shake = 6; }
          break;
      }
    }
  };

  /* ---------- drawing helpers ---------- */
  Renderer.prototype.drawShadow = function (ctx, x, y, w, a) {
    if (!isFinite(x) || !isFinite(y) || !isFinite(w) || w <= 0) return;
    var g = ctx.createRadialGradient(x, y, 1, x, y, w);
    g.addColorStop(0, 'rgba(0,0,0,' + num(a, 0.4) + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, w, Math.max(2, w * 0.34), 0, 0, Math.PI * 2); ctx.fill();
  };

  Renderer.prototype.drawHero = function (ctx, u, t) {
    var h = F.HEROES[u.hero];
    if (!h) return;
    var p = F.slotPos(u.slot);
    var row = Math.floor(u.slot / 4);
    var myth = h.rarity >= 4;
    var depth = row === 0 ? 0.82 : (row === 1 ? 0.91 : 1.0);
    var baseH = (myth ? 82 : (u.rank >= 3 ? 68 : 60)) * depth;
    var bob = Math.sin(t * 2.2 + u.slot * 1.3) * 1.3;
    var ad = u.atkDur || 0.24;
    var ak = u.atkAnim > 0 ? 1 - u.atkAnim / ad : 0;
    // v1.5 반동: 앞으로 3~9px 찌르고 곧바로 복귀 (90~160ms)
    var lunge = u.atkAnim > 0 ? Math.sin(clamp(ak, 0, 1) * Math.PI) * (u.atkAmt || 3) : 0;
    var x = p.x + lunge, y = p.y + bob;
    var imgName = h.art;
    if (h.tint === 'cyan') imgName = 'hero_abyss_cyan';
    if (h.tint === 'gold') imgName = 'hero_abyss_gold';
    var im = this.img(imgName) || this.img(h.art);

    this.drawShadow(ctx, p.x, p.y + 2, (myth ? 26 : 20) * depth, 0.55);
    var rq = F.RARITY[F.unitRarity(u)];
    ctx.save();
    ctx.strokeStyle = rq.color;
    ctx.globalAlpha = 0.34 + (u.atkAnim > 0 ? 0.3 : 0);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 1, 21 * depth, 6.5 * depth, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // aura for high rank
    if (myth || u.rank >= 4) {
      var pulse = 0.5 + 0.5 * Math.sin(t * 3 + u.slot);
      var col = myth ? (h.tint === 'cyan' ? '143,230,255' : h.tint === 'gold' ? '255,215,110' : '255,90,110') : '190,140,255';
      var ag = ctx.createRadialGradient(x, y - baseH * 0.45, 4, x, y - baseH * 0.45, myth ? 40 : 28);
      ag.addColorStop(0, 'rgba(' + col + ',' + (0.22 + pulse * 0.12).toFixed(3) + ')');
      ag.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(x, y - baseH * 0.45, myth ? 40 : 28, 0, Math.PI * 2); ctx.fill();
    }

    if (im) {
      var hh = baseH, ww = hh * im.width / im.height;
      if (!isFinite(ww) || ww <= 0) return;
      ctx.save();
      ctx.translate(x, y);
      if (h.flip) ctx.scale(-1, 1);
      var punch = 1 + (u.atkAnim > 0 ? 0.10 * (1 - ak) : 0);
      ctx.drawImage(im, -ww / 2, -hh, ww, hh * punch);
      // 타격 순간의 백색 실루엣 플래시
      if (u.atkAnim > 0 && ak < 0.5 && this.sil[imgName]) {
        ctx.globalAlpha = 0.55 * (1 - ak * 2);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(this.sil[imgName], -ww / 2, -hh, ww, hh);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    // rank pips under feet
    if (u.rank > 1) {
      var n = u.rank;
      for (var i = 0; i < n; i++) {
        ctx.fillStyle = myth ? '#ff8a9a' : '#ffd479';
        var px = p.x - (n - 1) * 3 + i * 6;
        ctx.fillRect(px, p.y + 4, 3, 3);
      }
    }
  };

  Renderer.prototype.drawEnemy = function (ctx, e, t) {
    var m = F.MONSTERS[e.kind] || F.MONSTERS.goblin;
    var im = this.img(m.art);
    var size = e.size;
    var bob = Math.sin(t * 7 + e.uid) * (e.boss ? 1.4 : 1.0);
    var y = e.y + bob;
    if (e.treasure) {
      var tg2 = ctx.createRadialGradient(e.x, e.y - size * 0.4, 2, e.x, e.y - size * 0.4, size * 0.7);
      tg2.addColorStop(0, 'rgba(255,210,90,.4)');
      tg2.addColorStop(1, 'rgba(255,180,40,0)');
      ctx.fillStyle = tg2;
      ctx.beginPath(); ctx.arc(e.x, e.y - size * 0.4, size * 0.7, 0, Math.PI * 2); ctx.fill();
      if (Math.random() < 0.25) this.add({ x: e.x + rnd(-8, 8), y: e.y - 10, vx: rnd(-10, 10), vy: rnd(-30, -12), life: 0.6, color: '#ffe08a', g: -4, s: 1.8 });
    }
    this.drawShadow(ctx, e.x, e.y + 3, size * 0.5, 0.45);
    if (im) {
      var hh = size, ww = hh * im.width / im.height;
      if (isFinite(ww) && ww > 0) {
        ctx.save();
        ctx.translate(e.x, y);
        ctx.scale(-1, 1); // all monsters face left
        if (e.slow > 0) { ctx.globalAlpha = 0.92; }
        ctx.drawImage(im, -ww / 2, -hh, ww, hh);
        ctx.restore();
        if (e.hitT > 0) {
          var sil = this.sil[m.art];
          if (sil) {
            ctx.save();
            ctx.globalAlpha = Math.min(0.85, e.hitT / 0.12);
            ctx.translate(e.x, y); ctx.scale(-1, 1);
            ctx.drawImage(sil, -ww / 2, -hh, ww, hh);
            ctx.restore();
          }
        }
      }
    } else {
      ctx.fillStyle = '#c33';
      ctx.fillRect(e.x - size / 3, y - size, size * 0.66, size);
    }
    // frozen marker
    if (e.slow > 0) {
      ctx.fillStyle = 'rgba(140,220,255,.45)';
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 1, size * 0.34, size * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (e.treasure) {
      ctx.fillStyle = '#ffd479';
      ctx.font = '700 11px "Galmuri11",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', e.x, y - size - 5);
      ctx.textAlign = 'left';
    }
    // elite crown
    if (e.elite) {
      ctx.fillStyle = '#ffcf5c';
      ctx.fillRect(e.x - 3, y - size - 10, 6, 3);
      ctx.fillRect(e.x - 6, y - size - 7, 12, 2);
    }
    // hp bar
    var hpr = clamp(e.hp / Math.max(1, e.maxHp), 0, 1);
    if (hpr < 1 || e.boss || e.elite) {
      var bw = e.boss ? size * 0.8 : Math.max(20, size * 0.55);
      var bx = e.x - bw / 2, by = y - size - (e.boss ? 12 : 6);
      ctx.fillStyle = 'rgba(0,0,0,.72)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
      ctx.fillStyle = e.elite ? '#ffcf5c' : (e.boss ? '#ff4d6d' : '#e0556b');
      ctx.fillRect(bx, by, bw * hpr, 3);
    }
  };

  Renderer.prototype.drawProjs = function (ctx, dt) {
    for (var i = this.projs.length - 1; i >= 0; i--) {
      var p = this.projs[i];
      p.t += dt;
      var k = clamp(p.t / p.dur, 0, 1);
      var x = p.x1 + (p.x2 - p.x1) * k;
      var y = p.y1 + (p.y2 - p.y1) * k - Math.sin(k * Math.PI) * 10;
      var col = p.style === 'fire' ? '#ff9a3c' : p.style === 'ice' ? '#8fe6ff' : p.style === 'holy' ? '#ffe9a0' : p.style === 'meteor' ? '#c07bff' : '#ffdca8';
      ctx.fillStyle = col;
      ctx.shadowColor = col; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(x, y, p.crit ? 3.2 : 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      // trail
      ctx.strokeStyle = col; ctx.globalAlpha = 0.35; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (p.x2 - p.x1) * 0.04, y + (p.y1 - p.y2) * 0.04 + 2); ctx.stroke();
      ctx.globalAlpha = 1;
      if (k >= 1) this.projs.splice(i, 1);
    }
  };

  Renderer.prototype.drawParts = function (ctx, dt) {
    for (var i = this.parts.length - 1; i >= 0; i--) {
      var p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      if (p.type === 'slash') {
        var a = clamp(p.life / 0.24, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = p.color; ctx.lineWidth = 3 * a + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.s, -1.9, 0.9);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      p.x += (p.vx || 0) * dt;
      p.y += (p.vy || 0) * dt;
      p.vy = (p.vy || 0) + (p.g || 0) * dt;
      var al = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = al;
      ctx.fillStyle = p.color;
      var s = p.s * (0.4 + al * 0.6);
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      ctx.globalAlpha = 1;
    }
  };

  Renderer.prototype.drawRings = function (ctx, dt) {
    for (var i = this.rings.length - 1; i >= 0; i--) {
      var r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) { this.rings.splice(i, 1); continue; }
      var k = 1 - r.life / r.maxLife;
      var rad = r.r + (r.max - r.r) * k;
      ctx.globalAlpha = (1 - k) * 0.85;
      ctx.strokeStyle = r.color; ctx.lineWidth = 2.6 * (1 - k) + 0.6;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, rad * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  };

  Renderer.prototype.drawBeams = function (ctx, dt) {
    for (var i = this.beams.length - 1; i >= 0; i--) {
      var b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) { this.beams.splice(i, 1); continue; }
      var a = clamp(b.life / 0.3, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.strokeStyle = b.color;
      ctx.shadowColor = b.color; ctx.shadowBlur = 12;
      if (b.type === 'chain') {
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        var pts = b.pts || [];
        if (pts.length) {
          ctx.moveTo(b.x, b.y);
          for (var j = 0; j < pts.length; j++) {
            var mx = (b.x + pts[j].x) / 2 + rnd(-8, 8);
            var my = (b.y + pts[j].y) / 2 + rnd(-8, 8);
            ctx.lineTo(mx, my);
            ctx.lineTo(pts[j].x, pts[j].y);
          }
        }
        ctx.stroke();
      } else if (b.type === 'pierce') {
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x2, b.y2); ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      } else if (b.type === 'pillar') {
        var pg = ctx.createLinearGradient(b.x, 0, b.x + 1, b.y);
        pg.addColorStop(0, 'rgba(255,240,180,0)');
        pg.addColorStop(0.6, b.color);
        pg.addColorStop(1, 'rgba(255,255,255,.9)');
        ctx.fillStyle = pg;
        ctx.fillRect(b.x - 12, 0, 24, b.y);
        ctx.globalAlpha = 0.4;
        ctx.fillRect(b.x - 26, 0, 52, b.y);
      }
      ctx.restore();
    }
  };

  Renderer.prototype.drawNums = function (ctx, dt) {
    for (var i = this.nums.length - 1; i >= 0; i--) {
      var n = this.nums[i];
      n.life -= dt;
      if (n.life <= 0) { this.nums.splice(i, 1); continue; }
      n.y += n.vy * dt; n.vy += 220 * dt * (n.g === false ? 0 : 1);
      var a = clamp(n.life / n.max, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = '700 ' + n.size + 'px "Galmuri11","Malgun Gothic",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,.8)';
      ctx.fillText(n.text, n.x + 1, n.y + 1);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, n.x, n.y);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';
  };

  Renderer.prototype.drawTorches = function (ctx, t) {
    var spots = [[166, 206], [252, 204], [338, 202]];
    for (var i = 0; i < spots.length; i++) {
      var x = spots[i][0], y = spots[i][1];
      var fl = 0.75 + Math.sin(t * 9 + i * 2.1) * 0.18 + Math.sin(t * 21 + i) * 0.07;
      var g = ctx.createRadialGradient(x, y - 12, 2, x, y - 12, 46 * fl);
      g.addColorStop(0, 'rgba(255,190,90,.42)');
      g.addColorStop(0.4, 'rgba(255,120,40,.16)');
      g.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y - 12, 46 * fl, 0, Math.PI * 2); ctx.fill();
      // brazier
      ctx.fillStyle = '#241c2c';
      ctx.fillRect(x - 6, y - 6, 12, 8);
      ctx.fillStyle = '#3a2f44';
      ctx.fillRect(x - 8, y - 8, 16, 3);
      // flame
      var fh = 12 * fl;
      var fg = ctx.createLinearGradient(x, y - 8 - fh, x, y - 4);
      fg.addColorStop(0, 'rgba(255,240,170,.95)');
      fg.addColorStop(0.5, 'rgba(255,150,50,.9)');
      fg.addColorStop(1, 'rgba(200,60,20,.2)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(x - 4, y - 6);
      ctx.quadraticCurveTo(x - 5, y - 8 - fh * 0.6, x, y - 8 - fh);
      ctx.quadraticCurveTo(x + 5, y - 8 - fh * 0.6, x + 4, y - 6);
      ctx.closePath(); ctx.fill();
      if (Math.random() < 0.25) {
        this.add({ x: x + rnd(-2, 2), y: y - 12, vx: rnd(-8, 8), vy: rnd(-34, -16), life: rnd(0.4, 0.9), color: '#ffb35c', g: -8, s: 1.6 });
      }
    }
  };

  /* ---------- v1.5 저주받은 보물상자 ---------- */
  Renderer.prototype.drawChest = function (ctx, t) {
    var c = this.game.chest;
    if (!c) return;
    var x = num(c.x, 300), y = num(c.y, 200) + Math.sin(t * 3 + num(c.wob, 0)) * 2;
    var k = clamp(num(c.life, 4) / Math.max(0.01, num(c.maxLife, 4)), 0, 1);
    // 위에서 내려오는 자줏빛 빛줄기
    var beam = ctx.createLinearGradient(x, y - 82, x, y + 4);
    beam.addColorStop(0, 'rgba(170,70,255,0)');
    beam.addColorStop(0.65, 'rgba(190,100,255,.14)');
    beam.addColorStop(1, 'rgba(235,160,255,.30)');
    ctx.fillStyle = beam;
    ctx.fillRect(x - 11, y - 82, 22, 86);
    var g = ctx.createRadialGradient(x, y + 4, 2, x, y + 4, 50);
    g.addColorStop(0, 'rgba(190,90,255,.45)');
    g.addColorStop(0.6, 'rgba(150,50,220,.16)');
    g.addColorStop(1, 'rgba(120,40,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y + 6, 44, 17, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.28, 1.28);
    ctx.strokeStyle = 'rgba(200,130,255,' + (0.6 + 0.35 * Math.sin(t * 8)).toFixed(3) + ')';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 6, 26 + Math.sin(t * 5) * 2, 9, 0, 0, Math.PI * 2); ctx.stroke();
    // crate body
    ctx.fillStyle = '#2a1533';
    ctx.strokeStyle = '#b06cff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-16, -2); ctx.lineTo(-11, -17); ctx.lineTo(11, -17); ctx.lineTo(16, -2);
    ctx.lineTo(11, 12); ctx.lineTo(-11, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    // gold bands
    ctx.strokeStyle = 'rgba(255,200,90,.9)';
    ctx.beginPath(); ctx.moveTo(-13, -9); ctx.lineTo(13, -9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-9, -17); ctx.lineTo(-6, 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(9, -17); ctx.lineTo(6, 12); ctx.stroke();
    // skull mark
    ctx.fillStyle = '#ffd0f0';
    ctx.beginPath(); ctx.arc(0, -4, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1533';
    ctx.fillRect(-2.6, -5.6, 1.6, 2.2); ctx.fillRect(1, -5.6, 1.6, 2.2);
    ctx.restore();

    // 남은 시간 게이지
    var bw = 40;
    ctx.fillStyle = 'rgba(0,0,0,.78)';
    ctx.fillRect(x - bw / 2 - 1, y - 38, bw + 2, 5);
    ctx.fillStyle = k > 0.4 ? '#ffd479' : '#ff4d6d';
    ctx.fillRect(x - bw / 2, y - 37, bw * k, 3);
    ctx.font = '700 11px "Galmuri11",sans-serif';
    ctx.textAlign = 'center';
    var warn = this.game.gate <= 20;
    var label = warn ? '⚠ 탭 · 성문 피해' : '탭! 열기';
    var tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(8,4,14,.86)';
    ctx.fillRect(x - tw / 2 - 5, y - 58, tw + 10, 17);
    ctx.strokeStyle = warn ? 'rgba(255,90,120,.85)' : 'rgba(255,210,120,.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - tw / 2 - 5, y - 58, tw + 10, 17);
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(10,4,16,.95)';
    ctx.strokeText(label, x, y - 49.5);
    ctx.fillStyle = warn ? (Math.sin(t * 8) > 0 ? '#ff9aa8' : '#ffd0d6') : '#ffe9b8';
    ctx.fillText(label, x, y - 49.5);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.lineWidth = 1;
  };

  Renderer.prototype.render = function (dt, t) {
    var ctx = this.ctx;
    var sc = this.scale * this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05040a';
    ctx.fillRect(0, 0, this.cv.width, this.cv.height);
    if (!this.bg) this.buildBg();

    var sh = this.shake;
    var ox = sh > 0.1 ? rnd(-sh, sh) : 0;
    var oy = sh > 0.1 ? rnd(-sh, sh) : 0;
    this.shake = Math.max(0, sh - dt * 26);
    ctx.setTransform(sc, 0, 0, sc, (this.offX + ox) * this.dpr, (this.offY + oy) * this.dpr);

    if (this.bg) ctx.drawImage(this.bg, 0, 0, W, H);

    this.drawTorches(ctx, t);

    // snowfall overlay
    if (this.snowT > 0) {
      this.snowT -= dt;
      for (var i = 0; i < 26; i++) {
        var sx = ((i * 53 + t * 40 * (1 + i % 3)) % (W + 20)) - 10;
        var sy = ((i * 37 + t * 60) % (H + 20)) - 10;
        ctx.fillStyle = 'rgba(200,244,255,' + (0.18 + (i % 5) * 0.06) + ')';
        ctx.fillRect(sx, sy, 2, 2);
      }
    }

    // enemies sorted by y
    var list = this.game.enemies.slice().sort(function (a, b) { return a.y - b.y; });
    for (var e = 0; e < list.length; e++) this.drawEnemy(ctx, list[e], t);

    // summoning pads for all 12 slots
    for (var pi2 = 0; pi2 < 12; pi2++) {
      var pp = F.slotPos(pi2);
      var filled = !!this.game.board[pi2];
      var rr = 20 - Math.floor(pi2 / 4) * 1.6;
      ctx.save();
      ctx.globalAlpha = filled ? 0.5 : 0.24;
      var pg3 = ctx.createRadialGradient(pp.x, pp.y, 2, pp.x, pp.y, rr);
      pg3.addColorStop(0, filled ? 'rgba(150,110,255,.30)' : 'rgba(90,70,150,.20)');
      pg3.addColorStop(1, 'rgba(40,26,80,0)');
      ctx.fillStyle = pg3;
      ctx.beginPath(); ctx.ellipse(pp.x, pp.y, rr, rr * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = filled ? 'rgba(180,150,255,.45)' : 'rgba(120,95,190,.28)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(pp.x, pp.y, rr * 0.82, rr * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
      if (!filled) {
        ctx.fillStyle = 'rgba(160,130,230,.35)';
        ctx.fillRect(pp.x - 3, pp.y - 1, 6, 1);
        ctx.fillRect(pp.x - 0.5, pp.y - 3.5, 1, 6);
      }
      ctx.restore();
    }

    this.drawChest(ctx, t);

    // heroes back-to-front
    var order = [];
    for (var bi = 0; bi < 12; bi++) if (this.game.board[bi]) order.push(this.game.board[bi]);
    order.sort(function (a, b) { return a.slot - b.slot; });
    for (var oi = 0; oi < order.length; oi++) this.drawHero(ctx, order[oi], t);

    this.drawProjs(ctx, dt);
    this.drawBeams(ctx, dt);
    this.drawRings(ctx, dt);
    this.drawParts(ctx, dt);
    this.drawNums(ctx, dt);

    // fog drift
    ctx.save();
    var fog = ctx.createLinearGradient(0, 150, 0, 210);
    fog.addColorStop(0, 'rgba(90,80,140,0)');
    fog.addColorStop(0.5, 'rgba(90,80,140,.10)');
    fog.addColorStop(1, 'rgba(90,80,140,0)');
    ctx.fillStyle = fog;
    ctx.translate(Math.sin(t * 0.3) * 12, 0);
    ctx.fillRect(-20, 148, W + 40, 64);
    ctx.restore();

    // v1.5 성문 위험 비네트 (HP 50 이하부터 단계별로 붉어진다)
    var gv = this.game.gate;
    var ga = gv <= 5 ? 0.30 : gv <= 15 ? 0.22 : gv <= 30 ? 0.15 : gv <= 50 ? 0.07 : 0;
    if (ga > 0) {
      if (gv <= 30) ga += Math.sin(t * 7) * 0.035;
      ga = Math.max(0, Math.min(0.42, ga));
      var vg2 = ctx.createRadialGradient(W / 2, H * 0.48, 58, W / 2, H * 0.48, 300);
      vg2.addColorStop(0, 'rgba(190,10,40,0)');
      vg2.addColorStop(0.6, 'rgba(190,10,40,' + (ga * 0.34).toFixed(3) + ')');
      vg2.addColorStop(1, 'rgba(205,6,35,' + ga.toFixed(3) + ')');
      ctx.fillStyle = vg2;
      ctx.fillRect(0, 0, W, H);
    }

    // flash
    if (this.flash > 0.01) {
      ctx.globalAlpha = Math.min(0.55, this.flash);
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(-20, -20, W + 40, H + 40);
      ctx.globalAlpha = 1;
      this.flash *= 0.86;
    }
  };

  global.FateRenderer = Renderer;
})(typeof globalThis !== 'undefined' ? globalThis : this);
