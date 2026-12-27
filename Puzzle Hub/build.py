import json, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from pack import pack
from xw_number import number
import linkup_data, xw_data
HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, 'data') + os.sep
SRC = os.path.join(HERE, 'src')
data = {}
w = json.load(open(D + 'wordle.json'))
data['wordle'] = {'answers': w['answers'], 'guesses': pack(w['guesses'])}
def lu(puzzles):
    out = []
    for p in puzzles:
        words = [x for g in p for x in g[2]]
        assert len(words) == 16 and len(set(words)) == 16, p
        assert sorted(g[0] for g in p) == [0, 1, 2, 3], p
        out.append({'groups': [{'level': g[0], 'name': g[1], 'words': g[2]} for g in p]})
    return out
data['linkup'] = lu(linkup_data.REGULAR)
data['linkupSports'] = lu(linkup_data.SPORTS)
data['strands'] = []
for p in json.load(open(D + 'strands.json')):
    grid = p['grid']
    for word, cells in p['place'].items():
        assert ''.join(grid[c // 6][c % 6] for c in cells) == word, word
    allc = sorted(c for cells in p['place'].values() for c in cells)
    assert allc == list(range(48)), p['span']
    data['strands'].append({'clue': p['clue'], 'span': p['span'], 'grid': grid, 'place': p['place']})
data['dict'] = json.load(open(D + 'dict.json'))['dict']
data['extra'] = json.load(open(D + 'extra.json'))
data['geo'] = json.load(open(D + 'geo.json'))            # world map + capital positions (tools/quiz-gen)
data['elements'] = json.load(open(D + 'elements.json'))  # element facts (tools/quiz-gen)
data['lookups'] = {'themes': json.load(open(D + 'lookups.json'))['themes']}  # Rabbit Hole page views
data['bee'] = [{'center': p['center'], 'outer': p['outer']} for p in json.load(open(D + 'bee365.json'))]
data['lbox'] = [{'sides': p['sides'], 'solution': p['solution'], 'n': p['n']} for p in json.load(open(D + 'lbox365.json'))]
ng = json.load(open(D + 'newgames.json'))
data['waffles'] = ng['waffles']
data['ladders'] = ng['ladders']
def xw(lst):
    out = []
    for grid, A, Dn in lst:
        across, down = number(grid)
        assert set(n for n, _ in across) == set(A), (grid, sorted(set(n for n, _ in across) ^ set(A)))
        assert set(n for n, _ in down) == set(Dn), (grid, sorted(set(n for n, _ in down) ^ set(Dn)))
        out.append({'grid': grid, 'clues': {'A': {str(k): v for k, v in A.items()}, 'D': {str(k): v for k, v in Dn.items()}}})
    return out
data['minis'] = xw(xw_data.MINIS)
data['midis'] = xw(xw_data.MIDIS)
data['dailies'] = xw(xw_data.DAILIES)
js_data = 'const DATA = ' + json.dumps(data, separators=(',', ':')) + ';\nDATA.wordle.guessList = () => unpack(DATA.wordle.guesses);\n'
js_data += 'const OUTLIER_DATA = "' + open(D + 'outlier2.b64').read().strip() + '";\n'
order = ['icons.js', 'core.js', 'guesswork.js', 'linkup.js', 'wordweave.js', 'honeycomb.js', 'pocket_order', 'foursides.js', 'mosaic.js', 'sudoku.js', 'domino.js']
parts = []
NETROOM = os.path.join(HERE, '..', 'libs', 'netroom', 'netroom.js')   # multiplayer rooms (shared with other games)
for f in ['icons.js', 'core.js']:
    parts.append(open(os.path.join(SRC, f)).read())
parts.append(js_data)
for f in ['guesswork.js', 'fourfold.js', 'linkup.js', 'outlier.js', 'wordweave.js', 'honeycomb.js', 'crossword.js', 'foursides.js', 'swapgrid.js', 'rungs.js', 'sixteen.js', 'mosaic.js', 'sudoku.js', 'domino.js', 'crowns.js', 'halves.js', 'trail.js', 'pipeline.js', 'pixellogic.js', 'games_extra.js', 'quizzes.js', NETROOM, 'mp.js', 'mp_games.js']:
    parts.append(open(os.path.join(SRC, f)).read())
parts.append("initTheme();\napplySettings();\nApp.start();\n")
css = open(os.path.join(SRC, 'style.css')).read()
import base64 as _b64
FAV_SVG = _b64.b64encode(open(D + 'favicon.svg', 'rb').read()).decode()
FAV_PNG = _b64.b64encode(open(D + 'favicon-64.png', 'rb').read()).decode()
TOUCH_PNG = _b64.b64encode(open(D + 'apple-touch-icon.png', 'rb').read()).decode()
html = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>The Puzzle Hub</title>
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,{FAV_SVG}">
<link rel="icon" type="image/png" sizes="64x64" href="data:image/png;base64,{FAV_PNG}">
<link rel="apple-touch-icon" href="data:image/png;base64,{TOUCH_PNG}">
<meta name="theme-color" content="#ffffff">
<style>
{css}
</style>
</head>
<body>
<div id="app"></div>
<script>
{chr(10).join(parts)}
</script>
</body>
</html>
'''
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'index.html')
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
open(out, 'w').write(html)
# the shared loading screen with a back arrow and the Ctrl+W check (libs/shell; needs node)
import subprocess
try:
    subprocess.run(['node', os.path.join(HERE, '..', 'libs', 'shell', 'shell.mjs'), 'Puzzle Hub', out], check=True, stdout=subprocess.DEVNULL)
except Exception as e:
    print('loading screen not added (node libs/shell/shell.mjs failed: %s)' % e)
print('wrote', out, len(html.encode()) // 1024, 'KB')
