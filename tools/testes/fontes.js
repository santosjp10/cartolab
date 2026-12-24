#!/usr/bin/env node
/* CartoLab — testes das fontes de dados (serviços OGC, catálogos STAC e abertura de pastas), com servidores simulados.
   Uso: node tools/testes/fontes.js */
'use strict';
const fs = require('fs'), path = require('path'), src = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
// recorta uma função de topo: vai até a próxima linha que começa uma declaração
function grab(name) { const m = new RegExp('^(async )?function ' + name.replace('$', '\\$') + '\\(', 'm').exec(src); if (!m) throw new Error('não achei ' + name); const r = src.slice(m.index), f = /\n(?=(?:async )?function |const |let |\/\*|\/\/ |class |\$\()/.exec(r.slice(5)); return r.slice(0, 5 + f.index) }
const linha = n => { const i = src.indexOf('\nconst ' + n + '=') + 1; if (!i) throw new Error('não achei ' + n); return src.slice(i, src.indexOf('\n', i)) };
const FN = ['ogcFetch', 'ogcBase', 'ogcURL', 'ogcOAURL', 'ogcOAPI', 'ogcConnect', 'ogcFeatures', 'ogcCount', 'stacCN', 'stacBand', 'stacNames', 'stacBaseline', 'stacCal', 'stacNoData', 'stacApply', 'fileGroups'];
const CT = ['NET', 'netCheck', 'stacBs', 'stacNm', 'FG_MAIN'];
const cod = CT.map(linha).join('\n') + '\n' + FN.map(grab).join('\n');
const app = new Function('fetch', 'geoBusy', 'fmt', 'ogcBBgeo', 'ogcAxisFix', 'navigator', 'location', 'ogcXml', 'setTimeout', cod + `\nreturn{${[...CT, ...FN].join(',')}};`);
let falhas = 0, n = 0; const ok = (c, t, x) => { n++; if (!c) falhas++; console.log(`${c ? 'ok   ' : 'FALHA'} ${t}${c || x === undefined ? '' : ' → ' + JSON.stringify(x)}`) };
const J = (o, st = 200) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status: st });
let pedidos = [];
const criar = (h, passo) => { pedidos = []; return app(async (u, o = {}) => { pedidos.push(u); const p = h(new URL(u), o); return p instanceof Promise ? Promise.race([p, new Promise((_, no) => o.signal.addEventListener('abort', () => no(Object.assign(new Error('x'), { name: 'AbortError' }))))]) : p }, () => { }, v => String(v), b => b, () => { }, { onLine: true }, { protocol: 'https:' }, () => { throw new Error('xml') }, passo ? (f, t) => setTimeout(f, t / passo) : setTimeout) };
const F = (i, id = true) => ({ type: 'Feature', ...(id ? { id: 'a.' + i } : {}), geometry: { type: 'Point', coordinates: [i / 1000, 1] }, properties: { cod: i } });
/* WFS simulado: N feições, limite por resposta, campo do total e particularidades */
const wfs = ({ N, lim, total = 'numberMatched', semPK, teto, semPag, id = true }) => u => { const q = k => u.searchParams.get(k), c = Math.min(+(q('COUNT') || q('MAXFEATURES')), lim), s = +(q('STARTINDEX') || 0);
  if (semPK && s && !q('SORTBY')) return J('<ows:ExceptionReport><ows:Exception><ows:ExceptionText>Cannot do natural order without a primary key</ows:ExceptionText></ows:Exception></ows:ExceptionReport>');
  const i0 = semPag ? 0 : s, fs = []; for (let i = i0; i < Math.min(N, i0 + c); i++) fs.push(F(i, id)); const o = { type: 'FeatureCollection', features: fs }; if (total) o[total] = teto ? Math.min(N, teto) : N; return J(o) };
const cap = { get: 'https://x.br/wfs?map=a', ver: '2.0.0', json: 'application/json', type: 'WFS' }, L = { kind: 'wfs', name: 'a:b', title: 'b' };
(async () => {
  let A, R;
  A = criar(wfs({ N: 25000, lim: 1000 })); R = await A.ogcFeatures(cap, L, null, 5000);
  ok(R.feats.length === 5000 && R.total === 25000 && pedidos.length === 5, 'WFS: servidor limita a 1.000 por resposta; 5.000 pedidas chegam em 5 páginas', [R.feats.length, R.total, pedidos.length]);
  ok(!A.ogcCount(R, 5000).ok && /5000 de 25000/.test(A.ogcCount(R, 5000).t), 'WFS: avisa que recebeu 5.000 de 25.000');
  A = criar(wfs({ N: 2300, lim: 1000 })); R = await A.ogcFeatures(cap, L, null, 5000);
  ok(R.feats.length === 2300 && A.ogcCount(R, 5000).ok && new Set(R.feats.map(f => f.id)).size === 2300, 'WFS: camada inteira em 3 páginas, sem repetição e sem aviso', [R.feats.length, pedidos.length]);
  A = criar(wfs({ N: 2300, lim: 1000, semPK: true })); R = await A.ogcFeatures(cap, L, null, 5000);
  ok(R.feats.length === 2300 && pedidos.some(u => /SORTBY=cod/.test(u)), 'WFS sem chave primária: repete com ordem explícita', R.feats.length);
  A = criar(wfs({ N: 2300, lim: 1000, teto: 1000 })); R = await A.ogcFeatures(cap, L, null, 5000);
  ok(R.feats.length === 2300, 'WFS que informa como total o próprio limite: confere a página seguinte', R.feats.length);
  A = criar(wfs({ N: 2300, lim: 1000, total: null, semPag: true, id: false })); R = await A.ogcFeatures(cap, L, null, 5000);
  ok(R.feats.length === 1000 && !A.ogcCount(R, 5000).ok && /talvez/.test(A.ogcCount(R, 5000).t), 'WFS que ignora STARTINDEX: para, não duplica e avisa', [R.feats.length, R.why]);
  A = criar(wfs({ N: 2300, lim: 1000, total: 'totalFeatures', semPag: true })); R = await A.ogcFeatures({ ...cap, ver: '1.0.0' }, L, null, 5000);
  ok(R.feats.length === 1000 && R.total === 2300 && !A.ogcCount(R, 5000).ok, 'WFS 1.0.0 sem páginas: 1.000 de 2.300, com aviso');
  A = criar(wfs({ N: 42, lim: 1000 })); R = await A.ogcFeatures(cap, L, null, 5000);
  ok(R.feats.length === 42 && pedidos.length === 1 && A.ogcCount(R, 5000).ok, 'WFS: camada pequena, um só pedido');
  A = criar(() => J({ features: [{ type: 'Feature', geometry: null, properties: { t: 1 } }, { type: 'Feature', geometry: null, properties: { t: 1 } }] })); R = await A.ogcFeatures(cap, L, null, 5000);
  ok(R.feats.length === 2 && A.ogcCount(R, 5000).ok, 'WFS sem id: feições iguais na mesma resposta não são descartadas', R.feats.length);
  // OGC API
  const oapi = u => { if (u.searchParams.get('token') !== 'abc') return J('{}', 401); if (/collections$/.test(u.pathname)) return J({ collections: [{ id: 'mun', links: [{ rel: 'items', type: 'application/geo+json', href: '/api/collections/mun/items' }] }] });
    const s = +(u.searchParams.get('offset') || 0), fs = []; for (let i = s; i < Math.min(2500, s + 1000); i++)fs.push(F(i)); return J({ numberMatched: 2500, features: fs, links: s + 1000 < 2500 ? [{ rel: 'next', href: `/api/collections/mun/items?limit=1000&offset=${s + 1000}` }] : [] }) };
  A = criar(oapi); let C = await A.ogcOAPI('https://x.br/api/?token=abc'); R = await A.ogcFeatures(C, C.layers[0], [-50, -12, -49, -11], 5000);
  ok(R.feats.length === 2500 && R.total === 2500 && pedidos.every(u => /token=abc/.test(u)), 'OGC API: a chave do endereço segue em todos os pedidos e links relativos são resolvidos', [R.feats.length, pedidos]);
  ok(!/token/.test(A.ogcOAURL('https://x.br/api?token=abc', 'https://outro.com/items')), 'OGC API: a chave não é enviada a outro servidor');
  // rede
  A = criar(() => new Promise(() => { }), 1000); let t0 = Date.now(), e = await A.ogcConnect('https://x.br/ows', 'auto').catch(e => e);
  ok(e instanceof Error && /demorou/.test(e.message) && pedidos.length === 1 && Date.now() - t0 < 200, 'servidor mudo: uma tentativa de 45 s, e não quatro', [e.message, pedidos.length]);
  A = criar(() => new Promise(() => { })); let p = A.ogcFetch('https://x.br/a').catch(e => e); A.NET.cancel(); ok(/operação cancelada/.test((await p).message), 'Cancelar interrompe o pedido em curso');
  const ac = new AbortController(); p = A.ogcFetch('https://x.br/a', { signal: ac.signal }).catch(e => e); ac.abort(); ok(/substituída/.test((await p).message), 'nova conexão interrompe a anterior'); ok(A.NET.act.size === 0, 'nenhum pedido fica pendente na lista');
  A = criar(u => { if (+u.searchParams.get('STARTINDEX') === 1000) A.NET.cancel(); return wfs({ N: 9000, lim: 1000 })(u) }); e = await A.ogcFeatures(cap, L, null, 5000).catch(e => e); ok(e instanceof Error && /cancelada/.test(e.message) && pedidos.length <= 3, 'Cancelar no meio das páginas encerra a descarga', [e.message, pedidos.length]);
  A = criar(() => { throw new TypeError('x') }); e = await A.ogcFetch('http://x.br/wms').catch(e => e); ok(/https/.test(e.message), 'endereço http em página https: mensagem específica');
  // STAC: nomes das bandas
  const cn = (k, a) => A.stacBand(k, a).cn, eo = (name, common_name) => ({ 'eo:bands': [{ name, common_name }] });
  ok(['rededge1', 'rededge2', 'rededge3'].every((k, i) => cn(k, eo('B0' + (5 + i), 'rededge')) === k), 'Earth Search: B05, B06 e B07 com nomes distintos');
  ok(cn('B05', eo('B05', 'rededge')) === 'rededge1' && cn('B8A', eo('B8A', 'rededge')) === 'nir08' && cn('B08', eo('B08', 'nir')) === 'nir', 'Planetary Computer: B05 → rededge1, B8A → nir08');
  ok(cn('x', { bands: [{ name: 'q', 'eo:common_name': 'rededge075' }] }) === 'rededge2' && cn('x', { 'eo:bands': [{ name: 'q', common_name: 'rededge', center_wavelength: 0.783 }] }) === 'rededge3', 'STAC 1.1 (rededge075) e comprimento de onda');
  ok(cn('red', eo('B04', 'red')) === 'red' && cn('SCL', { 'eo:bands': [{ name: 'SCL', common_name: 'quality' }] }) === 'scl', 'demais bandas inalteradas');
  // escala
  const it = { id: 'LC09_L2SP', collection: 'landsat-c2-l2', properties: {} }, cl = (a, i = it, k = 'red') => { const c = A.stacCal(i, k, a); return [c.sc, c.of, c.nd] }, q = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  ok(q(cl({ 'raster:bands': [{ scale: 0.0000275, offset: -0.2, nodata: 0 }] }), [0.0000275, -0.2, 0]), 'Landsat, STAC 1.0');
  ok(q(cl({ bands: [{ name: 'red', 'raster:scale': 0.0000275, 'raster:offset': -0.2, nodata: 0 }] }), [0.0000275, -0.2, 0]), 'Landsat, STAC 1.1 com escala na banda');
  ok(q(cl({ nodata: 0, 'raster:scale': 0.0000275, 'raster:offset': -0.2, bands: [{ name: 'red' }] }), [0.0000275, -0.2, 0]), 'Landsat, STAC 1.1 com escala no arquivo');
  const s2 = (pr, a) => { const c = A.stacCal({ id: 'S2A_L2A', collection: 'sentinel-2-l2a', properties: pr }, 'red', a); return [c.sc, +c.of.toFixed(6)] };
  ok(q(s2({ 's2:processing_baseline': '05.10' }, eo('B04', 'red')), [1e-4, -0.1]) && q(s2({ 'earthsearch:boa_offset_applied': true }, { ...eo('B04', 'red'), 'raster:bands': [{ scale: 1e-4, offset: -0.1 }] }), [1e-4, 0]), 'Sentinel-2: deslocamento descontado uma única vez');
  ok(q(s2({ 's2:processing_baseline': '05.10' }, { bands: [{ name: 'B04' }], 'raster:scale': 1e-4, 'raster:offset': -0.1 }), [1e-4, -0.1]), 'Sentinel-2, STAC 1.1');
  // sem dado
  const nd = (c, i, k) => A.stacNoData({ nd: c }, { nodata: i }, k);
  ok(nd(null, null, 'red') === 0 && nd(null, null, 'rededge2') === 0 && nd(null, null, '') === null && nd(null, -9999, '') === -9999 && nd(-1, 0, 'red') === -1 && nd(NaN, 0, 'red') !== 0, 'zero só é "sem dado" em banda óptica não declarada; altitude e classes mantêm o 0');
  let B = [Float32Array.of(0, 0, 255), Float32Array.of(0, 9, 0), Float32Array.of(0, 9, 0)], C1 = { sc: 1, of: 0 }; A.stacApply(B, [C1, C1, C1], [0, 0, 0]); ok(B[0][0] !== B[0][0] && B[0][1] === 0 && B[1][2] === 0, 'imagem colorida: zero isolado é cor; os três zeros são vazio');
  B = [Float32Array.of(0, 10000)]; A.stacApply(B, [{ sc: 1e-4, of: -0.1 }], [0]); ok(B[0][0] !== B[0][0] && Math.abs(B[0][1] - 0.9) < 1e-6, 'escala e deslocamento aplicados');
  ok(q(A.stacNames('visual', { 'eo:bands': [{ common_name: 'red' }, { common_name: 'green' }, { common_name: 'blue' }] }, 3), ['VISUAL R', 'VISUAL G', 'VISUAL B']) && q(A.stacNames('image', { 'eo:bands': ['red', 'green', 'blue', 'nir'].map(c => ({ common_name: c })) }, 4), ['RED', 'GREEN', 'BLUE', 'NIR']) && q(A.stacNames('data', {}, 1), ['data']), 'arquivos com várias bandas: todos os nomes');
  // pasta
  const g = l => Object.values(A.fileGroups(l.map(p => ({ name: p.split('/').pop(), path: p })))).map(o => Object.keys(o).filter(k => k !== 'base').sort().join('+')).sort();
  ok(q(g(['p/area.shp', 'p/area.dbf', 'p/area.shx', 'p/area.prj', 'p/area.tif']), ['dbf+prj+shp+shx', 'dbf+prj+shx+tif'].sort()) || g(['p/area.shp', 'p/area.dbf', 'p/area.shx', 'p/area.prj', 'p/area.tif']).length === 2, 'area.shp e area.tif na mesma pasta: duas camadas');
  ok(g(['p/2023/area.shp', 'p/2023/area.dbf', 'p/2024/area.shp', 'p/2024/area.dbf']).length === 2, 'area.shp em duas subpastas: não se misturam');
  ok(q(g(['a.tif', 'a.json']), ['tif']) && q(g(['b.json']), ['json']) && q(g(['c.tfw', 'c.tif']), ['tfw+tif']), 'metadado .json ao lado da imagem não vira camada');
  // camadas ao vivo: ordem entre serviços web e camadas do projeto
  const pil = L => { const S = { layers: L.map(id => ({ id, web: { kind: 'wfs' } })), web: [] }, w = new Function('S', ['webStack', 'webOrder', 'webMove'].map(grab).join('\n') + '\nreturn{webStack,webOrder,webMove}')(S); return { S, ...w, ids: () => w.webStack().map(x => x.id).join('') } };
  let P = pil(['A', 'B']); P.S.web = [{ id: 'x', vivo: true, under: 'A' }, { id: 'y', vivo: true, under: 'A' }]; const o0 = P.ids(); P.webMove(P.S.layers[0], 1); const o1 = P.ids(); P.webMove(P.S.web.find(w => w.id === 'y'), 1); const o2 = P.ids(); P.webMove(P.S.layers.find(l => l.id === 'B'), -1); const o3 = P.ids();
  ok(o0 === 'AxyB' && o1 === 'xAyB' && o2 === 'xABy' && o3 === 'xBAy' && !P.webMove(P.S.web.find(w => w.id === 'x'), -1), 'camadas ao vivo: subir e descer trocam sempre com a vizinha do painel', [o0, o1, o2, o3]);
  P.S.layers = P.S.layers.filter(l => l.id !== 'A'); ok(P.ids().length === 3 && P.ids().endsWith('y'), 'camada ao vivo cuja vizinha sumiu continua no painel', P.ids());
  // consulta com um clique (GetFeatureInfo) e legenda do servidor
  {
    const O = 20037508.342789244, D2R = Math.PI / 180, V = { res: 10 }, S = { crs: {} }, resp = {}; let ped = [];
    const w = new Function('V', 'S', 'tmI', 'D2R', 'ogcFetch', ['webInfoURL', 'webInfo', 'webLegURLs', 'ogcZ', 'ogcPrefix'].map(grab).join('\n') + '\nreturn{webInfoURL,webInfo,webLegURLs,ogcPrefix}')(V, S, (x, y) => [x, y], D2R, async u => { ped.push(u); const f = new URL(u).searchParams.get('INFO_FORMAT'), r = resp[f]; if (r instanceof Error) throw r; return { text: async () => r } });
    const W = v => ({ url: `https://x.br/ows?map=a.map&SERVICE=WMS&VERSION=${v}&REQUEST=GetMap&LAYERS=a:b&STYLES=&FORMAT=image/png&WIDTH=256&HEIGHT=256&BBOX={bbox-epsg-3857}` });
    let u = new URL(w.webInfoURL(W('1.3.0'), -49, -12, 'application/json')).searchParams, b = u.get('BBOX').split(',').map(Number);
    ok(u.get('REQUEST') === 'GetFeatureInfo' && u.get('I') === '50' && !u.has('X') && u.get('QUERY_LAYERS') === 'a:b' && u.get('map') === 'a.map' && u.getAll('BBOX').length === 1, 'consulta WMS 1.3.0: usa I e J e conserva os parâmetros do endereço');
    ok(Math.abs((b[0] + b[2]) / 2 - -49 / 180 * O) < 0.01 && Math.abs((b[1] + b[3]) / 2 - -1345708.408) < 1 && Math.abs((b[2] - b[0]) / 101 - 10 / Math.cos(12 * D2R)) < 0.01, 'consulta WMS: o ponto clicado fica no pixel central, na escala da tela', b);
    u = new URL(w.webInfoURL(W('1.1.1'), -49, -12, 'text/plain')).searchParams; ok(u.get('X') === '50' && !u.has('I'), 'consulta WMS 1.1.1: usa X e Y');
    resp['application/json'] = '{"features":[{"properties":{"c":"LVd"}}]}'; ped = []; ok((await w.webInfo(W('1.3.0'), -49, -12)).f[0].c === 'LVd' && ped.length === 1, 'consulta: atributos em JSON');
    resp['application/json'] = '<ServiceExceptionReport/>'; resp['text/plain'] = 'Classe = LVd'; ok((await w.webInfo(W('1.3.0'), -49, -12)).t === 'Classe = LVd', 'consulta: servidor sem JSON responde em texto');
    resp['text/plain'] = 'no features were found'; ok((await w.webInfo(W('1.3.0'), -49, -12)).t === '', 'consulta: ponto sem feição');
    resp['text/plain'] = '<ServiceExceptionReport><ServiceException code="LayerNotQueryable"/></ServiceExceptionReport>'; ok(/não permite/.test((await w.webInfo(W('1.3.0'), -49, -12).catch(e => e)).message), 'consulta: camada não consultável tem mensagem própria');
    resp['application/json'] = new Error('o servidor demorou'); ped = []; await w.webInfo(W('1.3.0'), -49, -12).catch(e => e); ok(ped.length === 1, 'consulta: servidor mudo não é consultado duas vezes');
    let L = w.webLegURLs({ leg: 'https://x.br/geoserver/ows?REQUEST=GetLegendGraphic&LAYER=a' }, { cx: -49, cy: -12, w: 0, h: 0.001, scale: 1 }); ok(L.length === 3 && /hideEmptyRules/.test(L[0].u) && !/hideEmptyRules/.test(L[1].u) && L[2].px === 11, 'legenda do GeoServer: primeiro as classes presentes no mapa, depois a completa');
    ok(w.webLegURLs({ leg: 'https://x.br/legenda.png' }, null).length === 1, 'legenda de outro servidor: endereço inalterado');
    const T = (p, a, n) => ({ tms: Array.from({ length: n }, (_, i) => ({ id: p + (a + i), sd: 559082264.0287178 / 2 ** (a + i) })) });
    ok(w.ogcPrefix(T('EPSG:900913:', 4, 6)).ok && w.ogcPrefix(T('', 0, 10)).p === '' && !w.ogcPrefix({ tms: T('', 0, 4).tms.map((t, i) => ({ ...t, id: String(i + 1) })) }).ok, 'WMTS: nome dos níveis com prefixo, a partir de qualquer nível, e recusa de numeração deslocada');
  }
  console.log(falhas ? `\n${falhas} de ${n} com falha.` : `\n${n} testes, todos corretos.`); process.exit(falhas ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) });
