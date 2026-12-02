// ===================================================================
//  POST: HDR-пайплайн — MSAA, bloom, лучи солнца, ACES, цветокоррекция, виньетка, зерно
// ===================================================================
Post = (() => { try { return (() => {
  if (!renderer.capabilities.isWebGL2) return null;
  if (!(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'))) return null;
  const P = THEME.post, size = new THREE.Vector2();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; quadScene.add(quad);
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const mk = (fs, uniforms, extra) => new THREE.ShaderMaterial(Object.assign({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false }, extra || {}));
  const U = v => ({ value: v });

  const prefilterMat = mk(`
    uniform sampler2D tex; uniform vec2 texel; uniform float thr; uniform float knee; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tex, vUv + texel*vec2(-0.5,-0.5)).rgb + texture2D(tex, vUv + texel*vec2(0.5,-0.5)).rgb + texture2D(tex, vUv + texel*vec2(-0.5,0.5)).rgb + texture2D(tex, vUv + texel*vec2(0.5,0.5)).rgb;
      c *= 0.25; c = min(c, vec3(24.0));
      float br = max(c.r, max(c.g, c.b)); float soft = clamp(br - thr + knee, 0.0, 2.0*knee); soft = soft*soft/(4.0*knee + 1e-4);
      float k = max(soft, br - thr) / max(br, 1e-4);
      gl_FragColor = vec4(c * k, 1.0);
    }`, { tex: U(null), texel: U(new THREE.Vector2()), thr: U(P.thr), knee: U(0.5) });
  const downMat = mk(`
    uniform sampler2D tex; uniform vec2 texel; varying vec2 vUv;
    vec3 T(vec2 o){ return texture2D(tex, vUv + o*texel).rgb; }
    void main(){
      vec3 a=T(vec2(-2,2)), b=T(vec2(0,2)), c=T(vec2(2,2)), d=T(vec2(-2,0)), e=T(vec2(0,0)), f=T(vec2(2,0)), g=T(vec2(-2,-2)), h=T(vec2(0,-2)), i=T(vec2(2,-2)), j=T(vec2(-1,1)), k=T(vec2(1,1)), l=T(vec2(-1,-1)), m=T(vec2(1,-1));
      gl_FragColor = vec4(e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125, 1.0);
    }`, { tex: U(null), texel: U(new THREE.Vector2()) });
  const upMat = mk(`
    uniform sampler2D tex; uniform vec2 texel; uniform float weight; varying vec2 vUv;
    vec3 T(vec2 o){ return texture2D(tex, vUv + o*texel).rgb; }
    void main(){
      vec3 s = T(vec2(-1,1)) + T(vec2(1,1)) + T(vec2(-1,-1)) + T(vec2(1,-1)) + 2.0*(T(vec2(0,1)) + T(vec2(0,-1)) + T(vec2(1,0)) + T(vec2(-1,0))) + 4.0*T(vec2(0,0));
      gl_FragColor = vec4(s/16.0*weight, 1.0);
    }`, { tex: U(null), texel: U(new THREE.Vector2()), weight: U(1) }, { blending: THREE.AdditiveBlending, transparent: true });
  const sunMaskMat = mk(`
    uniform sampler2D tex; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tex, vUv).rgb; float br = max(c.r, max(c.g, c.b)); float m = smoothstep(3.0, 6.0, br); gl_FragColor = vec4(c * m, 1.0); }`, { tex: U(null) });
  const rayMat = mk(`
    uniform sampler2D tex; uniform vec2 sunUV; varying vec2 vUv;
    void main(){
      vec2 dir = (sunUV - vUv) * 0.92 / 40.0; vec2 uv = vUv; float w = 1.0; vec3 acc = vec3(0.0);
      for (int i = 0; i < 40; i++) { uv += dir; acc += texture2D(tex, uv).rgb * w; w *= 0.955; }
      gl_FragColor = vec4(acc / 40.0, 1.0);
    }`, { tex: U(null), sunUV: U(new THREE.Vector2(0.5, 0.5)) });
  const compMat = mk(`
    uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tShafts;
    uniform vec2 res; uniform float bloom, shafts, exposure, vig, grain, time, sat, con, ca, sharp;
    uniform vec3 tint; varying vec2 vUv;
    const mat3 AIN = mat3(vec3(0.59719,0.07600,0.02840), vec3(0.35458,0.90834,0.13383), vec3(0.04823,0.01566,0.83777));
    const mat3 AOUT = mat3(vec3(1.60475,-0.10208,-0.00327), vec3(-0.53108,1.10813,-0.07276), vec3(-0.07367,-0.00605,1.07602));
    vec3 fit(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
    vec3 aces(vec3 c){ c *= exposure/0.6; c = AIN*c; c = fit(c); c = AOUT*c; return clamp(c, 0.0, 1.0); }
    vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
    float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
    void main(){
      vec2 uv = vUv, d = uv - 0.5; float r2 = dot(d, d);
      vec3 col;
      if (ca > 0.0) { vec2 o = d*r2*ca*3.0; col = vec3(texture2D(tScene, uv + o).r, texture2D(tScene, uv).g, texture2D(tScene, uv - o).b); }
      else col = texture2D(tScene, uv).rgb;
      if (sharp > 0.0) {
        vec2 px = 1.0/res;
        vec3 n = (min(texture2D(tScene, uv + vec2(px.x,0.0)).rgb, vec3(3.0)) + min(texture2D(tScene, uv - vec2(px.x,0.0)).rgb, vec3(3.0)) + min(texture2D(tScene, uv + vec2(0.0,px.y)).rgb, vec3(3.0)) + min(texture2D(tScene, uv - vec2(0.0,px.y)).rgb, vec3(3.0))) * 0.25;
        col = max(col + (min(col, vec3(3.0)) - n)*sharp, 0.0);
      }
      col += texture2D(tBloom, uv).rgb * bloom;
      col += texture2D(tShafts, uv).rgb * shafts;
      col *= tint;
      col = aces(col);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(l), col, sat);
      col = toSRGB(col);
      col = (col - 0.5)*con + 0.5;
      col *= 1.0 - vig * smoothstep(0.28, 0.98, length(d*vec2(1.18, 1.0))*1.35);
      col += (h12(uv*res + time*61.0) - 0.5) * grain;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`, { tScene: U(null), tBloom: U(null), tShafts: U(null), res: U(new THREE.Vector2(1, 1)), bloom: U(0), shafts: U(0), exposure: U(1), vig: U(0), grain: U(0), time: U(0), sat: U(1), con: U(1), ca: U(0), sharp: U(0), tint: U(new THREE.Vector3(1, 1, 1)) });

  const rtOpt = (extra) => Object.assign({ type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false }, extra);
  let sceneRT = null, mips = [], shaftA = null, shaftB = null, level = -1, enabled = true, W = 0, H = 0, sunVis = 0;
  const cfg = () => ({ samples: level >= 2 ? 4 : 2, mips: level >= 2 ? 5 : 4, shafts: level >= 2 && P.shafts > 0, sharp: level >= 2 ? 0.16 : 0.0, ca: level >= 2 ? P.ca : 0 });
  function disposeAll() { if (sceneRT) sceneRT.dispose(); mips.forEach(m => m.dispose()); if (shaftA) shaftA.dispose(); if (shaftB) shaftB.dispose(); sceneRT = null; mips = []; shaftA = shaftB = null; }
  function alloc() {
    renderer.getDrawingBufferSize(size); W = Math.max(2, size.x | 0); H = Math.max(2, size.y | 0);
    if (level < 1) return;
    disposeAll(); const c = cfg();
    sceneRT = new THREE.WebGLRenderTarget(W, H, rtOpt({ samples: c.samples, depthBuffer: true }));
    for (let i = 0; i < c.mips; i++) mips.push(new THREE.WebGLRenderTarget(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)), rtOpt()));
    if (c.shafts) { shaftA = new THREE.WebGLRenderTarget(Math.max(2, W >> 2), Math.max(2, H >> 2), rtOpt()); shaftB = new THREE.WebGLRenderTarget(Math.max(2, W >> 2), Math.max(2, H >> 2), rtOpt()); }
  }
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };
  const sunPos = new THREE.Vector3(), camDir = new THREE.Vector3();

  const api = {
    get active() { return enabled && level >= 1 && !!sceneRT; },
    setLevel(l) { if (l === level) return; const old = level; level = l; if (l < 1) { disposeAll(); return; } if (old < 1 || (l >= 2) !== (old >= 2)) alloc(); },
    resize() { if (level >= 1) alloc(); },
    begin() { renderer.setRenderTarget(sceneRT); renderer.clear(); },
    end(dt, menu) {
      const c = cfg(), S = Settings, bloomOn = S.bloom !== 0, filmOn = S.film !== 0;
      let bloomK = 0;
      if (bloomOn) {
        prefilterMat.uniforms.tex.value = sceneRT.texture; prefilterMat.uniforms.texel.value.set(1 / W, 1 / H); prefilterMat.uniforms.thr.value = P.thr;
        pass(prefilterMat, mips[0]);
        for (let i = 1; i < mips.length; i++) { downMat.uniforms.tex.value = mips[i - 1].texture; downMat.uniforms.texel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); pass(downMat, mips[i]); }
        for (let i = mips.length - 1; i > 0; i--) { upMat.uniforms.tex.value = mips[i].texture; upMat.uniforms.texel.value.set(1 / mips[i].width, 1 / mips[i].height); upMat.uniforms.weight.value = 1.0 - i * 0.08; pass(upMat, mips[i - 1]); }
        bloomK = P.bloom;
      }
      // лучи солнца
      let shaftK = 0;
      if (c.shafts && shaftA) {
        camera.getWorldDirection(camDir); const dot = camDir.dot(SUN_DIR);
        if (dot > 0.15) {
          sunPos.copy(SUN_DIR).multiplyScalar(150).add(camera.position).project(camera);
          const ex = Math.max(Math.abs(sunPos.x), Math.abs(sunPos.y));
          if (ex < 1.6) {
            sunMaskMat.uniforms.tex.value = sceneRT.texture; pass(sunMaskMat, shaftA);
            rayMat.uniforms.tex.value = shaftA.texture; rayMat.uniforms.sunUV.value.set(sunPos.x * 0.5 + 0.5, sunPos.y * 0.5 + 0.5); pass(rayMat, shaftB);
            shaftK = P.shafts * clamp((dot - 0.15) * 2.5, 0, 1) * clamp(1.7 - ex, 0, 1);
          }
        }
      }
      sunVis += (shaftK - sunVis) * Math.min(1, dt * 8);
      const u = compMat.uniforms;
      u.tScene.value = sceneRT.texture; u.tBloom.value = bloomOn ? mips[0].texture : sceneRT.texture; u.tShafts.value = shaftB ? shaftB.texture : sceneRT.texture;
      u.res.value.set(W, H); u.bloom.value = bloomK; u.shafts.value = shaftB ? sunVis * 1.3 : 0; u.exposure.value = THEME.exposure;
      u.vig.value = filmOn ? P.vig : P.vig * 0.35; u.grain.value = filmOn ? P.grain : 0; u.time.value = (performance.now() * 0.001) % 100;
      u.sat.value = P.sat; u.con.value = P.con; u.ca.value = filmOn ? c.ca : 0; u.sharp.value = c.sharp; u.tint.value.set(P.tint[0], P.tint[1], P.tint[2]);
      pass(compMat, null);
    },
  };
  api.setLevel(Quality.level);
  return api;
})(); } catch (e) { console.warn('post disabled', e); return null; } })();
