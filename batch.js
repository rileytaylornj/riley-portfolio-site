/*  batch.js — merge the room's static meshes into a few big ones (fewer draw calls, same pixels).

    The room is ~1,000 small meshes and every one of them costs a draw call per frame (and another per shadow map),
    which is what slow phones and laptops choke on. Meshes that never move, hide or change material are baked into
    world space and merged per material, in a few spatial cells so frustum culling still works.

    mergeStatic(THREE, scene, {skip})  -> {before, after, merged}
      skip(o): extra veto (return true to keep a mesh as it is)

    A mesh is left alone when it, or any parent, is interactive (userData.hot) or marked userData.live, when it is
    hidden, transparent, has children, a custom render hook, or several materials. Materials marked userData.live, or
    used by any mesh that is left alone, keep their identity (code may change them later); all other materials are
    de-duplicated by value, so the many identical mat('#333', .8) copies share one draw call.
*/
const MERGE_TYPES = new Set(['MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshBasicMaterial', 'MeshLambertMaterial', 'MeshPhongMaterial']);
const SKIP_KEYS = new Set(['uuid', 'id', 'name', 'version', 'userData', '_listeners', 'needsUpdate', 'type']);

function materialKey(THREE, m) {
  const parts = [m.type];
  for (const k of Object.keys(m).sort()) {
    if (SKIP_KEYS.has(k)) continue;
    const v = m[k];
    if (typeof v === 'function') continue;
    if (v === null || typeof v !== 'object') {parts.push(k + '=' + v); continue;}
    if (v.isColor) parts.push(k + '=' + v.getHexString());
    else if (v.isTexture) parts.push(k + '=' + v.uuid);
    else if (v.isVector2 || v.isVector3 || v.isEuler) parts.push(k + '=' + v.toArray().join(','));
    else {try {parts.push(k + '=' + JSON.stringify(v));} catch (e) {return null;}}
  }
  return parts.join('|');
}

const usesUV = m => ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'bumpMap', 'alphaMap', 'lightMap', 'clearcoatMap',
  'clearcoatNormalMap', 'clearcoatRoughnessMap', 'sheenColorMap', 'sheenRoughnessMap', 'specularIntensityMap', 'specularColorMap', 'iridescenceMap',
  'thicknessMap', 'transmissionMap', 'anisotropyMap', 'displacementMap', 'specularMap'].some(k => m[k]);
const uvChannelOK = m => ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'bumpMap', 'alphaMap', 'lightMap'].every(k => !m[k] || !m[k].channel);

export function mergeStatic(THREE, scene, {skip = null, cell = 4, dry = false} = {}) {
  scene.updateMatrixWorld(true);
  const noHook = THREE.Object3D.prototype.onBeforeRender, noCompile = THREE.Material.prototype.onBeforeCompile;
  const cand = [], liveMats = new Set();
  const isPinned = o => {for (let p = o; p; p = p.parent) {if (!p.visible || p.userData.hot || p.userData.live) return true;} return false;};
  let before = 0;
  scene.traverse(o => {
    if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return;
    before++;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const m = mats[0], g = o.geometry;
    const ok = o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && mats.length === 1 && m && MERGE_TYPES.has(m.type)
      && !m.transparent && m.visible && m.depthWrite && m.depthTest && !(m.transmission > 0) && !m.userData.live
      && m.onBeforeCompile === noCompile && m.blending === THREE.NormalBlending && uvChannelOK(m)
      && g && g.isBufferGeometry && g.attributes.position && !Object.keys(g.morphAttributes).length && !g.groups.length && g.drawRange.count === Infinity && g.drawRange.start === 0
      && !o.children.length && o.onBeforeRender === noHook && o.renderOrder === 0 && o.frustumCulled && o.layers.mask === 1
      && !o.customDepthMaterial && !o.customDistanceMaterial && !isPinned(o) && !(skip && skip(o));
    if (ok) cand.push(o); else mats.forEach(x => x && liveMats.add(x));
  });

  // group by material (by value unless live), shadow flags, attribute layout and spatial cell
  const groups = new Map(), canon = new Map(), v = new THREE.Vector3();
  for (const o of cand) {
    let m = o.material;
    if (!liveMats.has(m)) {const k = materialKey(THREE, m); if (k) {if (!canon.has(k)) canon.set(k, m); m = canon.get(k);}}
    const uv = usesUV(m) && !!o.geometry.attributes.uv, col = !!(m.vertexColors && o.geometry.attributes.color);
    if (usesUV(m) && !uv) continue;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    v.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
    const area = v.z < -3.2 ? 'out' : Math.floor(v.x / cell) + ':' + Math.floor(v.z / cell);   // outside the window: one cell
    const key = m.uuid + '|' + o.castShadow + o.receiveShadow + '|' + uv + col + '|' + area;
    let G = groups.get(key); if (!G) groups.set(key, G = {m, uv, col, cast: o.castShadow, recv: o.receiveShadow, list: []});
    G.list.push(o);
  }

  if (dry) {const out = []; for (const G of groups.values()) if (G.list.length > 1) for (const o of G.list) out.push({o, swapped: o.material !== G.m}); return out;}
  let merged = 0, removed = 0;
  const nm = new THREE.Matrix3();
  for (const G of groups.values()) {
    if (G.list.length < 2) continue;
    let nv = 0, ni = 0;
    for (const o of G.list) {const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count;}
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = G.uv ? new Float32Array(nv * 2) : null, C = G.col ? new Float32Array(nv * 3) : null;
    const I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    for (const o of G.list) {
      const g = o.geometry, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ca = g.attributes.color, n = pa.count;
      const M = o.matrixWorld; nm.getNormalMatrix(M); const flip = M.determinant() < 0;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(M); P.set([v.x, v.y, v.z], (vo + i) * 3);
        if (na) {v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z], (vo + i) * 3);}
        if (U) U.set([ua.getX(i), ua.getY(i)], (vo + i) * 2);
        if (C) C.set([ca.getX(i), ca.getY(i), ca.getZ(i)], (vo + i) * 3);
      }
      if (!na) {   // flat normals for the rare geometry without them
        const tmp = new THREE.BufferGeometry(); tmp.setAttribute('position', pa); if (g.index) tmp.setIndex(g.index); tmp.computeVertexNormals();
        const tn = tmp.attributes.normal; for (let i = 0; i < n; i++) {v.fromBufferAttribute(tn, i).applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z], (vo + i) * 3);}
      }
      const cnt = g.index ? g.index.count : n;
      for (let t = 0; t < cnt; t += 3) {
        const a = g.index ? g.index.getX(t) : t, b = g.index ? g.index.getX(t + 1) : t + 1, c = g.index ? g.index.getX(t + 2) : t + 2;
        I[io++] = vo + a; if (flip) {I[io++] = vo + c; I[io++] = vo + b;} else {I[io++] = vo + b; I[io++] = vo + c;}
      }
      vo += n;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    if (U) geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (C) geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
    geo.setIndex(new THREE.BufferAttribute(I, 1)); geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, G.m); mesh.name = 'merged'; mesh.castShadow = G.cast; mesh.receiveShadow = G.recv;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix(); mesh.userData.merged = G.list.length;
    scene.add(mesh); merged++;
    for (const o of G.list) {o.parent.remove(o); removed++;}
  }
  return {before, after: before - removed + merged, merged};
}
