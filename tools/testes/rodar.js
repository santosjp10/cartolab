#!/usr/bin/env node
/* CartoLab — testes de regressão dos algoritmos de classificação.
   Extrai as funções do index.html (sem alterá-las), monta cenas sintéticas de verdade conhecida
   e confere exatidão, estimativas de área e limiares. Uso, na raiz do repositório:
     node tools/testes/rodar.js            (todos os testes)
     node tools/testes/rodar.js rf svm     (só os testes cujo nome contém um dos termos)
   Sai com código 1 se algum teste falhar. */
'use strict';
const fs = require('fs'), path = require('path');
const raiz = path.resolve(__dirname, '..', '..');
const src = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');

// ---------- extração das funções pelo nome ----------
function grab(name) {
  const re = new RegExp('(?:^|\\n|;|\\})\\s*function ' + name.replace(/\$/g, '\\$') + '\\(');
  const m = re.exec(src); if (!m) throw new Error('função não encontrada: ' + name);
  const ini = src.indexOf('function ' + name + '(', m.index);
  let p = ini + ('function ' + name + '(').length, dep = 1;
  while (dep) { const c = src[p++]; if (c === '(') dep++; else if (c === ')') dep--; }
  let i = src.indexOf('{', p), d = 0, s = null;
  for (; i < src.length; i++) {
    const c = src[i];
    if (s) { if (c === '\\') { i++; continue } if (c === s) s = null; continue }
    if (c === '"' || c === "'" || c === '`') { s = c; continue }
    if (c === '{') d++; else if (c === '}') { d--; if (!d) break }
  }
  return src.slice(ini, i + 1);
}
const NOMES = (src.match(/const (?:CLS_FNS|SUP_FNS)=\[([^\]]*)\]/g) || []).flatMap(l => l.replace(/^.*\[|\]$/g, '').split(',')).map(s => s.trim()).filter(Boolean);
const EXTRA = ['supRound', 'supAlloc', 'supSampleSize', 'rasSampler', 'rasSamplerSmart'].filter(n => src.includes('function ' + n + '('));
const wasmLinha = (src.match(/\/\*WASM-INICIO\*\/[\s\S]*?\/\*WASM-FIM\*\//) || [''])[0];
const codigo = wasmLinha + '\n' + [...new Set([...NOMES, ...EXTRA])].map(grab).join('\n');
const F_ = new Function(codigo + '\nreturn {' + [...new Set([...NOMES, ...EXTRA])].join(',') + '};')();
Object.assign(globalThis, F_);

// ---------- cenas sintéticas ----------
function rng(seed) { let s = seed >>> 0 || 1; const u = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff }; const g = () => { let a = 0; while (!a) a = u(); return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * u()) }; return { u, g } }
// 6 classes em manchas de Voronoi (40, 25, 15, 10, 7, 3 %), 4 bandas; classes 3 e 4 se confundem
const MU = [[30, 25, 20, 90], [60, 70, 50, 160], [80, 90, 110, 120], [110, 105, 120, 110], [118, 110, 125, 118], [200, 200, 190, 60]], SD = [6, 8, 10, 12, 12, 9];
function cena(W, seed, escala = 1) {
  const H = W, N = W * H, d = 4, K = 6, r = rng(seed), sh = [0.40, 0.25, 0.15, 0.10, 0.07, 0.03], ns = Math.round(W * W / 2500), sx = [], sy = [], sc = [];
  for (let i = 0; i < ns; i++) { sx.push(r.u() * W); sy.push(r.u() * H); let u = r.u(), k = 0; while (u > sh[k] && k < K - 1) { u -= sh[k]; k++ } sc.push(k) }
  const G = 16, cell = W / G, bins = Array.from({ length: G * G }, () => []); for (let i = 0; i < ns; i++) bins[Math.min(G - 1, sy[i] / cell | 0) * G + Math.min(G - 1, sx[i] / cell | 0)].push(i);
  const truth = new Int32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const gx = x / cell | 0, gy = y / cell | 0; let b = -1, bd = 1e18; for (let rr = 0; rr <= 3 && (b < 0 || rr <= 1); rr++) for (let yy = gy - rr; yy <= gy + rr; yy++) for (let xx = gx - rr; xx <= gx + rr; xx++) { if (yy < 0 || xx < 0 || yy >= G || xx >= G) continue; for (const i of bins[yy * G + xx]) { const dd = (sx[i] - x) ** 2 + (sy[i] - y) ** 2; if (dd < bd) { bd = dd; b = i } } } truth[y * W + x] = sc[b] }
  const F = escala === 1 ? new Uint8Array(N * d) : new Float32Array(N * d), M = new Uint8Array(N).fill(1);
  for (let i = 0; i < N; i++) { const k = truth[i]; for (let a = 0; a < d; a++) { let v = Math.round(MU[k][a] + SD[k] * r.g()); v = v < 0 ? 0 : v > 255 ? 255 : v; F[i * d + a] = escala === 1 ? v : v * escala } }
  return { W, H, N, d, K, truth, F, M, r }
}
// amostras: quadrados puros de 9 × 9 pixels, 25 por classe; 30 % dos polígonos para validação
function amostras(c, seed = 13) {
  const { W, H, d, K, truth, F } = c, r = rng(seed), per = Array.from({ length: K }, () => []); let pid = 0;
  for (let k = 0; k < K; k++) { let got = 0, t = 0; while (got < 25 && t++ < 50000) { const x = 4 + Math.floor(r.u() * (W - 9)), y = 4 + Math.floor(r.u() * (H - 9)); let ok = true; for (let dy = -4; dy <= 4 && ok; dy++) for (let dx = -4; dx <= 4; dx++) if (truth[(y + dy) * W + x + dx] !== k) { ok = false; break } if (!ok) continue; pid++; got++; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) per[k].push([(y + dy) * W + x + dx, pid, x, y]) } }
  let n = 0; per.forEach(a => n += a.length); const X = new Float64Array(n * d), y = new Int32Array(n), poly = new Int32Array(n), px = new Int32Array(n), cx = new Float64Array(n), cy = new Float64Array(n); let i = 0;
  per.forEach((a, k) => { for (const [p, id, x0, y0] of a) { for (let b = 0; b < d; b++) X[i * d + b] = F[p * d + b]; y[i] = k; poly[i] = id; px[i] = p; cx[i] = x0; cy[i] = y0; i++ } });
  const tr = [], va = []; for (let k = 0; k < K; k++) { const ids = [...new Set(Array.from(poly.filter((_, q) => y[q] === k)))]; for (let a = ids.length - 1; a > 0; a--) { const j = Math.floor(r.u() * (a + 1));[ids[a], ids[j]] = [ids[j], ids[a]] } const vs = new Set(ids.slice(0, Math.round(ids.length * 0.3))); for (let q = 0; q < n; q++) if (y[q] === k) (vs.has(poly[q]) ? va : tr).push(q) }
  const pack = a => { const Xo = new Float64Array(a.length * d), yo = new Int32Array(a.length); a.forEach((q, j) => { for (let b = 0; b < d; b++) Xo[j * d + b] = X[q * d + b]; yo[j] = y[q] }); return { X: Xo, y: yo, n: a.length } };
  return { X, y, n, poly, px, cx, cy, T: pack(tr), V: pack(va), tr, va }
}
function exatidaoReal(codes, c) { const { N, K, truth } = c; const m = Array.from({ length: K + 1 }, () => new Array(K).fill(0)); let ok = 0, n = 0; for (let i = 0; i < N; i++) { if (!codes[i]) continue; n++; if (codes[i] - 1 === truth[i]) ok++; if (codes[i] <= K + 1) m[codes[i] - 1][truth[i]]++ } const cols = m[0].map((_, j) => m.reduce((a, r) => a + r[j], 0)); return { oa: ok / n, pa: m.slice(0, K).map((r, k) => r[k] / cols[k]) } }
function pontos(codes, c, nPor, seed = 99) { const { N, truth } = c, r = rng(seed), Kc = codes.reduce((m, v) => v > m ? v : m, 0), by = Array.from({ length: Kc }, () => []); for (let i = 0; i < N; i++) if (codes[i]) by[codes[i] - 1].push(i); const ref = [], pred = []; by.forEach((a, k) => { for (let q = 0; q < Math.min(nPor, a.length); q++) { const j = q + Math.floor(r.u() * (a.length - q));[a[q], a[j]] = [a[j], a[q]]; ref.push(truth[a[q]]); pred.push(k) } }); return { ref, pred, cnt: by.map(a => a.length), K: Kc } }

// ---------- testes ----------
const T = [];
const teste = (nome, fn) => T.push({ nome, fn });
const C1 = cena(600, 42), A1 = amostras(C1);

teste('segmentação + Isoseg: pureza ≥ 0,90', () => { const s = clsSegment(C1.F, C1.M, C1.W, C1.H, C1.d, 12, 20); const r = clsRunIsoseg(C1.F, s.labels, s.n, C1.d, 0.95); return { ok: pureza(r.codes, C1) >= 0.90 && r.K >= 4 && r.K <= 20, info: `${s.n} regiões, ${r.K} classes, pureza ${pureza(r.codes, C1).toFixed(3)}` } });
teste('K-médias por pixel: pureza ≥ 0,90', () => { const r = clsRunKmeansPixels(C1.F, C1.M, C1.N, C1.d, 10, 40); return { ok: pureza(r.codes, C1) >= 0.90, info: `pureza ${pureza(r.codes, C1).toFixed(3)}` } });
function pureza(codes, c) { const m = new Map(); for (let i = 0; i < c.N; i++) { const k = codes[i]; if (!k) continue; let v = m.get(k); if (!v) { v = new Float64Array(c.K); m.set(k, v) } v[c.truth[i]]++ } let ok = 0, n = 0; for (const v of m.values()) { ok += Math.max(...v); n += v.reduce((a, b) => a + b, 0) } return ok / n }

const LIMIARES = { mindist: 0.90, maxver: 0.90, rf: 0.92, svm: 0.90 };
for (const met of Object.keys(LIMIARES)) {
  teste(`${met}: exatidão real ≥ ${LIMIARES[met]} e viés da estimativa de Olofsson ≤ 1,5 ponto`, () => {
    const r = supRun(met, A1.T.X, A1.T.y, A1.T.n, A1.V.X, A1.V.y, A1.V.n, C1.d, C1.K, { trees: 60, C: 10 }, C1.F, C1.M, C1.N, null);
    // viés da estimativa: média de 20 sorteios de 50 pontos por classe
    const real = exatidaoReal(r.codes, C1); let me = 0, mb = 0, ci = 0; for (let s = 0; s < 20; s++) { const pt = pontos(r.codes, C1, 50, 500 + s), a = supAccuracy(pt.ref, pt.pred, pt.K), o = supOlofsson(a.m, pt.cnt, 1); me += o.oa / 20; mb += a.oa / 20; ci += o.oaCI / 20 }
    const dif = Math.abs(me - real.oa); return { ok: real.oa >= LIMIARES[met] && dif <= 0.015, info: `real ${(real.oa * 100).toFixed(1)} %, estimada ${(me * 100).toFixed(1)} (IC médio ± ${(ci * 100).toFixed(1)}), sem ponderação ${(mb * 100).toFixed(1)}` }
  });
}
teste('MaxVer com limiar 99 %: classe não treinada rejeitada, demais ≤ 2 %', () => {
  const keep = []; for (let q = 0; q < A1.T.n; q++) if (A1.T.y[q] !== 5) keep.push(q); const X = new Float64Array(keep.length * 4), y = new Int32Array(keep.length); keep.forEach((q, j) => { for (let b = 0; b < 4; b++) X[j * 4 + b] = A1.T.X[q * 4 + b]; y[j] = A1.T.y[q] });
  const mdl = supTrain('maxver', X, y, keep.length, 4, 5, { thr: clsChi2Inv(0.99, 4) }, null), r = supPredict(mdl, C1.F, C1.M, C1.N, 4, null); let r5 = 0, n5 = 0, ro = 0, no = 0; for (let i = 0; i < C1.N; i++) { const rj = r.codes[i] === 6; if (C1.truth[i] === 5) { n5++; r5 += rj } else { no++; ro += rj } }
  return { ok: r5 / n5 >= 0.95 && ro / no <= 0.02, info: `ausente rejeitada ${(r5 / n5 * 100).toFixed(1)} %, demais ${(ro / no * 100).toFixed(2)} %` }
});
teste('Olofsson: IC 95 % da exatidão global cobre o valor real (≥ 90 % de 120 sorteios)', () => {
  const r = supRun('maxver', A1.T.X, A1.T.y, A1.T.n, null, null, 0, C1.d, C1.K, {}, C1.F, C1.M, C1.N, null), real = exatidaoReal(r.codes, C1); let cob = 0;
  for (let s = 0; s < 120; s++) { const pt = pontos(r.codes, C1, 50, 1000 + s), a = supAccuracy(pt.ref, pt.pred, pt.K), o = supOlofsson(a.m, pt.cnt, 1); if (Math.abs(o.oa - real.oa) <= o.oaCI) cob++ }
  return { ok: cob / 120 >= 0.90, info: `cobertura ${(cob / 120 * 100).toFixed(1)} %` }
});
if (typeof supAlloc === 'function') teste('plano amostral: alocação com mínimo e tamanho da amostra', () => { const a = supAlloc([400000, 250000, 150000, 100000, 70000, 30000], 'pmin', { n: 600, min: 50 }).a, n = supSampleSize([.4, .25, .15, .1, .07, .03], [.95, .9, .85, .8, .7, .6], 0.01); return { ok: a.reduce((s, v) => s + v, 0) === 600 && Math.min(...a) === 50 && n > 800 && n < 1000, info: `alocação ${a.join('/')}, n = ${n}` } });
if (typeof rasSamplerSmart === 'function') teste('reamostragem: bilinear reproduz rampa; agregação faz média', () => {
  const W = 50, A = new Float32Array(W * W); for (let r = 0; r < W; r++) for (let c = 0; c < W; c++) A[r * W + c] = c * 20 + 10; const up = rasSamplerSmart({ ras: { W, H: W, x0: 0, y0: 1000, rx: 20, ry: 20, bands: [A] } }, 0, { W: 100, H: 100, x0: 0, y0: 1000, rx: 10, ry: 10 }, false);
  let e = 0, n = 0; for (let y = 2; y < 98; y++) for (let x = 2; x < 98; x++) { e += Math.abs(up[y * 100 + x] - (x + 0.5) * 10); n++ }
  const B = new Float32Array(100 * 100); for (let r = 0; r < 100; r++) for (let c = 0; c < 100; c++) B[r * 100 + c] = (r + c) % 2 ? 100 : 0; const dn = rasSamplerSmart({ ras: { W: 100, H: 100, x0: 0, y0: 1000, rx: 10, ry: 10, bands: [B] } }, 0, { W: 50, H: 50, x0: 0, y0: 1000, rx: 20, ry: 20 }, false);
  return { ok: e / n < 0.01 && dn[0] === 50, info: `erro bilinear ${(e / n).toFixed(3)} m, média ${dn[0]}` }
});

// reflectância: a mesma cena multiplicada por 0,0004 (valores de 0 a ~0,1), em Float32
const ESC = 0.0004, C2 = cena(600, 42, ESC), A2 = amostras(C2);
for (const met of ['maxver', 'rf', 'mindist']) teste(`reflectância: ${met} equivale ao mesmo dado em 0–255 (diferença ≤ 0,5 ponto)`, () => {
  const a = supRun(met, A1.T.X, A1.T.y, A1.T.n, null, null, 0, 4, 6, { trees: 60 }, C1.F, C1.M, C1.N, null), b = supRun(met, A2.T.X, A2.T.y, A2.T.n, null, null, 0, 4, 6, { trees: 60, floor: ESC * ESC }, C2.F, C2.M, C2.N, null);
  const oa = exatidaoReal(a.codes, C1).oa, ob = exatidaoReal(b.codes, C2).oa; return { ok: Math.abs(oa - ob) <= 0.005, info: `0–255 ${(oa * 100).toFixed(2)} %, reflectância ${(ob * 100).toFixed(2)} %` } });
teste('reflectância: segmentação e Isoseg com similaridade convertida', () => { const s = clsSegment(C2.F, C2.M, C2.W, C2.H, 4, 12 * ESC, 20), r = clsRunIsoseg(C2.F, s.labels, s.n, 4, 0.95, ESC * ESC); const pz = pureza(r.codes, C2); return { ok: pz >= 0.90 && r.K >= 4 && r.K <= 20, info: `${s.n} regiões, ${r.K} classes, pureza ${pz.toFixed(3)}` } });

// classificadores da versão 3.4
const LIM2 = { mahal: 0.90, knn: 0.90, sam: 0.75 };
for (const met of Object.keys(LIM2)) teste(`${met}: exatidão real ≥ ${LIM2[met]}`, () => { const t0 = Date.now(), r = supRun(met, (met === 'sam' ? A2 : A1).T.X, (met === 'sam' ? A2 : A1).T.y, A1.T.n, null, null, 0, 4, 6, { k: 5, floor: met === 'sam' ? ESC * ESC : 1 }, (met === 'sam' ? C2 : C1).F, C1.M, C1.N, null), oa = exatidaoReal(r.codes, C1).oa; return { ok: oa >= LIM2[met], info: `real ${(oa * 100).toFixed(1)} % (${((Date.now() - t0) / 1000).toFixed(1)} s)` } });
teste('paralelepípedo (± 2 desvios): exatidão dos classificados ≥ 0,90 e rejeição ≤ 15 %', () => { const r = supRun('paral', A1.T.X, A1.T.y, A1.T.n, null, null, 0, 4, 6, { pk: 2 }, C1.F, C1.M, C1.N, null); let rej = 0; for (let i = 0; i < C1.N; i++) if (r.codes[i] === 7) rej++; const ok2 = new Int32Array(C1.N); for (let i = 0; i < C1.N; i++) ok2[i] = r.codes[i] === 7 ? 0 : r.codes[i]; const oa = exatidaoReal(ok2, C1).oa; return { ok: oa >= 0.90 && rej / C1.N <= 0.15, info: `exatidão ${(oa * 100).toFixed(1)} %, não classificados ${(rej / C1.N * 100).toFixed(1)} %` } });
teste('SAM: ângulo máximo rejeita a classe não treinada', () => { const keep = []; for (let q = 0; q < A2.T.n; q++) if (A2.T.y[q] !== 0) keep.push(q); const X = new Float64Array(keep.length * 4), y = new Int32Array(keep.length); keep.forEach((q, j) => { for (let b = 0; b < 4; b++) X[j * 4 + b] = A2.T.X[q * 4 + b]; y[j] = A2.T.y[q] - 1 }); const mdl = supTrain('sam', X, y, keep.length, 4, 5, { thr: 0.1 }, null), r = supPredict(mdl, C2.F, C2.M, C2.N, 4, null); let a = 0, na = 0; for (let i = 0; i < C2.N; i++) if (C2.truth[i] === 0) { na++; if (r.codes[i] === 6) a++ } return { ok: a / na >= 0.9, info: `classe ausente rejeitada ${(a / na * 100).toFixed(1)} %` } });
teste('Bhattacharyya por regiões: exatidão real ≥ 0,90', () => { const s = clsSegment(C1.F, C1.M, C1.W, C1.H, 4, 12, 20), r = supBhatRun(C1.F, s.labels, s.n, 4, A1.T.X, A1.T.y, A1.T.n, 6, 1, null), codes = new Int32Array(C1.N); for (let i = 0; i < C1.N; i++) codes[i] = s.labels[i] < 0 ? 0 : r.codes[s.labels[i]]; const oa = exatidaoReal(codes, C1).oa; return { ok: oa >= 0.90, info: `real ${(oa * 100).toFixed(1)} %` } });

// validação cruzada espacial, ajuste, calibração e probabilidades
function dobras(A, nf, B) { const ids = [...new Set(Array.from(A.poly))], r = rng(31), blk = new Map(); for (let i = 0; i < A.n; i++) { const k = Math.floor(A.cx[i] / B) + '_' + Math.floor(A.cy[i] / B); if (!blk.has(k)) blk.set(k, nf ? blk.size % nf : 0) } const fold = new Int32Array(A.n); for (let i = 0; i < A.n; i++) fold[i] = blk.get(Math.floor(A.cx[i] / B) + '_' + Math.floor(A.cy[i] / B)); return fold }
teste('validação cruzada espacial (5 dobras): média próxima da exatidão média das classes', () => { const fold = dobras(A1, 5, 120), r = supCV('maxver', A1.X, A1.y, A1.n, 4, 6, {}, fold, 5, A1.cx, A1.cy, A1.poly, 0, null), pa = exatidaoReal(supRun('maxver', A1.X, A1.y, A1.n, null, null, 0, 4, 6, {}, C1.F, C1.M, C1.N, null).codes, C1).pa, real = pa.reduce((s, v) => s + v, 0) / pa.length; return { ok: r.nf >= 4 && Math.abs(r.mean - real) <= 0.04 && r.sd != null, info: `validação cruzada ${(r.mean * 100).toFixed(1)} ± ${(r.sd * 100).toFixed(1)} % em ${r.nf} dobras; média real das classes (amostras equilibradas) ${(real * 100).toFixed(1)} %` } });
teste('validação cruzada com zona de exclusão roda e mantém dobras', () => { const fold = dobras(A1, 5, 120), r = supCV('mindist', A1.X, A1.y, A1.n, 4, 6, {}, fold, 5, A1.cx, A1.cy, A1.poly, 30, null); return { ok: r.nf >= 3, info: `${r.nf} dobras, exatidão ${(r.mean * 100).toFixed(1)} %` } });
teste('ajuste do k-NN pela validação cruzada escolhe k ≥ 3', () => { const fold = dobras(A1, 5, 120), g = [1, 3, 9, 25].map(k => ({ k })), r = supTune('knn', A1.X, A1.y, A1.n, 4, 6, {}, fold, 5, A1.cx, A1.cy, A1.poly, 0, g, null), b = r.filter(x => x.mean != null).sort((a, c) => c.mean - a.mean)[0]; return { ok: b.g.k >= 3, info: r.map(x => `k=${x.g.k}: ${(x.mean * 100).toFixed(1)} %`).join(', ') } });
teste('SVM com Platt: probabilidade média ≈ exatidão (diferença ≤ 5 pontos)', () => { const r = supRun('svm', A1.T.X, A1.T.y, A1.T.n, A1.V.X, A1.V.y, A1.V.n, 4, 6, { C: 10, probs: true }, C1.F, C1.M, C1.N, null); let ok = 0, sp = 0; for (let i = 0; i < C1.N; i++) { sp += r.conf[i]; if (r.codes[i] - 1 === C1.truth[i]) ok++ } let sm = 0; for (let k = 0; k < 6; k++) sm += r.probs[k]; return { ok: Math.abs(sp / C1.N - ok / C1.N) <= 0.05 && Math.abs(sm - 1) < 1e-4, info: `confiança média ${(sp / C1.N * 100).toFixed(1)} %, exatidão ${(ok / C1.N * 100).toFixed(1)} %` } });
teste('Random Forest: importância por permutação e árvores equilibradas', () => { const r = supRun('rf', A1.T.X, A1.T.y, A1.T.n, A1.V.X, A1.V.y, A1.V.n, 4, 6, { trees: 40, perm: true, bal: true }, C1.F, C1.M, C1.N, null), oa = exatidaoReal(r.codes, C1).oa; return { ok: r.impP && r.impP.imp.length === 4 && r.impP.imp.some(v => v > 0.01) && oa >= 0.9, info: `exatidão ${(oa * 100).toFixed(1)} %, permutação ${r.impP.imp.map(v => (v * 100).toFixed(1)).join(' / ')} p.p.` } });

// ISODATA e escolha de K
teste('ISODATA por pixel: pureza ≥ 0,90 e K final entre K₀/2 e 2·K₀', () => { const r = clsRunIsodata(C1.F, C1.M, C1.N, 4, { k: 8, sMax: 12, dMin: 15, pMin: 0.005, maxIt: 20 }, null, 0, null), pz = pureza(r.codes, C1); return { ok: pz >= 0.90 && r.K >= 4 && r.K <= 16, info: `${r.K} classes, pureza ${pz.toFixed(3)}` } });
teste('ISODATA junta grupos: K₀ = 20 termina com menos classes', () => { const r = clsRunIsodata(C1.F, C1.M, C1.N, 4, { k: 20, sMax: 30, dMin: 25, pMin: 0.005, maxIt: 20 }, null, 0, null); return { ok: r.K < 20 && pureza(r.codes, C1) >= 0.85, info: `${r.K} classes, pureza ${pureza(r.codes, C1).toFixed(3)}` } });
teste('K-médias com 5 inicializações: inércia ≤ a de 1 inicialização', () => { const m = 20000, X = new Float64Array(m * 4); for (let i = 0; i < m; i++) for (let a = 0; a < 4; a++) X[i * 4 + a] = C1.F[(i * 17 % C1.N) * 4 + a]; const w = new Float64Array(m).fill(1), I1 = clsInertia(X, w, m, 4, clsKmeans(X, w, m, 4, 8, 40, null, 1), 8), I5 = clsInertia(X, w, m, 4, clsKmeans(X, w, m, 4, 8, 40, null, 5), 8); return { ok: I5 <= I1 + 1e-6, info: `inércia ${I1.toFixed(0)} → ${I5.toFixed(0)}` } });
teste('escolha de K: a silhueta aponta entre 4 e 8 grupos (6 classes na cena)', () => { const r = clsKScan(C1.F, C1.M, C1.N, 4, 2, 10, null), b = r.reduce((a, x) => x.sil > a.sil ? x : a, r[0]); return { ok: b.k >= 4 && b.k <= 8, info: r.map(x => `${x.k}:${x.sil.toFixed(2)}`).join(' ') } });

// modelo salvo: gravar em JSON e reaplicar dá exatamente o mesmo mapa
const linha = n => { const i = src.indexOf('const ' + n + '='); return src.slice(i, src.indexOf('\n', i)) };
const { mdlPack, mdlUnpack } = new Function(linha('mdlPack') + '\n' + linha('mdlUnpack') + '\nreturn {mdlPack, mdlUnpack};')();
for (const met of ['rf', 'svm', 'knn', 'maxver', 'paral', 'gbt', 'mlp']) teste(`modelo salvo (${met}): JSON reaplicado reproduz o mapa`, () => { const r = supRun(met, A1.T.X, A1.T.y, A1.T.n, A1.V.X, A1.V.y, A1.V.n, 4, 6, { trees: 30, keep: true, k: 5 }, C1.F, C1.M, C1.N, null), js = mdlPack(r.mdl), m2 = mdlUnpack(js), r2 = supApply(m2, C1.F, C1.M, C1.N, 4, false, null); let dif = 0; for (let i = 0; i < C1.N; i++) if (r.codes[i] !== r2.codes[i]) dif++; return { ok: dif === 0, info: `${(js.length / 1048576).toFixed(2)} MB, ${dif} pixels diferentes` } });

// WebAssembly: os núcleos dão o mesmo mapa que o JavaScript, e mais rápido
for (const met of ['maxver', 'mahal', 'mindist', 'sam', 'rf', 'gbt', 'mlp']) teste(`WebAssembly (${met}): mesmo mapa que o JavaScript`, () => {
  const AA = met === 'sam' ? A2 : A1, CC = met === 'sam' ? C2 : C1, mdl = supTrain(met, AA.T.X, AA.T.y, AA.T.n, 4, 6, { trees: 40, thr: met === 'sam' ? 0.1 : met === 'rf' ? 0 : clsChi2Inv(0.99, 4), floor: met === 'sam' ? ESC * ESC : 1 }, null);
  let t0 = Date.now(); const w = supPredictWasm(mdl, CC.F, CC.M, CC.N, 4, null), tw = Date.now() - t0; globalThis.SUP_NO_WASM = true; t0 = Date.now(); const j = supPredict(mdl, CC.F, CC.M, CC.N, 4, null), tj = Date.now() - t0; globalThis.SUP_NO_WASM = false;
  if (!w) return { ok: false, info: 'módulo WebAssembly não carregou' }; let dc = 0, dk = 0; for (let i = 0; i < CC.N; i++) { if (w.codes[i] !== j.codes[i]) dc++; const a = w.conf[i], b = j.conf[i]; if (!(a === b || (a !== a && b !== b) || Math.abs(a - b) < 1e-4)) dk++ }
  return { ok: dc <= CC.N * 1e-5 && dk <= CC.N * 1e-4, info: `${dc} códigos e ${dk} confianças diferentes; JavaScript ${tj} ms, WebAssembly ${tw} ms (${(tj / Math.max(1, tw)).toFixed(1)}×)` } });

// gradient boosting e rede neural (v4.0)
for (const met of ['gbt', 'mlp']) teste(`${met === 'gbt' ? 'gradient boosting' : 'rede neural MLP'}: exatidão real ≥ 0,92 e probabilidades somam 1`, () => { const t0 = Date.now(), r = supRun(met, A1.T.X, A1.T.y, A1.T.n, A1.V.X, A1.V.y, A1.V.n, 4, 6, { keep: true, probs: true }, C1.F, C1.M, C1.N, null), oa = exatidaoReal(r.codes, C1).oa; let mx = 0; for (let i = 0; i < C1.N; i += 97) { let s = 0; for (let k = 0; k < 6; k++)s += r.probs[i * 6 + k]; mx = Math.max(mx, Math.abs(s - 1)) }
  return { ok: oa >= 0.92 && mx < 1e-4, info: `exatidão real ${(oa * 100).toFixed(1)} %, ${met === 'gbt' ? r.mdl.rounds + ' rodadas' : r.mdl.epochs + ' épocas'}, |Σp − 1| ≤ ${mx.toExponential(1)} (${((Date.now() - t0) / 1000).toFixed(1)} s)` } });
teste('gradient boosting: parada antecipada e importância das bandas somando 1', () => { const m = supTrain('gbt', A1.T.X, A1.T.y, A1.T.n, 4, 6, { gbRounds: 400 }, null), s = Array.from(m.imp).reduce((a, b) => a + b, 0); return { ok: m.rounds < 400 && Math.abs(s - 1) < 1e-9, info: `parou em ${m.rounds} de 400 rodadas; importância ${Array.from(m.imp).map(v => v.toFixed(2)).join(' / ')}` } });

// segmentação SLIC e multirresolução (v4.0)
function conexo(lab, W, H) { const N = W * H, vis = new Uint8Array(N), q = new Int32Array(N), visto = new Set(); let bad = 0; for (let s = 0; s < N; s++) { if (lab[s] < 0 || vis[s]) continue; if (visto.has(lab[s])) { bad++; } visto.add(lab[s]); let h = 0, t = 0; q[t++] = s; vis[s] = 1; while (h < t) { const p = q[h++], x = p % W; for (const n of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (n >= 0 && n < N && !vis[n] && lab[n] === lab[s]) { vis[n] = 1; q[t++] = n } } } return bad }
function purezaSeg(lab, n, C) { const cnt = new Map(); for (let i = 0; i < C.N; i++) { const r = lab[i]; if (r < 0) continue; const k = r * 16 + C.truth[i]; cnt.set(k, (cnt.get(k) || 0) + 1) } const mx = new Float64Array(n); for (const [k, v] of cnt) { const r = Math.floor(k / 16); if (v > mx[r]) mx[r] = v } let s = 0, nv = 0; for (let r = 0; r < n; r++) s += mx[r]; for (let i = 0; i < C.N; i++) if (lab[i] >= 0) nv++; return s / nv }
teste('SLIC: superpixels conexos, tamanho próximo do pedido e pureza ≥ 0,95', () => { const r = clsSLIC(C1.F, C1.M, C1.W, C1.H, 4, 12, 20, null), bad = conexo(r.labels, C1.W, C1.H), pz = purezaSeg(r.labels, r.n, C1), med = C1.N / r.n; return { ok: !bad && pz >= 0.95 && med > 12 * 12 * 0.6 && med < 12 * 12 * 1.6, info: `${r.n} superpixels, média ${med.toFixed(0)} px (pedido 144), pureza ${pz.toFixed(3)}, regiões desconexas ${bad}` } });
teste('multirresolução: escala maior dá menos regiões; regiões conexas e pureza ≥ 0,95', () => { const W = 160, H = 160, d = 4, Fs = new Uint8Array(W * H * d), Ms = new Uint8Array(W * H).fill(1), sub = { W, H, N: W * H, truth: new Int32Array(W * H) }; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, j = y * C1.W + x; sub.truth[i] = C1.truth[j]; for (let k = 0; k < d; k++) Fs[i * d + k] = C1.F[j * d + k] }
  const a = clsMRS(Fs, Ms, W, H, d, 4, 0.1, 0.5, 1, null), b = clsMRS(Fs, Ms, W, H, d, 30, 0.1, 0.5, 1, null), pa = purezaSeg(a.labels, a.n, sub), pb = purezaSeg(b.labels, b.n, sub), bad = conexo(a.labels, W, H) + conexo(b.labels, W, H);
  return { ok: b.n < a.n && !bad && pb >= 0.95, info: `escala 4: ${a.n} regiões (pureza ${pa.toFixed(3)}); escala 30: ${b.n} regiões (pureza ${pb.toFixed(3)}); desconexas ${bad}` } });
teste('multirresolução: peso da forma maior dá regiões mais compactas', () => { const W = 120, H = 120, d = 4, Fs = new Uint8Array(W * H * d), Ms = new Uint8Array(W * H).fill(1); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < d; k++) Fs[(y * W + x) * d + k] = C1.F[(y * C1.W + x) * d + k];
  const ind = r => { const n = r.n, per = new Float64Array(n), ar = new Float64Array(n); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, a = r.labels[i]; ar[a]++; if (x === 0 || r.labels[i - 1] !== a) per[a]++; if (x === W - 1 || r.labels[i + 1] !== a) per[a]++; if (y === 0 || r.labels[i - W] !== a) per[a]++; if (y === H - 1 || r.labels[i + W] !== a) per[a]++ } let s = 0; for (let k = 0; k < n; k++) s += per[k] / (4 * Math.sqrt(ar[k])); return s / n };
  const a = clsMRS(Fs, Ms, W, H, d, 40, 0, 0.5, 1, null), b = clsMRS(Fs, Ms, W, H, d, 40, 0.7, 0.9, 1, null), ia = ind(a), ib = ind(b); return { ok: ib < ia, info: `índice de forma médio (1 = quadrado): só cor ${ia.toFixed(2)} (${a.n} regiões); forma 0,7 ${ib.toFixed(2)} (${b.n} regiões)` } });

// transformações espectrais (v4.0): PCA, Tasseled Cap e mistura
const TXF = new Function(['txEig', 'txInv', 'txPCAStats', 'txPop', 'txMixPrep', 'txMixPix', 'txTCApply'].map(grab).join('\n') + '\n' + (src.match(/const TC_SETS=\{[\s\S]*?\}\};/) || [''])[0] + '\nreturn {txEig,txInv,txPCAStats,txPop,txMixPrep,txMixPix,txTCApply,TC_SETS};')();
teste('PCA: autovalores e autovetores de matriz conhecida', () => { const d = 4, R = rng(7), Q = []; // matriz C = V·diag(λ)·Vᵀ com V ortogonal aleatória
  for (let k = 0; k < d; k++) { let v = [...Array(d)].map(() => R.g()); for (const u of Q) { const p = v.reduce((s, x, i) => s + x * u[i], 0); v = v.map((x, i) => x - p * u[i]) } const n = Math.hypot(...v); Q.push(v.map(x => x / n)) }
  const lam = [9, 4, 1, 0.25], C = new Float64Array(d * d); for (let a = 0; a < d; a++) for (let b = 0; b < d; b++) C[a * d + b] = Q.reduce((s, v, k) => s + lam[k] * v[a] * v[b], 0);
  const e = TXF.txEig(C, d); const dl = Math.max(...e.val.map((x, k) => Math.abs(x - lam[k]))), dv = Math.max(...e.vec.map((v, k) => 1 - Math.abs(v.reduce((s, x, i) => s + x * Q[k][i], 0))));
  return { ok: dl < 1e-9 && dv < 1e-9, info: `erro máximo: autovalor ${dl.toExponential(1)}, vetor ${dv.toExponential(1)}` } });
teste('PCA: componentes da cena sintética não correlacionados e variância preservada', () => { const N = C1.N, d = 4, B = [...Array(d)].map((_, k) => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = C1.F[i * d + k]; return a });
  const st = TXF.txPCAStats(B, N, false, x => x !== x, 1e7), e = TXF.txEig(st.C, d), P = e.vec.map(v => { const o = new Float64Array(N); for (let i = 0; i < N; i++) { let t = 0; for (let k = 0; k < d; k++) t += v[k] * (B[k][i] - st.mean[k]); o[i] = t } return o });
  const cov = (x, y) => { let s = 0; for (let i = 0; i < N; i++) s += x[i] * y[i]; return s / (N - 1) }; let mx = 0; for (let a = 0; a < d; a++) for (let b = a + 1; b < d; b++) mx = Math.max(mx, Math.abs(cov(P[a], P[b])) / Math.sqrt(cov(P[a], P[a]) * cov(P[b], P[b])));
  const tr = [0, 1, 2, 3].reduce((s, k) => s + st.C[k * d + k], 0), sv = e.val.reduce((s, x) => s + x, 0);
  return { ok: mx < 1e-6 && Math.abs(tr - sv) / tr < 1e-9, info: `correlação máxima entre componentes ${mx.toExponential(1)}; CP1 explica ${(e.val[0] / sv * 100).toFixed(1)} %` } });
teste('Tasseled Cap: coeficientes transcritos formam eixos quase ortonormais', () => { const out = []; let ok = true;
  for (const [k, s] of Object.entries(TXF.TC_SETS)) { const V = [s.B, s.G, s.W]; if (V.some(v => v.length !== s.bands.length)) { ok = false; out.push(k + ': tamanho'); continue } const nr = V.map(v => Math.hypot(...v)), dt = [[0, 1], [0, 2], [1, 2]].map(([a, b]) => V[a].reduce((t, x, i) => t + x * V[b][i], 0) / (nr[a] * nr[b]));
    const pior = Math.max(...nr.map(n => Math.abs(n - 1)), ...dt.map(Math.abs)); if (pior > 0.03) ok = false; out.push(`${k} ${pior.toFixed(3)}`) }
  return { ok, info: 'maior desvio (norma − 1 ou cosseno): ' + out.join(', ') } });
teste('Tasseled Cap: aplicação por banda igual ao produto escalar', () => { const s = TXF.TC_SETS.s2, N = 500, R = rng(3), bands = s.bands.map(() => Float32Array.from({ length: N }, () => 1000 + 3000 * R.u())); bands[10] = null;
  const o = TXF.txTCApply(s, bands, N, 0.0001, -0.1, x => x !== x, 0); let mx = 0; for (let i = 0; i < N; i++) { let b = 0; for (let j = 0; j < 13; j++) if (bands[j]) b += s.B[j] * (bands[j][i] * 0.0001 - 0.1); mx = Math.max(mx, Math.abs(b - o[0][i])) } return { ok: mx < 1e-5, info: `diferença máxima ${mx.toExponential(1)}` } });
for (const modo of ['livre', 'soma1', 'total']) teste(`mistura espectral (${modo}): recupera as frações de pixels sintéticos`, () => { const d = 6, m = 3, R = rng(11), E = new Float64Array(m * d);
  const esp = [[0.03, 0.06, 0.04, 0.45, 0.25, 0.12], [0.12, 0.16, 0.22, 0.28, 0.35, 0.30], modo === 'livre' ? [0.25, 0.22, 0.20, 0.15, 0.08, 0.05] : [0.01, 0.01, 0.01, 0.02, 0.01, 0.01]]; /* sem restrição, a sombra (espectro quase nulo) não é identificável */ esp.forEach((e, a) => e.forEach((t, k) => E[a * d + k] = t));
  const pr = TXF.txMixPrep(E, m, d, modo), y = new Float64Array(d), f = new Float64Array(m); let mx = 0, sm = 0;
  for (let q = 0; q < 2000; q++) { let a = R.u(), b = R.u() * (1 - a); const fr = [a, b, 1 - a - b]; for (let k = 0; k < d; k++) { y[k] = 0; for (let j = 0; j < m; j++) y[k] += fr[j] * E[j * d + k]; y[k] += 0.002 * R.g() } TXF.txMixPix(pr, y, f); mx = Math.max(mx, ...fr.map((t, j) => Math.abs(t - f[j]))); if (modo !== 'livre') sm = Math.max(sm, Math.abs(f[0] + f[1] + f[2] - 1)) }
  return { ok: mx < 0.12 && sm < 1e-9, info: `erro máximo da fração ${mx.toFixed(3)} (ruído 0,002)${modo !== 'livre' ? `, soma − 1 ≤ ${sm.toExponential(1)}` : ''}` } });
teste('mistura FCLS: igual a um otimizador por força bruta e nunca negativa', () => { const d = 4, m = 3, R = rng(5), E = Float64Array.from({ length: m * d }, () => R.u()), pr = TXF.txMixPrep(E, m, d, 'total'), y = new Float64Array(d), f = new Float64Array(m); let pior = 0, neg = 0;
  for (let q = 0; q < 300; q++) { for (let k = 0; k < d; k++) y[k] = R.u() * 1.2; const e = TXF.txMixPix(pr, y, f); if (f.some(t => t < 0)) neg++;
    let best = Infinity; for (let a = 0; a <= 400; a++) for (let b = 0; b <= 400 - a; b++) { const x = [a / 400, b / 400, 1 - (a + b) / 400]; let r2 = 0; for (let k = 0; k < d; k++) { let t = y[k]; for (let j = 0; j < m; j++) t -= x[j] * E[j * d + k]; r2 += t * t } best = Math.min(best, r2) }
    pior = Math.max(pior, e - Math.sqrt(best / d)) }
  return { ok: pior <= 1e-6 && !neg, info: `RMSE do FCLS acima do melhor da grade: ${pior.toExponential(1)}; frações negativas: ${neg}` } });

// ---------- execução ----------
module.exports = { cena, amostras, exatidaoReal, pontos, pureza, teste, T, C1, A1 };
if (require.main === module) {
  const filtro = process.argv.slice(2); let falhas = 0;
  for (const t of T) {
    if (filtro.length && !filtro.some(f => t.nome.toLowerCase().includes(f.toLowerCase()))) continue;
    const t0 = Date.now(); let r; try { r = t.fn() } catch (e) { r = { ok: false, info: 'erro: ' + (e && e.stack || e) } }
    if (!r.ok) falhas++; console.log(`${r.ok ? 'ok   ' : 'FALHA'} ${t.nome} — ${r.info} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  }
  console.log(falhas ? `\n${falhas} teste(s) falharam.` : '\nTodos os testes passaram.'); process.exit(falhas ? 1 : 0);
}
