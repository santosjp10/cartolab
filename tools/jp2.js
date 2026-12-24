/* CartoLab — JPEG 2000 (v4.0): bandas do Sentinel-2 (pacote SAFE, L1C e L2A) e outros .jp2/.j2k georreferenciados.
   Decodificação: OpenJPEG compilado para WebAssembly (pacote @cornerstonejs/codec-openjpeg, licença MIT), baixado do jsDelivr
   só na primeira vez e executado num Worker. Georreferenciamento: caixa GeoJP2 (GeoTIFF embutido) e, na falta dela, GMLJP2,
   com as mesmas regras do GDAL: a origem do GML é o centro do primeiro pixel e os eixos são trocados nos SRC latitude/longitude. */
const OJ_VER='1.3.6';
// caixas JP2 (ISO/IEC 15444-1, anexo I): [{t, o (início do conteúdo), n (tamanho do conteúdo)}]
function jp2Boxes(u8,o0,o1){o0=o0||0;o1=o1==null?u8.length:o1;const out=[];let o=o0;
 while(o+8<=o1){const dv=new DataView(u8.buffer,u8.byteOffset+o,Math.min(16,o1-o));let L=dv.getUint32(0),h=8;const t=String.fromCharCode(u8[o+4],u8[o+5],u8[o+6],u8[o+7]);
  if(L===1){if(o+16>o1)break;L=Number(dv.getBigUint64(8));h=16}else if(L===0)L=o1-o;if(L<h||o+L>o1)break;out.push({t,o:o+h,n:L-h});o+=L}
 return out}
// cabeçalho do fluxo de código: dimensões, bits, componentes, níveis de decomposição
function jp2SIZ(cs){if(cs[0]!==0xFF||cs[1]!==0x4F||cs[2]!==0xFF||cs[3]!==0x51)return null;const dv=new DataView(cs.buffer,cs.byteOffset,Math.min(cs.length,65536));
 const X=dv.getUint32(8),Y=dv.getUint32(12),XO=dv.getUint32(16),YO=dv.getUint32(20),XT=dv.getUint32(24),YT=dv.getUint32(28),C=dv.getUint16(40),S=cs[42];
 let o=4+2+dv.getUint16(6),lv=null;while(o+4<=Math.min(cs.length,65536)){const m=dv.getUint16(o);if(m===0xFF90||m===0xFF93)break;const L=dv.getUint16(o+2);if(m===0xFF52)lv=cs[o+4+5];o+=2+L}
 return{W:X-XO,H:Y-YO,X0:XO,Y0:YO,TW:XT,TH:YT,nc:C,bits:(S&0x7f)+1,signed:!!(S&0x80),levels:lv??5}}
const JP2_GEOJP2=[0xb1,0x4b,0xf8,0xbd,0x08,0x3d,0x4b,0x43,0xa5,0xae,0x8c,0xd7,0xd5,0xa6,0xce,0x03];
function jp2XmlTexts(u8,o0,o1,out){for(const b of jp2Boxes(u8,o0,o1)){if(b.t==='asoc')jp2XmlTexts(u8,b.o,b.o+b.n,out);else if(b.t==='xml ')out.push(new TextDecoder().decode(u8.subarray(b.o,b.o+b.n)))}return out}
// GMLJP2: RectifiedGrid → geotransformação GDAL [x0, a, b, y0, c, d] e EPSG
function jp2GML(txt){const rg=(txt.match(/<(?:gml:)?RectifiedGrid[\s\S]*?<\/(?:gml:)?RectifiedGrid>/)||[])[0];if(!rg)return null;
 const num=s=>s.trim().split(/[\s,]+/).map(Number),pos=(rg.match(/<(?:gml:)?origin>[\s\S]*?<(?:gml:)?(?:pos|coordinates)[^>]*>([^<]+)</)||[])[1],ov=[...rg.matchAll(/<(?:gml:)?offsetVector[^>]*>([^<]+)</g)].map(m=>num(m[1]));
 if(!pos||ov.length<2)return null;const p=num(pos);if(p.length<2||ov.some(v=>v.length<2||!v.every(isFinite)))return null;
 const srs=(rg.match(/srsName="([^"]+)"/)||txt.match(/srsName="([^"]+)"/)||[])[1]||'',em=srs.match(/EPSG(?:\/0\/|:+(?:[\d.]*:)?)(\d+)/i)||srs.match(/epsg[^\d]*(\d+)\s*$/i),epsg=em?+em[1]:null;
 const g=[p[0],ov[0][0],ov[1][0],p[1],ov[0][1],ov[1][1]];g[0]-=g[1]*0.5+g[2]*0.5;g[3]-=g[4]*0.5+g[5]*0.5;// origem no centro do pixel → canto
 const ax=[...rg.matchAll(/<(?:gml:)?axisName>([^<]+)</g)].map(m=>m[1].trim().toUpperCase()),explEN=ax.length>=2&&/^(EAST|LONG)/.test(ax[0])&&/^(NORTH|LAT)/.test(ax[1]);
 const latLon=epsg&&((epsg>=4000&&epsg<5000)||[3035,3034,2180,3844,5514].includes(epsg));
 if(latLon&&!explEN&&/^(urn:|http)/i.test(srs)){[g[0],g[3]]=[g[3],g[0]];if(/GDAL_JP2K_ALT_OFFSETVECTOR_ORDER=TRUE/.test(txt)){[g[1],g[5]]=[g[5],g[1]];[g[2],g[4]]=[g[4],g[2]]}else{[g[1],g[4]]=[g[4],g[1]];[g[2],g[5]]=[g[5],g[2]]}}
 return{gt:g,epsg,src:'GMLJP2'}}
async function jp2Info(u8){let cs=null,geo=null;const xml=[];
 if(u8[0]===0xFF&&u8[1]===0x4F)cs=u8;else for(const b of jp2Boxes(u8)){
  if(b.t==='jp2c')cs=u8.subarray(b.o,b.o+b.n);
  else if(b.t==='uuid'&&b.n>16&&JP2_GEOJP2.every((v,i)=>u8[b.o+i]===v)&&!geo){try{const tb=u8.slice(b.o+16,b.o+b.n).buffer,inf=await tiffRead(tb,null,{info:true});if(inf&&inf.gt)geo={gt:inf.gt,epsg:inf.epsg||(inf.model===2?inf.geoEpsg||4326:null),src:'GeoJP2'}}catch(e){console.warn('GeoJP2',e)}}
  else if(b.t==='asoc')jp2XmlTexts(u8,b.o,b.o+b.n,xml);else if(b.t==='xml ')xml.push(new TextDecoder().decode(u8.subarray(b.o,b.o+b.n)))}
 if(!cs)return{err:'o arquivo não contém um fluxo de código JPEG 2000'};const siz=jp2SIZ(cs);if(!siz)return{err:'cabeçalho JPEG 2000 inválido'};
 if(!geo)for(const t of xml){const g=jp2GML(t);if(g){geo=g;break}}
 return{cs,siz,geo}}
// decodificação num Worker (o módulo WebAssembly ocupa até ~900 MB numa banda de 10 m; o Worker é encerrado ao fim e a memória volta)
function jp2Decode(cs,level,msg){const base=new URL(window.OJ_BASE||`https://cdn.jsdelivr.net/npm/@cornerstonejs/codec-openjpeg@${OJ_VER}/dist/`,location.href).href;// endereço absoluto: o Worker vem de um Blob
 const src=`importScripts(${JSON.stringify(base+'openjpegwasm_decode.js')});
onmessage=async e=>{const{cs,level}=e.data;try{const M=await OpenJPEGWASM({locateFile:f=>${JSON.stringify(base)}+f,print:()=>{},printErr:()=>{}});const D=new M.J2KDecoder();D.getEncodedBuffer(cs.byteLength).set(new Uint8Array(cs));
 if(level>0)D.decodeSubResolution(level,0);else D.decode();const fi=D.getFrameInfo(),sz=D.calculateSizeAtDecompositionLevel(level),db=D.getDecodedBuffer(),out=db.slice();D.delete();
 postMessage({ok:true,W:sz.width,H:sz.height,nc:fi.componentCount,bits:fi.bitsPerSample,signed:fi.isSigned,buf:out.buffer},[out.buffer])}catch(err){postMessage({ok:false,err:String(err&&err.message||err)})}}`;
 return new Promise((res,rej)=>{let w;try{w=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})))}catch(e){return rej(e)}
  const t0=performance.now(),tk=setInterval(()=>geoBusy(`${msg} (${Math.round((performance.now()-t0)/1000)} s)`,0),1000);geoBusy(msg,0);
  const end=()=>{clearInterval(tk);w.terminate();geoBusy(false)};
  w.onmessage=e=>{end();e.data.ok?res(e.data):rej(new Error(e.data.err))};w.onerror=e=>{end();rej(new Error(e.message||'não foi possível baixar o decodificador JPEG 2000 (é preciso estar conectado à internet na primeira vez)'))};
  const c=cs.slice();w.postMessage({cs:c.buffer,level},[c.buffer])})}
// pixels decodificados → bandas Float32 (componentes intercalados, como o decodificador entrega)
function jp2Bands(d,win){const{W,H,nc,bits,signed}=d,T=bits<=8?(signed?Int8Array:Uint8Array):bits<=16?(signed?Int16Array:Uint16Array):(signed?Int32Array:Uint32Array),A=new T(d.buf);
 const c0=win?win.c0:0,r0=win?win.r0:0,w=win?win.c1-win.c0:W,h=win?win.r1-win.r0:H,bands=[];
 for(let k=0;k<nc;k++){const B=new Float32Array(w*h);for(let y=0;y<h;y++){const o=((r0+y)*W+c0)*nc+k;for(let x=0;x<w;x++)B[y*w+x]=A[o+x*nc]}bands.push(B)}return{bands,w,h}}
async function openJP2(g){const f=g.jp2||g.j2k,name=g.base.split('/').pop();let u8;try{u8=new Uint8Array(f.file?await f.file.arrayBuffer():await f.ab())}catch(e){return toast(`Não foi possível ler “${name}”: ${e.message}`,6000)}
 const inf=await jp2Info(u8);if(inf.err)return toast(`“${name}”: ${inf.err}.`,6000);const{siz}=inf;let gt=inf.geo&&inf.geo.gt,epsg=inf.geo&&inf.geo.epsg;
 const wf=g.j2w||g.jgw||g.wld;if(!gt&&wf){const v=(await wf.text()).trim().split(/\s+/).map(Number);if(v.length>=6&&v.every(isFinite))gt=[v[4]-v[0]/2-v[2]/2,v[0],v[2],v[5]-v[1]/2-v[3]/2,v[1],v[3]]}
 if(!gt){await modal('Imagem sem georreferenciamento',`<p>“${esc(name)}” não traz coordenadas (nem caixa GeoJP2 nem GMLJP2, nem arquivo .j2w).</p>`);return}
 let crs=crsFromEPSG2(epsg);if(!crs&&g.prj){const c=parsePrj(await g.prj.text());if(!c.unsupported)crs=c}
 const W=siz.W,H=siz.H,corners=[[gt[0],gt[3]],[gt[0]+W*gt[1]+H*gt[2],gt[3]+W*gt[4]+H*gt[5]]];
 if(!crs){crs=await askCrs(name,[{g:[corners]}],epsg?`O código EPSG ${epsg} da imagem não está entre os sistemas que o CartoLab converte.`:'A imagem não informa o sistema de referência.');if(!crs)return}
 const first=!S.layers.length;if(first){const u=utmOf(crs),mid=toGeo((corners[0][0]+corners[1][0])/2,(corners[0][1]+corners[1][1])/2,crs);S.crs=utm(u?u.zone:Math.floor((mid[0]+180)/6)+1,mid[1]<0);fillCrsSelect()}
 // nível de leitura: o maior que caiba no limite de memória (como no GeoTIFF grande)
 let lv=0;while(lv<siz.levels&&Math.ceil(W/2**lv)*Math.ceil(H/2**lv)*siz.nc>TIFF_MAXV)lv++;let win=null,bb=null;
 if(lv>0&&!first){const polys=S.layers.filter(l=>l.gtype==='polygon'),pix=Math.abs(gt[1])*(crs.kind==='geo'?111320:1);
  const ch=await modal('Imagem grande',`<p>“${esc(name)}” tem ${fmt(W)} × ${fmt(H)} pixels. Inteira, cabe na memória lida no nível ${lv} do JPEG 2000 (reduzida 1:${2**lv}, pixel de cerca de ${fmt(pix*2**lv,0)} m).</p><p>Para manter a resolução original, leia só a área de interesse (a imagem inteira é decodificada uma vez e só a área fica na memória), ou converta o arquivo em GeoTIFF otimizado em Raster › Converter JPEG 2000 em COG.</p>
   <select id="bigC" style="width:100%">${polys.map(l=>`<option value="p:${l.id}">Área da camada “${esc(l.name)}”</option>`).join('')}<option value="view">Vista atual do mapa</option><option value="rect">Desenhar um retângulo no mapa</option><option value="full">Imagem inteira, reduzida 1:${2**lv}</option></select>`,[{t:'Cancelar',v:null},{t:'Abrir',primary:true,v:m=>m.querySelector('#bigC').value}]);
  if(!ch)return;if(ch==='view')bb=viewBB();else if(ch==='rect'){bb=await pickRect(`Arraste no mapa a área de “${name}” que será aberta. Esc cancela.`);if(!bb)return}else if(ch.startsWith('p:'))bb=dataExtentOf(layerById(ch.slice(2)));
  if(bb){win=rasWin(gt,crs,bb,W,H);if(!win){toast(`“${name}” não cobre a área escolhida.`,5000);return}lv=0}}
 let d;try{d=await jp2Decode(inf.cs,lv,`Decodificando “${name}” (JPEG 2000${lv?', nível '+lv:''})…`)}catch(e){return toast(`Não foi possível decodificar “${name}”: ${e.message}`,9000)}
 const dec=2**lv,B=jp2Bands(d,win),r={W:B.w,H:B.h,bands:B.bands,dec,win,bps:d.bits<=8?8:16,fmt:d.signed?2:1,nodata:null,comp:'JPEG 2000',desc:null};
 const resamp=d.bits<=8&&/SCL|MSK|CLD|SNW|QA/i.test(name)?'nearest':'bilinear';geoBusy('Projetando para o SRC do projeto…',0);let w;try{w=await rasWarp(r,gtWin(gt,r),crs,resamp,p=>geoBusy('Projetando para o SRC do projeto…',Math.round(p*100)))}finally{geoBusy(false)}
 if(bb){const c=rasCropGrid(w,bb);if(c)w={...c,warped:w.warped}}
 const nb=w.bands.length,names=Array.from({length:nb},(_,i)=>nb===1?name:nb===3?['Vermelho','Verde','Azul'][i]:'Banda '+(i+1));
 const zna=(()=>{const a=r.bands[0];return[0,r.W-1,(r.H-1)*r.W,r.H*r.W-1].some(i=>a[i]===0)})()||/^T\d\d[A-Z]{3}_/.test(name);
 const L=addRasterLayer(bb?name+' (recorte)':name,w,names,crs,{bps:r.bps,zeroNA:zna});if(nb===3){L.style.mode='rgb';L.style.rgb=[0,1,2]}
 L._src={jp2:true,f,gt,crs,W,H,dec:win?1:dec,resamp,read:async(wn,prog)=>{const q=await jp2Info(u8),dd=await jp2Decode(q.cs,0,`Decodificando “${name}” em resolução total…`),b=jp2Bands(dd,wn);return{W:b.w,H:b.h,bands:b.bands,dec:1,win:wn}}};
 if(bb)zoomBB(bb);S.styleVer++;renderLayers();renderStyle();redraw();invalidateLayout();
 toast(`Raster “${name}” carregado: ${fmt(r.W)} × ${fmt(r.H)} pixels${bb?' (recorte)':lv?` (nível ${lv} do JPEG 2000, reduzido 1:${dec})`:''}, ${nb} banda(s), JPEG 2000 (${inf.geo?inf.geo.src:'arquivo .j2w'}). SRC de origem: ${crsName(crs)}${w.warped?` · reprojetado para ${crsName(S.crs)}`:''}.`,8000);
 return L}
// pacote SAFE (ou muitos .jp2 de uma vez): escolher as bandas antes de decodificar
function jp2Short(b){const s=b.split('/').pop(),m=s.match(/_(B\d\dA?|B8A|TCI|SCL|AOT|WVP)(?:_(\d\dm))?$/i);return m?`${m[1].toUpperCase()}${m[2]?' ('+m[2]+')':''}`:s}
async function jp2Pick(groups){const js=groups.filter(g=>(g.jp2||g.j2k)&&!/(^|\/)(MSK_|QI_DATA\/|.*_PVI$)/i.test(g.base));if(js.length<5)return groups.filter(g=>!(g.jp2||g.j2k)).concat(js);
 const res=b=>{const m=b.match(/_(\d\d)m$/);return m?+m[1]:/_B(0[2348])$/i.test(b)?10:/_B(0[567]|8A|1[12])$/i.test(b)?20:60};
 const best=new Map();for(const g of js){const k=jp2Short(g.base).split(' ')[0];if(!/^B/.test(k))continue;const r=res(g.base);if(!best.has(k)||r<res(best.get(k).base))best.set(k,g)}
 const def=new Set(['B02','B03','B04','B08'].map(k=>best.get(k)).filter(Boolean));const ord=js.slice().sort((a,b)=>jp2Short(a.base).localeCompare(jp2Short(b.base)));
 const v=await modal('Bandas do Sentinel-2',`<p style="margin-top:0">O pacote tem ${js.length} arquivos JPEG 2000. Marque as bandas que serão abertas (cada banda de 10 m leva uns 10 s para decodificar, reduzida, ou 30 s em resolução total):</p>
  <div style="max-height:300px;overflow:auto;columns:2;border:1px solid #d0d7de;border-radius:6px;padding:4px 8px">${ord.map((g,i)=>`<label style="display:block"><input type="checkbox" data-jp="${js.indexOf(g)}" ${def.has(g)?'checked':''}> ${esc(jp2Short(g.base))}</label>`).join('')}</div>
  <p class="muted">B02, B03, B04 e B08 (10 m) bastam para composições e índices como o NDVI; B11 e B12 (20 m) entram no NDWI modificado, no NBR e na classificação. A SCL (nível 2A) é a classificação de cena da ESA: nuvem, sombra, água, vegetação.</p>`,[{t:'Cancelar',v:null},{t:'Abrir',primary:true,v:m=>[...m.querySelectorAll('[data-jp]:checked')].map(c=>js[+c.dataset.jp])}]);
 return groups.filter(g=>!(g.jp2||g.j2k)).concat(v||[])}
// conversão para GeoTIFF otimizado (COG), em resolução total, para a classificação da cena inteira em blocos
async function jp2CogDialog(){const fs=await new Promise(res=>{const i=document.createElement('input');i.type='file';i.multiple=true;i.accept='.jp2,.j2k';i.onchange=()=>res([...i.files]);i.click()});if(!fs.length)return;
 if(!await modal('Converter JPEG 2000 em COG',`<p>${fs.length} arquivo(s). Cada um é decodificado em resolução total (cerca de 30 s e 1 GB de memória por banda de 10 m do Sentinel-2) e gravado como GeoTIFF otimizado para a nuvem (COG, compressão sem perdas, com visões gerais).</p><p>Os arquivos .tif são baixados um a um: abra-os depois no CartoLab (ou no QGIS). Na classificação supervisionada, o COG permite classificar a cena inteira sem reduzir o pixel.</p>`,[{t:'Cancelar',v:false},{t:'Converter',primary:true,v:true}]))return;
 let ok=0;for(const f of fs){const name=f.name.replace(/\.(jp2|j2k)$/i,'');try{const u8=new Uint8Array(await f.arrayBuffer()),inf=await jp2Info(u8);if(inf.err)throw new Error(inf.err);if(!inf.geo)throw new Error('sem georreferenciamento');
   const d=await jp2Decode(inf.cs,0,`Decodificando “${name}”…`),T=d.bits<=8?Uint8Array:Uint16Array;if(d.bits>16||d.signed)throw new Error('só bandas de 8 ou 16 bits sem sinal');
   const A=new T(d.buf),bands=[];for(let k=0;k<d.nc;k++){if(d.nc===1){bands.push(A);break}const B=new T(d.W*d.H);for(let i=0;i<d.W*d.H;i++)B[i]=A[i*d.nc+k];bands.push(B)}
   const out=await rasBusy(`Gravando “${name}.tif” (COG)…`,p=>tiffWriteCOG(bands,d.W,d.H,inf.geo.gt,inf.geo.epsg,{dtype:d.bits<=8?'u8':'u16',nodata:0,resamp:/SCL|MSK|CLD|SNW/i.test(name)?'mode':'mean'},p));
   download(name+'.tif',out instanceof Blob?out:new Blob([out],{type:'image/tiff'}));ok++;hist('jp2cog',{arquivo:f.name,W:d.W,H:d.H,epsg:inf.geo.epsg,geo:inf.geo.src})}
  catch(e){toast(`“${f.name}”: ${e.message}`,8000)}}
 if(ok)toast(`${ok} arquivo(s) convertido(s) em COG. Abra os .tif baixados para usar a resolução total.`,8000)}
srMenu('lst','jp2cog','Converter JPEG 2000 em COG (Sentinel-2)…','gdal_translate -of COG (GDAL)',jp2CogDialog);
