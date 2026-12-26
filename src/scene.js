import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';
import { MODE, PL } from './data.js';

const V3 = THREE.Vector3, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };
const b64 = s => { const a = atob(s), u = new Uint8Array(a.length); for (let i = 0; i < u.length; i++) u[i] = a.charCodeAt(i); return u };
const EX = 5.2;

export function makeScene(wrap, canvas, GEO) {
  const { NX, NY, step } = GEO;
  const Hq = new Int16Array(unzlibSync(b64(GEO.H)).buffer), Sq = new Int16Array(unzlibSync(b64(GEO.SD)).buffer);
  const samp = (A, k) => (x, z) => {
    const u = clamp((x + 42) / step, 0, NX - 1.001), v = clamp((z + 24) / step, 0, NY - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, n = j * NX + i;
    return ((A[n] * (1 - a) + A[n + 1] * a) * (1 - b) + (A[n + NX] * (1 - a) + A[n + NX + 1] * a) * b) * k;
  };
  const hM = samp(Hq, .1), sdf = samp(Sq, 1 / 200);
  const yOf = (h, s) => s <= 0 ? Math.max(-.35, s * .8) : (h / 1000 * EX * ss(0, .22, s) + .1 * ss(0, .3, s));
  const mainland = (x, z) => ((x + 35.5) / 9.2) ** 4 + ((z + 17.6) / 4.6) ** 4 < 1;
  const Y = (x, z) => mainland(x, z) ? .62 : Math.max(.02, yOf(hM(x, z), sdf(x, z)));

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 900);
  cam.position.set(0, 90, 70);
  const ctl = new MapControls(cam, wrap);
  Object.assign(ctl, { enableDamping: true, dampingFactor: .12, minDistance: 2.4, maxDistance: 170, maxPolarAngle: 1.12, minPolarAngle: .02, zoomToCursor: true, zoomSpeed: 1.1, rotateSpeed: .6, screenSpacePanning: false });

  const U = { t: { value: 0 }, night: { value: 0 }, gold: { value: 0 }, dist: { value: 100 }, prop: { value: 1 }, main: { value: 0 } };

  // ───── 光
  const sun = new THREE.DirectionalLight('#fff', 2.6), hemi = new THREE.HemisphereLight('#fff', '#8fb07a', 1.5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .08; sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 32, bottom: -32, near: 10, far: 200 }); scene.add(sun, sun.target, hemi);

  // ───── 地形
  {
    const id = new Int32Array(NX * NY).fill(-1), pos = [], col = [], idx = [], c = new THREE.Color(), c2 = new THREE.Color();
    const rnd = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) };
    const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return lerp(lerp(rnd(i, j), rnd(i + 1, j), u), lerp(rnd(i, j + 1), rnd(i + 1, j + 1), u), v) };
    const stops = [[0, '#b9d873'], [60, '#a5cf65'], [200, '#85bd57'], [420, '#5fa04f'], [750, '#43864a'], [930, '#6fa06a'], [1080, '#cfdecb'], [1230, '#f6fafa'], [2000, '#ffffff']].map(([h, x]) => [h, new THREE.Color(x)]);
    const sand = new THREE.Color('#f6dfa8'), rock = new THREE.Color('#6d625c'), snow = new THREE.Color('#ffffff');
    const vid = (i, j) => {
      const n = j * NX + i; if (id[n] >= 0) return id[n];
      const x = i * step - 42, z = j * step - 24, h = Hq[n] * .1, s = Sq[n] / 200; id[n] = pos.length / 3; pos.push(x, yOf(h, s), z);
      const nn = noise(x * .55, z * .55), n2 = noise(x * 2.1 + 9, z * 2.1), hh = h + (nn - .5) * 170 * ss(60, 500, h) + (n2 - .5) * 90 * ss(500, 1000, h);
      let k = 1; while (k < stops.length - 1 && hh > stops[k][0]) k++;
      c.copy(stops[k - 1][1]).lerp(stops[k][1], clamp((hh - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]), 0, 1));
      c.offsetHSL((n2 - .5) * .018, (nn - .5) * .06, (nn - .5) * .05);
      const gx = i > 0 && i < NX - 1 ? Math.abs(Hq[n + 1] - Hq[n - 1]) : 0, gz = j > 0 && j < NY - 1 ? Math.abs(Hq[n + NX] - Hq[n - NX]) : 0, sl = (gx + gz) * .1 / (2000 * step);
      if (h > 1100) c.lerp(rock, ss(.9, 1.6, sl) * .4);
      // 1100 高地一带的薄雪
      c.lerp(snow, ss(3.4, .6, Math.hypot(x + 8.2, z - 2.3)) * .75 * (.6 + .4 * n2));
      c.lerp(sand, ss(.32, .06, s)); c2.set('#d8b77d'); c.lerp(c2, ss(.03, -.06, s));
      col.push(c.r, c.g, c.b); return id[n];
    };
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
      const n = j * NX + i; if (Math.max(Sq[n], Sq[n + 1], Sq[n + NX], Sq[n + NX + 1]) < -60) continue;
      const a = vid(i, j), b = vid(i + 1, j), d = vid(i, j + 1), e = vid(i + 1, j + 1); idx.push(a, d, b, b, d, e);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uDist = U.dist;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform float uDist;
        vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
        vec3 vor(vec2 p){vec2 n=floor(p),f=fract(p);float d1=9.,d2=9.;vec2 id=vec2(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=h2(n+g)*.7+.15,r=g+o-f;float d=max(abs(r.x),abs(r.y));if(d<d1){d2=d1;d1=d;id=n+g;}else if(d<d2)d2=d;}return vec3(d2-d1,h2(id));}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float low=smoothstep(1.15,.25,vW.y)*smoothstep(.1,.16,vW.y);
        vec3 v=vor(vW.xz*1.55+vec2(sin(vW.z*.9),cos(vW.x*.8))*.25);
        vec3 tint=v.y<.3?vec3(1.09,1.03,.82):v.y<.62?vec3(.9,1.,.86):v.y<.8?vec3(1.12,.98,.72):vec3(.98,1.05,.95);
        diffuseColor.rgb*=mix(vec3(1.),tint,low*.75);
        float fw=fwidth(v.x); float wall=1.-smoothstep(fw*.7,fw*2.2,v.x); vec3 v2=vor(vW.xz*6.5+vec2(sin(vW.z*3.),cos(vW.x*3.3))*.2); float cl=smoothstep(20.,9.,uDist),f2=fwidth(v2.x); vec3 t2=v2.y<.35?vec3(1.07,1.03,.86):v2.y<.7?vec3(.93,1.,.9):vec3(1.05,.99,.84); diffuseColor.rgb*=mix(vec3(1.),t2,low*cl*.8); wall=max(wall*(1.-cl*.6),(1.-smoothstep(f2*.6,f2*2.,v2.x))*cl*.75);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.21,.2),wall*low*.42*smoothstep(85.,25.,uDist));
        `);
    };
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  }

  // ───── 海
  {
    const tex = new Uint8Array(NX * NY); for (let i = 0; i < tex.length; i++) tex[i] = clamp(Math.round((Sq[i] / 200 / 5 + .5) * 255), 0, 255);
    const T = new THREE.DataTexture(tex, NX, NY, THREE.RedFormat); T.minFilter = T.magFilter = THREE.LinearFilter; T.unpackAlignment = 1; T.needsUpdate = true;
    const mat = new THREE.ShaderMaterial({
      uniforms: { sd: { value: T }, ...U, mainO: U.main }, vertexShader: 'varying vec2 w;void main(){w=position.xy*vec2(1.,-1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D sd;uniform float t,night,gold,dist,mainO;varying vec2 w;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){
        float d=-(texture2D(sd,(w+vec2(42.,24.)+${(step / 2).toFixed(3)})/vec2(${(84 + step).toFixed(2)},${(48 + step).toFixed(2)})).r*5.-2.5);
        vec2 e=vec2((w.x+35.5)/9.2,(w.y+17.6)/4.6); float r=pow(pow(abs(e.x),4.)+pow(abs(e.y),4.),.25); d=min(d,(r-1.)*4.6+mainO);
        float nz=n(w*.35+t*.03),fs=clamp(dist/58.,.2,1.),df=d/fs;
        vec3 c=mix(vec3(.76,.97,.90),vec3(.47,.87,.87),smoothstep(0.,.55,d)); c=mix(c,vec3(.33,.76,.84),smoothstep(.4,2.45,d+nz*.5-.2));
        c+=(n(w*.12)-.5)*.06;
        float f=sin(df*8.5-t*.8+nz*5.)*.5+.5; float band=smoothstep(.86,.95,f)*smoothstep(1.35,.1,df)*.55;
        band=max(band,smoothstep(.1,.03,df+nz*.05)*.95);
        vec2 g=w*vec2(.55,1.5)+vec2(t*.05,0.); vec2 gi=floor(g),gf=fract(g)-.5; float k=h(gi);
        float gl=step(.93,k)*smoothstep(.07,.0,abs(gf.y+sin(gf.x*6.+t+k*30.)*.06))*smoothstep(.42,.2,abs(gf.x))*(.35+.35*sin(t*1.3+k*40.));
        c=mix(c,vec3(1.),clamp(band+gl*(1.-night),0.,1.));
        c=mix(c,c*vec3(1.12,.86,.74)+vec3(.13,.05,.0),gold*.75);
        vec3 nc=mix(vec3(.08,.19,.40),vec3(.18,.42,.60),smoothstep(1.4,0.,d)); nc+=vec3(.35,.5,.65)*band*.55;
        vec2 si=floor(w*.9),sf=fract(w*.9)-.5; float sk=h(si+7.); vec2 so=(vec2(h(si),h(si+3.))-.5)*.6; float star=step(.72,sk)*smoothstep(.07,.0,length(sf-so))*(.55+.45*sin(t*2.+sk*60.))*smoothstep(.3,1.2,d);
        nc+=vec3(1.,.95,.75)*star; c=mix(c,nc,night);
        vec3 hz=mix(mix(vec3(.80,.94,.94),vec3(1.,.86,.72),gold),vec3(.07,.12,.26),night);
        c=mix(c,hz,smoothstep(62.,170.,length(w*vec2(1.,1.25))));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`.replace('#include <colorspace_fragment>', ''),
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), mat); sea.rotation.x = -Math.PI / 2; scene.add(sea);
  }

  // ───── 树、房子（近看时自动缩小）
  const seed = (() => { let n = 7; return () => { n = Math.imul(1664525, n) + 1013904223 | 0; return (n >>> 0) / 4294967296 } })();
  const avoid = []; for (const k in GEO.R) for (let i = 0; i < GEO.R[k].length; i++) avoid.push(GEO.R[k][i]);
  const cells = new Set(avoid.map(([x, z]) => Math.round(x * 2.2) + ',' + Math.round(z * 2.2)));
  const fine = new Set(); for (const k in GEO.R) { const a = GEO.R[k]; for (let i = 1; i < a.length; i++) { const L = Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]), n = Math.ceil(L / .06); for (let j = 0; j <= n; j++) fine.add(Math.round(lerp(a[i - 1][0], a[i][0], j / n) * 9) + ',' + Math.round(lerp(a[i - 1][1], a[i][1], j / n) * 9)) } }
  const nearF = (x, z) => fine.has(Math.round(x * 9) + ',' + Math.round(z * 9));
  const near = (x, z) => cells.has(Math.round(x * 2.2) + ',' + Math.round(z * 2.2));
  const propMat = o => { const M = new THREE.MeshStandardMaterial({ roughness: .9, vertexColors: true, ...o }); M.onBeforeCompile = s => { s.uniforms.uP = U.prop; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uP;').replace('#include <begin_vertex>', 'vec3 transformed=position*uP;') }; return M };
  const paint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.index) g = g.toNonIndexed(); delete g.attributes.uv; return g };
  const inst = (geo, list, mat = propMat()) => {
    const M = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.y = p.r || 0; o.scale.setScalar(p.s); o.updateMatrix(); M.setMatrixAt(i, o.matrix); M.setColorAt(i, c.set(p.c || '#fff')) });
    M.castShadow = true; M.receiveShadow = true; M.frustumCulled = false; const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = mat.onBeforeCompile; M.customDepthMaterial = dm; scene.add(M); return M;
  };
  {
    const pine = [], snowy = [], round = [], citrus = [];
    for (let i = 0; i < 9000; i++) {
      const x = seed() * 78 - 39, z = seed() * 46 - 23, h = hM(x, z), s = sdf(x, z), q = seed(); if (s < .5 || near(x, z)) continue;
      const o = { x, z, y: Y(x, z) - .02, s: .34 + seed() * .3, r: seed() * 6 };
      if (h > 1330) continue;
      if (h > 820 || Math.hypot(x + 8.2, z - 2.3) < 2.6) { if (q < .5) snowy.push(o) } else if (h > 330) { if (q < .62) { o.c = q < .3 ? '#ffffff' : '#d9efc8'; pine.push(o) } }
      else if (q < .1) { o.c = seed() < .5 ? '#fff' : '#e2f0c0'; round.push(o) } else if (q < .15 && z > 2) { o.s *= .8; citrus.push(o) } else if (q < .19) pine.push(o);
    }
    const cone = (r, h, y, c) => paint(new THREE.ConeGeometry(r, h, 7).translate(0, y, 0), c), ball = (r, x, y, z, c) => paint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), c), trunk = paint(new THREE.CylinderGeometry(.07, .09, .3, 5).translate(0, .15, 0), '#8a5a3a');
    inst(mergeGeometries([trunk, cone(.42, .62, .56, '#3f8f4c'), cone(.33, .54, .88, '#4fa356'), cone(.22, .42, 1.18, '#66b565')]), pine);
    inst(mergeGeometries([trunk, cone(.42, .62, .56, '#3d7d55'), cone(.34, .5, .84, '#dfeeee'), cone(.24, .46, 1.14, '#ffffff')]), snowy);
    inst(mergeGeometries([trunk, ball(.42, 0, .62, 0, '#6db24d'), ball(.28, .2, .86, .08, '#8cc85c')]), round);
    inst(mergeGeometries([trunk, ball(.4, 0, .55, 0, '#4d9647'), ...[[.3, .6, .2], [-.28, .55, .24], [.05, .9, .16], [.1, .5, .38], [-.2, .8, -.2], [.32, .45, -.18]].map(p => ball(.095, ...p, '#ff8a1f'))]), citrus);
    // 小镇
    const house = c => mergeGeometries([paint(new THREE.BoxGeometry(.5, .36, .42).translate(0, .18, 0), '#fff4dc'), paint(new THREE.ConeGeometry(.44, .28, 4).rotateY(Math.PI / 4).scale(1, 1, .86).translate(0, .5, 0), c), paint(new THREE.BoxGeometry(.1, .13, .02).translate(.08, .19, .215), '#5f8fb0')]);
    const hs = [[], [], []], put = (x, z, r, n, k = 1) => { for (let i = 0; i < n; i++) { const a = seed() * 6.283, d = Math.sqrt(seed()) * r, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d * .7; if (sdf(X, Z) < (k < 1 ? .07 : .22) || (k < 1 ? nearF(X, Z) : near(X, Z))) continue; hs[seed() * 3 | 0].push({ x: X, z: Z, y: Y(X, Z), s: (.5 + seed() * .45) * k, r: (seed() - .5) * .8 }) } };
    put(-3.4, -12.6, 3.6, 90); put(1.2, 13.4, 2.4, 50); put(1.1, 14.1, 1.5, 230, .5); put(35.6, -9.1, .7, 70, .5); put(-5.3, -12.4, 1.6, 150, .5); for (const k of ['hamdeok', 'gimnyeong', 'sehwa', 'goseong', 'pyoseon', 'namwon', 'moseul', 'hallim', 'aewol', 'hagwi', 'jm', 'chang', 'gosan']) put(...GEO.S[k], 1.3, 16);
    ['#e2703a', '#2f8f95', '#4d4a52'].forEach((c, i) => inst(house(c), hs[i]));
  }

  // ───── 小模型：日出峰火山口、灯塔、风车、船、云、大陆小岛
  const clay = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o }), spin = [], bob = [], clouds = [];
  const add = (p, g, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = true; k.receiveShadow = true; p.add(k); return k };
  let beam, lamp, mainG;
  {
    const [px, pz] = PL.peak.p, G = new THREE.Group(); G.position.set(px + .12, 0, pz - .02);
    const pf = [[.02, .42], [.2, .4], [.3, .5], [.36, .72], [.4, .74], [.46, .4], [.52, .1], [.56, -.1]].map(a => new THREE.Vector2(...a)), lg = new THREE.LatheGeometry(pf, 40), P = lg.attributes.position, C = [];
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), w = 1 + .07 * Math.sin(a * 7) + .05 * Math.sin(a * 13 + 1); P.setXYZ(i, x * w, y + (y > .5 ? .09 * Math.sin(a * 9) : 0), z * w); const c = new THREE.Color(r < .34 ? '#8fc457' : r < .43 ? '#7fae52' : '#6a5d57'); C.push(c.r, c.g, c.b) }
    lg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); lg.computeVertexNormals(); add(G, lg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: 2 })); scene.add(G);
    const L = new THREE.Group(); const [cx, cz] = PL.cape.p; L.position.set(cx + .34, Y(cx + .2, cz + .1), cz + .1); L.scale.setScalar(.5);
    add(L, new THREE.CylinderGeometry(.13, .2, .8, 16), clay('#fffaf0'), 0, .4); add(L, new THREE.CylinderGeometry(.19, .19, .05, 16), clay('#e2703a'), 0, .82);
    lamp = add(L, new THREE.CylinderGeometry(.1, .1, .16, 12), new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffc94d', emissiveIntensity: .4 }), 0, .92); add(L, new THREE.ConeGeometry(.16, .16, 16), clay('#e2703a'), 0, 1.08);
    const bg = new THREE.ConeGeometry(.75, 5, 20, 1, true).translate(0, -2.5, 0).rotateZ(Math.PI / 2 + .04); beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { night: U.night }, vertexShader: 'varying float d;void main(){d=length(position)/5.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float night;varying float d;void main(){gl_FragColor=vec4(1.,.88,.55,.38*night*pow(max(0.,1.-d),1.6));}' })); beam.position.y = .92; L.add(beam); scene.add(L);
    // 新昌海岸风车
    for (let i = 0; i < 6; i++) {
      const x = -35.3 + i * .5 + (i % 2) * .15, z = 5.2 - i * 1.15, W = new THREE.Group(), R = new THREE.Group(); W.position.set(x - .4, Math.max(0, Y(x - .4, z)), z); W.rotation.y = -.7; W.scale.setScalar(.8);
      add(W, new THREE.CylinderGeometry(.035, .07, 1.7, 10), clay('#ffffff'), 0, .85); add(W, new THREE.SphereGeometry(.075, 10, 8), clay('#f1f5f5'), 0, 1.72, .02);
      for (let k = 0; k < 3; k++) { const b = add(R, new RoundedBoxGeometry(.09, .82, .02, 1, .01).translate(0, .41, 0), clay('#ffffff')); b.rotation.z = k * 2.0944 } R.position.set(0, 1.72, .1); W.add(R); spin.push(R); scene.add(W);
    }
    const boat = (x, z, c, s) => { const B = new THREE.Group(); B.position.set(x, .05, z); B.scale.setScalar(s); add(B, new RoundedBoxGeometry(1.5, .34, .55, 3, .14), clay(c), 0, .1); add(B, new THREE.CylinderGeometry(.025, .025, 1.5, 6), clay('#7a5236'), 0, .9); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(.75, .3, .02, 1.25); add(B, new THREE.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: false }), clay('#fffaf0'), .05, .35); const s2 = new THREE.Shape(); s2.moveTo(0, 0); s2.lineTo(-.5, 0); s2.lineTo(0, 1); add(B, new THREE.ExtrudeGeometry(s2, { depth: .03, bevelEnabled: false }), clay('#ffb93f'), -.05, .35); B.rotation.y = .15; scene.add(B); bob.push(B) };
    boat(23, 13.5, '#d92b3a', 1.15); boat(-24, -9.5, '#2f8f95', .95); boat(14, -21, '#e2703a', .9); boat(-14, 21.5, '#d92b3a', .8);
    const cm = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, transparent: true, opacity: .96 }); cm.userData.cloud = 1;
    for (const [x, y, z, s] of [[-24, 9, -19, 1.2], [31, 9, -20, 1.1], [30, 9, 9, .95], [-30, 9, 17, 1.0], [6, 12, -4.5, .8]]) { const C = new THREE.Group(); for (const [a, b, c, r] of [[0, 0, 0, 1.1], [1.15, -.15, .1, .8], [-1.15, -.2, 0, .75], [.4, .55, 0, .75], [2, -.35, 0, .45]]) { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), cm); q.position.set(a, b, c); q.scale.y = .8; C.add(q) } C.position.set(x, y, z); C.scale.setScalar(s); C.userData.x = x; scene.add(C); clouds.push(C) } clouds.mat = cm;
    // 大陆小岛（示意）
    const sh = new THREE.Shape(); for (let i = 0; i <= 90; i++) { const a = i / 90 * 6.2832, f = v => Math.sign(v) * Math.sqrt(Math.abs(v)); sh[i ? 'lineTo' : 'moveTo'](f(Math.cos(a)) * 9, f(Math.sin(a)) * 4.4) }
    const M = new THREE.Group(); M.position.set(-35.5, 0, -17.6); const slab = new THREE.ExtrudeGeometry(sh, { depth: .35, bevelEnabled: true, bevelSize: .2, bevelThickness: .2, bevelSegments: 4 }).rotateX(-Math.PI / 2); add(M, slab, [clay('#b5d67a'), clay('#e8cf95')], 0, .05);
    for (const [x, z, h, c] of [[-7.2, 2.6, .9, '#f3e6cf'], [-6.5, 2.9, 1.4, '#dfeaf0'], [-5.9, 2.5, .8, '#f0c9a0'], [-7.6, 1.2, .7, '#dfeaf0'], [1.6, -2.9, 1.1, '#f3e6cf'], [2.3, -2.6, 1.7, '#cfe0ea'], [3, -2.9, 1, '#f0c9a0'], [-1.2, -3, .9, '#dfeaf0'], [7.4, 1.8, .7, '#dfeaf0']]) add(M, new RoundedBoxGeometry(.5, h, .5, 2, .07), clay(c), x, .6 + h / 2, z);
    for (const [x, z] of [[-3, 2.6], [-2.2, 3], [0, 2.4], [1.4, 3], [3.4, 2.5], [-4.6, -2.6], [-3.6, -3], [5.4, -2.4]]) { add(M, new THREE.IcosahedronGeometry(.36, 1), clay('#6db24d'), x, 1, z) } scene.add(M); mainG = M;
  }
  // 山顶飘雪
  const snowPts = (() => { const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = seed() * 6.28, r = Math.sqrt(seed()) * 7; p.set([-4.6 + Math.cos(a) * r * 1.25, seed() * 6, 2.1 + Math.sin(a) * r * .6], i * 3) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const P = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, dist: U.dist }, vertexShader: 'uniform float t,dist;void main(){vec3 p=position;p.y=5.5+mod(position.y-t*.45,6.);p.x+=sin(t*.7+position.y*4.)*.18;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(210./-m.z,1.5,5.);}', fragmentShader: 'void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.2,d)*.85);}' })); P.frustumCulled = false; scene.add(P); return P })();

  // ───── 路线
  const RT = {}; // key → {pts:[V3], cum, len}
  const mk = (arr, flat) => { const out = []; for (let i = 0; i < arr.length; i++) { const [x, z] = arr[i]; if (i) { const [a, b] = arr[i - 1], L = Math.hypot(x - a, z - b), n = Math.max(1, Math.ceil(L / .15)); for (let k = 1; k <= n; k++) { const u = lerp(a, x, k / n), v = lerp(b, z, k / n); out.push(new V3(u, Y(u, v) + .05, v)) } } else out.push(new V3(x, Y(x, z) + .05, z)) } return pack(out) };
  const pack = pts => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1])); return { pts, cum, len: cum[cum.length - 1] } };
  const curve = (a, b, up, sx = 0) => { const n = 80, o = []; for (let i = 0; i <= n; i++) { const t = i / n, h = Math.sin(t * Math.PI) * up; o.push(new V3(lerp(a[0], b[0], t) + Math.sin(t * Math.PI) * sx, lerp(Y(...a), Y(...b), t) + h + .05, lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * up * .25)) } return pack(o) };
  function route(leg) {
    const pa = posOf(leg.a), pb = posOf(leg.b), id = leg.path === 'line' ? leg.a + leg.b : leg.path; if (RT[id]) return RT[id];
    const rev = leg.path[0] === '-', key = leg.path.replace('-', ''); let r;
    if (key === 'fly') r = curve(PL.nkg.p, PL.air.p, 9); else if (key === 'rail') r = curve(PL.hefei.p, PL.njs.p, 0, 0); else if (key === 'metro') r = curve(PL.njs.p, PL.nkg.p, 0, 0);
    else { let a = key === 'line' ? [pa, pb] : GEO.R[key].slice(); if (rev) a.reverse(); a = [pa, ...a, pb].filter((p, i, q) => !i || Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) > .004); r = mk(a) }
    if (rev && !GEO.R[key]) r = pack(r.pts.slice().reverse()); return RT[id] = r;
  }
  const posOf = id => (PL[id] ? PL[id].p : GEO.S[id]);
  const at = (r, f) => { const d = clamp(f, 0, 1) * r.len; let lo = 0, hi = r.cum.length - 1; while (hi - lo > 1) { const k = (lo + hi) >> 1; r.cum[k] <= d ? lo = k : hi = k } const s = r.cum[hi] - r.cum[lo] || 1; return r.pts[lo].clone().lerp(r.pts[hi], (d - r.cum[lo]) / s) };
  const fracNear = (r, p) => { let b = 1e9, k = 0; r.pts.forEach((q, i) => { const d = Math.hypot(q.x - p[0], q.z - p[1]); if (d < b) { b = d; k = i } }); return r.cum[k] / r.len };

  let lines = []; const res = new THREE.Vector2();
  const STY = { bus: { w: 6 }, snow: { w: 6 }, cab: { w: 5.5, dash: [15, 9] }, walk: { w: 5.5, dash: [5, 6.5] }, fly: { w: 5, dash: [16, 11] }, rail: { w: 5.5, dash: [18, 7] }, metro: { w: 6 } };
  function clearRoutes() { for (const l of lines) { scene.remove(l.o); l.o.geometry.dispose(); l.o.material.dispose() } lines = [] }
  function addLine(r, c, w, o = {}) {
    const g = new LineGeometry(); const p = []; r.pts.forEach(v => p.push(v.x, v.y, v.z)); g.setPositions(p);
    const m = new LineMaterial({ color: c, linewidth: w, transparent: true, depthTest: false, depthWrite: false, dashed: !!o.dash, opacity: o.op ?? 1 }); if (o.dash) { m.dashSize = o.dash[0]; m.gapSize = o.dash[1] } m.resolution.copy(res);
    const l = new Line2(g, m); if (o.dash) l.computeLineDistances(); l.renderOrder = o.z || 1; l.frustumCulled = false; scene.add(l); const q = { o: l, m, base: w, ...o }; lines.push(q); return q;
  }
  function setRoutes(legs, hidden, k = 1) {
    clearRoutes(); const seen = new Set();
    for (const L of legs) { if (L.k !== 'move' || hidden.has(L.mode)) continue; const id = L.path + L.mode; if (seen.has(id)) continue; seen.add(id); const r = route(L), S = STY[L.mode]; addLine(r, '#fffaf0', (S.w + 5) * k, { z: 2, leg: L, role: 'case' }); addLine(r, MODE[L.mode].c, S.w * k, { dash: S.dash, z: 3, leg: L, role: 'main' }); if (!S.dash) addLine(r, '#ffffff', 2.4 * k, { dash: [7, 34], z: 4, flow: 1, op: .95, leg: L, role: 'flow' }) }
  }
  let hot = null;
  function highlight(leg) { hot = leg; for (const l of lines) { const on = leg && l.leg.path === leg.path && l.leg.mode === leg.mode; if (l.role === 'case') { l.m.color.set(on ? '#ffd23e' : '#fffaf0'); l.m.linewidth = l.base + (on ? 4 : 0); l.o.renderOrder = on ? 5 : 2 } if (l.role === 'main') l.o.renderOrder = on ? 6 : 3; if (l.role === 'flow') l.o.renderOrder = on ? 7 : 4 } }

  // ───── 交通工具和三只橘子
  const top = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .55, transparent: true, ...o });
  const veh = {}, mkV = (k, f) => { const G = new THREE.Group(); f(G); G.traverse(o => { if (o.isMesh) { o.renderOrder = 20; o.receiveShadow = false; o.castShadow = false } }); G.visible = false; scene.add(G); veh[k] = G };
  const wheels = G => { for (const x of [-.5, .5]) for (const z of [-.33, .33]) add(G, new THREE.CylinderGeometry(.17, .17, .12, 16).rotateX(Math.PI / 2), top('#3a3538'), x, .16, z) };
  const busM = (c, sn) => G => { add(G, new RoundedBoxGeometry(1.8, .5, .72, 4, .1), top(c), 0, .4); add(G, new RoundedBoxGeometry(1.8, .56, .72, 4, .12), top('#fff6e4'), 0, .82); for (const z of [-.365, .365]) for (const x of [-.6, -.2, .2, .6]) add(G, new RoundedBoxGeometry(.33, .3, .03, 2, .012), top('#41566b'), x, .84, z); add(G, new RoundedBoxGeometry(.03, .36, .58, 2, .012), top('#41566b'), .9, .82); for (const z of [-.22, .22]) add(G, new THREE.SphereGeometry(.065, 10, 8), top('#ffe48a', { emissive: '#ffd24a', emissiveIntensity: .7 }), .9, .4, z); wheels(G); if (sn) { add(G, new THREE.SphereGeometry(.12, 14, 10), top('#e0263c'), .96, .56); for (const z of [-.2, .2]) { const a = add(G, new THREE.CylinderGeometry(.025, .035, .42, 6), top('#8a5a3a'), .55, 1.28, z); a.rotation.x = z * 1.6; add(G, new THREE.CylinderGeometry(.02, .025, .2, 6), top('#8a5a3a'), .63, 1.32, z * 1.3).rotation.z = -1 } add(G, new RoundedBoxGeometry(1.2, .09, .6, 3, .04), top('#ffffff'), -.25, 1.12) } };
  mkV('bus', busM('#1a86c9')); mkV('snow', busM('#8347d9', 1));
  mkV('cab', G => { add(G, new RoundedBoxGeometry(1.5, .36, .7, 4, .13), top('#ff8b1f'), 0, .38); add(G, new RoundedBoxGeometry(.86, .4, .62, 4, .14), top('#ff9d3d'), -.05, .68); for (const z of [-.315, .315]) for (const x of [-.24, .16]) add(G, new RoundedBoxGeometry(.32, .2, .03, 2, .012), top('#41566b'), x, .7, z); add(G, new RoundedBoxGeometry(.03, .22, .48, 2, .012), top('#41566b'), .39, .69); add(G, new RoundedBoxGeometry(.28, .13, .2, 3, .04), top('#fff6d8', { emissive: '#ffe08a', emissiveIntensity: .6 }), -.05, .95); for (const z of [-.22, .22]) add(G, new THREE.SphereGeometry(.06, 10, 8), top('#ffe48a', { emissive: '#ffd24a', emissiveIntensity: .7 }), .74, .4, z); wheels(G) });
  mkV('fly', G => { add(G, new THREE.CapsuleGeometry(.24, 1.35, 8, 18).rotateZ(Math.PI / 2), top('#fffaf0'), 0, .5); const w = new THREE.Shape(); w.moveTo(.3, 0); w.lineTo(-.15, 1.2); w.lineTo(-.42, 1.2); w.lineTo(-.25, 0); for (const s of [1, -1]) { const q = add(G, new THREE.ExtrudeGeometry(w, { depth: .06, bevelEnabled: true, bevelSize: .03, bevelThickness: .02 }).rotateX(Math.PI / 2 * s), top('#f47b20'), .05, .47); q.position.z = .1 * s } add(G, new RoundedBoxGeometry(.3, .5, .06, 3, .03), top('#f47b20'), -.78, .85).rotation.z = .4; add(G, new RoundedBoxGeometry(.24, .05, .8, 3, .02), top('#f47b20'), -.8, .58); for (const z of [-.225, .225]) for (let i = 0; i < 6; i++) add(G, new THREE.SphereGeometry(.045, 8, 6), top('#1f6fa5'), .45 - i * .19, .57, z); add(G, new THREE.SphereGeometry(.14, 12, 8), top('#1f6fa5'), .78, .58, 0).scale.set(1, .6, 1) });
  const trainM = (a, b) => G => { for (const x of [-.95, 0, .95]) { add(G, new RoundedBoxGeometry(.9, .6, .56, 4, .16), top(a), x, .42); add(G, new RoundedBoxGeometry(.8, .16, .575, 2, .02), top('#41566b'), x, .52); add(G, new RoundedBoxGeometry(.86, .07, .58, 2, .02), top(b), x, .3) } add(G, new THREE.SphereGeometry(.28, 18, 12).scale(1.3, .95, .95), top(a), 1.4, .38) };
  mkV('rail', trainM('#ffffff', '#d92b3a')); mkV('metro', trainM('#dff0e4', '#1c8a4e'));
  const face = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#ff8f26'; x.fillRect(0, 0, 512, 256); for (let i = 0; i < 260; i++) { x.fillStyle = seed() > .5 ? '#ffa347' : '#f28117'; x.beginPath(); x.arc(seed() * 512, seed() * 256, 2.4, 0, 7); x.fill() } const X = 256; x.fillStyle = '#3a2a22'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(X + s * 30, 118, 8, 11, 0, 0, 7); x.fill() } x.fillStyle = '#ff6f61'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(X + s * 52, 136, 13, 9, 0, 0, 7); x.fill() } x.strokeStyle = '#3a2a22'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.arc(X, 126, 12, .3, 2.84); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })();
  const gang = [];
  mkV('walk', G => { ['#d92b3a', '#12a5a5', '#8347d9'].forEach((c, i) => { const g = new THREE.Group(); add(g, new THREE.SphereGeometry(.34, 26, 18), new THREE.MeshStandardMaterial({ map: face, roughness: .7, transparent: true }), 0, .5); add(g, new THREE.SphereGeometry(.22, 16, 10).scale(1, .7, 1), top('#fff3dc'), 0, .18); add(g, new THREE.TorusGeometry(.2, .075, 10, 20).rotateX(Math.PI / 2), top(c), 0, .24); add(g, new THREE.CylinderGeometry(.025, .03, .12, 6), top('#5d7a35'), 0, .88); const lf = add(g, new THREE.SphereGeometry(.13, 12, 8).scale(1.3, .25, .7), top('#3f9a45'), .13, .92); lf.rotation.z = .4; g.position.set([.05, -.5, .42][i], 0, [-.42, .1, .38][i]); G.add(g); gang.push(g) }) });
  let actor = null, actorPos = new V3(), actorDir = 0, walking = false;
  function setActor(kind, pos, dir, moving) { for (const k in veh) veh[k].visible = k === kind; actor = kind; actorPos.copy(pos); actorDir = dir; walking = moving }

  // ───── 光照按钟点
  const C = s => new THREE.Color(s); let lastSun = -99;
  let shD = 0, shT = 0; const shC = new V3(99, 0, 0), sunOff = new V3();
  function shade(D, now) { // 阴影范围跟着镜头走，放大时更清楚
    const c = ctl.target; if (now - shT < 220 || (Math.abs(Math.log(D / (shD || 1))) < .14 && c.distanceTo(shC) < D * .16)) return; shT = now; shD = D; shC.copy(c); const r = clamp(D * .62, 5, 46), k = sun.shadow.camera;
    k.left = -r; k.right = r; k.top = r; k.bottom = -r; k.updateProjectionMatrix(); sun.shadow.normalBias = .02 + .07 * r / 46; sun.shadow.bias = -.0002 - .0004 * r / 46; placeSun();
  }
  function placeSun() { const wide = shD > 72; sun.target.position.set(wide ? 0 : shC.x, 0, wide ? 0 : shC.z); sun.target.updateMatrixWorld(); sun.position.copy(sun.target.position).add(sunOff); renderer.shadowMap.needsUpdate = true }
  function setHour(min, rise, set, force) {
    const h = ((min % 1440) + 1440) % 1440, up = ss(rise - 40, rise + 25, h) * (1 - ss(set - 5, set + 75, h)), gold = up * Math.max(1 - Math.abs(h - rise - 15) / 70, 1 - Math.abs(h - set + 15) / 80, 0), night = 1 - up;
    U.night.value = night; U.gold.value = gold; const p = clamp((h - rise) / (set - rise), 0, 1), day = h > rise - 20 && h < set + 40;
    const az = day ? lerp(-1.15, 1.15, p) : -.5, el = day ? .55 + .42 * Math.sin(p * Math.PI) : .95; sunOff.set(-Math.sin(az) * 62 * Math.cos(el) - 8, 75 * Math.sin(el) + 12, 40 * Math.cos(el));
    sun.color.copy(C('#fff4dd').lerp(C('#ffa95c'), gold * .8).lerp(C('#b4c8ff'), night)); sun.intensity = lerp(2.55, 1.9, night) - gold * .15;
    hemi.color.copy(C('#f2fbff').lerp(C('#ffd9b8'), gold * .6).lerp(C('#8fa3ea'), night)); hemi.groundColor.copy(C('#a9b98a').lerp(C('#4a5590'), night)); hemi.intensity = lerp(1.55, 1.9, night);
    lamp.material.emissiveIntensity = lerp(.3, 2.2, night); clouds.mat.color.copy(C('#ffffff').lerp(C('#ffe9d8'), gold).lerp(C('#5a6a9c'), night));
    if (force || Math.abs(h - lastSun) > 6) { lastSun = h; placeSun() }
    return { night, gold };
  }

  // ───── 镜头
  let W = 1, H = 1, fly = null;
  function size() { W = wrap.clientWidth || 1; H = wrap.clientHeight || 1; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); res.set(W, H); for (const l of lines) l.m.resolution.copy(res) }
  const dirOf = (az, pol) => new V3(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az));
  function fit(pts, { az = 0, pol = .72, pad = [70, 60, 60, 60], min = 5 } = {}) { // pad: 上右下左 px
    const d = dirOf(az, pol), c = new V3(); pts.forEach(p => c.add(p)); c.multiplyScalar(1 / pts.length); const q = new THREE.PerspectiveCamera(cam.fov, cam.aspect, .1, 900);
    let D = 60; const l = -1 + 2 * pad[3] / W, r = 1 - 2 * pad[1] / W, b = -1 + 2 * pad[2] / H, t = 1 - 2 * pad[0] / H, tan = Math.tan(cam.fov * Math.PI / 360);
    for (let i = 0; i < 14; i++) {
      q.position.copy(c).addScaledVector(d, D); q.lookAt(c); q.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { const v = p.clone().project(q); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) }
      const k = Math.max((x1 - x0) / (r - l), (y1 - y0) / (t - b)), sx = ((x0 + x1) / 2 - (l + r) / 2) * tan * cam.aspect * D, sy = ((y0 + y1) / 2 - (b + t) / 2) * tan * D / Math.max(.35, Math.cos(pol));
      c.x += sx * Math.cos(az) - sy * Math.sin(az); c.z += -sx * Math.sin(az) - sy * Math.cos(az); D = clamp(D * lerp(1, k, .85), min, 165);
    }
    if (D > 40) c.y = Math.max(0, Y(c.x, c.z)) * .6; return { c, D, az, pol };
  }
  const state = () => { const o = cam.position.clone().sub(ctl.target); const D = o.length(); return { c: ctl.target.clone(), D, az: Math.atan2(o.x, o.z), pol: Math.acos(clamp(o.y / D, -1, 1)) } };
  const apply = s => { ctl.target.copy(s.c); cam.position.copy(s.c).addScaledVector(dirOf(s.az, Math.max(.02, s.pol)), s.D); cam.lookAt(s.c) };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function flyTo(v, ms = 1100) { if (reduce || ms <= 0) { apply(v); fly = null; return } const a = state(); let da = v.az - a.az; da = Math.atan2(Math.sin(da), Math.cos(da)); fly = { a, v: { ...v, az: a.az + da }, t0: performance.now(), ms } }
  let follow = null; // {pos, D}
  const stopFly = () => { fly = null; follow = null; glide = null; api.onUser && api.onUser() };
  const inOv = e => e.target.closest && e.target.closest('.ov');
  wrap.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' && !inOv(e)) stopFly() }, true); wrap.addEventListener('wheel', e => { if (!inOv(e)) stopFly() }, { capture: true, passive: true });

  // ───── 触摸手势：手指下的地面始终跟着手指走
  // 单指拖动；双指捏合缩放、拧动旋转、一起上下推改倾斜；双击放大，双指轻点缩小；双击按住上下滑，单手缩放
  const loc = e => { if (api.rot) return [e.clientY, innerWidth - e.clientX]; const b = wrap.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] };
  const ground = (px, py, y) => { const n = new V3(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam).sub(cam.position).normalize(); n.y = Math.min(n.y, -.09); return cam.position.clone().addScaledVector(n, (y - cam.position.y) / n.y) };
  const put = s => { s.D = clamp(s.D, ctl.minDistance, ctl.maxDistance); s.pol = clamp(s.pol, .02, ctl.maxPolarAngle); s.c.x = clamp(s.c.x, -46, 40); s.c.z = clamp(s.c.z, -26, 24); apply(s); cam.updateMatrixWorld() };
  function drag(x0, y0, x1, y1, { zoom = 1, turn = 0 } = {}) { // 把 (x0,y0) 处的地面搬到 (x1,y1)，同时缩放、旋转
    const A = ground(x0, y0, gy), s = state(); if (zoom !== 1 || turn) { s.D /= zoom; s.az += turn; put(s) } const B = ground(x1, y1, gy), q = state(); q.c.x += A.x - B.x; q.c.z += A.z - B.z; put(q);
  }
  const tp = new Map(); let mode = '', gy = 0, moved = false, multi = false, g0 = null, glide = null, lastTap = { t: -1e4, x: 0, y: 0 }, swallow = false, vel = [], turned = 0, turnOn = false;
  const setGy = (x, y) => { const p = pick(x, y); gy = p ? Math.max(0, Y(p[0], p[1])) : 0 };
  const two = () => { const [a, b] = [...tp.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), a: Math.atan2(b.y - a.y, b.x - a.x), ay: a.y, by: b.y, ax: a.x, bx: b.x } };
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  wrap.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || inOv(e) || e.target.closest('.pin')) return; e.stopPropagation(); api.onDouble && api.onDouble(); const [x, y] = loc(e), now = e.timeStamp; if (!tp.size) { swallow = moved = multi = false; vel = [] } fly = null; glide = null; if (tp.size >= 2) return;
    tp.set(e.pointerId, { x, y, x0: x, y0: y, t: now, lb: !!e.target.closest('.lb') });
    if (tp.size === 1) { mode = now - lastTap.t < 320 && Math.hypot(x - lastTap.x, y - lastTap.y) < 36 ? 'dz' : 'pan'; g0 = { x, y }; setGy(x, y) } else { mode = '?'; multi = true; g0 = two(); g0.p = g0; turned = 0; turnOn = false; setGy(g0.x, g0.y) }
  }, true);
  addEventListener('pointermove', e => {
    const p = tp.get(e.pointerId); if (!p) return; const [x, y] = loc(e), px = p.x, py = p.y; p.x = x; p.y = y; if (!moved && Math.hypot(x - p.x0, y - p.y0) < 8) { if (tp.size === 1) return } else if (!moved) { moved = true; swallow = true; follow = null; api.onUser && api.onUser(); if (mode === 'pan') { drag(p.x0, p.y0, x, y); return } }
    if (mode === 'pan') { drag(px, py, x, y); const t = e.timeStamp; vel.push([t, x, y]); while (vel.length > 2 && t - vel[0][0] > 90) vel.shift() }
    else if (mode === 'dz') { if (moved) drag(p.x0, p.y0, p.x0, p.y0, { zoom: Math.exp((y - py) * .011) }) }
    else if (tp.size === 2) {
      const n = two(), o = g0.p, dd = n.d - g0.d, da = wrapA(n.a - g0.a), dA = n.ay - g0.ay, dB = n.by - g0.by;
      if (mode === '?') { const same = dA * dB > 0 && Math.min(Math.abs(dA), Math.abs(dB)) > 9 && Math.abs(n.x - g0.x) < Math.abs(n.y - g0.y) * .7; if (same && Math.abs(dd) < Math.abs(n.y - g0.y) * .8 && Math.abs(Math.sin(g0.a)) < .8) mode = 'tilt'; else if (Math.abs(dd) > 12 || Math.abs(da) * n.d / 2 > 8 && Math.abs(da) > .1 || Math.abs(n.x - g0.x) > 16 || Math.abs(n.y - g0.y) > 34) { mode = 'pz'; turnOn = Math.abs(da) > .1 && Math.abs(da) * n.d / 2 > Math.abs(dd) } g0.p = n; if (mode === '?') return }
      if (mode === 'tilt') { const s = state(); s.pol -= (n.y - o.y) * .0062; put(s) }
      else { let turn = wrapA(n.a - o.a); if (!turnOn) { turned += turn; const lim = Math.abs(Math.log(n.d / g0.d)) > .16 ? .3 : .14; if (Math.abs(turned) > lim) turnOn = true; turn = 0 } drag(o.x, o.y, n.x, n.y, { zoom: n.d / o.d, turn }) }
      g0.p = n;
    }
  }, { capture: true });
  const lift = e => {
    const p = tp.get(e.pointerId); if (!p) return; tp.delete(e.pointerId); const now = e.timeStamp, cancel = e.type === 'pointercancel';
    if (tp.size === 1) { const [q] = tp.values(); q.x0 = q.x; q.y0 = q.y; if (mode === 'tilt' || mode === 'pz') { mode = 'pan'; setGy(q.x, q.y); vel = [] } return }
    if (tp.size) return; const s = state();
    if (cancel) { } else if (!moved) {
      if (multi) { if (now - p.t < 400) { setGy(g0.x, g0.y); zoomAt(g0.x, g0.y, .5) } lastTap.t = -1e4 }
      else if (mode === 'dz') { swallow = true; lastTap.t = -1e4; zoomAt(p.x, p.y, 2); api.onDouble && api.onDouble() }
      else if (now - p.t < 450) { if (!p.lb) { lastTap = { t: now, x: p.x, y: p.y }; api.onTap && api.onTap(p.x, p.y) } }
    } else if (mode === 'pan' && vel.length > 1 && !reduce) { const [a, b] = [vel[0], vel.at(-1)], dt = Math.max(16, b[0] - a[0]) / 1000, vx = (b[1] - a[1]) / dt, vy = (b[2] - a[2]) / dt; if (now - b[0] < 60 && Math.hypot(vx, vy) > 120) glide = { x: b[1], y: b[2], vx: clamp(vx, -2600, 2600), vy: clamp(vy, -2600, 2600) } }
    if (moved && Math.abs(wrapA(s.az)) < .12 && Math.abs(wrapA(s.az)) > .001 && multi) flyTo({ ...s, az: 0 }, 220);
    if (moved) api.onTilt && api.onTilt(s.pol); mode = '';
  };
  addEventListener('pointerup', lift, true); addEventListener('pointercancel', lift, true);
  wrap.addEventListener('click', e => { if (swallow && !inOv(e)) { e.stopPropagation(); e.preventDefault() } swallow = false }, true);
  wrap.addEventListener('contextmenu', e => e.preventDefault());
  function zoomAt(x, y, k) { const a = state(); drag(x, y, x, y, { zoom: k }); const b = state(); apply(a); cam.updateMatrixWorld(); follow = null; api.onUser && api.onUser(); flyTo(b, 260) }

  const v = new V3();
  const project = p => { v.copy(p).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H, v.z] };
  function pick(px, py) { const n = new V3(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam).sub(cam.position).normalize(), o = cam.position; let a = 0, b = (o.y + .1) / -n.y; if (!(b > 0)) return null; a = Math.max(0, (o.y - 9) / -n.y); const N = 600; let pt = a; for (let i = 0; i <= N; i++) { const t = lerp(a, b, i / N), x = o.x + n.x * t, y = o.y + n.y * t, z = o.z + n.z * t; if (y <= Math.max(0, Y(x, z))) { let lo = pt, hi = t; for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2, X = o.x + n.x * m, Z = o.z + n.z * m; o.y + n.y * m <= Math.max(0, Y(X, Z)) ? hi = m : lo = m } return [o.x + n.x * hi, o.z + n.z * hi] } pt = t } return [o.x + n.x * b, o.z + n.z * b] }

  let last = performance.now(), T = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt; U.t.value = T;
    if (fly) { const k = clamp((now - fly.t0) / fly.ms, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, { a, v: b } = fly, far = Math.max(a.D, b.D), hop = Math.min(18, a.c.distanceTo(b.c) * .28) * Math.sin(e * Math.PI) * (far < 45 ? 1 : 0); apply({ c: a.c.clone().lerp(b.c, e), D: Math.exp(lerp(Math.log(a.D), Math.log(b.D), e)) + hop, az: lerp(a.az, b.az, e), pol: lerp(a.pol, b.pol, e) }); if (k >= 1) fly = null }
    else if (follow) { const s = state(), k = 1 - Math.exp(-dt * 2.6); apply({ c: s.c.lerp(follow.pos, k), D: Math.exp(lerp(Math.log(s.D), Math.log(follow.D), 1 - Math.exp(-dt * 1.6))), az: s.az, pol: lerp(s.pol, .8, k * .5) }) }
    else if (glide) { const g = glide, f = Math.exp(-dt * 4.2), x = g.x + g.vx * dt, y = g.y + g.vy * dt; const k = Math.min(1, W / 2 / Math.max(1, Math.abs(x - g.x))); drag(g.x, g.y, g.x + (x - g.x) * k, g.y + (y - g.y) * k); g.vx *= f; g.vy *= f; if (Math.hypot(g.vx, g.vy) < 14) glide = null }
    else { ctl.update(); ctl.target.x = clamp(ctl.target.x, -46, 40); ctl.target.z = clamp(ctl.target.z, -26, 24) }
    const D = cam.position.distanceTo(ctl.target); U.dist.value = D; U.prop.value = clamp(D / 62, .15, 1); shade(D, now);
    const wpp = 2 * D * Math.tan(cam.fov * Math.PI / 360) / H; for (const l of lines) { if (l.dash) l.m.dashScale = 1 / wpp; if (l.flow && !reduce) l.m.dashOffset = -(T * 26) % 41 }
    for (const r of spin) r.rotation.z = -T * 1.5; bob.forEach((b, i) => { b.position.y = .05 + Math.sin(T * 1.3 + i) * .05; b.rotation.z = Math.sin(T * 1.1 + i * 2) * .05 }); clouds.forEach((c, i) => c.position.x = c.userData.x + Math.sin(T * .06 + i) * 1.6); clouds.mat.opacity = .95 * ss(84, 100, D); clouds.forEach(c => c.visible = D > 84);
    beam.rotation.y = T * .8; snowPts.visible = D < 140;
    if (actor) { const G = veh[actor], sc = clamp(D * .021, .02, 3) * (H < 520 ? 1.2 : 1); G.scale.setScalar(sc); G.position.copy(actorPos); let q = actorDir - G.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); G.rotation.y += q * Math.min(1, dt * 9); if (actor === 'walk') { gang.forEach((g, i) => { const b = Math.abs(Math.sin(T * (walking ? 7 : 2.6) + i * 1.1)); g.position.y = b * (walking ? .26 : .1); g.scale.y = 1 - (1 - b) * .08 }) } else if (actor !== 'fly') G.position.y += Math.abs(Math.sin(T * 9)) * .015 * sc }
    cam.updateMatrixWorld(); renderer.render(scene, cam); api.onFrame && api.onFrame(dt, D);
  }
  const loop = n => { requestAnimationFrame(loop); if (!document.hidden) frame(n) };
  new ResizeObserver(() => { size(); api.onResize && api.onResize() }).observe(wrap); size(); setHour(720, 456, 1065, true);
  const api = { Y, posOf, route, at, fracNear, setRoutes, highlight, setActor, setHour, fit, flyTo, state, project, pick, ctl, cam, renderer, start: () => requestAnimationFrame(loop), loc, setFollow: f => { follow = f; if (f) { fly = null; glide = null } }, get size() { return [W, H] }, flying: () => !!fly, vec: (p, dy = 0) => new V3(p[0], Y(p[0], p[1]) + dy, p[1]) };
  api.showMain = v => { mainG.visible = v; U.main.value = v ? 0 : 99; renderer.shadowMap.needsUpdate = true }; api.actor = () => actor && actorPos; return api;
}
