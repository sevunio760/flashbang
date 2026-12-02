import sys, json, time
from playwright.sync_api import sync_playwright
# быстрый тест симуляции: маленькое окно, q=0
qs = sys.argv[1] if len(sys.argv)>1 else '?auto=1&fast=6&diff=2&side=spec&rounds=2&q=0'
secs = float(sys.argv[2]) if len(sys.argv)>2 else 40
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width':480,'height':270}); logs=[]
    pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}') if 'GL Driver' not in m.text else None)
    pg.on('pageerror', lambda e: logs.append(f'[PAGEERROR] {e}'))
    pg.goto('file:///home/claude/game/dist/index.html'+qs)
    t0=time.time()
    while time.time()-t0 < secs:
        time.sleep(5)
        st = pg.evaluate("() => { const G=window.__fp.G; return {phase:G.phase, round:G.round, atk:G.scoreAtk, def:G.scoreDef, t:+G.time.toFixed(0), bomb:G.bomb.state, nades:G.actors.reduce((s,a)=>s+a.nadeCount(),0), alive:G.actors.filter(a=>a.alive).length} }")
        print(json.dumps(st))
        if st['phase']=='matchend': break
    pg.screenshot(path='/home/claude/game/fast.png')
    for l in logs[:20]: print(l)
    b.close()
