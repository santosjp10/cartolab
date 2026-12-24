/* CartoLab — ferramentas de sensoriamento remoto pedidas pelo plano da disciplina 2027/01.
   Este arquivo é a cópia legível do bloco <script id="srFerramentas"> de index.html; tools/montar.py o insere lá.
   1. Nível de processamento das cenas e subtração do pixel escuro (DOS)   — semana 3
   2. Perfil espectral do pixel                                          — semanas 4, 12 e 13
   3. Serviços brasileiros a mais na lista de Serviços web                — semanas 2, 10 e 14
   4. Filtragem espacial                                                 — semana 11
   5. Quadro de comparação de classificadores e gama do SVM              — semana 13
   6. Detecção de mudanças entre duas datas (dNDVI, dNBR) e NBR          — semana 14
   7. Prazo de entrega das atividades
   8. Roteiros da disciplina (Ajuda › Roteiros da disciplina)
   9. Temperatura de superfície do Landsat                               — semanas 2 e 16
  10. Radar Sentinel-1 (Planetary Computer) na busca STAC                — semanas 2 e 14
  11. Acesso do professor (ID e senha), atividade assinada e correção protegida */
{
const srLast=()=>[...document.querySelectorAll('.modal-bg')].at(-1);
const srNum=(v,d)=>v===v&&v!=null?fmt(v,d):'—';
function srMenu(afterKey,key,label,qgis,fn){
 const ref=document.querySelector(`#mRaster [data-ras="${afterKey}"]`);if(!ref)return;
 const b=document.createElement('button');b.dataset.ras=key;if(qgis)b.dataset.qgis=qgis;b.textContent=label;ref.after(b);
 b.onclick=()=>{setTab('map');document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));fn()}}
const SRF=window.SRF=window.SRF||{};

/* ================= 1. nível de processamento ================= */
// Classifica pelo nome da coleção STAC (ou do arquivo) e pelas propriedades da cena. Na dúvida, diz que não sabe.
function srLevel(txt){const s=String(txt||'');
 if(/cop-dem|\bdem\b|srtm|nasadem|alos-dem|elevation/i.test(s))return null;
 if(/sentinel-1|\bs1[ab]?_|\bgrd\b|-rtc\b/i.test(s))return{k:'sar',sr:false,t:'Radar (Sentinel-1): retroespalhamento de micro-ondas, não é reflectância'};
 if(/l1c|msil1c|msi1c|l1tp|l1gt|l1gs|c2-l1|\btoa\b/i.test(s))return{k:'L1',sr:false,t:'Nível 1: reflectância no topo da atmosfera (TOA), sem correção atmosférica'};
 if(/16d|8d\b/i.test(s)&&/s2|sentinel|landsat/i.test(s))return{k:'L2',sr:true,t:'Cubo de dados: composição de várias datas feita com reflectância de superfície (já corrigida)'};
 if(/l2a|msil2a|msi2a|l2sp|l2sr|c2-l2|surface.?reflect|_sr\b|s2_l2a/i.test(s))return{k:'L2',sr:true,t:'Nível 2: reflectância de superfície, já com correção atmosférica'};
 return{k:'?',sr:null,t:'Nível de processamento não informado: confira na descrição do produto'}}
function srLevelOfLayer(L){if(!L||L.gtype!=='raster')return null;
 if(L.dos)return{k:'dos',sr:true,t:`Correção atmosférica aproximada: subtração do pixel escuro (DOS${L.dos.dos1?'1':''}) aplicada a “${L.dos.from}”`};
 if(L.stac)return srLevel([L.stac.collection,L.stac.level].filter(Boolean).join(' '));
 const lv=srLevel(L.name+' '+(L.file||''));return lv&&lv.k!=='?'?lv:null}
SRF.levelOf=srLevelOfLayer;
const SR_LVC={L2:['#dafbe1','#1a7f37','✓'],L1:['#fff8c5','#9a6700','!'],dos:['#ddf4ff','#0969da','≈'],sar:['#ddf4ff','#0969da','◉'],'?':['#f6f8fa','#57606a','?']};
function srBadge(lv,curto){const[bg,fg,ic]=SR_LVC[lv.k]||SR_LVC['?'];
 const dica=lv.k==='L2'?' Não é preciso aplicar a subtração do pixel escuro.':lv.k==='L1'?' Para índices e comparações entre datas, prefira a coleção de nível 2 ou use Raster › Correção atmosférica simples (DOS).':'';
 return `<div class="srLvl" style="background:${bg};color:${fg};border:1px solid ${fg}44;border-radius:6px;padding:4px 8px;margin:4px 0;font-size:12px"><b>${ic}</b> ${esc(lv.t)}.${curto?'':esc(dica)}</div>`}
// carregar uma cena: guarda o nível na camada e o mostra no rodapé da busca
{const o=stacLoad;stacLoad=async function(cat,it){const r=await o.apply(this,arguments);
 try{const p=it.properties||{},lv=srLevel([it.collection,p['processing:level'],p['s2:product_type'],p['landsat:correction']].filter(Boolean).join(' '));
  if(r&&r.L&&lv){r.L.stac.level=lv.k;setTimeout(()=>{const s=document.querySelector('#stS');if(s)s.insertAdjacentHTML('beforeend',srBadge(lv))},0)}}catch(e){console.warn(e)}
 return r}}
// na janela de busca STAC: o nível da coleção escolhida, logo abaixo da lista de coleções
function srStacHook(m){const sel=m.querySelector('#stCol');if(!sel||sel._sr)return;sel._sr=1;const d=document.createElement('div');d.id='stLvl';sel.closest('.row').after(d);
 const up=()=>{const o=sel.selectedOptions[0],lv=o?srLevel(sel.value+' '+o.textContent):null;d.innerHTML=lv?srBadge(lv,lv.k==='L2'):''};
 sel.addEventListener('change',up);new MutationObserver(up).observe(sel,{childList:true});up()}
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1&&n.classList&&n.classList.contains('modal-bg'))srStacHook(n)}).observe(document.body,{childList:true});

/* ================= comprimentos de onda das bandas ================= */
const WL_CN={COASTAL:443,BLUE:490,GREEN:560,RED:665,REDEDGE1:705,REDEDGE2:740,REDEDGE3:783,NIR:842,'NIR (8A)':865,NIR08:865,NIR09:945,CIRRUS:1375,SWIR16:1610,SWIR22:2190,SWIR1:1610,SWIR2:2190};
const WL_S2={B01:443,B02:490,B03:560,B04:665,B05:705,B06:740,B07:783,B08:842,B8A:865,B09:945,B10:1375,B11:1610,B12:2190};
const WL_OLI={B1:443,B2:482,B3:561,B4:655,B5:865,B6:1609,B7:2201,B8:590,B9:1373};
const OLI_CN={BLUE:482,GREEN:561,RED:655,NIR:865,NIR08:865,SWIR16:1609,SWIR22:2201,SWIR1:1609,SWIR2:2201};
const WL_TM={B1:485,B2:560,B3:660,B4:830,B5:1650,B7:2215};
const SR_NAOREFL=/^(scl|qa|qa_pixel|cena|lwir|lwir11|tir|st_b\d+|thermal)$/i;
function srSensor(L){const s=norm(L.name+' '+((L.stac&&L.stac.collection)||'')).replace(/[_\-.]/g,' ');
 if(/landsat ?[89]\b|\blc0?[89]\b|\boli\b/.test(s))return'oli';if(/landsat ?[457]\b|\blt0?[45]\b|\ble0?7\b|\betm\b|\btm\b/.test(s))return'tm';if(/landsat/.test(s))return'oli';return's2'}
// devolve as bandas de reflectância da camada, com o comprimento de onda central (nm) quando dá para saber
function srCols(L){const R=L.ras,sen=srSensor(L),out=[];
 R.names.forEach((nm,b)=>{const n=String(nm||'').trim(),u=n.toUpperCase();if(SR_NAOREFL.test(n)||/\b(lwir|thermal|térmica|termal)\b/i.test(n))return;
  let wl=(sen==='oli'&&OLI_CN[u])||WL_CN[u]||null;
  if(!wl){const m=u.match(/^(?:SR_|ST_)?B(?:AND)?[ _]?0*(\d{1,2}A?)$/);if(m){const k=m[1];
   if(sen==='oli'){if(k==='10'||k==='11')return;wl=WL_OLI['B'+k]||null}else if(sen==='tm'){if(k==='6')return;wl=WL_TM['B'+k]||null}else wl=WL_S2['B'+(k.endsWith('A')?k:k.padStart(2,'0'))]||null}}
  out.push({b,name:n||('Banda '+(b+1)),wl})});
 if(out.length&&out.every(c=>c.wl))out.sort((a,b)=>a.wl-b.wl);else out.forEach(c=>c.wl=null);
 return out}
SRF.cols=srCols;

/* ================= gráfico espectral (SVG) ================= */
function srTicks(a,b,n=5){const r=b-a||1,st0=Math.pow(10,Math.floor(Math.log10(r/n))),st=[1,2,5,10].map(k=>k*st0).find(s=>r/s<=n)||st0*10,out=[];for(let v=Math.ceil(a/st)*st;v<=b+st*1e-9;v+=st)out.push(+v.toFixed(10));return out}
function srChart(cols,series,opt={}){const W=opt.w||640,H=opt.h||300,ml=58,mr=14,mt=opt.regions===false?12:26,mb=44,pw=W-ml-mr,ph=H-mt-mb,useWL=cols.length>1&&cols.every(c=>c.wl);
 const x0=400,x1=2300,X=useWL?(wl=>ml+(wl-x0)/(x1-x0)*pw):null,xs=cols.map((c,i)=>useWL?X(c.wl):ml+(cols.length===1?pw/2:(i+0.5)/cols.length*pw));
 const all=series.flatMap(s=>s.vals).filter(v=>v===v&&isFinite(v));let y0=Math.min(0,...all),y1=all.length?Math.max(...all):1;if(!(y1>y0))y1=y0+1;y1+=(y1-y0)*0.06;
 const Y=v=>mt+ph-(v-y0)/(y1-y0)*ph,yt=srTicks(y0,y1),dd=Math.max(0,-Math.floor(Math.log10((yt[1]-yt[0])||1)));let g='';
 if(useWL&&opt.regions!==false){
  g+=`<defs><linearGradient id="srVis" x1="0" x2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset=".2" stop-color="#3b82f6"/><stop offset=".45" stop-color="#22c55e"/><stop offset=".65" stop-color="#eab308"/><stop offset=".8" stop-color="#f97316"/><stop offset="1" stop-color="#ef4444"/></linearGradient></defs>`;
  g+=`<rect x="${X(400)}" y="${mt}" width="${X(700)-X(400)}" height="${ph}" fill="url(#srVis)" opacity=".10"/><rect x="${X(400)}" y="${mt-12}" width="${X(700)-X(400)}" height="5" fill="url(#srVis)"/>`;
  g+=`<rect x="${X(700)}" y="${mt}" width="${X(1300)-X(700)}" height="${ph}" fill="#b91c1c" opacity=".045"/><rect x="${X(1300)}" y="${mt}" width="${X(2300)-X(1300)}" height="${ph}" fill="#7c2d12" opacity=".07"/>`;
  for(const[a,b]of[[1340,1460],[1790,1960]])g+=`<rect x="${X(a)}" y="${mt}" width="${X(b)-X(a)}" height="${ph}" fill="#8c959f" opacity=".22"><title>Absorção pelo vapor d’água: nenhum sensor óptico tem banda aqui</title></rect>`;
  g+=`<g font-size="10.5" fill="#57606a" text-anchor="middle"><text x="${(X(400)+X(700))/2}" y="${mt-16}">visível</text><text x="${(X(700)+X(1300))/2}" y="${mt-6}">infravermelho próximo (NIR)</text><text x="${(X(1300)+X(2300))/2}" y="${mt-6}">infravermelho de ondas curtas (SWIR)</text></g>`}
 g+=`<g font-size="11" fill="#57606a">`;for(const t of yt){const y=Y(t);g+=`<line x1="${ml}" x2="${W-mr}" y1="${y}" y2="${y}" stroke="#d0d7de" stroke-width=".6"/><text x="${ml-6}" y="${y+3.5}" text-anchor="end">${fmt(t,dd)}</text>`}
 if(useWL)for(const t of[400,700,1000,1300,1600,1900,2200])g+=`<line x1="${X(t)}" x2="${X(t)}" y1="${mt+ph}" y2="${mt+ph+4}" stroke="#57606a"/><text x="${X(t)}" y="${mt+ph+16}" text-anchor="middle">${t}</text>`;
 else cols.forEach((c,i)=>{g+=`<text x="${xs[i]}" y="${mt+ph+16}" text-anchor="middle">${esc(c.name.length>9?c.name.slice(0,8)+'…':c.name)}</text>`});
 g+=`<text x="${ml+pw/2}" y="${H-6}" text-anchor="middle">${useWL?'comprimento de onda (nm)':'banda'}</text><text transform="translate(13 ${mt+ph/2}) rotate(-90)" text-anchor="middle">${esc(opt.ylab||'valor')}</text></g>`;
 g+=`<line x1="${ml}" x2="${W-mr}" y1="${mt+ph}" y2="${mt+ph}" stroke="#57606a"/><line x1="${ml}" x2="${ml}" y1="${mt}" y2="${mt+ph}" stroke="#57606a"/>`;
 for(const s of series){let d='',pen=false;s.vals.forEach((v,i)=>{if(!(v===v&&isFinite(v))){pen=false;return}d+=(pen?'L':'M')+xs[i].toFixed(1)+' '+Y(v).toFixed(1);pen=true});
  if(s.bar){s.vals.forEach((v,i)=>{if(v===v)g+=`<rect x="${xs[i]-5}" y="${Math.min(Y(v),Y(0))}" width="10" height="${Math.abs(Y(0)-Y(v))}" fill="${s.color}" opacity=".85"><title>${esc(cols[i].name)}: ${fmt(v,4)}</title></rect>`});continue}
  g+=`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round"${s.dash?' stroke-dasharray="5 4"':''}/>`;
  s.vals.forEach((v,i)=>{if(v===v&&isFinite(v))g+=`<circle cx="${xs[i].toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3.4" fill="#fff" stroke="${s.color}" stroke-width="2"><title>${esc(s.name)} · ${esc(cols[i].name)}${cols[i].wl?' ('+cols[i].wl+' nm)':''}: ${fmt(v,4)}</title></circle>`})}
 if(useWL&&opt.bandMarks!==false)cols.forEach((c,i)=>{g+=`<line x1="${xs[i]}" x2="${xs[i]}" y1="${mt+ph-5}" y2="${mt+ph}" stroke="#24292f" stroke-width="1.4"><title>${esc(c.name)}: ${c.wl} nm</title></line>`});
 return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;display:block;font-family:system-ui,sans-serif" role="img" aria-label="${esc(opt.aria||'Gráfico espectral')}">${g}</svg>`}
SRF.chart=srChart;
const srYlab=vals=>{const v=vals.filter(x=>x===x);return v.length&&Math.max(...v)<=1.6&&Math.min(...v)>=-0.3?'reflectância':'valor do pixel (ND)'};

/* ================= 1b. subtração do pixel escuro (DOS) ================= */
function srQuantile(A,p,zeroNA){const n=A.length,step=Math.max(1,Math.floor(n/2e6)),tmp=[];for(let i=0;i<n;i+=step){const v=A[i];if(v===v&&isFinite(v)&&!(zeroNA&&v===0))tmp.push(v)}
 if(!tmp.length)return NaN;const f=Float64Array.from(tmp).sort();return p<=0?f[0]:f[Math.min(f.length-1,Math.floor(p*(f.length-1)))]}
async function srDosDialog(){if(!needRaster())return;
 const Ls=rasters().filter(L=>!L.ras.emb&&!L.ras.ts&&srCols(L).length>=2);if(!Ls.length)return toast('A subtração do pixel escuro precisa de uma imagem com várias bandas (ex.: Sentinel-2 ou Landsat).',6000);
 let L=Ls.find(x=>x.id===S.active)||Ls[0];
 const body=`<p style="margin-top:0">A <b>subtração do pixel escuro</b> (DOS, Chavez, 1988) supõe que os pixels mais escuros da cena (água limpa e profunda, sombra de relevo) deveriam refletir quase nada. O valor que eles registram é luz espalhada pela atmosfera, e esse valor é descontado de todos os pixels da banda.</p>
 <div class="row"><label>Imagem</label><select id="dsL" style="flex:1">${Ls.map(x=>`<option value="${x.id}" ${x===L?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div><div id="dsLv"></div>
 <div class="row"><label>Pixel escuro</label><select id="dsP" style="flex:1"><option value="0.0001">0,01 % mais escuros</option><option value="0.001" selected>0,1 % mais escuros (recomendado)</option><option value="0.01">1 % mais escuros</option><option value="0">valor mínimo da banda</option></select></div>
 <label style="display:flex;gap:6px;align-items:flex-start;margin:6px 0"><input type="checkbox" id="ds1" style="margin-top:3px"> <span>DOS1: supor que o objeto escuro reflete 1 % (só para imagem já em reflectância, de 0 a 1)</span></label>
 <div class="row"><label>Nome</label><input id="dsN" type="text" style="flex:1"></div>
 <p class="muted">Usar o percentil, e não o mínimo, evita que um pixel com defeito defina o desconto. Na correção de verdade (Sen2Cor, LaSRC) entram ainda o vapor d’água, os aerossóis e a geometria do Sol: por isso a DOS é uma aproximação.</p>`;
 const v=await modal('Correção atmosférica simples (subtração do pixel escuro)',body,[{t:'Cancelar',v:null},{t:'Aplicar',primary:true,v:m=>({L:layerById(m.querySelector('#dsL').value),p:+m.querySelector('#dsP').value,dos1:m.querySelector('#ds1').checked,name:m.querySelector('#dsN').value.trim()})}],m=>{
  m.querySelector('.modal').style.maxWidth='620px';const up=()=>{const X=layerById(m.querySelector('#dsL').value),lv=srLevelOfLayer(X);m.querySelector('#dsLv').innerHTML=lv?srBadge(lv,true):'';m.querySelector('#dsN').value=X.name+' (DOS)';
   const mx=Math.max(...srCols(X).map(c=>rasStats(X,c.b).max)),c1=m.querySelector('#ds1');c1.disabled=!(mx<=1.6);if(c1.disabled)c1.checked=false};m.querySelector('#dsL').onchange=up;up()});
 if(!v||!v.L)return;L=v.L;const lv=srLevelOfLayer(L);
 if(lv&&(lv.k==='L2'||lv.k==='dos')){const ok=await modal('Esta imagem já tem correção',`<p>${esc(lv.t)}.</p><p>Aplicar a subtração de novo desconta uma segunda vez a luz espalhada que a correção já retirou. Só continue se for para comparar os resultados em aula.</p>`,[{t:'Cancelar',v:false},{t:'Aplicar assim mesmo',primary:true,v:true}]);if(!ok)return}
 const R=L.ras,cols=srCols(L),zna=!!L.style.zeroNA,rho=v.dos1?0.01:0,G=gridOf(L);
 const res=await rasBusy('Subtraindo o pixel escuro…',async prog=>{const bands=[],dark=new Array(R.bands.length).fill(null);let k=0;
  for(let b=0;b<R.bands.length;b++){const A=R.bands[b];if(!cols.some(c=>c.b===b)){bands.push(A.slice());continue}
   const d=srQuantile(A,v.p,zna);dark[b]=d;const out=new Float32Array(A.length);for(let i=0;i<A.length;i++){const x=A[i];out[i]=x!==x||(zna&&x===0)?NaN:Math.max(0,x-d+rho)}bands.push(out);prog(++k/cols.length);await new Promise(r=>setTimeout(r,0))}
  return{bands,dark}});
 const N=addRasterLayer(v.name||L.name+' (DOS)',{...G,bands:res.bands},R.names.slice(),L.srcCrs,{});
 for(const k of['mode','rgb','band','stretch','ramp','srcRes'])if(L.style[k]!==undefined)N.style[k]=JSON.parse(JSON.stringify(L.style[k]));
 N.dos={from:L.name,p:v.p,dos1:v.dos1,dark:res.dark};hist('dos',{L:L.name,out:N.name,p:v.p,dos1:v.dos1,dark:res.dark});S.styleVer++;renderLayers();renderStyle();redraw();invalidateLayout();
 // relatório: quanto foi descontado em cada banda
 const rows=cols.map(c=>{const st=rasStats(L,c.b),d=res.dark[c.b];return{...c,d,mean:st.mean,pct:st.mean?d/st.mean*100:NaN}}),dd=srYlab(rows.map(r=>r.mean))==='reflectância'?4:0;
 const ray=rows.length>=3&&rows.every(r=>r.wl)&&rows.every((r,i)=>i===0||r.d<=rows[0].d)&&rows.every((r,i)=>i===rows.length-1||r.d>=rows.at(-1).d);
 await modal('Subtração do pixel escuro: resultado',`<p style="margin-top:0">Camada criada: <b>${esc(N.name)}</b>. O valor descontado de cada banda:</p>
  ${srChart(rows,[{name:'valor descontado',color:'#0969da',vals:rows.map(r=>r.d),bar:true}],{ylab:'valor descontado',h:230,bandMarks:false,aria:'Valor do pixel escuro por banda'})}
  <table class="clt" style="width:100%;margin-top:6px"><thead><tr><th>Banda</th><th>λ (nm)</th><th>Pixel escuro</th><th>Média da banda</th><th>% da média</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.name)}</td><td style="text-align:right">${r.wl||'—'}</td><td style="text-align:right">${srNum(r.d,dd)}</td><td style="text-align:right">${srNum(r.mean,dd)}</td><td style="text-align:right">${srNum(r.pct,1)} %</td></tr>`).join('')}</tbody></table>
  <p class="muted">${ray?'Repare que o desconto é maior no azul e diminui em direção ao infravermelho: é o espalhamento de Rayleigh (proporcional a 1/λ⁴) visto na aula 2.':'Em geral o desconto é maior no azul e menor no infravermelho, por causa do espalhamento de Rayleigh (1/λ⁴). Se aqui não for assim, a cena pode ter pouca água ou sombra, ou bruma e fumaça (espalhamento de Mie).'} Compare as duas camadas com o Identificar ou com o perfil espectral.</p>`,[{t:'Fechar',v:true,primary:true}],m=>{m.querySelector('.modal').style.minWidth='min(620px,94vw)'});
 return N}
SRF.dos=srDosDialog;

/* ================= 2. perfil espectral do pixel ================= */
async function srSpecOpen(L,first){
 const ok=x=>x&&x.gtype==='raster'&&!x.ras.emb&&srCols(x).length>=2;
 if(!ok(L)){const Ls=rasters().filter(ok);if(!Ls.length)return toast('O perfil espectral precisa de uma imagem com várias bandas (ex.: uma cena Sentinel-2 ou Landsat).',6000);
  L=Ls.find(x=>x.id===S.active)||Ls[0];
  if(Ls.length>1){const id=await modal('Perfil espectral',`<div class="row"><label>Imagem</label><select id="spL" style="flex:1">${Ls.map(x=>`<option value="${x.id}" ${x===L?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div>`,[{t:'Cancelar',v:null},{t:'Continuar',primary:true,v:m=>m.querySelector('#spL').value}]);if(!id)return;L=layerById(id)}}
 const cols=srCols(L),pts=[],MAX=8,ss=[];
 const add=(x,y)=>{const v=rasValueAt(L,x,y);if(!v||cols.every(c=>!(v[c.b]===v[c.b]))){toast('Ponto fora da imagem ou sem dado.',2500);return false}pts.push({x,y,vals:cols.map(c=>v[c.b]),name:'Ponto '+(pts.length+1)});return true};
 if(first)add(first[0],first[1]);let pick=!pts.length;
 for(;;){
  if(pick&&pts.length<MAX){const p=await pickPoint(`Perfil espectral: clique um pixel de “${L.name}” (${pts.length?'Esc volta ao gráfico':'Esc cancela'}).`);if(p)add(p[0],p[1]);else if(!pts.length)return}
  pick=false;if(!pts.length)return;
  const col=k=>DISTINCT[k%DISTINCT.length],useWL=cols.every(c=>c.wl),all=pts.flatMap(p=>p.vals),ylab=srYlab(all);
  const legend=pts.map((p,k)=>`<div style="display:flex;align-items:center;gap:6px;margin:2px 0"><span style="display:inline-block;width:18px;border-top:3px solid ${col(k)}"></span><input data-pn="${k}" type="text" value="${esc(p.name)}" style="width:150px" aria-label="Nome do ponto ${k+1}"><span class="muted" style="font-size:11px">E ${fmt(p.x,0)} · N ${fmt(p.y,0)}</span><button class="sm" data-pdel="${k}" title="Remover este ponto" aria-label="Remover ${esc(p.name)}">✕</button></div>`).join('');
  const nota=useWL?'':`<p class="muted">Os nomes das bandas não dizem o comprimento de onda; o gráfico segue a ordem das bandas. Com cenas do STAC ou bandas nomeadas como B02…B12 (Sentinel-2) e B1…B7 (Landsat), o eixo passa a ser o comprimento de onda.</p>`;
  const save=m=>m.querySelectorAll('[data-pn]').forEach(i=>{const k=+i.dataset.pn;if(pts[k])pts[k].name=i.value.trim()||('Ponto '+(k+1))});
  let del=null;
  const a=await modal(`Perfil espectral — ${esc(L.name)}`,`${srChart(cols,pts.map((p,k)=>({name:p.name,color:col(k),vals:p.vals})),{ylab,aria:'Perfil espectral dos pontos escolhidos'})}
   <div style="display:flex;flex-wrap:wrap;gap:4px 18px;align-items:flex-start;margin-top:6px"><div>${legend}</div><p class="muted" style="flex:1;min-width:220px;margin:2px 0;font-size:12px">Dê nome a cada ponto (soja, solo exposto, água…). Compare: a vegetação sadia reflete pouco no vermelho e muito no infravermelho próximo; o solo sobe devagar; a água reflete pouco e cai a quase zero no infravermelho.</p></div>${nota}`,
   [{t:'Fechar',v:m=>{save(m);return null}},{t:'Tabela (CSV)',v:m=>{save(m);return'csv'}},{t:'Limpar',v:'clr'},{t:'+ Outro ponto',primary:true,v:m=>{save(m);return'add'}}],
   m=>{m.querySelector('.modal').style.minWidth='min(700px,96vw)';m.querySelectorAll('[data-pdel]').forEach(b=>b.onclick=()=>{save(m);del=+b.dataset.pdel;m.querySelector('.mf button[data-i="0"]').click()})});
  if(del!=null){pts.splice(del,1);if(!pts.length)pick=true;continue}
  if(a==='csv'){const n=v=>v===v?String(Math.round(v*1e5)/1e5).replace('.',','):'';
   download(`perfil_espectral_${safeName(L.name)}.csv`,new Blob(['﻿banda;comprimento_onda_nm;'+pts.map(p=>`${p.name} (E ${Math.round(p.x)} N ${Math.round(p.y)})`).join(';')+'\r\n'+cols.map((c,i)=>[c.name,c.wl||'',...pts.map(p=>n(p.vals[i]))].join(';')).join('\r\n')+'\r\n'],{type:'text/csv'}));continue}
  if(a==='clr'){pts.length=0;pick=true;continue}
  if(a!=='add')return;if(pts.length>=MAX){toast(`Até ${MAX} pontos por gráfico.`,2500);continue}pick=true}}
SRF.spec=srSpecOpen;
// botão no Identificar: abre o perfil do pixel clicado
{const o=rasIdentify;rasIdentify=function(X,Y){let h=o.apply(this,arguments);
 for(const L of S.layers){if(L.gtype!=='raster'||!L.visible||L.ras.emb)continue;if(srCols(L).length<3||!rasValueAt(L,X,Y))continue;
  h+=`<p style="margin:4px 0"><button class="sm" data-spx="${L.id}" data-x="${X}" data-y="${Y}">📈 Perfil espectral${S.layers.filter(l=>l.gtype==='raster'&&l.visible).length>1?' — '+esc(L.name):''}</button></p>`}
 return h}}
$('#idPop').addEventListener('click',e=>{const b=e.target.closest('[data-spx]');if(!b)return;$('#idPop').style.display='none';srSpecOpen(layerById(b.dataset.spx),[+b.dataset.x,+b.dataset.y])});

/* ================= serviços brasileiros (Arquivo › Serviços web) ================= */
// Endereços tirados dos catálogos de metadados oficiais. O acesso direto do navegador depende de o servidor liberar o CORS.
for(const p of[['https://cnuc-mapserv.mma.gov.br/cgi-bin/mapserv','MMA — Cadastro Nacional de Unidades de Conservação (CNUC)'],
 ['https://www.snirh.gov.br/arcgis/services/SPR/Massa_dagua/MapServer/WMSServer','ANA — Massas d’água (SNIRH)']])if(!OGC_PRESETS.some(q=>q[0]===p[0]))OGC_PRESETS.push(p);

/* ================= 4. filtragem espacial (semana 11) ================= */
const BIN={3:[1,2,1],5:[1,4,6,4,1],7:[1,6,15,20,15,6,1]};
const SR_FILT={
 mean:{n:'Média (passa-baixa)',k:[3,5,7],q:'r.neighbors (average)',d:'Cada pixel vira a média da janela. Suaviza o ruído e os detalhes finos, mas também borra as bordas.',K:k=>Array(k*k).fill(1),norm:true},
 gauss:{n:'Gaussiano',k:[3,5,7],q:'Gaussian filter (SAGA)',d:'Média ponderada: os vizinhos mais próximos pesam mais. Suaviza borrando menos que a média simples.',K:k=>{const b=BIN[k];return b.flatMap(a=>b.map(c=>a*c))},norm:true},
 median:{n:'Mediana',k:[3,5,7],q:'r.neighbors (median)',d:'Cada pixel vira o valor do meio dos vizinhos ordenados. Remove ruído do tipo “sal e pimenta” e preserva as bordas melhor que a média.',ord:'median'},
 mode:{n:'Moda (maioria)',k:[3,5,7],q:'r.neighbors (mode), Majority filter (SAGA)',d:'Cada pixel vira o valor mais frequente da janela. Usado depois da classificação para limpar pixels isolados (efeito “sal e pimenta”) sem criar valores novos.',ord:'mode'},
 high:{n:'Passa-alta (realce de detalhes)',k:[3,5,7],q:'r.mfilter (GRASS)',d:'O centro recebe peso positivo e os vizinhos, negativo. Remove o “fundo” uniforme e deixa os detalhes e as bordas. A soma dos pesos é zero.',K:k=>{const a=Array(k*k).fill(-1);a[(k*k-1)/2]=k*k-1;return a}},
 lap:{n:'Laplaciano (bordas em todas as direções)',k:[3],q:'r.mfilter (GRASS), Laplacian filter (SAGA)',d:'Segunda derivada: responde às mudanças bruscas de valor em qualquer direção. Valores longe de zero marcam bordas.',K:()=>[0,-1,0,-1,4,-1,0,-1,0]},
 sobel:{n:'Sobel (intensidade de borda)',k:[3],q:'Edge detection, Sobel (SAGA)',d:'Combina dois núcleos, um para as bordas verticais (Gx) e outro para as horizontais (Gy). O resultado é √(Gx² + Gy²): quanto maior, mais forte a borda.',K:()=>[-1,0,1,-2,0,2,-1,0,1],K2:[-1,-2,-1,0,0,0,1,2,1]},
 custom:{n:'Núcleo personalizado',k:[3,5,7],q:'r.mfilter (GRASS)',d:'Digite os pesos. Se a soma não for zero, o resultado é dividido pela soma (como na média).',K:k=>{const a=Array(k*k).fill(0);a[(k*k-1)/2]=1;return a},edit:true}};
// filtra a matriz A (W×H). NaN é ignorado nos filtros que normalizam; nos de borda, um vizinho sem dado anula o pixel.
async function srFilter(A,W,H,f,k,K,prog){const r=(k-1)/2,out=new Float32Array(W*H).fill(NaN),buf=new Float64Array(k*k),F=SR_FILT[f];
 const sum=K?K.reduce((a,b)=>a+b,0):0,norm=F.norm||(f==='custom'&&Math.abs(sum)>1e-12),K2=F.K2||null;let last=performance.now();
 for(let y=0;y<H;y++){
  for(let x=0;x<W;x++){const c=A[y*W+x];if(c!==c)continue;
   if(F.ord){let n=0;for(let dy=-r;dy<=r;dy++){const yy=y+dy;if(yy<0||yy>=H)continue;for(let dx=-r;dx<=r;dx++){const xx=x+dx;if(xx<0||xx>=W)continue;const v=A[yy*W+xx];if(v===v)buf[n++]=v}}
    if(F.ord==='median'){const s=buf.subarray(0,n).sort();out[y*W+x]=n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2}
    else{const m=new Map();let best=c,bn=0;for(let i=0;i<n;i++)m.set(buf[i],(m.get(buf[i])||0)+1);for(const[v,q]of m)if(q>bn||(q===bn&&v===c)){best=v;bn=q}out[y*W+x]=best}continue}
   let s1=0,s2=0,ws=0,bad=false,i=0;
   for(let dy=-r;dy<=r;dy++){const yy=Math.min(H-1,Math.max(0,y+dy));for(let dx=-r;dx<=r;dx++,i++){const xx=Math.min(W-1,Math.max(0,x+dx)),v=A[yy*W+xx],w=K[i];
     if(v!==v){if(norm)continue;bad=true;break}s1+=w*v;ws+=w;if(K2)s2+=K2[i]*v}if(bad)break}
   out[y*W+x]=bad?NaN:K2?Math.hypot(s1,s2):norm?(ws?s1/ws:NaN):s1}
  if((y&15)===0&&performance.now()-last>100){last=performance.now();prog(y/H);await new Promise(res=>setTimeout(res,0))}}
 return out}
SRF.filter=srFilter;
function srKernelHTML(f,k,K){const F=SR_FILT[f];
 if(F.ord)return `<div class="muted" style="font-size:12px">Não usa pesos: ordena os ${k*k} valores da janela ${k} × ${k} e escolhe ${F.ord==='median'?'o do meio':'o mais frequente'}.</div>`;
 const g=(M,lab)=>`<div><div class="muted" style="font-size:11px">${lab}</div><table class="srK" style="border-collapse:collapse;font:12px ui-monospace,monospace">${Array.from({length:k},(_,y)=>`<tr>${Array.from({length:k},(_,x)=>{const i=y*k+x,v=M[i];return`<td style="border:1px solid #d0d7de;padding:0;text-align:center;background:${v>0?'#ddf4ff':v<0?'#ffebe9':'#fff'}">${F.edit?`<input data-kw="${i}" value="${v}" style="width:38px;border:0;text-align:center;background:transparent;font:inherit" aria-label="peso linha ${y+1} coluna ${x+1}">`:`<span style="display:inline-block;min-width:30px;padding:3px 2px">${v}</span>`}</td>`}).join('')}</tr>`).join('')}</table></div>`;
 const sum=K.reduce((a,b)=>a+b,0);
 return `<div style="display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap">${g(K,F.K2?'Gx (bordas verticais)':'Pesos')}${F.K2?g(F.K2,'Gy (bordas horizontais)'):''}<div class="muted" style="font-size:12px;max-width:220px">Soma dos pesos: <b>${fmt(sum,2)}</b>${F.norm||(f==='custom'&&sum)?` · o resultado é dividido por ${fmt(sum,2)}`:''}.</div></div>`}
async function srFilterDialog(){if(!needRaster())return;
 const Ls=rasters().filter(L=>!L.ras.emb);let L=Ls.find(x=>x.id===S.active)||Ls[0];
 let f=L.style.mode==='class'?'mode':'mean',k=3,K=SR_FILT[f].K?SR_FILT[f].K(k):null;
 const body=`<div class="row"><label>Imagem</label><select id="sfL" style="flex:1">${Ls.map(x=>`<option value="${x.id}" ${x===L?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div>
 <div class="row"><label>Banda</label><select id="sfB" style="flex:1"></select></div>
 <div class="row"><label>Filtro</label><select id="sfF" style="flex:1">${Object.entries(SR_FILT).map(([key,v])=>`<option value="${key}">${v.n}</option>`).join('')}</select><label style="min-width:0;margin-left:8px">Janela</label><select id="sfK"></select></div>
 <p id="sfD" style="margin:4px 0 8px"></p><div id="sfKer"></div>
 <div style="display:flex;gap:10px;margin-top:10px;flex-wrap:wrap"><figure style="margin:0"><canvas id="sfP0" width="192" height="192" style="border:1px solid #d0d7de;image-rendering:pixelated;display:block"></canvas><figcaption class="muted" style="font-size:11px">original (centro da vista)</figcaption></figure><figure style="margin:0"><canvas id="sfP1" width="192" height="192" style="border:1px solid #d0d7de;image-rendering:pixelated;display:block"></canvas><figcaption class="muted" style="font-size:11px">filtrada (prévia)</figcaption></figure></div>
 <div class="row" style="margin-top:8px"><label>Nome</label><input id="sfN" type="text" style="flex:1"></div>`;
 const v=await modal('Filtragem espacial',body,[{t:'Cancelar',v:null},{t:'Aplicar',primary:true,v:m=>({L:layerById(m.querySelector('#sfL').value),b:m.querySelector('#sfB').value,f,k,K:K&&K.slice(),name:m.querySelector('#sfN').value.trim()})}],m=>{
  m.querySelector('.modal').style.minWidth='min(620px,96vw)';const q=s=>m.querySelector(s);let pv=0;
  const bands=()=>{const X=layerById(q('#sfL').value),n=X.ras.names;q('#sfB').innerHTML=(n.length>1?`<option value="all">todas as bandas (${n.length})</option>`:'')+n.map((nm,b)=>`<option value="${b}">${esc(nm)}</option>`).join('');
   if(n.length>1&&X.style.mode==='rgb')q('#sfB').value='all';else q('#sfB').value=String(X.style.band||0)};
  const prev=()=>{const my=++pv;setTimeout(async()=>{if(my!==pv)return;const X=layerById(q('#sfL').value),R=X.ras,bv=q('#sfB').value,b=bv==='all'?(X.style.mode==='rgb'?X.style.rgb[0]:0):+bv;
   const[cx,cy]=s2w(CW/2,CH/2);let c0=Math.floor((cx-R.x0)/R.rx)-48,r0=Math.floor((R.y0-cy)/R.ry)-48;c0=Math.max(0,Math.min(R.W-96,c0));r0=Math.max(0,Math.min(R.H-96,r0));const w=Math.min(96,R.W),h=Math.min(96,R.H);
   const A=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)A[y*w+x]=R.bands[b][(r0+y)*R.W+c0+x];
   const B=await srFilter(A,w,h,f,k,K,()=>{});if(my!==pv||!document.body.contains(m))return;
   const cls=X.style.mode==='class'&&(f==='mode'||f==='median')?X.style:null;
   for(const[id,M]of[['#sfP0',A],['#sfP1',B]]){const C=q(id),x=C.getContext('2d'),im=x.createImageData(w,h),vs=[...M].filter(t=>t===t).sort((a,b)=>a-b),lo=vs[Math.floor(vs.length*0.02)]??0,hi=vs[Math.floor(vs.length*0.98)]??1,ci=cls?rasClassIndex(cls):null;
    for(let i=0;i<w*h;i++){const t=M[i];let rgb=[255,255,255];if(t===t){if(ci){const j=ci(t);const hx=j>=0?cls.classes[j].color:'#ffffff';rgb=[1,3,5].map(o=>parseInt(hx.slice(o,o+2),16))}else{const g=Math.max(0,Math.min(255,Math.round((t-lo)/((hi-lo)||1)*255)));rgb=[g,g,g]}}im.data.set([...rgb,255],i*4)}
    C.width=w;C.height=h;C.style.width=Math.round(192*w/96)+'px';C.style.height=Math.round(192*h/96)+'px';x.putImageData(im,0,0)}},120)};
  const upF=()=>{const F=SR_FILT[f];q('#sfK').innerHTML=F.k.map(n=>`<option value="${n}" ${n===k?'selected':''}>${n} × ${n}</option>`).join('');if(!F.k.includes(k)){k=F.k[0];q('#sfK').value=String(k)}
   K=F.K?F.K(k):null;q('#sfD').textContent=F.d;q('#sfKer').innerHTML=srKernelHTML(f,k,K);const X=layerById(q('#sfL').value);q('#sfN').value=`${X.name} — ${F.n.replace(/ \(.*\)$/,'')} ${k}×${k}`;
   q('#sfKer').querySelectorAll('[data-kw]').forEach(i=>i.oninput=()=>{const t=parseFloat(i.value.replace(',','.'));K[+i.dataset.kw]=isFinite(t)?t:0;const sum=K.reduce((a,b)=>a+b,0),el=q('#sfKer .muted:last-child');if(el)el.innerHTML=`Soma dos pesos: <b>${fmt(sum,2)}</b>${Math.abs(sum)>1e-12?` · o resultado é dividido por ${fmt(sum,2)}`:''}.`;prev()});prev()};
  q('#sfF').value=f;q('#sfF').onchange=()=>{f=q('#sfF').value;upF()};q('#sfK').onchange=()=>{k=+q('#sfK').value;upF()};q('#sfL').onchange=()=>{bands();upF()};q('#sfB').onchange=prev;bands();upF()});
 if(!v||!v.L)return;L=v.L;const R=L.ras,idx=v.b==='all'?R.names.map((_,b)=>b):[+v.b],F=SR_FILT[v.f];
 const out=await rasBusy(`Filtrando (${F.n.toLowerCase()}, ${v.k} × ${v.k})…`,async prog=>{const o=[];for(let j=0;j<idx.length;j++)o.push(await srFilter(R.bands[idx[j]],R.W,R.H,v.f,v.k,v.K,p=>prog((j+p)/idx.length)));return o});
 const N=addRasterLayer(v.name||L.name+' (filtrada)',{...gridOf(L),bands:out},idx.map(b=>R.names[b]),L.srcCrs,{});
 const keep=(v.f==='mode'||v.f==='median'||v.f==='mean'||v.f==='gauss');
 if(keep&&idx.length===R.names.length)for(const key of['mode','rgb','band','stretch','ramp','classes','method','srcRes','zeroNA'])if(L.style[key]!==undefined)N.style[key]=JSON.parse(JSON.stringify(L.style[key]));
 if(!keep||idx.length===1&&L.style.mode!=='class'){N.style.mode='gray';N.style.band=0;N.style.stretch='p2'}
 hist('filtro',{L:L.name,out:N.name,filtro:v.f,janela:v.k,pesos:v.K,bandas:idx.map(b=>R.names[b])});S.styleVer++;renderLayers();renderStyle();redraw();invalidateLayout();
 toast(`Camada “${N.name}” criada. Compare com a original ligando e desligando as camadas.`,5000);return N}
SRF.filterDialog=srFilterDialog;

/* ================= 5. comparar classificadores e gama do SVM (semana 13) ================= */
// Cada classificação supervisionada entra num quadro com método, parâmetros, amostras, exatidão e Kappa,
// para comparar Random Forest, SVM e MaxVer sem anotar à mão. O quadro vive enquanto a página estiver aberta.
const CMP=CL.cmp=CL.cmp||[];let cmpS=null,cmpA=null,cmpP=null;if(CL.svG===undefined)CL.svG=null;
{const o=supChange;supChange=function(c,t){if(c==='svG'){const v=parseFloat(String(t.value).replace(',','.'));CL.svG=v>0?v:null;return true}return o.apply(this,arguments)}}
{const o=supRunW;supRunW=function(fn,args){if(fn==='supRun'){args=args.slice();const m=args[0],d=args[7];if(m==='svm'&&CL.svG>0)args[9]={...args[9],gamma:CL.svG};
  cmpP={m,lim:(m==='maxver'||m==='mindist')?+CL.sthr||0:0,trees:CL.trees,C:CL.svC,g:m==='svm'?(CL.svG>0?CL.svG:1/d):null,gdef:!(CL.svG>0),d}}return o.call(this,fn,args,...[].slice.call(arguments,2))}}
{const o=supStep3;supStep3=function(){let h=o.apply(this,arguments);if(CL.smethod!=='svm')return h;
 const obj=CL.unit==='obj',def=obj?'1 ÷ número de atributos':`1 ÷ ${CL.d} bandas = ${fmt(1/CL.d,3)}`;
 return h.replace('maior = fronteiras mais ajustadas às amostras</span></div>',m=>m+`<div class="row"><label>Gama (γ) do núcleo</label><input type="number" data-c="svG" min="0" step="any" value="${CL.svG??''}" placeholder="${obj?'padrão':fmt(1/CL.d,3)}" style="width:70px" aria-label="Gama do núcleo RBF"><span class="muted">vazio = padrão (${def}). Maior = núcleo mais estreito: fronteiras mais sinuosas e risco de decorar as amostras. Menor = fronteiras mais suaves.</span></div>`)}}
{const o=clsRender;clsRender=function(){
 if(CL.sres&&CL.sres!==cmpS){cmpS=CL.sres;const r=CL.sres,p=cmpP||{};
  CMP.push({n:CMP.length+1,m:r.name,unit:r.obj?'objeto':'pixel',par:p.m==='rf'?`${p.trees} árvores`:p.m==='svm'?`C = ${fmt(p.C,2)} · γ = ${fmt(p.g,3)}${p.gdef?' (padrão)':''}`:p.lim?`limiar ${fmt(p.lim*100,p.lim===0.999?1:0)}%`:'—',nt:r.nt,nv:r.nv,oob:r.oob,oa:r.acc?r.acc.oa:null,k:r.acc?r.acc.kappa:null,oaP:null,kP:null,np:null,ms:r.ms});cmpA=CL.acc}
 if(CL.acc&&CL.acc!==cmpA){cmpA=CL.acc;if(CL.acc.src!=='hold'&&CMP.length){const x=CMP.at(-1),o=CL.acc.ol;x.oaP=o?o.oa:CL.acc.a.oa;x.oaPci=o?o.oaCI:null;x.oaE=!!o;x.kP=o?o.kappa:CL.acc.a.kappa;x.np=CL.acc.a.n}}
 return o.apply(this,arguments)}}
const srLK=k=>k==null?'':k<0?'pior que o acaso':k<=0.2?'leve':k<=0.4?'razoável':k<=0.6?'moderada':k<=0.8?'substancial':'quase perfeita';
function srCmpHTML(){if(!CMP.length)return'';const sc=x=>x.oaP!=null?x.oaP:x.oa,best=CMP.reduce((b,x)=>sc(x)!=null&&(b==null||sc(x)>sc(b))?x:b,null),pc=v=>v==null?'—':fmt(v*100,1)+'%';
 const curto=m=>m.replace(/ \(núcleo RBF\)/,'').replace(/Máxima Verossimilhança \(MaxVer\)/,'MaxVer').replace(/Distância mínima.*/,'Dist. mínima'),hasO=CMP.some(x=>x.oob!=null),hasP=CMP.some(x=>x.oaP!=null),R='text-align:right;white-space:nowrap';
 return `<h5>Quadro de comparação (${CMP.length} ${CMP.length===1?'rodada':'rodadas'})</h5><table class="clt" style="width:100%;font-size:12px"><thead><tr><th>#</th><th>Classificador</th>${hasO?'<th title="Random Forest: exatidão fora da bolsa">OOB</th>':''}<th title="Validação com os polígonos reservados (tende a ser otimista)">Reserva</th>${hasP?'<th title="Exatidão global estimada com os pontos de validação, ponderada pela área (Olofsson et al., 2014), com IC 95%">Pontos (estimada)</th>':''}</tr></thead><tbody>${CMP.map(x=>`<tr${x===best&&CMP.length>1?' style="font-weight:600;background:#dafbe1"':''} title="${esc(`${x.par} · treino ${x.nt}, validação ${x.nv} · ${fmt(x.ms/1000,1)} s`)}"><td>${x.n}</td><td>${esc(curto(x.m))}${x.unit==='objeto'?' (obj.)':''}<div class="muted" style="font-size:11px;font-weight:400">${esc(x.par)}</div></td>${hasO?`<td style="${R}">${pc(x.oob)}</td>`:''}<td style="${R}">${pc(x.oa)}</td>${hasP?`<td style="${R}">${pc(x.oaP)}${x.oaPci!=null?` <span class="muted">± ${fmt(x.oaPci*100,1)}</span>`:''}${x.oaP!=null&&!x.oaE?' <span class="muted" title="sem ponderação por área">*</span>':''}</td>`:''}</tr>`).join('')}</tbody></table>
 <p class="cltx muted" style="font-size:11px">Compare rodadas com as mesmas amostras e a mesma validação. ${best&&CMP.length>1?`Maior exatidão: rodada ${best.n} (${esc(curto(best.m))}). Diferenças menores que o IC não indicam que um classificador seja melhor. `:''}O CSV traz também o Kappa, as amostras e o tempo.</p>
 <div class="clact"><button class="sm" data-srcmp="csv">Quadro (CSV)</button><button class="sm" data-srcmp="clr">Limpar o quadro</button></div>`}
{const o=supResHTML;supResHTML=function(){return o.apply(this,arguments)+srCmpHTML()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-srcmp]');if(!b)return;
 if(b.dataset.srcmp==='clr'){CMP.length=0;cmpS=CL.sres;clsRender();return}
 const n=v=>v==null?'':String(Math.round(v*1e4)/1e4).replace('.',',');
 download('comparacao_classificadores.csv',new Blob(['﻿rodada;classificador;unidade;parametros;treino;validacao;oob;exatidao_reserva;kappa_reserva;exatidao_pontos_estimada;ic95_pontos;kappa_pontos;n_pontos;tempo_s\r\n'+CMP.map(x=>[x.n,x.m,x.unit,x.par,x.nt,x.nv,n(x.oob),n(x.oa),n(x.k),n(x.oaP),n(x.oaPci),n(x.kP),x.np||'',n(x.ms/1000)].join(';')).join('\r\n')+'\r\n'],{type:'text/csv'}))});

/* ================= 6. detecção de mudanças entre duas datas e NBR (semana 14) ================= */
// NBR na calculadora de índices (antes do item “Fórmula livre”)
{const livre=IDX.LIVRE;delete IDX.LIVRE;IDX.NBR={f:'(NIR − SWIR2) / (NIR + SWIR2) — Razão Normalizada de Queimada (Key e Benson, 2006)',r:['NIR','SWIR2'],fn:(n,w)=>(n-w)/(n+w),ramp:'NDVI (vermelho–verde)'};IDX.LIVRE=livre}
{const o=guessBand;guessBand=function(role){if(role==='SWIR2'){for(const L of rasters()){const c=srCols(L).find(c=>c.wl>=2000&&c.wl<=2400);if(c)return L.id+':'+c.b;
  for(let b=0;b<L.ras.names.length;b++)if(/swir ?2|swir22|\bb12\b/i.test(L.ras.names[b]))return L.id+':'+b}return null}return o.apply(this,arguments)}}
// classes de severidade do dNBR (USGS/FIREMON, Key e Benson, 2006) e limiares sugeridos para o dNDVI
const DNBR_CL=[[-2,-0.25,'Rebrota alta (< −0,25)','#1a9850'],[-0.25,-0.1,'Rebrota baixa (−0,25 a −0,10)','#91cf60'],[-0.1,0.1,'Não queimado (−0,10 a 0,10)','#e0e0e0'],[0.1,0.27,'Severidade baixa (0,10 a 0,27)','#fee08b'],[0.27,0.44,'Severidade moderada-baixa (0,27 a 0,44)','#fdae61'],[0.44,0.66,'Severidade moderada-alta (0,44 a 0,66)','#f46d43'],[0.66,2.0001,'Severidade alta (> 0,66)','#a50026']];
const DNDVI_CL=[[-2,-0.2,'Ganho forte de vegetação (< −0,20)','#1a9850'],[-0.2,-0.05,'Ganho de vegetação (−0,20 a −0,05)','#a6d96a'],[-0.05,0.05,'Sem mudança (−0,05 a 0,05)','#e0e0e0'],[0.05,0.2,'Perda de vegetação (0,05 a 0,20)','#fdae61'],[0.2,2.0001,'Perda forte de vegetação (> 0,20)','#d7191c']];
const SR_CHG={dnbr:{n:'dNBR — queimadas',ix:'NBR',r2:'SWIR2',cl:DNBR_CL,fonte:'Classes de severidade do USGS (Key e Benson, 2006). Ajuste os limiares ao seu caso com dados de campo.'},
 dndvi:{n:'dNDVI — perda ou ganho de vegetação',ix:'NDVI',r2:'Vermelho',cl:DNDVI_CL,fonte:'Limiares sugeridos para a aula, sem norma oficial: ajuste ao caso olhando as duas imagens.'}};
{const o=rasClassify;rasClassify=function(L,s){s=s||L.style;const t=s.method==='dnbr'?DNBR_CL:s.method==='dndvi'?DNDVI_CL:null;if(!t)return o.apply(this,arguments);s.classes=t.map(([min,max,label,color])=>({min,max,label,color}));return s.classes}}
function srBandFor(L,role){const cs=srCols(L),rng={NIR:[780,880],Vermelho:[620,700],SWIR2:[2000,2400]}[role];
 if(cs.length&&cs.every(c=>c.wl)){const hit=cs.filter(c=>c.wl>=rng[0]&&c.wl<=rng[1]);if(hit.length)return(hit.find(c=>c.wl===842)||hit[0]).b}
 const re={NIR:/nir|infra|\biv\b/i,Vermelho:/red|verm/i,SWIR2:/swir ?2|swir22|\bb12\b/i}[role];const i=L.ras.names.findIndex(n=>re.test(n));return i>=0?i:null}
async function srChangeDialog(){const Ls=rasters().filter(L=>!L.ras.emb&&L.ras.names.length>=2);
 if(Ls.length<2)return toast('A detecção de mudanças precisa de duas imagens com várias bandas, de datas diferentes (ex.: duas cenas Sentinel-2 do STAC).',7000);
 const byDate=[...Ls].sort((a,b)=>String((a.stac&&a.stac.datetime)||'').localeCompare(String((b.stac&&b.stac.datetime)||'')));let ix='dnbr';
 const sel=(id,L)=>`<select id="${id}" style="flex:1">${Ls.map(x=>`<option value="${x.id}" ${x===L?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`;
 const body=`<p style="margin-top:0">Calcula o índice em cada data e a diferença <b>antes − depois</b>. Valores positivos indicam perda de vegetação ou área queimada; negativos, rebrota ou ganho.</p>
 <div class="row"><label>Índice</label><select id="chI" style="flex:1">${Object.entries(SR_CHG).map(([k,v])=>`<option value="${k}">${v.n}</option>`).join('')}</select></div>
 <fieldset style="border:1px solid #d0d7de;border-radius:6px;padding:4px 10px;margin:6px 0"><legend>Antes</legend><div class="row"><label>Imagem</label>${sel('chA',byDate[0])}</div><div class="row"><label>NIR</label><select id="chA1" style="flex:1"></select><label id="chAl" style="min-width:0;margin-left:8px"></label><select id="chA2" style="flex:1"></select></div></fieldset>
 <fieldset style="border:1px solid #d0d7de;border-radius:6px;padding:4px 10px;margin:6px 0"><legend>Depois</legend><div class="row"><label>Imagem</label>${sel('chB',byDate.at(-1))}</div><div class="row"><label>NIR</label><select id="chB1" style="flex:1"></select><label id="chBl" style="min-width:0;margin-left:8px"></label><select id="chB2" style="flex:1"></select></div></fieldset>
 <div class="row"><label>Fator de escala</label><select id="chS" style="flex:1">${Object.entries(SCALES_SR).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('')}</select></div>
 <p class="muted" id="chF" style="font-size:12px"></p><div class="row"><label>Nome</label><input id="chN" type="text" style="flex:1"></div>`;
 const v=await modal('Detecção de mudanças entre duas datas',body,[{t:'Cancelar',v:null},{t:'Calcular',primary:true,v:m=>{const q=s=>m.querySelector(s).value;return{ix,A:layerById(q('#chA')),B:layerById(q('#chB')),a1:+q('#chA1'),a2:+q('#chA2'),b1:+q('#chB1'),b2:+q('#chB2'),sc:SCALES_SR[q('#chS')],name:q('#chN').trim()}}}],m=>{
  m.querySelector('.modal').style.minWidth='min(600px,96vw)';const q=s=>m.querySelector(s);
  const opts=(L,b)=>L.ras.names.map((n,i)=>`<option value="${i}" ${i===b?'selected':''}>${esc(n)}</option>`).join('');
  const up=()=>{const C=SR_CHG[ix],A=layerById(q('#chA').value),B=layerById(q('#chB').value);q('#chAl').textContent=q('#chBl').textContent=C.r2;
   q('#chA1').innerHTML=opts(A,srBandFor(A,'NIR'));q('#chA2').innerHTML=opts(A,srBandFor(A,C.r2));q('#chB1').innerHTML=opts(B,srBandFor(B,'NIR'));q('#chB2').innerHTML=opts(B,srBandFor(B,C.r2));
   q('#chF').textContent=`${C.ix} = ${IDX[C.ix].f.split(' — ')[0]}. ${C.fonte}`;q('#chN').value=`d${C.ix} ${(A.stac&&A.stac.datetime||'').slice(0,10)||A.name} → ${(B.stac&&B.stac.datetime||'').slice(0,10)||B.name}`;
   q('#chS').value='none'};
  q('#chI').onchange=()=>{ix=q('#chI').value;up()};q('#chA').onchange=up;q('#chB').onchange=up;up()});
 if(!v||!v.A||!v.B)return;if(v.A===v.B&&v.a1===v.b1&&v.a2===v.b2)return toast('Escolha imagens (ou bandas) diferentes para antes e depois.',5000);
 const C=SR_CHG[v.ix],fn=IDX[C.ix].fn,[,k,off]=v.sc,G=gridOf(v.A),n=G.W*G.H;
 const out=await rasBusy(`Calculando ${C.ix} nas duas datas…`,async prog=>{const a1=rasSampler(v.A,v.a1,G),a2=rasSampler(v.A,v.a2,G),b1=rasSampler(v.B,v.b1,G),b2=rasSampler(v.B,v.b2,G),zA=!!v.A.style.zeroNA,zB=!!v.B.style.zeroNA,d=new Float32Array(n);let last=performance.now();
  const val=(x,z)=>x!==x||(z&&x===0)?NaN:x*k+off;
  for(let i=0;i<n;i++){const p=fn(val(a1[i],zA),val(a2[i],zA)),q=fn(val(b1[i],zB),val(b2[i],zB)),r=p-q;d[i]=isFinite(r)?r:NaN;if((i&65535)===0&&performance.now()-last>120){last=performance.now();prog(i/n);await new Promise(res=>setTimeout(res,0))}}return d});
 const N=addRasterLayer(v.name||'d'+C.ix,{...G,bands:[out]},['d'+C.ix],v.A.srcCrs,{});N.style.mode='class';N.style.band=0;N.style.method=v.ix;rasClassify(N);N.chg={ix:v.ix,antes:v.A.name,depois:v.B.name};
 hist('mudanca',{indice:'d'+C.ix,antes:{L:v.A.name,nir:v.a1,b2:v.a2},depois:{L:v.B.name,nir:v.b1,b2:v.b2},escala:v.sc[0],out:N.name});S.styleVer++;renderLayers();renderStyle();redraw();invalidateLayout();
 // quadro de áreas por classe
 const ha=G.rx*G.ry/1e4,cnt=new Array(N.style.classes.length).fill(0),ci=rasClassIndex(N.style);let tot=0,sum=0;for(let i=0;i<n;i++){const x=out[i];if(x!==x)continue;tot++;sum+=x;const j=ci(x);if(j>=0)cnt[j]++}
 await modal(`${esc('d'+C.ix)}: área por classe`,`<p style="margin-top:0">Camada criada: <b>${esc(N.name)}</b>. Média de d${C.ix}: <b>${fmt(tot?sum/tot:NaN,3)}</b> · ${fmt(tot)} pixels com dado (${fmt(tot*ha,1)} ha).</p>
  <table class="clt" style="width:100%"><thead><tr><th></th><th>Classe</th><th>Área (ha)</th><th>%</th></tr></thead><tbody>${N.style.classes.map((c,j)=>`<tr><td><span style="display:inline-block;width:14px;height:14px;background:${c.color};border:1px solid #8c959f"></span></td><td>${esc(c.label)}</td><td style="text-align:right">${fmt(cnt[j]*ha,2)}</td><td style="text-align:right">${fmt(tot?cnt[j]/tot*100:0,1)} %</td></tr>`).join('')}</tbody></table>
  <p class="muted" style="font-size:12px">${esc(C.fonte)} Nuvens e sombras numa das datas aparecem como falsa mudança: use cenas sem nuvem ou a máscara de nuvens da busca STAC. Para separar as áreas, use Raster › Vetorizar e a Estatística zonal.</p>`,[{t:'Quadro (CSV)',v:'csv'},{t:'Fechar',primary:true,v:null}],m=>{m.querySelector('.modal').style.minWidth='min(560px,94vw)'}).then(a=>{if(a==='csv')download(`${safeName(N.name)}_areas.csv`,new Blob(['﻿classe;area_ha;percentual\r\n'+N.style.classes.map((c,j)=>[c.label,String((cnt[j]*ha).toFixed(4)).replace('.',','),String((tot?cnt[j]/tot*100:0).toFixed(2)).replace('.',',')].join(';')).join('\r\n')+'\r\n'],{type:'text/csv'}))});
 return N}
SRF.change=srChangeDialog;

/* ================= 7. atividades: prazo de entrega ================= */
// O professor define o prazo ao criar a atividade; o aluno vê quanto falta; a entrega registra se foi no prazo;
// a correção em lote mostra a situação de cada entrega e a leva para o CSV de notas.
const srDt=iso=>{const d=new Date(iso);return isNaN(d)?'':d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})};
function srFalta(ms){const a=Math.abs(ms),h=a/36e5,txt=h<1?`${Math.max(1,Math.round(a/6e4))} min`:h<48?`${Math.round(h)} h`:`${Math.round(h/24)} dias`;return txt}
function srSit(sub,due){if(!due||!sub||!sub.at)return null;const late=new Date(sub.at)-new Date(due);return late>0?{ok:false,t:`atrasada (${srFalta(late)})`}:{ok:true,t:'no prazo'}}
let srDuePend;
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType!==1||!n.classList||!n.classList.contains('modal-bg'))continue;
 // editor do professor: campo Prazo logo abaixo do nome do professor
 const aeA=n.querySelector('#aeA');if(aeA&&!n.querySelector('#aeDue')){const A=S.activity||{},v=A.due?new Date(new Date(A.due)-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16):'';
  aeA.closest('.row').insertAdjacentHTML('afterend',`<div class="row"><label>Prazo de entrega</label><input id="aeDue" type="datetime-local" value="${v}" style="flex:1"><span class="muted" style="font-size:11px">opcional</span></div>`);
  srDuePend=undefined;n.querySelector('.mf').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b)return;const t=b.textContent;if(/Aplicar|Salvar arquivo/.test(t)){const x=n.querySelector('#aeDue').value;srDuePend=x?new Date(x).toISOString():null}},true)}
 // entrega do aluno: mostra o prazo e a situação
 const acN=n.querySelector('#acN');if(acN&&S.activity&&S.activity.due){const late=new Date()-new Date(S.activity.due);
  n.querySelector('.mb').insertAdjacentHTML('afterbegin',`<p class="${late>0?'':'clok'}" style="margin-top:0;${late>0?'color:#cf222e':''}">Prazo: <b>${esc(srDt(S.activity.due))}</b> · ${late>0?`encerrado há ${srFalta(late)}: a entrega será registrada como atrasada`:`faltam ${srFalta(-late)}`}.</p>`)}
 // correção em lote: situação de cada entrega ao lado da data
 if(/^Correção:/.test((n.querySelector('h3')||{}).textContent||'')&&typeof actGrades!=='undefined')n.querySelectorAll('.agD').forEach(b=>{const g=actGrades[+b.dataset.i];if(!g||!g.sub)return;const due=(S.activity&&S.activity.due)||g.sub.prazo||(g.o&&g.o.activity&&g.o.activity.due),st=srSit(g.sub,due);
  if(st){const td=b.closest('tr').children[2];td.insertAdjacentHTML('beforeend',`<br><span style="color:${st.ok?'#1a7f37':'#cf222e'};font-weight:600">${st.t}</span>`)}})}}).observe(document.body,{childList:true});
{const o=actRender;actRender=function(){if(srDuePend!==undefined&&S.activity){if(srDuePend)S.activity.due=srDuePend;else delete S.activity.due;srDuePend=undefined}
 const r=o.apply(this,arguments),A=S.activity,sec=document.getElementById('actSec');
 if(A&&A.due&&sec){const late=new Date()-new Date(A.due),sub=S.submission,st=srSit(sub,A.due);
  sec.querySelector('.clact')?.insertAdjacentHTML('beforebegin',`<div style="font-size:12px;${!sub&&late>0?'color:#cf222e':''}">Prazo: ${esc(srDt(A.due))}${sub?(st?` · <b style="color:${st.ok?'#1a7f37':'#cf222e'}">entregue ${st.t}</b>`:''):late>0?' · encerrado':` · faltam ${srFalta(-late)}`}</div>`)}
 return r}}
// a entrega leva o prazo e a situação dentro do arquivo
{const o=projPack;projPack=function(){const d=o.apply(this,arguments);if(d&&d.submission&&S.activity&&S.activity.due){d.submission={...d.submission,prazo:S.activity.due};const st=srSit(d.submission,S.activity.due);if(st){d.submission.no_prazo=st.ok;S.submission&&(S.submission.prazo=S.activity.due,S.submission.no_prazo=st.ok)}}return d}}
// CSV de notas com prazo, situação e estado do arquivo da atividade (assinatura)
{const o=download;download=function(name,blob){if(/_notas\.csv$/.test(name)&&typeof actGrades!=='undefined'&&actGrades.length){const G=actGrades.filter(g=>!g.err),crit=(G.find(g=>g.sc)||{}).sc,q=x=>`"${String(x??'').replace(/"/g,'""')}"`;
  const hd=['aluno','matricula','turma','entrega','prazo','situacao',...(crit?crit.res.map((c,i)=>'C'+(i+1)):[]),'nota','arquivo','atividade'];
  const rows=G.map(g=>{const due=(S.activity&&S.activity.due)||g.sub.prazo||(g.o&&g.o.activity&&g.o.activity.due),st=srSit(g.sub,due);return[q(g.sub.aluno||''),q(g.sub.matricula||''),q(g.sub.turma||''),q(g.sub.at?new Date(g.sub.at).toLocaleString('pt-BR'):''),q(due?srDt(due):''),q(st?st.t:''),...g.sc.res.map(x=>x.ok?mgN(x.pts,1):'0'),mgN(g.sc.nota,1),q(g.f),q(g.atv?g.atv.t:'')].join(';')});
  blob=new Blob(['\ufeff'+hd.join(';')+'\r\n'+rows.join('\r\n')+'\r\n'],{type:'text/csv'})}
 return o.call(this,name,blob)}}

/* ================= 8. roteiros da disciplina ================= */
// Passo a passo das práticas de cada semana num painel flutuante sobre o mapa, com atalho para a ferramenta de cada passo.
// A configuração institucional (cartolab.config.json) pode trocar os roteiros: chave "roteiros", no mesmo formato.
const ROT_PADRAO={titulo:'Sensoriamento Remoto e SIG — Agronomia',semanas:[
 {s:1,t:'Atividade CAR — Etapa A: conhecendo o imóvel',p:[['Abrir o projeto-base ou o limite do imóvel','#bOpen'],['Acrescentar uma imagem de fundo: cena Sentinel-2 recente','#bStac'],['Conferir o SRC das camadas e anotar o datum (SIRGAS 2000) e a projeção','#mSrc'],['Medir área e perímetro do imóvel','#mMeasA'],['Comparar com a área declarada no CAR e anotar a diferença']]},
 {s:2,t:'Atividade CAR — Etapa B: o CAR sobre a imagem',p:[['Abrir as camadas de APP, Reserva Legal, vegetação nativa e hidrografia','#bOpen'],['Dar a cada camada uma simbologia adequada (Propriedades › Simbologia)'],['Comparar as camadas declaradas com a imagem'],['Gerar as faixas de APP a partir da hidrografia','vec:cflo'],['Montar o quadro de áreas e conferir o percentual de Reserva Legal (art. 12)']]},
 {s:3,t:'Atividade CAR — Etapa C: a planta',p:[['Ver o nível de processamento da cena (Propriedades › Informações)'],['Abrir o editor de layout','tab:lay'],['Incluir título, mapa, localização, legenda, escalas, norte, grade, SRC, quadro de áreas, fonte e autoria'],['Escolher escala e folha (A4 ou A3) e justificar'],['Verificar o mapa e corrigir as pendências','#bCheck2'],['Exportar em PDF','#bPDF'],['Entregar pela atividade do CartoLab']]},
 {s:4,t:'Comportamento espectral',p:[['Carregar uma cena Sentinel-2 da área','#bStac'],['Abrir o perfil espectral','ras:spec'],['Marcar e nomear um ponto de soja, um de solo exposto e um de água'],['Comparar com o experimento da câmera e exportar o CSV']]},
 {s:6,t:'Imagem digital e busca de cenas',p:[['Buscar cenas via STAC e ler os metadados (data, nuvens, nível)','#bStac'],['Ver o histograma e testar os realces (Propriedades › Simbologia)'],['Comparar cor natural e falsa cor','ras:compose'],['Fazer a Atividade CartoLab 1']]},
 {s:7,t:'Escalas e sistemas de referência',p:[['Conferir o SRC do projeto (barra de status)','#mSrc'],['Medir distâncias e áreas','#mMeasD'],['Reprojetar e comparar áreas em fusos UTM diferentes']]},
 {s:8,t:'Plano de amostragem',p:[['Pontos aleatórios dentro da área','vec:rndpoly'],['Ou uma grade regular','vec:grid'],['Preparar o mapa offline para o campo','#bCampo']]},
 {s:9,t:'Aula de campo',p:[['Abrir a coleta de campo (GPS)','#bCampo'],['Registrar cada ponto com a classe observada e a foto'],['Enviar a coleta (.zip ou .cartolab)']]},
 {s:10,t:'Projeto SIG da equipe',p:[['Abrir o limite da área e os pontos de campo','#bOpen'],['Juntar a coleta da equipe','#bMergeProj'],['Acrescentar a imagem e serviços web','#bWeb'],['Fazer a Atividade CartoLab 2']]},
 {s:11,t:'Pré-processamento, realce e filtros',p:[['Recortar a imagem pela área','ras:clip'],['Montar composições falsa cor','ras:compose'],['Aplicar média, mediana e Sobel e comparar','ras:filt'],['Correção atmosférica simples, se a cena for de nível 1','ras:dos'],['Fazer a Atividade CartoLab 3']]},
 {s:12,t:'Interpretação e índices',p:[['Calcular NDVI e SAVI','ras:index'],['Fatiar o NDVI em classes','ras:slice'],['Montar a chave de interpretação com o perfil espectral','ras:spec']]},
 {s:13,t:'Classificação e exatidão',p:[['Abrir a classificação supervisionada','ras:cls'],['Coletar amostras (quadrados de um clique)'],['Classificar com Random Forest, SVM e MaxVer e comparar no quadro'],['Validar com os pontos de campo da semana 9 (passo 4)'],['Ligar o modo QGIS','#mQgisMode'],['Fazer a Atividade CartoLab 4']]},
 {s:14,t:'Séries temporais, mudanças e queimadas',p:[['Montar a série temporal da safra','ras:ts'],['Ver o perfil temporal de pontos','ras:tsprof'],['Detectar mudanças ou queimadas (dNBR, dNDVI)','ras:chg']]},
 {s:15,t:'Terreno, hidrologia, APP e Reserva Legal',p:[['Baixar ou abrir o MDE e analisar o terreno','ras:ter'],['Delimitar as microbacias','ras:hyd'],['APP e Reserva Legal','vec:cflo'],['Retomar a planta do CAR da semana 3','tab:lay'],['Fazer a Atividade CartoLab 5']]},
 {s:16,t:'AHP, álgebra de mapas e interpolação',p:[['Análise multicritério (AHP)','ras:ahp'],['Calculadora raster','ras:calc'],['Interpolar os dados de solo (IDW)','ras:interp']]},
 {s:17,t:'Cartografia temática e comunicação',p:[['Montar os mapas no layout','tab:lay'],['Verificar o mapa','#bCheck2'],['Gerar o mapa web interativo','#bWebMap'],['Exportar o projeto para o QGIS','#bQgz']]}]};
const ROT_KEY='cartolab.roteiros';
const rotState=()=>{try{return JSON.parse(localStorage.getItem(ROT_KEY)||'{}')}catch(e){return{}}},rotSave=o=>{try{localStorage.setItem(ROT_KEY,JSON.stringify(o))}catch(e){}};
const rotData=()=>(typeof INST!=='undefined'&&INST&&INST.roteiros&&Array.isArray(INST.roteiros.semanas))?INST.roteiros:ROT_PADRAO;
function rotGo(a){if(!a)return;document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));
 if(a.startsWith('#')){const el=document.querySelector(a);if(el)el.click();return}const[k,v]=a.split(':');
 if(k==='tab')return $(v==='lay'?'#tabLay':'#tabMap').click();const el=document.querySelector(`header [data-${k}="${v}"]`);if(el)el.click()}
// painel flutuante sobre o mapa: arrasta pela barra de título, recolhe e lembra a posição; no celular vira uma faixa no rodapé
{const st=document.createElement('style');st.textContent=`#rotPanel{position:fixed;z-index:61;width:310px;max-height:min(70vh,560px);display:flex;flex-direction:column;background:#fff;border:1px solid #d0d7de;border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.22);font-size:13px}
#rotPanel .rpH{display:flex;align-items:center;gap:6px;padding:6px 8px;background:#f6f8fa;border-bottom:1px solid #eaeef2;border-radius:8px 8px 0 0;cursor:move;user-select:none;touch-action:none}
#rotPanel .rpH b{flex:1;font-size:13px}#rotPanel .rpB{overflow:auto;padding:8px 10px}#rotPanel.min .rpB{display:none}#rotPanel.min .rpH{border-bottom:0;border-radius:8px}
#rotPanel .rpH button{padding:1px 7px}
@media (max-width:900px){#rotPanel{left:6px!important;right:6px;top:auto!important;bottom:40px;width:auto;max-height:45vh}#rotPanel .rpH{cursor:default}}`;document.head.append(st)}
function rotPlace(el,st){if(innerWidth<900)return;const W=el.offsetWidth||310,H=el.offsetHeight||60,mt=$('#maptools'),cv0=$('#cv').getBoundingClientRect(),top0=mt?mt.getBoundingClientRect().bottom+8:cv0.top+8;
 let x=st.x,y=st.y;if(x==null||y==null){x=cv0.left+12;y=top0}x=Math.max(0,Math.min(innerWidth-W,x));y=Math.max(0,Math.min(innerHeight-Math.min(H,60),y));el.style.left=x+'px';el.style.top=y+'px'}
function rotRender(){let el=document.getElementById('rotPanel');const st=rotState();if(!st.open){if(el)el.remove();return}
 const D=rotData(),W=D.semanas,cur=W.find(w=>w.s===st.w)||W[0],done=(st.d||{})[cur.s]||[],k=cur.p.filter((_,i)=>done[i]).length;
 if(!el){el=document.createElement('section');el.id='rotPanel';el.setAttribute('aria-label','Roteiro da semana');document.body.append(el)}
 el.classList.toggle('min',!!st.min);
 el.innerHTML=`<div class="rpH" title="Arraste para mover"><b>Roteiro · semana ${cur.s} <span class="muted" style="font-weight:400">(${k}/${cur.p.length})</span></b><button class="sm" data-rot="m" title="${st.min?'Expandir':'Recolher'}" aria-label="${st.min?'Expandir o roteiro':'Recolher o roteiro'}">${st.min?'▢':'–'}</button><button class="sm" data-rot="x" title="Fechar o roteiro" aria-label="Fechar o roteiro">✕</button></div>
  <div class="rpB"><select data-rot="w" style="width:100%" aria-label="Semana">${W.map(w=>`<option value="${w.s}" ${w===cur?'selected':''}>Semana ${w.s} — ${esc(w.t)}</option>`).join('')}</select>
  <div class="muted" style="font-size:12px;margin:4px 0">${k} de ${cur.p.length} passos</div>
  <ol style="margin:0;padding-left:0;list-style:none">${cur.p.map(([t,a],i)=>`<li style="display:flex;gap:6px;align-items:flex-start;padding:3px 0"><input type="checkbox" data-rot="c" data-i="${i}" ${done[i]?'checked':''} aria-label="Passo ${i+1} feito" style="margin-top:3px"><span style="flex:1${done[i]?';color:#57606a;text-decoration:line-through':''}">${i+1}. ${esc(t)}</span>${a?`<button class="sm" data-rot="go" data-a="${esc(a)}" title="Abrir a ferramenta">Abrir</button>`:''}</li>`).join('')}</ol>
  <div class="muted" style="font-size:11px;margin-top:6px">${esc(D.titulo||'')}</div></div>`;
 rotPlace(el,st)}
// arrastar pela barra de título (mouse ou toque); a posição fica guardada
document.addEventListener('pointerdown',e=>{const h=e.target.closest('#rotPanel .rpH');if(!h||e.target.closest('button')||innerWidth<900)return;const el=h.parentElement,r=el.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;
 h.setPointerCapture(e.pointerId);const mv=ev=>{const st={x:ev.clientX-dx,y:ev.clientY-dy};rotPlace(el,st)},up=()=>{h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up);const st=rotState();st.x=parseFloat(el.style.left);st.y=parseFloat(el.style.top);rotSave(st)};
 h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up)});
addEventListener('resize',()=>{const el=document.getElementById('rotPanel');if(el)rotPlace(el,rotState())});
document.addEventListener('click',e=>{const b=e.target.closest('#rotPanel [data-rot]');if(!b)return;const st=rotState(),r=b.dataset.rot;
 if(r==='x'){st.open=false;rotSave(st);rotRender()}else if(r==='m'){st.min=!st.min;rotSave(st);rotRender()}else if(r==='go'){rotGo(b.dataset.a);if(innerWidth<900){st.min=true;rotSave(st);rotRender()}}});
document.addEventListener('change',e=>{const b=e.target.closest('#rotPanel [data-rot]');if(!b)return;const st=rotState();
 if(b.dataset.rot==='w'){st.w=+b.value}else if(b.dataset.rot==='c'){const w=st.w||rotData().semanas[0].s;st.d=st.d||{};st.d[w]=st.d[w]||[];st.d[w][+b.dataset.i]=b.checked}rotSave(st);rotRender()});
function rotOpen(){const st=rotState();st.open=true;st.min=false;rotSave(st);rotRender()}
SRF.roteiros=rotOpen;
{const h=$('#bHelp');if(h){const b=document.createElement('button');b.id='mRot';b.textContent='Roteiros da disciplina';h.after(b);b.onclick=()=>{document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));rotOpen()}}}
rotRender();

/* ================= 9. temperatura de superfície do Landsat (semanas 2 e 16) ================= */
// Landsat Coleção 2 nível 2, banda ST_B10 (lwir11): K = ND × 0,00341802 + 149,0; °C = K − 273,15.
// Pelo STAC o fator já vem aplicado (valores em kelvin); de arquivo, a banda vem em números digitais.
const srIsTerm=n=>/lwir|st_b10|\bb10\b|therm|termal|térmica|^st$/i.test(String(n));
async function srLstDialog(){if(!needRaster())return;
 const opts=[];for(const L of rasters())L.ras.names.forEach((n,b)=>opts.push({L,b,n,t:srIsTerm(n)||srIsTerm(L.name)&&L.ras.names.length===1}));
 const def=opts.find(o=>o.t)||opts[0];
 const v=await modal('Temperatura de superfície (Landsat)',`<p style="margin-top:0">Converte a banda térmica do Landsat 8 ou 9 (Coleção 2, nível 2: banda <b>ST_B10</b>, ou <b>LWIR11</b> pelo STAC) em temperatura da superfície, em graus Celsius.</p>
  <div class="row"><label>Banda térmica</label><select id="lsB" style="flex:1">${opts.map(o=>`<option value="${o.L.id}:${o.b}" ${o===def?'selected':''}>${esc(o.L.name)}${o.L.ras.names.length>1?' — '+esc(o.n):''}</option>`).join('')}</select></div>
  <div class="row"><label>Valores da banda</label><select id="lsU" style="flex:1"><option value="auto">detectar</option><option value="dn">números digitais (arquivo ST_B10)</option><option value="k">kelvin (cena do STAC)</option></select></div><p id="lsI" class="muted" style="font-size:12px"></p>
  <p class="muted" style="font-size:12px">É a temperatura da superfície (telhado, asfalto, solo, dossel), não a do ar. Nuvens aparecem muito frias: use cenas sem nuvem. Serve para comparar áreas da mesma cena, como ilhas de calor na cidade ou o solo exposto contra a lavoura.</p>`,
  [{t:'Cancelar',v:null},{t:'Converter',primary:true,v:m=>({...bandOf(m.querySelector('#lsB').value),u:m.querySelector('#lsU').value})}],m=>{m.querySelector('.modal').style.maxWidth='600px';
   const up=()=>{const x=bandOf(m.querySelector('#lsB').value),st=rasStats(x.L,x.b),u=st.mean>1000?'dn':st.mean>150&&st.mean<400?'k':st.mean>-60&&st.mean<90?'c':'?';
    m.querySelector('#lsI').textContent=`Média da banda: ${fmt(st.mean,1)} → ${u==='dn'?'parecem números digitais do produto de nível 2.':u==='k'?'parecem valores em kelvin.':u==='c'?'parecem já estar em °C: confira antes de converter.':'não parecem temperatura: confira a banda.'}`};m.querySelector('#lsB').onchange=up;up()});
 if(!v||!v.L)return;const st=rasStats(v.L,v.b),u=v.u==='auto'?(st.mean>1000?'dn':st.mean>150&&st.mean<400?'k':null):v.u;
 if(!u)return toast('Os valores não parecem de uma banda térmica (nem números digitais, nem kelvin). Escolha a unidade à mão.',7000);
 const A=v.L.ras.bands[v.b],out=new Float32Array(A.length),z=!!v.L.style.zeroNA;
 for(let i=0;i<A.length;i++){const x=A[i];if(x!==x||(u==='dn'&&x===0)||(z&&x===0)){out[i]=NaN;continue}const K=u==='dn'?x*0.00341802+149.0:x;out[i]=K>150&&K<400?K-273.15:NaN}
 const N=addRasterLayer(`Temperatura de superfície (°C) — ${v.L.name}`,{...gridOf(v.L),bands:[out]},['TST (°C)'],v.L.srcCrs,{});N.style.mode='gray';N.style.band=0;N.style.ramp='Térmica';N.style.stretch='p2';
 hist('lst',{L:v.L.name,banda:v.L.ras.names[v.b],unidade:u,out:N.name});S.styleVer++;renderLayers();renderStyle();redraw();invalidateLayout();
 const s2=rasStats(N,0);toast(`Temperatura de superfície: mínima ${fmt(s2.min,1)} °C, média ${fmt(s2.mean,1)} °C, máxima ${fmt(s2.max,1)} °C. Use o Identificar ou a Estatística zonal para comparar áreas.`,8000);return N}
SRF.lst=srLstDialog;

/* ================= 10. radar Sentinel-1 pelo STAC (semanas 2 e 14) ================= */
// Coleção sentinel-1-rtc do Planetary Computer: retroespalhamento (gama zero) já corrigido do relevo.
// A busca não filtra nuvens (o radar atravessa nuvens); ao carregar, VV e VH passam para decibéis
// e uma composição VV, VH, VV − VH é montada para a visualização.
if(STAC_CATS.pc&&!STAC_CATS.pc.pref.includes('sentinel-1-rtc'))STAC_CATS.pc.pref.push('sentinel-1-rtc');
{const o=stacSearch;stacSearch=function(cat,col,bbg,d0,d1,cloud,max){if(/sentinel-1/i.test(col))cloud=100;return o.call(this,cat,col,bbg,d0,d1,cloud,max)}}
function srS1Post(L){const R=L.ras,iv=R.names.findIndex(n=>/^vv$/i.test(n)),ih=R.names.findIndex(n=>/^vh$/i.test(n));if(iv<0&&ih<0)return false;
 const dB=A=>{for(let i=0;i<A.length;i++){const x=A[i];A[i]=x>0?10*Math.log10(x):NaN}};
 if(iv>=0){dB(R.bands[iv]);R.names[iv]='VV (dB)'}if(ih>=0){dB(R.bands[ih]);R.names[ih]='VH (dB)'}
 if(iv>=0&&ih>=0){const a=R.bands[iv],b=R.bands[ih],d=new Float32Array(a.length);for(let i=0;i<a.length;i++)d[i]=a[i]-b[i];R.bands.push(d);R.names.push('VV − VH (dB)');L.style.mode='rgb';L.style.rgb=[iv,ih,R.bands.length-1];L.style.stretch='p2'}
 else{L.style.mode='gray';L.style.band=iv>=0?iv:ih;L.style.stretch='p2'}
 R.ver=rasNew();L._st=null;S.styleVer++;renderStyle();redraw();return true}
SRF.s1=srS1Post;
{const o=stacLoad;stacLoad=async function(cat,it){const r=await o.apply(this,arguments);
 try{if(r&&r.L&&/sentinel-1/i.test(it.collection)&&srS1Post(r.L))setTimeout(()=>{const s=document.querySelector('#stS');if(s)s.insertAdjacentHTML('beforeend',`<div class="srLvl" style="background:#ddf4ff;color:#0969da;border:1px solid #0969da44;border-radius:6px;padding:4px 8px;margin:4px 0;font-size:12px">◉ Radar: VV e VH convertidos para decibéis. Na composição, vermelho = VV, verde = VH, azul = VV − VH. Água lisa fica escura; vegetação densa reflete mais em VH; áreas urbanas ficam claras. As nuvens não aparecem.</div>`)},0);
  if(r&&r.L&&r.L.ras.names.some(n=>/lwir/i.test(n)))setTimeout(()=>{const s=document.querySelector('#stS');if(s)s.insertAdjacentHTML('beforeend',`<div class="srLvl" style="background:#fff1e5;color:#bc4c00;border:1px solid #bc4c0044;border-radius:6px;padding:4px 8px;margin:4px 0;font-size:12px">🌡 A banda térmica (LWIR11) está em kelvin. Use Raster › Temperatura de superfície para ter °C.</div>`)},0)}catch(e){console.warn(e)}
 return r}}

/* ================= 11. acesso do professor (ID e senha), atividade assinada e correção protegida ================= */
// Sem servidor: a senha nunca é guardada. Dela se deriva (PBKDF2-SHA-256, 150 mil iterações, sal tirado do ID) uma chave
// que (a) gera o verificador gravado na atividade, para provar quem é o dono, e (b) assina a atividade (HMAC-SHA-256).
// Só o dono abre o editor e corrige; a correção exige a atividade do professor aberta e marca entregas com atividade alterada.
const PRF_SS='cartolab.professor',PRF_LS='cartolab.professores',PRF_IT=150000;
const prfEnc=t=>new TextEncoder().encode(t),prfHex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),prfUnhex=h=>new Uint8Array((h.match(/../g)||[]).map(x=>parseInt(x,16)));
const prfNid=id=>String(id||'').trim().toLowerCase();
let PRF=(()=>{try{const o=JSON.parse(sessionStorage.getItem(PRF_SS)||'null');return o&&o.id&&o.bits?{id:o.id,bits:prfUnhex(o.bits)}:null}catch(e){return null}})();
async function prfDerive(id,pw){const salt=await crypto.subtle.digest('SHA-256',prfEnc('cartolab-professor:'+prfNid(id))),km=await crypto.subtle.importKey('raw',prfEnc(pw),'PBKDF2',false,['deriveBits']);
 return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:PRF_IT,hash:'SHA-256'},km,256))}
async function prfVer(bits){const b=new Uint8Array(bits.length+11);b.set(bits);b.set(prfEnc('verificador'),bits.length);return prfHex(await crypto.subtle.digest('SHA-256',b))}
const prfCanon=A=>JSON.stringify([A.v||1,A.title||'',A.author||'',A.text||'',A.steps||[],!!A.show,A.k||'',A.due||null,A.pid||'',A.created||''],null,0);
async function prfSign(bits,A){const k=await crypto.subtle.importKey('raw',bits,{name:'HMAC',hash:'SHA-256'},false,['sign']);return prfHex(await crypto.subtle.sign('HMAC',k,prfEnc(prfCanon(A))))}
const prfProfiles=()=>{try{return JSON.parse(localStorage.getItem(PRF_LS)||'{}')}catch(e){return{}}};
async function prfOwns(A){if(!PRF||!A||!A.pid)return false;return prfNid(A.pid)===prfNid(PRF.id)&&A.ver===await prfVer(PRF.bits)}
async function prfStamp(A){if(!PRF||!A)return;A.pid=PRF.id;A.ver=await prfVer(PRF.bits);A.sig=await prfSign(PRF.bits,A)}
async function prfCheckSig(A){if(!A||!A.sig||!PRF)return null;return A.sig===await prfSign(PRF.bits,A)}
function prfMenu(){const ed=$('#mActEdit'),gr=$('#mActGrade');let b=$('#mProf');
 if(!b&&ed){b=document.createElement('button');b.id='mProf';ed.before(b);b.onclick=()=>{document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));PRF?prfLogout():prfLogin()}}
 if(b)b.textContent=PRF?`Professor: ${PRF.id} — sair`:'Entrar como professor…';if(ed)ed.style.display=PRF?'':'none';if(gr)gr.style.display=PRF?'':'none'}
function prfLogout(){PRF=null;try{sessionStorage.removeItem(PRF_SS)}catch(e){}prfMenu();toast('Sessão de professor encerrada neste navegador.',3500)}
async function prfLogin(motivo){if(!window.crypto||!crypto.subtle){toast('O acesso de professor precisa do CartoLab aberto por https (ou instalado).',6000);return false}
 let o={id:'',pw:'',pw2:''};const P=prfProfiles();
 const r=await modal('Entrar como professor',`${motivo?`<p style="margin-top:0">${esc(motivo)}</p>`:''}<div class="row"><label>ID do professor</label><input id="pfI" type="text" autocomplete="username" style="flex:1" placeholder="ex.: e-mail institucional ou SIAPE"></div>
  <div class="row"><label>Senha</label><input id="pfP" type="password" autocomplete="current-password" style="flex:1"></div><div class="row" id="pfR2" style="display:none"><label>Repita a senha</label><input id="pfP2" type="password" autocomplete="new-password" style="flex:1"></div>
  <p class="muted" id="pfN" style="font-size:12px">Use o mesmo ID e a mesma senha em qualquer computador: as atividades que você criar ficam ligadas a eles. A senha não é guardada e não pode ser recuperada; anote-a num lugar seguro.</p>`,
  [{t:'Cancelar',v:null},{t:'Entrar',primary:true,v:'ok'}],m=>{const q=s=>m.querySelector(s),u=()=>{o={id:q('#pfI').value.trim(),pw:q('#pfP').value,pw2:q('#pfP2').value};const novo=o.id&&!P[prfNid(o.id)];q('#pfR2').style.display=novo?'':'none';
   q('#pfN').innerHTML=novo?'<b>Primeiro acesso deste ID neste navegador.</b> Se você já criou atividades em outro computador, use exatamente o mesmo ID e a mesma senha. A senha precisa de pelo menos 8 caracteres e não pode ser recuperada.':'Use o mesmo ID e a mesma senha em qualquer computador. A senha não é guardada e não pode ser recuperada.'};m.addEventListener('input',u);u();setTimeout(()=>q('#pfI').focus(),50)});
 if(!r)return false;if(!o.id||!o.pw){toast('Informe o ID e a senha.',4000);return false}
 const nid=prfNid(o.id),novo=!P[nid];if(novo){if(o.pw.length<8){toast('A senha precisa de pelo menos 8 caracteres.',5000);return false}if(o.pw!==o.pw2){toast('As senhas não conferem.',4000);return false}}
 geoBusy('Conferindo a senha…',0);let bits;try{bits=await prfDerive(o.id,o.pw)}finally{geoBusy(false)}const ver=await prfVer(bits);
 if(!novo&&P[nid]!==ver){toast('Senha incorreta para este ID.',5000);return false}
 if(novo){P[nid]=ver;try{localStorage.setItem(PRF_LS,JSON.stringify(P))}catch(e){}}
 PRF={id:o.id,bits};try{sessionStorage.setItem(PRF_SS,JSON.stringify({id:o.id,bits:prfHex(bits)}))}catch(e){}prfMenu();toast(`Entrou como professor (${o.id}). A sessão vale até fechar esta aba.`,4500);return true}
SRF.prof={login:prfLogin,logout:prfLogout,owns:prfOwns,state:()=>PRF&&PRF.id};
// editor: só com professor logado, e só o dono edita uma atividade já criada
{const o=actEditor;actEditor=async function(){if(!PRF&&!(await prfLogin('Criar e editar atividades é restrito ao professor.')))return;
 const A=S.activity;if(A&&A.pid&&!(await prfOwns(A))){await modal('Atividade de outro professor',`<p>Esta atividade foi criada por <b>${esc(A.pid)}</b>. Só quem a criou pode editá-la, ver os valores esperados ou removê-la.</p><p class="muted">Se a atividade é sua, saia e entre de novo com o mesmo ID e a mesma senha usados para criá-la.</p>`,[{t:'Fechar',v:null,primary:true}]);return}
 const r=await o.apply(this,arguments);if(S.activity&&S.activity!==A||S.activity&&!S.activity.sig){await prfStamp(S.activity);S.dirty=true}return r}}
{const o=actExport;actExport=async function(){if(S.activity)await prfStamp(S.activity);return o.apply(this,arguments)}}
// Novo projeto também fecha a atividade e a entrega (antes elas passavam para o projeto novo)
{const o=newProject;newProject=async function(){const r=await o.apply(this,arguments);if(!S.layers.length&&(S.activity||S.submission)){S.activity=null;S.submission=null;actRender()}return r}}
$('#mNew').onclick=newProject;
// correção: professor logado, com a SUA atividade aberta; a assinatura de cada entrega é conferida
{const o=actGrade;actGrade=async function(){if(!PRF&&!(await prfLogin('Corrigir entregas é restrito ao professor.')))return;const A=S.activity;
 if(!A){const r=await modal('Abra a sua atividade antes de corrigir',`<p>A correção usa os critérios e o prazo da <b>sua</b> cópia da atividade, nunca os que vêm dentro das entregas. Abra o arquivo da atividade (ou o projeto com a solução) e depois escolha de novo <i>Atividade: corrigir entregas</i>.</p>`,[{t:'Cancelar',v:null},{t:'Abrir a atividade…',primary:true,v:'open'}]);if(r==='open')$('#bOpenProj').click();return}
 if(A.pid&&!(await prfOwns(A)))return modal('Atividade de outro professor',`<p>A atividade aberta foi criada por <b>${esc(A.pid)}</b>. Entre com o ID e a senha de quem a criou para corrigir.</p>`,[{t:'Fechar',v:null,primary:true}]);
 if(A.pid&&A.sig&&!(await prfCheckSig(A)))return modal('Atividade alterada',`<p>A atividade aberta neste projeto não confere com a assinatura: foi modificada fora do editor (por exemplo, é a cópia que veio dentro de uma entrega).</p><p>Abra o seu arquivo original da atividade, ou abra o editor e aplique de novo para assiná-la, e depois corrija.</p>`,[{t:'Fechar',v:null,primary:true}]);
 if(!A.pid){const ok=await modal('Atividade sem dono',`<p>A atividade aberta foi criada antes do acesso de professor e não está assinada. Assinar agora com o seu ID (${esc(PRF.id)})?</p><p class="muted">As entregas feitas a partir do arquivo antigo aparecem como “sem assinatura”, mas são corrigidas normalmente com os seus critérios.</p>`,[{t:'Cancelar',v:false},{t:'Assinar e corrigir',primary:true,v:true}]);if(!ok)return;await prfStamp(A);S.dirty=true}
 return o.apply(this,arguments)}}
const prfSitAtv=async(g,A)=>{const a=g.o&&g.o.activity;if(!a)return{t:'sem atividade',c:'#9a6700'};if(!a.sig)return{t:'sem assinatura',c:'#9a6700'};
 const same=a.pid&&prfNid(a.pid)===prfNid(A.pid);if(!same)return{t:'de outro professor',c:'#cf222e'};const ok=await prfCheckSig(a);return ok?{t:'original',c:'#1a7f37'}:{t:'alterada pelo aluno',c:'#cf222e'}};
{const o=actGradeUI;actGradeUI=async function(){const A=S.activity;if(A)for(const g of actGrades){if(g.err)continue;try{g.atv=await prfSitAtv(g,A)}catch(e){g.atv=null}}return o.apply(this,arguments)}}
new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType!==1||!n.classList||!n.classList.contains('modal-bg'))continue;
 if(!/^Correção:/.test((n.querySelector('h3')||{}).textContent||''))continue;const bad=actGrades.filter(g=>g.atv&&g.atv.c==='#cf222e').length;
 n.querySelectorAll('.agD').forEach(b=>{const g=actGrades[+b.dataset.i];if(!g||!g.atv)return;b.closest('tr').children[0].insertAdjacentHTML('beforeend',`<br><span style="font-size:11px;color:${g.atv.c}" title="Situação do arquivo da atividade dentro da entrega">atividade ${esc(g.atv.t)}</span>`)});
 const p=n.querySelector('.mb > p.muted');if(p)p.insertAdjacentHTML('afterend',`<p style="margin:4px 0;font-size:12px">Critérios e prazo da sua atividade aberta (${esc(S.activity?S.activity.title||'':'')}).${bad?` <b style="color:#cf222e">${bad} entrega(s) com a atividade alterada ou de outro professor</b>: a nota já usa os seus critérios, mas vale conversar com o aluno.`:''}</p>`)}}).observe(document.body,{childList:true});
prfMenu();

/* ================= menus ================= */
srMenu('mosaic','dos','Correção atmosférica simples (DOS)…','DOS1 (complemento Semi-Automatic Classification)',srDosDialog);
srMenu('compose','filt','Filtragem espacial (média, mediana, bordas)…','r.neighbors, r.mfilter (GRASS); filtros do SAGA',srFilterDialog);
srMenu('tsprof','chg','Detecção de mudanças entre duas datas (dNDVI, dNBR)…','Raster calculator (dNBR); plugin Semi-Automatic Classification',srChangeDialog);
srMenu('dos','lst','Temperatura de superfície (Landsat)…','Calculadora raster (ST_B10 × 0,00341802 + 149 − 273,15)',srLstDialog);
srMenu('index','spec','Perfil espectral de pixels…','Perfil espectral (complementos Value Tool, Profile Tool)',()=>srSpecOpen(null));
}
