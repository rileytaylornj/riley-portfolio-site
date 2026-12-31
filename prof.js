/* prof.js — on-device load and frame profiler. Loaded only with ?prof in the address.
   It times every loading step, shader compiling, the first frames, the CPU and GPU cost of each frame, long main-thread stalls,
   downloads and graphics memory, then shows a report with a Copy button about 20 seconds after the room opens.
   Nothing here runs for normal visitors. */
const D = window.__diag, T0 = 0;
const longTasks = [];
try {new PerformanceObserver(l => l.getEntries().forEach(e => longTasks.push([e.startTime, e.duration]))).observe({type: 'longtask', buffered: true});} catch (e) {}

// CPU time of each frame (frameStep in index.html calls this)
const cpu = [], gaps = [];let lastT = 0;
window.__profFrame = (ms, n) => {const now = performance.now();if (lastT) gaps.push(now - lastT);lastT = now;cpu.push(ms);};

// GPU time of the room's render, from timer queries where the browser offers them (Chrome on desktop usually does)
const gpu = [];let gpuNote = 'not offered by this browser';
function hookGPU() {
  const R = window.__R, LK = window.__LK;if (!R || !LK) return false;
  const gl = R.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  if (!ext) return true;
  gpuNote = '';const pending = [];const orig = LK.render;
  LK.render = function (...a) {
    let q = null;if (pending.length < 4) {q = gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT, q);}
    const r = orig.apply(this, a);
    if (q) {gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q);}
    while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q0 = pending.shift();if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(q0, gl.QUERY_RESULT) / 1e6);gl.deleteQuery(q0);}
    return r;};
  return true;
}
const hk = setInterval(() => {if (hookGPU()) clearInterval(hk);}, 100);

let openAt = 0, modelsAt = 0, texAt = 0;
const watch = setInterval(() => {
  const now = performance.now(), S = window.S || {};
  if (!openAt && S.loaded) {openAt = now;D.mark('room open');}
  if (openAt && !modelsAt && S.diagInfo) {const m = S.diagInfo().models.split('/');if (m[0] === m[1]) {modelsAt = now;D.mark('models in');}}
  if (openAt && !texAt && S.texFull) {texAt = now;D.mark('sharp textures in');}
  if (openAt && now - openAt > 20000) {clearInterval(watch);report();}
}, 100);

const st = a => {if (!a.length) return '-';const s = [...a].sort((x, y) => x - y), q = p => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return `median ${q(.5).toFixed(1)} ms, 90% ${q(.9).toFixed(1)} ms, worst ${s[s.length - 1].toFixed(0)} ms (${s.length} frames)`;};

function report() {
  const S = window.S || {}, R = window.__R, info = S.diagInfo ? S.diagInfo() : {}, q = S.quality ? S.quality() : {};
  const L = [];
  L.push(`RILEY STUDIO PROFILE  ${new Date().toISOString().slice(0, 16)}`);
  L.push(`device: ${navigator.userAgent.replace(/Mozilla\/5.0 /, '').slice(0, 110)}`);
  L.push(`gpu: ${q.gpu || info.gpu}  | cores ${navigator.hardwareConcurrency}  | screen ${innerWidth}x${innerHeight} @${devicePixelRatio}x`);
  L.push(`quality now: ${['low', 'medium', 'high'][info.tier] || '?'}  | render scale ${info.dpr}x  | shader programs ${info.programs}  | gpu textures ${info.gpuTex}`);
  L.push('');L.push('LOADING (seconds from page start, and how long each step took)');
  const m = D.marks;for (let i = 0; i < m.length; i++) {const d = i + 1 < m.length ? m[i + 1][0] - m[i][0] : 0;L.push(`  ${(m[i][0] / 1000).toFixed(2).padStart(6)}s  ${m[i][1].padEnd(30)} ${d ? '+' + (d / 1000).toFixed(2) + 's' : ''}`);}
  const lt = longTasks.filter(x => x[1] > 200).sort((a, b) => b[1] - a[1]).slice(0, 8);
  L.push('');L.push(`MAIN-THREAD FREEZES over 200 ms: ${longTasks.filter(x => x[1] > 200).length}, total ${(longTasks.reduce((a, x) => a + x[1], 0) / 1000).toFixed(1)}s of stalls over 50 ms`);
  lt.forEach(x => L.push(`  at ${(x[0] / 1000).toFixed(1)}s for ${(x[1] / 1000).toFixed(2)}s`));
  L.push('');L.push('FRAMES after the room opened');
  L.push(`  frame interval: ${st(gaps)}`);L.push(`  CPU per frame:  ${st(cpu)}`);L.push(`  GPU per frame:  ${gpuNote || st(gpu)}`);
  const res = performance.getEntriesByType('resource');let bytes = 0, slow = [];
  res.forEach(r => {bytes += r.transferSize || r.encodedBodySize || 0;slow.push([r.duration, r.name.split('/').slice(-2).join('/')]);});
  slow.sort((a, b) => b[0] - a[0]);
  L.push('');L.push(`DOWNLOADS: ${res.length} files, ${(bytes / 1e6).toFixed(1)} MB (0 MB = from cache)`);
  slow.slice(0, 5).forEach(x => L.push(`  ${(x[0] / 1000).toFixed(2)}s  ${x[1]}`));
  if (performance.memory) L.push(`JS memory: ${(performance.memory.usedJSHeapSize / 1e6).toFixed(0)} MB`);
  if (D.errs.length) {L.push('');L.push('ERRORS: ' + D.errs.join(' | '));}
  show(L.join('\n'));
}

function show(text) {
  console.log(text);
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:12px;z-index:100000;overflow:auto;background:#07050bf2;color:#3cf2b0;border:1px solid #3cf2b066;font:12px/1.5 ui-monospace,Consolas,monospace;padding:16px;white-space:pre-wrap';
  const bar = document.createElement('div');bar.style.cssText = 'display:flex;gap:8px;margin-bottom:12px';
  const b = (t, f) => {const x = document.createElement('button');x.textContent = t;x.style.cssText = 'font:600 12px ui-monospace,monospace;padding:8px 14px;background:#3cf2b0;color:#07050b;border:0;cursor:pointer';x.onclick = f;bar.appendChild(x);return x;};
  const c = b('Copy report', () => {navigator.clipboard.writeText(text).then(() => c.textContent = 'Copied', () => c.textContent = 'Select the text and copy it');});
  b('Close', () => el.remove());
  const pre = document.createElement('div');pre.textContent = text;el.append(bar, pre);document.body.appendChild(el);
}
