#!/usr/bin/env node
/* CartoLab — teste da exportação COG. Grava três arquivos com o tiffWriteCOG do index.html (Float32 com 3 bandas e
   sem dados, classes em Byte com paleta, inteiros em UInt16) e, se houver Python com rasterio e rio-cogeo, confere
   com o GDAL: validade do COG, valores, visões gerais e georreferência. Uso: node tools/testes/cog.js */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const src = fs.readFileSync(path.resolve(__dirname, '..', '..', 'index.html'), 'utf8');
function grab(name) { const ini = src.indexOf((name.startsWith('async ') ? '' : 'function ') + name + '('); if (ini < 0) throw new Error(name); let p = src.indexOf('(', ini) + 1, d = 1; while (d) { const c = src[p++]; if (c === '(') d++; else if (c === ')') d--; } let i = src.indexOf('{', p), k = 0, s = null; for (; i < src.length; i++) { const c = src[i]; if (s) { if (c === '\\') { i++; continue } if (c === s) s = null; continue } if (c === '"' || c === "'" || c === '`') { s = c; continue } if (c === '{') k++; else if (c === '}') { k--; if (!k) break } } return src.slice(ini, i + 1) }
const codigo = ['async function deflateZ', 'cogDown', 'async function tiffWriteCOG', 'cogType'].map(grab).join('\n');
const M = new Function('APP_VERSION', 'clCred', codigo + '\nreturn {tiffWriteCOG,cogType,cogDown};')('teste', () => ({ url: 'teste', autor: 'teste', marca: 'teste' }));
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cog-')), W = 1300, H = 900, gt = [500000, 10, 0, 8000000, 0, -10], casos = [];
  // 1) Float32, 3 bandas, com NaN
  const f = [0, 1, 2].map(b => { const A = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) A[y * W + x] = (x * 0.001 + y * 0.0007 + b) * (((x - 600) ** 2 + (y - 400) ** 2) < 90 ** 2 ? NaN : 1); return A });
  casos.push({ nome: 'float', bands: f, opts: { ...M.cogType(f) } });
  // 2) classes 1..6 com 0 = sem dado, paleta e visões gerais por moda
  const c = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c[y * W + x] = x < 20 ? 0 : 1 + ((x >> 6) + (y >> 6)) % 6;
  casos.push({ nome: 'classes', bands: [c], opts: { dtype: 'u8', nodata: 0, resamp: 'mode', palette: [null, [255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [0, 255, 255], [255, 0, 255]] } });
  // 3) inteiros grandes → UInt16
  const u = new Float32Array(W * H); for (let i = 0; i < W * H; i++) u[i] = (i * 37) % 60000; casos.push({ nome: 'uint16', bands: [u], opts: M.cogType([u]) });
  for (const k of casos) { const ab = await M.tiffWriteCOG(k.bands, W, H, gt, 31983, k.opts); k.arq = path.join(dir, k.nome + '.tif'); fs.writeFileSync(k.arq, Buffer.from(ab)); fs.writeFileSync(k.arq + '.ref', Buffer.from(new Float32Array(k.bands.flatMap(b => Array.from(b))).buffer)); console.log(`${k.nome}: ${k.opts.dtype}, ${(ab.byteLength / 1048576).toFixed(2)} MB`) }
  const py = `
import sys, numpy as np, rasterio
from rio_cogeo.cogeo import cog_validate
ok = True
for arq, nb in [(a.split(':')[0], int(a.split(':')[1])) for a in sys.argv[1:]]:
    v, err, warn = cog_validate(arq)
    with rasterio.open(arq) as s:
        d = s.read().astype('float64'); ref = np.fromfile(arq + '.ref', dtype='float32').reshape(nb, s.height, s.width).astype('float64')
        nd = s.nodata; m = ~np.isnan(ref) & (ref != (nd if nd is not None and not np.isnan(nd) else 1e300))
        if s.dtypes[0] == 'float32': igual = np.allclose(d[m], ref[m], atol=1e-6) and np.isnan(d[~m]).all()
        else: igual = np.array_equal(d[m], ref[m])
        ov = s.overviews(1); geo = (s.crs.to_epsg(), tuple(round(x, 3) for x in s.transform)[:6])
    r = v and igual and len(ov) >= 1 and geo[0] == 31983
    ok &= r; print(('ok   ' if r else 'FALHA'), arq.split('/')[-1], 'COG válido' if v else 'COG inválido', err, warn, 'valores iguais' if igual else 'VALORES DIFERENTES', 'visões', ov, 'EPSG', geo[0])
sys.exit(0 if ok else 1)`;
  try { execFileSync('python3', ['-c', 'import rasterio, rio_cogeo'], { stdio: 'ignore' }) } catch (e) { console.log('Python com rasterio e rio-cogeo não encontrado: arquivos gravados em ' + dir + ', sem conferência pelo GDAL.'); return }
  try { console.log(execFileSync('python3', ['-c', py, ...casos.map(k => k.arq + ':' + k.bands.length)], { encoding: 'utf8' })); console.log('Exportação COG conferida pelo GDAL.') } catch (e) { console.log(e.stdout || e.message); process.exit(1) }
})();
