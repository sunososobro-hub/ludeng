/* River surface, rain, spray and the drops on the windscreen. All drawn by small shaders, no pictures to download. */
(function (G) {
  const L = G.Level;
  /** Tileable noise: rg = slope, b = height */
  function noiseTexture(THREE, N = 256) {
    const h = new Float32Array(N * N), lat = (x, y, p, o) => L.hash((x % p + p) % p + o * 131, (y % p + p) % p + o * 57);
    for (let o = 0, p = 8, a = .5; o < 5; o++, p *= 2, a *= .55) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * p, v = y / N * p, i = u | 0, j = v | 0, s = L.smooth(0, 1, u - i), t = L.smooth(0, 1, v - j);
      h[y * N + x] += a * L.mix(L.mix(lat(i, j, p, o), lat(i + 1, j, p, o), s), L.mix(lat(i, j + 1, p, o), lat(i + 1, j + 1, p, o), s), t);
    }
    let lo = 9, hi = -9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const d = new Uint8Array(N * N * 4), at = (x, y) => (h[(y + N) % N * N + (x + N) % N] - lo) / (hi - lo);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4; d[k] = L.clamp(127.5 + (at(x + 1, y) - at(x - 1, y)) * 900, 0, 255); d[k + 1] = L.clamp(127.5 + (at(x, y + 1) - at(x, y - 1)) * 900, 0, 255); d[k + 2] = at(x, y) * 255; d[k + 3] = 255; }
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }

  function createWater(THREE, noise) {
    const d = new Uint8Array(L.NX * L.NZ * 4);
    for (let i = 0; i < L.H.length; i++) { d[i * 4] = L.clamp((.5 - L.H[i]) / 2.5 * 255, 0, 255); d[i * 4 + 1] = L.RIFFLE[i] * 255; d[i * 4 + 3] = 255; }
    const map = new THREE.DataTexture(d, L.NX, L.NZ, THREE.RGBAFormat); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uT: { value: 0 }, uCarA: { value: new THREE.Vector4(0, -999, 0, 1) }, uCarB: { value: new THREE.Vector4(0, -999, 0, 1) }, uWake: { value: new THREE.Vector2() }, uTrail: { value: Array.from({ length: 10 }, () => new THREE.Vector2(0, -999)) }, uTrailOn: { value: 1 }, uSky: { value: new THREE.Color('#c3cccd') }, uHill: { value: new THREE.Color('#39483c') } }]);
    uniforms.uMap = { value: map }; uniforms.uN = { value: noise };
    const mat = new THREE.ShaderMaterial({ uniforms, fog: true, transparent: true, side: THREE.DoubleSide, vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`, fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      varying vec3 vW; uniform sampler2D uMap,uN; uniform float uT; uniform vec4 uCarA,uCarB; uniform vec2 uWake,uTrail[10]; uniform float uTrailOn; uniform vec3 uSky,uHill;
      // foam around a truck and the V it leaves behind; c = x, z, forward x, forward z
      vec2 wake(vec4 c,float k,vec2 w){ vec2 d=w-c.xy; float f=dot(d,c.zw),s=abs(d.x*c.w-d.y*c.z);
        float hull=1.-smoothstep(.0,.55,max(s-.85,abs(f)-1.95));
        float back=-f-1.2, v=step(0.,back)*exp(-back*.30); float arm=v*(1.-smoothstep(.0,.8,abs(s-.75-back*.27)));
        float mid=v*(1.-smoothstep(.2,1.1,s))*.9; return vec2(max(hull*(.35+k),max(arm*.8,mid)*k),hull+v*(1.-smoothstep(1.,3.,s))*k); }
      // churned water exactly where the yellow truck has driven, bends included; it fades over 18 m
      float trail(vec2 w){ float best=0.; for(int i=0;i<9;i++){ vec2 a=uTrail[i],e=uTrail[i+1]-a,d=w-a; float t=clamp(dot(d,e)/max(dot(e,e),1e-4),0.,1.); float l=length(d-e*t); best=max(best,(1.-smoothstep(.5,1.35,l))*(1.-(float(i)+t)/9.)); } return best*uTrailOn; }
      void main(){
        vec4 m=texture2D(uMap,vec2((vW.x-(${(L.X0 - .5).toFixed(1)}))/${L.NX}.,(vW.z-(${(L.Z0 - .5).toFixed(1)}))/${L.NZ}.));
        float depth=m.r*2.5-.5;
        // river coordinates: a along the stream, b across it
        float zc=clamp(vW.z,15.,270.), ph=3.14159265*(zc-15.)/85., rx=-${L.SWING}.*cos(ph), sl=(vW.z<15.||vW.z>270.)?0.:${L.SWING}.*3.14159265/85.*sin(ph), q=sqrt(1.+sl*sl);
        vec2 r=vec2(vW.z*1.12,(vW.x-rx)/q);
        // The surface must not give the ford away: rough patches and tint drift over the whole river, whatever the depth. FORD_HINT is all that is left of the truth.
        const float FORD_HINT=.10; float patch1=texture2D(uN,vec2(r.x*.011+uT*.004,r.y*.030+.13)).b, patch2=texture2D(uN,vec2(r.x*.027+.4,r.y*.052)).b;
        float rif=clamp(smoothstep(.46,.78,patch1*.6+patch2*.4)*.62+m.g*FORD_HINT,0.,1.)*smoothstep(.0,.12,depth);
        vec3 slow1=texture2D(uN,vec2(r.x*.045+uT*.018,r.y*.07)).rgb, slow2=texture2D(uN,vec2(r.x*.11+uT*.05,r.y*.13+.37+uT*.008)).rgb;
        vec3 fast1=texture2D(uN,vec2(r.x*.10+uT*.22,r.y*.26)).rgb, fast2=texture2D(uN,vec2(r.x*.27+uT*.50,r.y*.55+.2)).rgb, fine=texture2D(uN,vec2(r.x*.8+uT*1.1,r.y*1.3)).rgb;
        vec2 wa=wake(uCarA,uWake.x,vW.xz), wb=wake(uCarB,uWake.y,vW.xz); float tr=trail(vW.xz), w=clamp(max(wa.x+wb.x,tr*.95),0.,1.)*(1.-.45*smoothstep(.75,1.1,depth)), churn=clamp(wa.y+wb.y+tr*.6,0.,1.);
        vec2 n=((slow1.rg+slow2.rg)-1.)*.10; float rough=clamp(rif+churn*.7,0.,1.);
        n+=((fast1.rg+fast2.rg+fine.rg*.7)-1.35)*.62*rough;
        vec2 fw=vec2(sl,1.)/q, ac=vec2(1.,-sl)/q, nw=fw*n.x+ac*n.y;
        vec3 V=cameraPosition-vW; float dist=length(V); V/=dist; nw/=1.+dist*.02;
        vec3 N=normalize(vec3(-nw.x,1.,-nw.y)); float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.); fr=min(fr,.86);
        vec3 R=reflect(-V,N); vec3 env=mix(uHill,uSky,smoothstep(.10,.62,R.y+n.y*.4));
        vec3 body=mix(vec3(.150,.165,.135),vec3(.030,.105,.078),clamp(.62+(patch2-.5)*.9,0.,1.));
        float a=mix(.30,.97,smoothstep(.0,.20,depth));
        float streak=fast1.b*.55+fast2.b*.45, bub=fine.b;
        float F=smoothstep(.70-.34*rif,.84-.22*rif,streak+(bub-.5)*.55+(texture2D(uN,vW.xz*.9+uT*.25).b-.5)*.25)*smoothstep(.04,.3,rif)*(.5+.6*rif);
        F=max(F,w*smoothstep(.22,.62,bub*.6+fast2.b*.55));
        F=max(F,smoothstep(.10,.0,abs(depth-.03))*.35*bub);
        F=clamp(F,0.,.96);
        vec3 c=mix(body,env,fr); a=max(a,fr); c=mix(c,vec3(.74,.79,.79)*(.72+.4*bub),F); a=max(a,F);
        if(cameraPosition.y<vW.y){ float l=pow(clamp(slow2.b*.6+fast1.b*.6,0.,1.),2.); c=mix(vec3(.10,.22,.17),vec3(.50,.66,.58),l)*(.35+.9*exp(-dist*.28)); a=.98; }   // seen from below
        gl_FragColor=vec4(c,a*smoothstep(-.04,.05,depth));
        #include <tonemapping_fragment>
        #include <encodings_fragment>
        #include <fog_fragment>
      }` });
    const geo = new THREE.PlaneGeometry(76, 440, 12, 60); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, 170);
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = -1; mesh.frustumCulled = false; return { mesh, u: uniforms };
  }

  function createRain(THREE, n = 1100) {
    const p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set(a, i * 6); p.set(a, i * 6 + 3); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1));
    const u = { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uA: { value: .34 } };
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `attribute float end; uniform float uT; uniform vec3 uC; varying float vA;
      void main(){ vec3 B=vec3(30.,15.,30.); vec3 q=position*B; q.y-=uT*(11.+position.x*3.); q.x+=uT*.8; vec3 o=uC-B*.5; q=o+mod(q-o,B); float d=length(q.xz-uC.xz); vA=smoothstep(2.6,4.5,d)*(1.-smoothstep(9.,15.,d))*(1.-end*.7); q.y+=end*.42; q.x-=end*.03; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
      fragmentShader: 'uniform float uA; varying float vA; void main(){ gl_FragColor=vec4(.82,.87,.88,vA*uA); }' }));
    m.frustumCulled = false; m.renderOrder = 2; return { mesh: m, u };
  }

  /** Spray thrown up by the wheels */
  function createSpray(THREE, n = 520, tint = '.86,.90,.90') {
    const pos = new Float32Array(n * 3).fill(-99), look = new Float32Array(n * 2), v = new Float32Array(n * 3), life = new Float32Array(n), span = new Float32Array(n); let next = 0;
    const g = new THREE.BufferGeometry(), A = new THREE.BufferAttribute(pos, 3), B = new THREE.BufferAttribute(look, 2); g.setAttribute('position', A); g.setAttribute('look', B);
    const u = { uH: { value: 600 } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'attribute vec2 look; uniform float uH; varying float vA; void main(){ vA=look.y; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=min(uH*look.x/max(.4,-p.z),uH*.16); gl_Position=projectionMatrix*p; }',
      fragmentShader: `varying float vA; void main(){ vec2 d=gl_PointCoord-.5; float a=smoothstep(.5,.05,length(d)); gl_FragColor=vec4(${tint},a*vA); }` }));
    m.frustumCulled = false; m.renderOrder = 1;
    return { mesh: m, u, clear() { life.fill(0); pos.fill(-99); look.fill(0); },
      add(x, y, z, vx, vy, vz, size) { const i = next; next = (next + 1) % n; pos.set([x, y, z], i * 3); v.set([vx, vy, vz], i * 3); life[i] = span[i] = .5 + Math.random() * .45; look[i * 2] = size; },
      step(dt) { for (let i = 0; i < n; i++) { if (life[i] <= 0) continue; life[i] -= dt; const k = i * 3; v[k + 1] -= 8.5 * dt; pos[k] += v[k] * dt; pos[k + 1] += v[k + 1] * dt; pos[k + 2] += v[k + 2] * dt; if (pos[k + 1] < -.05) life[i] = 0; look[i * 2] += dt * .35; look[i * 2 + 1] = life[i] > 0 ? .5 * Math.min(1, life[i] / span[i] * 1.6) : 0; } A.needsUpdate = B.needsUpdate = true; } };
  }

  /** Drops on the glass, wiped by the two wipers. Goes on the cockpit's own `glass` part. */
  const WIPE = { period: 2.3, angle: 1.75 };
  const wiperAngle = t => WIPE.angle * (1 - Math.cos(t / WIPE.period * Math.PI * 2)) / 2;
  function dropMaterial(THREE) {
    const u = { uT: { value: 0 }, uSplash: { value: 0 }, uOn: { value: 1 } };
    return { u, material: new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `
      varying vec3 vP; uniform float uT,uSplash,uOn; const float P=${WIPE.period.toFixed(3)}, A=${WIPE.angle.toFixed(3)};
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float soft(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
      float since(vec2 q,vec2 c){ vec2 d=q-c; float r=length(d); if(r<.03||r>.45||d.y<-.02) return 9.; float a=atan(d.y,-d.x); if(a<0.||a>A) return 9.;
        float t1=acos(clamp(1.-2.*a/A,-1.,1.))/6.2831853*P; return min(mod(uT-t1,P),mod(uT+t1,P)); }
      vec3 layer(vec2 q,float s,float age,float seed){ vec2 g=q*s, id=floor(g), f=fract(g)-.5; float r1=h(id+seed), r2=h(id+seed+7.3), r3=h(id+seed+19.1);
        float born=.25+r1*7.5; if(age<born) return vec3(0.); vec2 o=(vec2(r2,r3)-.5)*.6; float R=.10+.20*r2*r3+.04*min(1.,(age-born)*2.); vec2 d=(f-o)*vec2(1.,.86); float l=length(d)/R; if(l>1.) return vec3(0.);
        return vec3(1.-smoothstep(.82,1.,l), d.y/R, l); }
      void main(){ vec2 q=vec2(vP.x,vP.y*1.09); float age=min(since(q,vec2(.4306,1.296)),since(q,vec2(-.1945,1.296))); age=mix(9.,age,uOn); age=min(age,3.6)*(.8+uSplash*2.);
        vec3 a=layer(q,34.,age,1.), b=layer(q+.37,62.,age*1.1,5.); vec3 d=a.x>b.x?a:b;
        float sheet=uSplash*smoothstep(.42,.75,soft(q*vec2(26.,5.)+vec2(0.,uT*7.))*.6+soft(q*vec2(60.,14.)+vec2(3.,uT*11.))*.4)*.42;
        // a drop shows the world upside down: dark on top, bright at the bottom
        vec3 c=mix(vec3(.62,.68,.68),vec3(.13,.16,.15),smoothstep(-.7,.8,d.y)); c+=smoothstep(.35,.1,length(vec2(d.z*.0+d.y-.45,d.z-.5)))*.25;
        float al=d.x*(.12+.30*d.z*d.z); gl_FragColor=vec4(mix(vec3(.8,.85,.85),c,step(sheet,al)),max(al,sheet)); }` }) };
  }
  G.Water = { noiseTexture, createWater, createRain, createSpray, dropMaterial, wiperAngle };
})(globalThis);
