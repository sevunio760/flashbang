import sys, json, time, subprocess, os, signal
from playwright.sync_api import sync_playwright

PORT = 8765
srv = subprocess.Popen(['python3', '-m', 'http.server', str(PORT), '-d', '/home/claude/game/dist'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
URL = f'http://localhost:{PORT}/index.html?q=0'
MOCK = open('/home/claude/game/tools/mockroom.js').read()
logs = {'A': [], 'B': []}
T0 = time.time()
ok_all = True
def check(name, cond, info=''):
    global ok_all
    print(('PASS ' if cond else 'FAIL ') + name + (' :: ' + str(info) if info != '' else ''))
    if not cond: ok_all = False
def wait(pg, js, timeout=60, step=0.4):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            v = pg.evaluate(js)
            if v: return v
        except Exception as e:
            pass
        time.sleep(step)
    return None

try:
  with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'])
    ctx = b.new_context(viewport={'width':320,'height':180})
    ctx.add_init_script(MOCK)
    A = ctx.new_page(); B = ctx.new_page()
    for nm, pg in (('A',A),('B',B)):
        pg.on('console', lambda m, nm=nm: logs[nm].append(f'[{m.type}] {m.text}') if 'GL Driver' not in m.text and 'agent-proxy' not in m.text else None)
        pg.on('pageerror', lambda e, nm=nm: logs[nm].append(f'[PAGEERROR] {e}'))
    A.goto(URL); B.goto(URL)
    A.evaluate("() => localStorage.setItem('flashpoint', JSON.stringify({nick:'Альфа'}))"); 
    check('A avail', wait(A, "() => __fp.Net.avail"))
    check('B avail', wait(B, "() => __fp.Net.avail"))
    # --- лобби
    A.evaluate("() => { __fp.Net.nick='Альфа'; __fp.Net.pubLobby(); __fp.Net.createRoom(); }")
    code = wait(A, "() => __fp.Net.room && __fp.Net.code")
    check('room created', bool(code), code)
    B.evaluate("() => { __fp.Net.nick='Браво'; __fp.Net.pubLobby(); }")
    found = wait(B, "() => __fp.Net.roomsList().length>0 && __fp.Net.roomsList()[0].c")
    check('B sees room', found == code, found)
    B.evaluate("(c) => __fp.Net.joinRoom(c)", code)
    check('B joined', wait(B, "() => !!__fp.Net.room"))
    check('ros has 2', wait(A, "() => __fp.Net.ros.length===2"), A.evaluate("() => JSON.stringify(__fp.Net.ros)"))
    check('B sees ros', wait(B, "() => __fp.Net.ros.length===2"))
    # чат
    A.evaluate("() => __fp.Net.sendChat('привет <b>x</b>')")
    check('chat B', wait(B, "() => document.getElementById('netLog').textContent.includes('привет <b>x</b>') && !document.querySelector('#netLog b b')"))
    # отрисовка комнаты
    A.evaluate("() => { __fp.Menu.view('net'); __fp.Net.render(true); }")
    check('room view html', A.evaluate("() => document.getElementById('netMain').textContent.includes('КОМНАТА') && document.querySelectorAll('.rmSlot.human').length===2"))
    A.screenshot(path='/home/claude/game/net_room.png')
    # --- старт
    A.evaluate("() => __fp.Net.hostStart()")
    check('A host mode', wait(A, "() => __fp.Net.mode==='host' && __fp.G.round===1"))
    check('B client mode', wait(B, "() => __fp.Net.mode==='client' && __fp.G.round===1", 40), B.evaluate("() => __fp.Net.mode+' '+__fp.G.round+' '+__fp.G.actors.length"))
    infoA = A.evaluate("() => ({n:__fp.G.actors.length, remote:__fp.G.actors.filter(a=>a.remote).length, brains:__fp.G.actors.filter(a=>a.brain).length, teams:__fp.G.actors.filter(a=>a.human||a.remote).map(a=>a.team+':'+a.name)})")
    print(json.dumps(infoA, ensure_ascii=False))
    check('host actors', infoA['n']==10 and infoA['remote']==1 and infoA['brains']==8)
    infoB = B.evaluate("() => ({n:__fp.G.actors.length, me:__fp.G.player && __fp.G.player.name+':'+__fp.G.player.team, phase:__fp.G.phase, remotes:__fp.G.actors.filter(a=>a.remote).length})")
    print(json.dumps(infoB, ensure_ascii=False))
    check('client actors', infoB['n']==10 and infoB['remotes']==9 and infoB['me'].startswith('Браво'))
    fpsA = A.evaluate("() => new Promise(r => { let n=0; const t0=performance.now(); const f=()=>{ n++; if (performance.now()-t0<1500) requestAnimationFrame(f); else r(n/1.5); }; requestAnimationFrame(f); })")
    fpsB = B.evaluate("() => new Promise(r => { let n=0; const t0=performance.now(); const f=()=>{ n++; if (performance.now()-t0<1500) requestAnimationFrame(f); else r(n/1.5); }; requestAnimationFrame(f); })")
    print('FPS A', fpsA, 'B', fpsB, 't=', round(time.time()-T0))
    # --- закупка (замораживание)
    B.evaluate("() => { __fp.G.player.money; }")
    mB0 = B.evaluate("() => __fp.G.player.money")
    B.evaluate("() => __fp.HUD.buy('armor')")
    check('buy armor via host', wait(B, "() => __fp.G.player.armor===100", 20), B.evaluate("() => __fp.G.player.armor+' $'+__fp.G.player.money"))
    check('money spent', B.evaluate("() => __fp.G.player.money") == mB0-650, B.evaluate("() => __fp.G.player.money"))
    # --- движение: B идёт вперёд, хост видит
    A.evaluate("() => { __fp.G.freezeLeft = 0.2; __fp.G.timeScale = 3; }")
    check('live phase on B', wait(B, "() => __fp.G.phase==='live'", 30))
    # --- переместим B и бота перед ним (статуя)
    setup = A.evaluate("""() => { const G=__fp.G; const me=G.actors.find(a=>a.remote); const en=G.actors.find(a=>a.team!==me.team && a.brain);
       // сделаем всех остальных ботов статуями
       for (const a of G.actors) if (a.brain) { a.brain = null; }
       return {me:me.idx, en:en.idx, mt:me.team, et:en.team}; }""")
    print(setup)
    pts = B.evaluate("""() => { const f=__fp; return {def: spawnsDEF.slice(0,3).map(p=>[p.x,p.z]), atk: spawnsATK.slice(0,3).map(p=>[p.x,p.z])}; }""")
    # B (атака) на спавне атаки, враг-статуя в 6 м по прямой с LOS
    place = B.evaluate("""() => { const p=__fp.G.player; const sp=spawnsATK[0]; p.x=sp.x; p.z=sp.z; p.y=0; return [sp.x,sp.z]; }""")
    # найдём точку с LOS на 7 м
    target = B.evaluate("""() => { const p=__fp.G.player; for (let ang=0; ang<6.28; ang+=0.2) { const tx=p.x+Math.sin(ang)*6, tz=p.z+Math.cos(ang)*6; if (!hasLOS(p.x,1.5,p.z,tx,1.5,tz)) continue; const dx=tx-p.x, dz=tz-p.z, d=Math.hypot(dx,dz); let ok=true; for (const h of [1.62,1.15,0.6]) { const dy=(h-1.62); const L=Math.hypot(d,dy); if (raycastWorld(p.x,1.62,p.z,dx/L,dy/L,dz/L,40) && RC.t < L+1.2) ok=false; } if (ok) return {tx,tz,ang}; } return null; }""")
    print('target', target)
    check('LOS target found', bool(target))
    A.evaluate("() => { const p=__fp.G.player; const s=spawnsDEF[spawnsDEF.length-1]; p.x=s.x; p.z=s.z; }")
    EN = setup['en']
    A.evaluate("([t,i]) => { const G=__fp.G; const en=G.actors[i]; en.x=t.tx; en.z=t.tz; en.hp=100; en.armor=0; en.vx=en.vz=0; en.intent.mx=en.intent.mz=0; en.intent.jump=false; }", [target, EN])
    B.evaluate("""(t) => { const p=__fp.G.player; p.yaw=Math.atan2(-(t.tx-p.x), -(t.tz-p.z)); p.pitch=0; }""", target)
    time.sleep(1.2)
    enHp0 = A.evaluate("(i) => __fp.G.actors[i].hp", EN)
    shot_ok = 0
    for i in range(14):
        B.evaluate("() => { const p=__fp.G.player; p.fireCd=0; p.ammo[p.cur].mag=Math.max(p.ammo[p.cur].mag,5); __fp.tryFire(p); }")
        time.sleep(0.35)
    dbg = A.evaluate("() => { const G=__fp.G, a=G.actors.find(x=>x.remote); return {cur:a.cur, fireCd:a.fireCd, alive:a.alive, reload:a.reload, net:a.net, x:a.x, z:a.z, yaw:a.yaw, evSeq:a.evSeq, mag:a.ammo.pistol && a.ammo.pistol.mag, phase:G.phase, evq:__fp.Net.evq.length, evSeqHost:__fp.Net.evSeq, shots:a.shotsFired} }")
    print('dbg remote on host', json.dumps(dbg))
    print('geo dbg', A.evaluate("(i) => { const G=__fp.G, a=G.actors.find(x=>x.remote), e=G.actors[i]; const ey=a.eyeY(); const dx=e.x-a.x, dz=e.z-a.z, d=Math.hypot(dx,dz); const los=hasLOS(a.x,ey,a.z,e.x,1.2,e.z); const hit=raycastWorld(a.x,ey,a.z,dx/d,(1.2-ey)/d,dz/d,220); return {d, ey, los, hitT: hit? RC.t:null, ax:a.x, az:a.z, ex:e.x, ez:e.z, ey:e.y} }", EN))
    hpA = A.evaluate("(i) => { const G=__fp.G; const e=G.actors[i]; return [e.hp, e.alive, G.actors.find(x=>x.remote).kills] }", EN)
    hpB = wait(B, "() => { const G=__fp.G; const e=G.actors[%d]; return e.alive===false || e.hp<100 }" % setup['en'], 10)
    print('B view of enemy', B.evaluate("() => { const G=__fp.G, e=G.actors[%d]; return {hp:e.hp, alive:e.alive, age:Math.round(performance.now()-__fp.Net.lastSnapAt), mode:__fp.Net.mode, hostHp:null} }" % setup['en']), 'host enemy', A.evaluate("() => { const e=__fp.G.actors[%d]; return {hp:e.hp,alive:e.alive,x:e.x,z:e.z} }" % setup['en']), 'hostPlayer', A.evaluate("() => { const p=__fp.G.player; return [p.x,p.z,p.hp] }"))
    print('enemy hp host', hpA)
    check('remote shots damage enemy on host', hpA[0] < enHp0 or not hpA[1], hpA)
    check('mirror on B sees enemy damage', bool(hpB))
    check('killfeed or hit on B', B.evaluate("() => __fp.HUD.kfList.length>0 || __fp.G.actors.some(a=>!a.alive)"))
    # --- движение B → хост
    pos0 = A.evaluate("() => { const a=__fp.G.actors.find(x=>x.remote); return [a.x,a.z] }")
    B.evaluate("() => { const p=__fp.G.player; __fp.Input.keys.KeyW=true; }")
    time.sleep(1.8)
    B.evaluate("() => { __fp.Input.keys.KeyW=false; }")
    pos1 = A.evaluate("() => { const a=__fp.G.actors.find(x=>x.remote); return [a.x,a.z] }")
    posB = B.evaluate("() => { const p=__fp.G.player; return [p.x,p.z] }")
    print('pos0',pos0,'pos1',pos1,'posB',posB)
    check('host follows B movement', abs(pos1[0]-pos0[0])+abs(pos1[1]-pos0[1]) > 0.8)
    time.sleep(2.5)
    posB = B.evaluate("() => { const p=__fp.G.player; return [p.x,p.z] }")
    pos2 = A.evaluate("() => { const a=__fp.G.actors.find(x=>x.remote); return [a.x,a.z] }")
    check('host converges to B', abs(pos2[0]-posB[0])+abs(pos2[1]-posB[1]) < 0.6, (pos2,posB))
    # --- A видит B (и наоборот: B видит A)
    aOnB = B.evaluate("() => { const a=__fp.G.actors[0]; return [a.name, a.x, a.z] }")
    aOnA = A.evaluate("() => { const p=__fp.G.player; return [p.name, p.x, p.z] }")
    print('A on B', aOnB, 'A on A', aOnA)
    check('B mirrors A position', abs(aOnB[1]-aOnA[1])+abs(aOnB[2]-aOnA[2]) < 1.0)
    # --- граната B
    A.evaluate("() => { const a=__fp.G.actors.find(x=>x.remote); a.giveNade('flash'); a.select(0); }")
    check('B got flash', wait(B, "() => __fp.G.player.nades.flash===1", 15))
    B.evaluate("() => { const p=__fp.G.player; p.select(3); }")
    time.sleep(0.6)
    B.evaluate("() => { const p=__fp.G.player; p.fireCd=0; __fp.Input.fireClick=false; throwHeld(p,1); }")
    time.sleep(0.5)
    print('nade dbg host', A.evaluate("() => { const a=__fp.G.actors.find(x=>x.remote); return {cur:a.cur, nades:a.nades, evSeq:__fp.Net.evSeq, evq:__fp.Net.evq.map(x=>x.e[1]), list:__fp.Nades.list.length, aEv:a.evSeq, fireCd:a.fireCd} }"), 'B', B.evaluate("() => { const p=__fp.G.player; return {cur:p.cur, nades:p.nades, list:__fp.Nades.list.length, cq:__fp.Net.cq.map(x=>x.e[1])} }"))
    nA = wait(A, "() => __fp.Nades.list.length>0", 8)
    check('host spawned nade', bool(nA))
    ok = wait(A, "() => __fp.Nades.list.length===0", 20) and wait(B, "() => __fp.Nades.list.length===0", 20)
    check('nades cleared on both', bool(ok), (A.evaluate("() => __fp.Nades.list.length"), B.evaluate("() => __fp.Nades.list.length")))
    # --- бомба: B несёт, ставит
    A.evaluate("""() => { const G=__fp.G; const me=G.actors.find(a=>a.remote); me.team==='atk' || console.error('B not atk'); for (const a of G.actors) a.hasBomb=false; me.hasBomb=true; G.bomb={...G.bomb, state:'carried', carrier:me}; me.alive=true; me.hp=100; }""")
    B.evaluate("""() => { const p=__fp.G.player; const s=__fp.SITES.A; p.x=s.x; p.z=s.z; p.vx=p.vz=0; }""")
    time.sleep(0.8)
    A.evaluate("""() => { const a=__fp.G.actors.find(x=>x.remote); const s=__fp.SITES.A; if (a.net) { a.net.x=s.x; a.net.z=s.z; } a.x=s.x; a.z=s.z; a.speedXZ=0; a.vx=a.vz=0; }""")
    B.evaluate("() => { __fp.Input.keys.KeyE=true; }")
    time.sleep(1.5)
    print('bomb dbg host', A.evaluate("() => { const a=__fp.G.actors.find(x=>x.remote); return {hasBomb:a.hasBomb, eHeld:a.eHeld, want:a.wantAction, sp:a.speedXZ, x:a.x, z:a.z, act:a.action, canPlant:__fp.G.canPlant(a), site:__fp.G.siteAt(a.x,a.z), og:a.onGround, state:__fp.G.bomb.state} }"), 'B', B.evaluate("() => { const p=__fp.G.player; return {hasBomb:p.hasBomb, want:p.wantAction, x:p.x, z:p.z, canPlant:__fp.G.canPlant(p), keys:__fp.Input.keys.KeyE, paused:__fp.Input.paused, cur:p.cur} }"))
    planted = wait(B, "() => __fp.G.bomb.state==='planted'", 60)
    B.evaluate("() => { __fp.Input.keys.KeyE=false; }")
    check('bomb planted (B state)', bool(planted), B.evaluate("() => __fp.G.bomb.state+' '+__fp.G.player.alive+' '+__fp.G.phase"))
    check('bomb planted (host state)', A.evaluate("() => __fp.G.bomb.state")=='planted')
    # --- конец раунда: убьём защиту (A + боты def)
    A.evaluate("""() => { const G=__fp.G; for (const a of G.actors) if (a.team==='def' && a.alive) { a.hp=1; applyDamage(a, G.actors.find(x=>x.remote), 50, false, false, WEAPONS.rifle); } }""")
    check('round end on B', wait(B, "() => __fp.G.phase==='roundend' && __fp.G.scoreAtk===1", 20), B.evaluate("() => __fp.G.phase+' '+__fp.G.scoreAtk+' '+__fp.G.scoreDef"))
    check('banner shown on B', B.evaluate("() => !document.getElementById('banner').classList.contains('hidden')"))
    # новый раунд
    A.evaluate("() => { __fp.G.timeScale = 4; }")
    check('round 2 on both', wait(B, "() => __fp.G.round===2 && __fp.G.phase==='freeze'", 40) and wait(A, "() => __fp.G.round===2", 5))
    time.sleep(1.0)
    spB = B.evaluate("() => { const p=__fp.G.player; return [p.x,p.z,p.alive,p.hp] }")
    spA = A.evaluate("() => { const a=__fp.G.actors.find(x=>x.remote); return [a.x,a.z,a.alive] }")
    print('after reset B', spB, 'A', spA)
    check('B alive & synced after reset', spB[2] and abs(spB[0]-spA[0])+abs(spB[1]-spA[1])<1.0)
    # --- размеры/частота presence
    stA = A.evaluate("() => ({max:__mock.maxBytes, ps:__mock.perSec, rej:__mock.rejected, size:__fp.Net.lastSize})")
    stB = B.evaluate("() => ({max:__mock.maxBytes, ps:__mock.perSec, rej:__mock.rejected})")
    print('stats A', stA, 'B', stB)
    check('presence under 4KiB', stA['max'] <= 4096 and stA['rej']==0 and stB['rej']==0)
    check('send rate <=40/s', stA['ps']<=40 and stB['ps']<=40, (stA['ps'], stB['ps']))
    A.screenshot(path='/home/claude/game/net_A.png'); B.screenshot(path='/home/claude/game/net_B.png')
    # --- конец матча → оба на экран итогов → в комнату → второй матч
    A.evaluate("() => { const G=__fp.G; G.scoreAtk=G.target-1; G.phase='live'; G.endRound('atk','Бомба взорвалась'); }")
    check('matchend on B', wait(B, "() => __fp.G.phase==='matchend' && !document.getElementById('endscreen').classList.contains('hidden')", 60), B.evaluate("() => __fp.G.phase+' '+__fp.G.scoreAtk"))
    check('matchend on A', wait(A, "() => __fp.G.phase==='matchend'", 30))
    B.evaluate("() => __fp.Menu.toMenu()"); A.evaluate("() => __fp.Menu.toMenu()")
    check('both back to room', B.evaluate("() => __fp.Net.mode===null && !!__fp.Net.room") and A.evaluate("() => __fp.Net.mode===null && !!__fp.Net.room"))
    check('B still in ros', wait(A, "() => __fp.Net.ros.length===2", 10))
    A.evaluate("() => __fp.Net.hostStart()")
    check('2nd match B client', wait(B, "() => __fp.Net.mode==='client' && __fp.G.round===1 && __fp.G.phase==='freeze'", 60), B.evaluate("() => __fp.Net.mode+' '+__fp.G.round+' '+__fp.G.phase"))
    check('2nd match A host', A.evaluate("() => __fp.Net.mode==='host' && __fp.G.round===1"))
    # --- хост вышел посреди 2-го матча → клиент выходит сам
    A.evaluate("() => __fp.Menu.toMenu()")
    check('B auto-exit after host quit', wait(B, "() => __fp.Net.mode===null && __fp.G.phase==='menu'", 20), B.evaluate("() => __fp.Net.mode+' '+__fp.G.phase"))
    # новый матч, чтобы проверить выход клиента → бот
    A.evaluate("() => __fp.Net.hostStart()")
    check('3rd match B client', wait(B, "() => __fp.Net.mode==='client' && __fp.G.round===1", 60))
    # --- выход клиента -> бот
    B.evaluate("() => __fp.Menu.toMenu()")
    check('B back in room view', B.evaluate("() => __fp.Net.mode===null && !!__fp.Net.room"))
    check('A converted B to bot', wait(A, "() => { const a=__fp.G.actors.filter(x=>x.name.startsWith('Браво'))[0]; return a && !a.remote && !!a.brain }", 15))
    # --- хост уходит: 2-й матч заново (клиент возвращается в комнату сам)
    B.evaluate("() => __fp.Menu.toMenu()")
    A.evaluate("() => __fp.Net.hostStart && 0")
    A.evaluate("() => __fp.Menu.toMenu()")
    check('A back in room', A.evaluate("() => __fp.Net.mode===null"))
    errs = [l for nm in logs for l in logs[nm] if 'PAGEERROR' in l or '[error]' in l]
    print('errors:', len(errs))
    for nm in logs:
        for l in logs[nm][:12]: print(nm, l[:240])
    b.close()
finally:
    srv.terminate()
print('ALL OK' if ok_all else 'SOME FAILED')
