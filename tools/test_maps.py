import sys,time,json
from playwright.sync_api import sync_playwright
ids=sys.argv[1:] or ['dust','terminal','polus','neon']
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for mid in ids:
        pg = b.new_page(viewport={'width':480,'height':270})
        logs=[]
        pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}') if m.type in('error',) else None)
        pg.on('pageerror', lambda e: logs.append(f'[PAGEERROR] {e}'))
        pg.goto('file:///home/claude/game/dist/index.html?q=0&map='+mid); time.sleep(2.5)
        pg.evaluate("() => { const f=window.__fp; f.Menu.cfg.side='spec'; f.Menu.cfg.rounds=3; f.Menu.play(); f.G.timeScale=6; }")
        t0=time.time(); res=None
        while time.time()-t0<70:
            time.sleep(5)
            res=pg.evaluate("() => { const G=window.__fp.G; return {phase:G.phase, round:G.round, sc:[G.score&&G.score.def,G.score&&G.score.atk], alive:G.actors.filter(a=>a.alive).length, mapId:(typeof MAP_ID!=='undefined'?MAP_ID:null)}; }")
            if res['phase'] in ('matchend','end'): break
        print(mid, json.dumps(res), 'errors:', logs[:5])
        pg.close()
    b.close()
