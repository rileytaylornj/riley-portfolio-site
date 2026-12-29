/*  boxes.js — credentials boxes: small lockable chests Riley can create, name and drag around the room.

    Only loaded when box mode is on in this browser (open the site with ?boxes, or type `boxes` in the terminal), so
    visitors never download it. Boxes are saved in this browser's localStorage.

    A box NEVER holds a password. It keeps a name, a note on what the login is for and an https link to the entry in a
    password manager. This site and its repo are public: don't add a field for secrets, and don't put any in the code.

    setupBoxes({...}) -> {update(t, dt, hover), down(e, o), move(e), up(e), cancel(), open(id), isBox(o)}
*/
const KEY = 'studio.boxes.v1';
const W = .2, H = .135, D = .14;                       // chest size in metres
const COLORS = {green: '#3cf2b0', amber: '#f2a541', red: '#ff3b4a', bone: '#eadfc8'};
const MAX = 24;

export const httpsUrl = s => {try {const u = new URL(String(s).trim()); return u.protocol === 'https:' && !u.username && !u.password ? u.href : '';} catch (e) {return '';}};

function load(places) {
  let raw = []; try {raw = JSON.parse(localStorage.getItem(KEY)) || [];} catch (e) {}
  if (!Array.isArray(raw)) return [];
  const num = v => Number.isFinite(v) ? v : 0;
  return raw.filter(b => b && typeof b === 'object').slice(0, MAX).map((b, i) => ({
    id: i + 1, name: String(b.name || '').slice(0, 60), use: String(b.use || '').slice(0, 300), url: httpsUrl(b.url || ''),
    color: Object.hasOwn(COLORS, b.color) ? b.color : 'green', place: places.some(p => p.k === b.place) ? b.place : places[0].k, x: num(b.x), z: num(b.z)}));
}

export function setupBoxes({THREE, RoundedBoxGeometry, S, scene, camera, canvas, stage, hot, hotRoots, brassM, woodMat, ctex, places, solids, reduce}) {
  const $ = s => document.querySelector(s);
  const items = new Map();                             // id -> {b, g, lid, glowM, open}
  const boxes = load(places); let nextId = boxes.length + 1, saveOK = true;
  const save = () => {try {localStorage.setItem(KEY, JSON.stringify(boxes.map(({id, ...b}) => b))); saveOK = true;} catch (e) {saveOK = false;} $('#cbSaved').hidden = saveOK;};
  const label = b => b.name || 'Credentials box';

  /* ---------- the chest (geometry and wood are shared by every box) ---------- */
  const wood = woodMat('#3a2228', [.6, .4], .5), dark = new THREE.MeshStandardMaterial({color: '#0c0810', roughness: .9});
  const BH = .085, LH = H - BH;                        // body and lid heights
  const bodyG = new RoundedBoxGeometry(W, BH, D, 3, .006);
  const arch = (w, r0, d) => {                         // a barrel lid: a flattened half-cylinder lying along x
    const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.absellipse(0, 0, d / 2, r0, Math.PI, 0, true); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {depth: w, bevelEnabled: false, curveSegments: 20}); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 5); return g;};
  const lidG = arch(W, LH, D), bandG = arch(.016, LH + .004, D + .008), strapG = new RoundedBoxGeometry(.016, BH + .002, D + .008, 2, .002);
  const rimG = new THREE.BoxGeometry(W + .004, .007, D + .004), plateG = new RoundedBoxGeometry(.05, .056, .006, 2, .003), footG = new THREE.SphereGeometry(.011, 12, 8);
  const inG = new THREE.BoxGeometry(W - .02, .002, D - .02), sigG = new THREE.PlaneGeometry(.04, .046), hitG = new THREE.BoxGeometry(W + .05, H + .05, D + .05);
  const hitM = new THREE.MeshBasicMaterial();
  // the lock sigil: a keyhole inside a dotted ring, white so each box can tint it
  const sigT = ctex(128, 148, (x, w, h) => {x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#fff'; x.lineWidth = 6;
    x.beginPath(); x.arc(64, 74, 46, 0, 7); x.stroke();
    for (let i = 0; i < 16; i++) {const a = i / 16 * Math.PI * 2; x.beginPath(); x.arc(64 + Math.cos(a) * 57, 74 + Math.sin(a) * 57, 2.6, 0, 7); x.fill();}
    x.beginPath(); x.arc(64, 64, 13, 0, 7); x.fill(); x.beginPath(); x.moveTo(58, 68); x.lineTo(70, 68); x.lineTo(76, 100); x.lineTo(52, 100); x.closePath(); x.fill();});

  function make(b) {
    const g = new THREE.Group(), add = (geo, m, x, y, z, p = g) => {const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o;};
    const f = .008;                                    // height of the brass feet
    add(bodyG, wood, 0, f + BH / 2, 0); add(rimG, brassM, 0, f + BH - .003, 0);
    for (const sx of [-1, 1]) {add(strapG, brassM, sx * .068, f + BH / 2, 0); for (const sz of [-1, 1]) add(footG, brassM, sx * (W / 2 - .014), f, sz * (D / 2 - .014));}
    const lid = new THREE.Group(); lid.position.set(0, f + BH, -D / 2); g.add(lid);
    add(lidG, wood, 0, 0, D / 2, lid); for (const sx of [-1, 1]) add(bandG, brassM, sx * .068, 0, D / 2, lid);
    const c = COLORS[b.color], glowM = new THREE.MeshStandardMaterial({color: '#000', emissive: c, emissiveMap: sigT, emissiveIntensity: 1.6, roughness: .5});
    const inM = new THREE.MeshStandardMaterial({color: '#000', emissive: c, emissiveIntensity: 0});
    add(plateG, brassM, 0, f + BH * .56, D / 2 + .004);
    const sig = add(sigG, glowM, 0, f + BH * .56, D / 2 + .0076); sig.castShadow = false;
    add(inG, dark, 0, f + BH + .001, 0); const inn = add(inG, inM, 0, f + BH + .0024, 0); inn.castShadow = false; inn.scale.set(.96, 1, .94); inn.visible = false;
    const hit = add(hitG, hitM, 0, H / 2, 0); hit.visible = false; hit.castShadow = hit.receiveShadow = false;
    hot(g, 'credbox', {box: b.id, tip: 'credbox' + b.id});
    const it = {b, g, lid, glowM, inM, inn, open: 0, lift: 0}; items.set(b.id, it); tipOf(b); place(it); scene.add(g); return it;
  }
  const tipOf = b => {S.tips['credbox' + b.id] = [label(b), b.use || 'Drag to move it. Click to open it.'];};
  const P = k => places.find(p => p.k === k);
  function place(it) {const p = P(it.b.place); it.g.position.set(it.b.x = clamp(it.b.x, p.x0, p.x1), p.y + it.lift, it.b.z = clamp(it.b.z, p.z0, p.z1));}
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- finding a clear spot: boxes don't sink into books, the monitor or each other ---------- */
  function free(p, x, z, id) {
    const x0 = x - W / 2 - .006, x1 = x + W / 2 + .006, z0 = z - D / 2 - .004, z1 = z + D / 2 + .004, y0 = p.y + .025, y1 = p.y + H;
    for (const s of solids) if (s.min.x < x1 && s.max.x > x0 && s.min.z < z1 && s.max.z > z0 && s.min.y < y1 && s.max.y > y0) return false;
    for (const o of boxes) if (o.id !== id && o.place === p.k && Math.abs(o.x - x) < W + .01 && Math.abs(o.z - z) < D + .01) return false;
    return true;}
  function settle(p, x, z, id, reach) {                // nearest clear spot to (x, z) on that surface, or null
    x = clamp(x, p.x0, p.x1); z = clamp(z, p.z0, p.z1); if (free(p, x, z, id)) return {x, z, d: 0};
    let best = null; const st = .03;
    for (let X = p.x0; X <= p.x1 + 1e-6; X += st) for (let Z = p.z0; Z <= p.z1 + 1e-6; Z += st) {
      const d = Math.hypot(X - x, Z - z); if (d <= reach && (!best || d < best.d) && free(p, X, Z, id)) best = {x: X, z: Z, d};}
    return best;}

  /* ---------- dragging ---------- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), v = new THREE.Vector3(); let drag = null;
  function dragTo(cx, cy) {                            // the surface point closest to the pointer on screen; ties go to the nearest one
    const r = canvas.getBoundingClientRect(), px = cx - r.left, py = cy - r.top;
    ptr.set(px / r.width * 2 - 1, -py / r.height * 2 + 1); ray.setFromCamera(ptr, camera);
    const o = ray.ray.origin, d = ray.ray.direction, c = [];
    for (const p of places) {
      const k = (p.y + H * .35 - o.y) / d.y; if (!(k > 0 && k < 14)) continue;   // aim at the chest's middle, not its feet
      const x = clamp(o.x + d.x * k, p.x0, p.x1), z = clamp(o.z + d.z * k, p.z0, p.z1);
      v.set(x, p.y + H * .35, z); const far = v.distanceTo(camera.position); v.project(camera); if (v.z > 1) continue;
      c.push({p, x, z, far, off: Math.hypot((v.x * .5 + .5) * r.width - px, (-v.y * .5 + .5) * r.height - py)});}
    c.sort((a, b) => Math.max(a.off, 14) - Math.max(b.off, 14) || a.far - b.far);
    // a full surface falls through to another one right by the pointer, never to one across the room: then the box stays where it was
    for (const q of c) {if (q.off > c[0].off + 90) continue; const s = settle(q.p, q.x, q.z, drag.it.b.id, .45); if (s) {const b = drag.it.b; b.place = q.p.k; b.x = s.x; b.z = s.z; return;}}}
  const isBox = o => !!o && o.userData.hot === 'credbox';
  function down(e, o) {if (!isBox(o) || e.button > 0) return false; drag = {it: items.get(o.userData.box), x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, on: false, id: e.pointerId}; S.boxDrag = true; return true;}
  function move(e) {if (!drag || e.pointerId !== drag.id) return !!drag; drag.cx = e.clientX; drag.cy = e.clientY;
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) {drag.on = true; S.hideTip(); stage.classList.add('boxdrag'); try {stage.setPointerCapture(drag.id);} catch (err) {}}
    return true;}
  function up(e) {if (!drag || e.pointerId !== drag.id) return false; const g = drag; cancel(); if (!g.on) {tapped = e.pointerType !== 'mouse'; open(g.it.b.id);} return true;}
  // a tap's follow-up click would land on the panel's backdrop and close it again
  let tapped = false; stage.addEventListener('touchend', e => {if (tapped) {tapped = false; if (e.cancelable) e.preventDefault();}}, {passive: false});
  function cancel() {if (!drag) return; if (drag.on) save(); drag = null; S.boxDrag = false; stage.classList.remove('boxdrag');}

  /* ---------- the panel ---------- */
  const dlg = $('#boxDlg'), f = {name: $('#cbName'), use: $('#cbUse'), url: $('#cbUrl'), place: $('#cbPlace')}, go = $('#cbGo'), del = $('#cbDel'); let cur = null;
  f.place.innerHTML = places.map(p => `<option value="${p.k}">${p.l}</option>`).join('');
  $('#cbCols').innerHTML = Object.keys(COLORS).map(k => `<label><input type="radio" name="cbc" value="${k}"><i style="background:${COLORS[k]}"></i><span class="sr">${k}</span></label>`).join('');
  function links() {const typed = f.url.value.trim(), ok = httpsUrl(typed); f.url.setAttribute('aria-invalid', !!typed && !ok); $('#cbBad').hidden = !typed || !!ok;
    if (ok) {go.href = ok; go.removeAttribute('aria-disabled');} else {go.removeAttribute('href'); go.setAttribute('aria-disabled', 'true');} return ok;}
  function title() {$('#cbTitle').textContent = label(cur.b);}
  function resetDel() {del.textContent = 'Delete box'; delete del.dataset.sure;}
  function open(id) {const it = items.get(id); if (!it) return; cur = it; const b = it.b;
    f.name.value = b.name; f.use.value = b.use; f.url.value = b.url; f.place.value = b.place;
    dlg.querySelectorAll('[name=cbc]').forEach(r => {r.checked = r.value === b.color;});
    title(); links(); resetDel(); $('#cbFull').hidden = true; S.hideTip(); if (!dlg.open) dlg.showModal();}
  dlg.addEventListener('close', () => {cur = null; resetDel(); S.onClose && S.onClose();});
  dlg.addEventListener('input', e => {if (!cur) return; const b = cur.b, t = e.target;
    if (t === f.name) {b.name = t.value.trim(); title();}
    else if (t === f.use) b.use = t.value.trim();
    else if (t === f.url) b.url = links();
    else if (t.name === 'cbc') {b.color = t.value; cur.glowM.emissive.set(COLORS[b.color]); cur.inM.emissive.set(COLORS[b.color]);}
    else if (t === f.place) {const p = P(t.value), s = settle(p, p.sx, p.sz, b.id, 99); $('#cbFull').hidden = !!s; if (s) {b.place = p.k; b.x = s.x; b.z = s.z;} else t.value = b.place;}
    tipOf(b); save();});
  $('#cbForm').addEventListener('submit', e => {e.preventDefault(); dlg.close();});
  del.addEventListener('click', () => {if (!del.dataset.sure) {del.dataset.sure = '1'; del.textContent = 'Tap again to delete'; return;}
    const it = cur; boxes.splice(boxes.indexOf(it.b), 1); items.delete(it.b.id); hotRoots.splice(hotRoots.indexOf(it.g), 1); scene.remove(it.g);
    it.glowM.dispose(); it.inM.dispose(); delete S.tips['credbox' + it.b.id]; save(); count(); dlg.close();});

  /* ---------- toolbar ---------- */
  const bar = $('#boxbar'), count = () => {$('#cbCount').textContent = boxes.length ? `${boxes.length} ${boxes.length === 1 ? 'box' : 'boxes'} · drag to move` : 'No boxes yet'; $('#cbNew').disabled = boxes.length >= MAX;};
  const START = {desk: 'desk', window: 'sill', shelf: 'shelf3', home: 'desk', outro: 'rug'};
  $('#cbNew').addEventListener('click', () => {         // a new box lands on the surface you are looking at, or the next one with room
    const first = P(START[S.chapter]) || places[0];
    for (const p of [first, ...places.filter(q => q !== first)]) {const s = settle(p, p.sx, p.sz, 0, 99); if (!s) continue;
      const b = {id: nextId++, name: '', use: '', url: '', color: 'green', place: p.k, x: s.x, z: s.z}; boxes.push(b); make(b); save(); count(); open(b.id); f.name.focus(); return;}});
  bar.hidden = false; boxes.forEach(make); count();

  function update(t, dt, hover) {
    if (drag && drag.on) dragTo(drag.cx, drag.cy);
    const k = reduce ? 1 : 1 - Math.pow(.0005, dt);
    for (const it of items.values()) {const held = drag && drag.on && drag.it === it, h = hover === it.g, p = P(it.b.place), o = cur === it ? 1 : 0;
      it.lift += ((held ? .035 : h ? .012 : 0) - it.lift) * k; const g = it.g.position;
      g.x += (it.b.x - g.x) * k; g.z += (it.b.z - g.z) * k; g.y += (p.y + it.lift - g.y) * k;
      it.open += (o - it.open) * (reduce ? 1 : Math.min(1, dt * 5)); it.lid.rotation.x = -1.15 * it.open; it.inn.visible = it.open > .02; it.inM.emissiveIntensity = .55 * it.open;
      it.glowM.emissiveIntensity = (held || h ? 3 : 1.5) + (reduce ? 0 : Math.sin(t * 1.6 + it.b.id) * .25);}}
  return {update, down, move, up, cancel, open, isBox};
}
