#!/usr/bin/env node
/* CartoLab — leitura de GeoTIFF com amostras compactadas (NBITS de 1 a 31), comparada ao GDAL.
   Uso: node tools/testes/bits.js   (precisa de Python com rasterio para gerar os arquivos) */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bits'));
execFileSync('python3', ['-c', `
import numpy as np, rasterio, sys
from rasterio.transform import from_origin
d=sys.argv[1]; r=np.random.default_rng(3)
for bits,dt in ((1,'uint8'),(4,'uint8'),(12,'uint16'),(15,'uint16'),(16,'uint16'),(20,'uint32')):
  for nome,o in (('bloco',dict(tiled=True,blockxsize=256,blockysize=256,compress='deflate')),('linha',dict(compress='lzw')),('bigend',dict(ENDIANNESS='BIG')),('tres',dict(count=3,interleave='pixel',compress='deflate'))):
    n=o.get('count',1); a=r.integers(0,2**bits,(n,301,517)).astype(dt); f=f'{d}/{nome}_{bits}'
    k={'count':1,**o}
    if bits not in (8,16): k['NBITS']=bits
    with rasterio.open(f+'.tif','w',driver='GTiff',width=517,height=301,dtype=dt,crs='EPSG:32722',transform=from_origin(0,0,10,10),**k) as t: t.write(a)
    with rasterio.open(f+'.tif') as t: t.read().astype('float32').tofile(f+'.bin')
`, dir], { stdio: ['ignore', 'inherit', 'ignore'] });
function grab(name) { const m = new RegExp('^(async )?function ' + name + '\\(', 'm').exec(src); if (!m) throw new Error('não achei ' + name); const r = src.slice(m.index), f = /\n(?=(?:async )?function |const |let |\/\*|\/\/ |class |\$\()/.exec(r.slice(5)); return r.slice(0, 5 + f.index) }
const linha = n => { const i = src.search(new RegExp('^(const|let) (.*,)?' + n + '=', 'm')); return src.slice(i, src.indexOf('\n', i)) };
const need = new Set(['tiffRead', 'tiffUnpack']), cs = new Set(); let F;
(async () => { const arqs = fs.readdirSync(dir).filter(f => f.endsWith('.tif')); let falhas = 0;
  for (const a of arqs) { const b = fs.readFileSync(path.join(dir, a)), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), g = fs.readFileSync(path.join(dir, a.replace('.tif', '.bin'))), ref = new Float32Array(g.buffer.slice(g.byteOffset, g.byteOffset + g.length)); let r, er;
    for (let t = 0; t < 50; t++) { F = new Function([...cs].map(linha).join('\n') + '\n' + [...need].map(grab).join('\n') + '\nreturn tiffRead')(); try { r = await F(ab, null, {}); er = null; break } catch (e) { er = e; const m = /^(\w+) is not defined/.exec(e.message); if (!m) break; new RegExp('^(async )?function ' + m[1] + '\\(', 'm').test(src) ? need.add(m[1]) : cs.add(m[1]) } }
    let dif = er ? er.message : 0; if (!er) { const n = 517 * 301; r.bands.forEach((A, k) => { for (let i = 0; i < n; i++)if (A[i] !== ref[k * n + i]) dif++ }) } if (dif) falhas++; console.log(`${dif ? 'FALHA' : 'ok   '} ${a}${dif ? ': ' + dif : ''}`) }
  fs.rmSync(dir, { recursive: true }); console.log(falhas ? `\n${falhas} falha(s).` : '\nTodos iguais ao GDAL.'); process.exit(falhas ? 1 : 0) })();
