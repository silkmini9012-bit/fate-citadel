#!/usr/bin/env python3
"""Headless balance simulation for FATE CITADEL (QuickJS)."""
import os, sys, json, statistics
import quickjs

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = open(os.path.join(ROOT, 'src/js/data.js'), encoding='utf-8').read()
ENGINE = open(os.path.join(ROOT, 'src/js/engine.js'), encoding='utf-8').read()

BOT = r"""
function runOne(seed, policy) {
  var g = new FateGame({seed: seed});
  g.phase = 'play'; g.mercy = true;
  var dt = 1/30, t = 0, guard = 0;
  var summonT = 0, mergeT = 0, gambleT = 0;
  g.startWave(1);
  var maxWave = 1;
  while (guard++ < 30*60*30) {           // 30 minutes max
    if (g.phase === 'over' || g.phase === 'victory') break;
    if (g.phase === 'bless') { g.setBlessing(policy.bless || 'wrath'); continue; }
    t += dt;
    summonT -= dt; mergeT -= dt; gambleT -= dt;
    if (summonT <= 0) {
      summonT = policy.tapGap;
      if (g.souls >= g.summonCost()) g.summon();
    }
    if (mergeT <= 0) { mergeT = 0.7; g.mergeAll(); }
    if (gambleT <= 0) {
      gambleT = 4;
      if (g.runes >= 3) g.gamble('abyss');
    }
    var prog = g.recipeProgress();
    for (var i=0;i<prog.length;i++) if (prog[i].ready) { g.awaken(prog[i].recipe.id); break; }
    g.advance(dt);
    if (g.wave > maxWave) maxWave = g.wave;
  }
  return {
    wave: g.wave, maxWave: maxWave, time: Math.round(t), gate: g.gate, win: g.phase === 'victory',
    kills: g.kills, summons: g.stats.summons, merges: g.stats.merges,
    mythics: g.stats.mythics, units: g.boardCount(), runes: g.runes,
    souls: Math.round(g.souls), ok: isFinite(g.gate) && isFinite(g.souls)
  };
}
"""

def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 30
    ctx = quickjs.Context()
    ctx.eval(DATA)
    ctx.eval(ENGINE)
    ctx.eval(BOT)
    rows = []
    for i in range(n):
        r = ctx.eval(f"JSON.stringify(runOne({1000+i*7919}, {{tapGap:0.45, bless:'wrath'}}))")
        rows.append(json.loads(r))
    ok = [r for r in rows if r['ok']]
    waves = [r['maxWave'] for r in ok]
    clear15 = sum(1 for r in ok if r['win'])
    times = [r['time'] for r in ok]
    print(f"runs={n} finite={len(ok)}")
    print(f"wave  median={statistics.median(waves):.0f}  min={min(waves)}  max={max(waves)}  clear15={clear15}/{len(ok)} ({clear15/len(ok)*100:.0f}%)")
    print(f"time  median={statistics.median(times)/60:.1f}min  min={min(times)/60:.1f}  max={max(times)/60:.1f}")
    for k in ('kills','summons','merges','mythics','units'):
        vals = [r[k] for r in ok]
        print(f"{k:8s} median={statistics.median(vals):.0f}  min={min(vals)} max={max(vals)}")
    hist = {}
    for w in waves: hist[w] = hist.get(w, 0) + 1
    print('wave histogram', dict(sorted(hist.items())))
    bad = [r for r in rows if not r['ok']]
    if bad: print('NON-FINITE', bad[:3])

if __name__ == '__main__':
    main()
