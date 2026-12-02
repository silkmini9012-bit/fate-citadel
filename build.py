#!/usr/bin/env python3
"""Bundle FATE CITADEL into one self-contained index.html."""
import base64, json, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
OUT = os.path.join(ROOT, 'dist')
FONT_SRC = '/workspace/tmp/galmuri/dist/Galmuri11.ttf'
FONT_CACHE = os.path.join(SRC, 'assets', 'galmuri-sub.ttf')

ASSETS = [
    'hero_apprentice', 'hero_shield', 'hero_flame', 'hero_frost', 'hero_storm',
    'hero_shadow', 'hero_angel', 'hero_dragon', 'hero_abyss',
    'hero_abyss_cyan', 'hero_abyss_gold',
    'mon_goblin', 'mon_skeleton', 'mon_wraith', 'mon_golem', 'mon_boss',
    'prop_gate', 'icon_soul', 'icon_rune', 'title_art', 'tex_floor', 'tex_road',
]

JS_ORDER = ['data.js', 'engine.js', 'audio.js', 'render.js', 'ui.js']


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def data_uri(path):
    with open(path, 'rb') as f:
        return 'data:image/webp;base64,' + base64.b64encode(f.read()).decode('ascii')


def make_font(text):
    from fontTools import subset
    chars = set(text)
    chars.update(' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
                 '.,:;!?+-*/%()[]{}<>#@&★☆·…∞×'
                 '가나다라마바사아자차카타파하'
                 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ')
    opts = subset.Options()
    opts.flavor = None
    opts.desubroutinize = True
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    opts.recalc_bounds = True
    font = subset.load_font(FONT_SRC, opts)
    sub = subset.Subsetter(options=opts)
    sub.populate(text=''.join(sorted(chars)))
    sub.subset(font)
    subset.save_font(font, FONT_CACHE, opts)


def main():
    template = read(os.path.join(SRC, 'template.html'))
    js = {name: read(os.path.join(SRC, 'js', name)) for name in JS_ORDER}
    os.makedirs(OUT, exist_ok=True)

    joined_text = template + '\n'.join(js.values())
    # font subset (cache reused when the character set is unchanged)
    try:
        make_font(joined_text)
        font_b64 = base64.b64encode(open(FONT_CACHE, 'rb').read()).decode('ascii')
        font_css = ("@font-face{font-family:'Galmuri11';font-style:normal;font-weight:400;"
                    "font-display:swap;src:url(data:font/ttf;base64," + font_b64 + ") format('truetype')}")
    except Exception as exc:  # font is optional; the app falls back to system fonts
        print('font subset skipped:', exc, file=sys.stderr)
        font_css = ''

    asset_map = {}
    total = 0
    for name in ASSETS:
        p = os.path.join(SRC, 'assets', name + '.webp')
        if not os.path.exists(p):
            print('missing asset', name, file=sys.stderr)
            continue
        asset_map[name] = data_uri(p)
        total += os.path.getsize(p)

    html = template.replace('/*FONT*/', font_css)
    html = html.replace('<!--ASSETS-->', '<script>window.ASSET_SRC=' + json.dumps(asset_map, separators=(',', ':')) + ';</script>')
    blob = '\n'.join('/* ---- ' + n + ' ---- */\n' + js[n] for n in JS_ORDER)
    html = html.replace('<!--SCRIPTS-->', '<script>\n' + blob + '\n</script>')

    dst = os.path.join(OUT, 'index.html')
    with open(dst, 'w', encoding='utf-8') as f:
        f.write(html)
    # root copy for GitHub Pages
    with open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(html)
    print('built', dst, round(len(html.encode()) / 1024, 1), 'KB',
          '| assets', len(asset_map), round(total / 1024, 1), 'KB',
          '| font', round(len(font_b64) / 1024, 1) if font_css else 0, 'KB')


if __name__ == '__main__':
    main()
