#!/usr/bin/env node
/* CartoLab — testes do leitor JPEG 2000: georreferenciamento (GeoJP2 e GMLJP2) comparado ao do GDAL.
   Uso: node tools/testes/jp2.js PASTA   (PASTA com arquivos .jp2 e gdal.json: {arquivo: {gt, epsg, W, H}}) */
'use strict';
const fs = require('fs'), path = require('path'), src = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
function grab(name) { const ini = src.indexOf('function ' + name + '('); if (ini < 0) throw new Error('não achei ' + name); const a = src.lastIndexOf('async ', ini); const st = a >= 0 && a === ini - 6 ? a : ini; let i = src.indexOf('{', src.indexOf(')', ini)), d = 0, q = null; for (; i < src.length; i++) { const c = src[i]; if (q) { if (c === '\\') { i++; continue } if (c === q) q = null; continue } if (c === '"' || c === "'" || c === '`') { q = c; continue } if (c === '{') d++; else if (c === '}') { d--; if (!d) break } } return src.slice(st, i + 1) }
const linha = n => { const i = src.indexOf('const ' + n + '='); return src.slice(i, src.indexOf(';', src.indexOf('=', i)) + 1) };
let cod = [linha('JP2_GEOJP2'), ...['jp2Boxes', 'jp2SIZ', 'jp2XmlTexts', 'jp2GML', 'jp2Info'].map(grab)].join('\n');
// o GeoJP2 traz um GeoTIFF mínimo: usa o leitor de TIFF do próprio aplicativo (carrega as funções de que ele depende, sob demanda)
const need = new Set(['tiffRead']), consts = new Set(); let F;
const montar = () => new Function([...consts].map(linha).join('\n') + '\n' + cod + '\n' + [...need].map(grab).join('\n') + '\nreturn {jp2Info,jp2SIZ,jp2GML,tiffRead};')();
async function preparar(amostra) { // acrescenta, uma a uma, as funções e constantes de que o leitor de TIFF precisa
  const u8 = new Uint8Array(fs.readFileSync(amostra)); let tb = null; for (let o = 0; o + 8 < u8.length;) { const L = new DataView(u8.buffer, u8.byteOffset + o).getUint32(0); if (String.fromCharCode(...u8.subarray(o + 4, o + 8)) === 'uuid') { tb = u8.slice(o + 24, o + L).buffer; break } o += L || u8.length }
  for (let k = 0; k < 60; k++) { F = montar(); if (!tb) return; try { await F.tiffRead(tb, null, { info: true }); return } catch (e) { const m = String(e.message).match(/^(\w+) is not defined/); if (!m) throw e; if (src.includes('function ' + m[1] + '(')) need.add(m[1]); else if (src.includes('const ' + m[1] + '=')) consts.add(m[1]); else throw e } } }
const dir = process.argv[2], ref = JSON.parse(fs.readFileSync(path.join(dir, 'gdal.json'), 'utf8')); let falhas = 0;
(async () => { await preparar(path.join(dir, 'byte.jp2')); for (const [arq, g] of Object.entries(ref)) { if (g.err) continue; const u8 = new Uint8Array(fs.readFileSync(path.join(dir, arq)));
  let r; try { r = await F.jp2Info(u8) } catch (e) { r = { err: String(e.stack || e).split('\n').slice(0, 2).join(' ') } }
  const gt = r.geo && r.geo.gt, dif = gt ? Math.max(...gt.map((v, i) => Math.abs(v - g.gt[i]) / Math.max(1e-9, Math.abs(g.gt[1]) || Math.abs(g.gt[2])))) : Infinity;
  const ok = !r.err && dif < 1e-6 && r.geo.epsg === g.epsg && r.siz.W === g.W && r.siz.H === g.H; if (!ok) falhas++;
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${arq}: ${r.err || `${r.geo ? r.geo.src : 'sem georref.'} EPSG ${r.geo && r.geo.epsg} (GDAL ${g.epsg}); ${r.siz.W}×${r.siz.H}; desvio ${dif === Infinity ? '—' : dif.toExponential(1)} pixel`}`) }
  console.log(falhas ? `\n${falhas} falha(s).` : '\nTodos iguais ao GDAL.'); process.exit(falhas ? 1 : 0) })();
