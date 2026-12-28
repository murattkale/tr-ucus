// Şehir örgülerini doğrudan çizer. Cesium.Primitive'e göre: köşe başına yarı bellek, ana iş parçacığında işlem yok,
// görünmeyen hücre çizilmez, yakındaki önce çizilir ve uzak hücrelerde piksel başına derinlik yazılmaz (erken eleme çalışır).
import { pack } from './pack.js';
const C = window.Cesium, LOC = { position: 0, normal: 1, st: 2, color: 3, tangent: 4, bitangent: 5 };
const fix = s => s.replace('in vec3 position3DHigh; in vec3 position3DLow;', 'in vec3 position;').replace('in float batchId;', '').replaceAll('position3DLow', 'position').replaceAll('czm_computePosition()', 'vec4(position,1.)').replaceAll('czm_modelViewRelativeToEye', 'czm_modelView').replaceAll('czm_modelViewProjectionRelativeToEye', 'czm_modelViewProjection');
const FAR = 1600, noop = '\n#ifdef HIC\nvoid hic(){ czm_writeLogDepth(); }\n#endif\n';
// Uzak: logaritmik derinlik köşede hesaplanır; metindeki czm_writeLogDepth Cesium'un parça gölgelendiricisine derinlik eklemesini önler
const farVS = s => C.ShaderSource.replaceMain(s, 'ana') + '\nvoid main(){ ana(); if(czm_projection[3][3]<.5) gl_Position.z=(2.*log2(max(1.,gl_Position.w-czm_currentFrustum.x+1.))*czm_oneOverLog2FarDepthFromNearPlusOne-1.)*gl_Position.w; }' + noop.replace('czm_writeLogDepth', 'czm_vertexLogDepth');
const farFS = s => s + noop;
const progs = new WeakMap(); // görünüm -> { near, far, rs, um }
function prog(ctx, app) { let p = progs.get(app); if (p) return p; const vs = fix(app.vertexShaderSource), fs = app.fragmentShaderSource, mk = (v, f) => C.ShaderProgram.fromCache({ context: ctx, vertexShaderSource: v, fragmentShaderSource: f, attributeLocations: LOC }), um = {}; for (const k in app.uniforms) um[k] = () => app.uniforms[k];
  p = { near: mk(vs, fs), far: mk(farVS(vs), farFS(fs)), rs: C.RenderState.fromCache(app.renderState), um }; progs.set(app, p); return p; }
export class City {
  constructor(scene) { this.s = scene; this.items = new Set(); this.wait = []; this.list = []; this.show = true; }
  // r: pack() çıktısı veya ham örgü. later: kare başına bir yükleme kuyruğuna girer
  add(r, matrix, app, shadows, later) { const it = { r: later ? pack(r) : r.pk ??= pack(r), modelMatrix: matrix, appearance: app, cast: C.ShadowMode.castShadows(shadows), recv: C.ShadowMode.receiveShadows(shadows), show: true }; this.items.add(it); if (later) { it.ready = false; this.wait.push(it); } else this.upload(it); return it; }
  upload(it) { if (it.dead) return; const ctx = this.s.context, r = it.r, vb = C.Buffer.createVertexBuffer({ context: ctx, typedArray: new Uint8Array(r.vb), usage: C.BufferUsage.STATIC_DRAW }), ib = r.idx && C.Buffer.createIndexBuffer({ context: ctx, typedArray: r.idx, usage: C.BufferUsage.STATIC_DRAW, indexDatatype: r.idx.BYTES_PER_ELEMENT === 2 ? C.IndexDatatype.UNSIGNED_SHORT : C.IndexDatatype.UNSIGNED_INT });
    it.va = new C.VertexArray({ context: ctx, attributes: r.attrs.map(a => ({ index: LOC[a.name], vertexBuffer: vb, componentsPerAttribute: a.c, componentDatatype: a.type, normalize: a.norm, offsetInBytes: a.o, strideInBytes: r.stride })), indexBuffer: ib });
    const p = prog(ctx, it.appearance); it.cmds = r.parts.map(([o, c, x, y, z, rad]) => { const cmd = far => new C.DrawCommand({ owner: it, modelMatrix: it.modelMatrix, boundingVolume: new C.BoundingSphere(), vertexArray: it.va, primitiveType: r.idx ? C.PrimitiveType.TRIANGLES : C.PrimitiveType.POINTS, offset: o, count: c, shaderProgram: far ? p.far : p.near, uniformMap: p.um, renderState: p.rs, pass: C.Pass.OPAQUE, castShadows: it.cast, receiveShadows: it.recv }); return { near: cmd(0), far: null, mk: cmd, c: new C.BoundingSphere(new C.Cartesian3(x, y, z), rad), w: new C.BoundingSphere(), d: 0 }; });
    it.place = m => { for (const q of it.cmds) { C.BoundingSphere.transform(q.c, m, q.w); for (const k of [q.near, q.far]) if (k) { C.BoundingSphere.clone(q.w, k.boundingVolume); k.modelMatrix = m; } } }; it.place(it.modelMatrix); it.r = { n: r.n }; it.ready = true; }
  // Hareketli nesneler: modelMatrix değişince çağrılır
  moved(it) { it.place?.(it.modelMatrix); }
  remove(it) { if (!it || it.dead) return; it.dead = true; this.items.delete(it); it.va?.destroy(); it.va = null; }
  // Kare başına en çok bir bekleyen örgü yüklenir
  pump() { while (this.wait.length) { const it = this.wait.shift(); if (it.dead) continue; this.upload(it); it.done?.(); return true; } return false; }
  update(fs) { if (!this.show || !fs.passes.render) return; const eye = fs.camera.positionWC, L = this.list; L.length = 0; for (const it of this.items) if (it.show && it.ready) for (const q of it.cmds) { q.d = Math.max(0, C.Cartesian3.distance(eye, q.w.center) - q.w.radius); if (q.d > (it.appearance.maxD ?? 1e9)) continue; L.push(q); } if (this.warm) { const g = new Set(); for (const it of this.items) if (it.ready && !g.has(it.appearance)) { g.add(it.appearance); const q = it.cmds[0]; q.far ??= q.mk(1); for (const c of [q.near, q.far]) { C.BoundingSphere.clone(q.w, c.boundingVolume); c.modelMatrix = q.near.modelMatrix; fs.commandList.push(c); } } } L.sort((a, b) => a.d - b.d); for (const q of L) { if (q.d > FAR && !q.far) { q.far = q.mk(1); C.BoundingSphere.clone(q.w, q.far.boundingVolume); q.far.modelMatrix = q.near.modelMatrix; } fs.commandList.push(q.d > FAR ? q.far : q.near); } }
  isDestroyed() { return false; }
  destroy() { for (const it of this.items) { it.dead = true; it.va?.destroy(); } this.items.clear(); this.wait.length = 0; }
}
