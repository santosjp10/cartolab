'use strict';
/* ============ Ponte para o QGIS (v3.1, versão de teste) ============
   1. Menu de contexto da camada (clique direito ou toque longo), com os nomes do QGIS.
   2. Edição explícita: "Alternar edição" e "Salvar edições", como no QGIS.
      Ao sair da edição com alterações, pergunta: Salvar edições, Descartar ou Cancelar. */

/* ---------- 2. sessão de edição ---------- */
const ED={l:null,sid:0,snap:null};
const QM={on:false};
let edSeq=0;
function edClone(v){try{return structuredClone(v)}catch(e){return JSON.parse(JSON.stringify(v))}}
function edCloneFeat(f){const o={};for(const k in f){if(k[0]==='_')continue;const v=f[k];o[k]=v&&typeof v==='object'?edClone(v):v}return o}
function edSnapshot(L){return{feats:L.feats.map(edCloneFeat),fields:edClone(L.fields)}}
const edLayer=()=>ED.l?layerById(ED.l):null;
const edDirty=()=>!!ED.l&&H.stack.some(e=>e&&e._edS===ED.sid);
function edBegin(L){ED.l=L.id;ED.sid=++edSeq;ED.snap=edSnapshot(L);edRefresh()}
function edEnd(){ED.l=null;ED.snap=null;ED.sid=0;if(S.tool==='draw'||S.tool==='edit')setTool('pan');edRefresh()}

// toda alteração registrada no histórico da camada em edição marca a sessão
{const push0=H.push;H.push=function(e,fn){if(ED.l&&e&&e.l===ED.l)e._edS=ED.sid;const r=push0.call(H,e,fn);edRefresh();return r}}

function startEditing(L,quiet){
 if(!L)return false;
 if(L.gtype==='raster'){toast('Camadas raster não são editáveis. Selecione uma camada vetorial.',4000);return false}
 if(ED.l===L.id)return true;
 const P=edLayer();
 if(P){if(edDirty()){toast(`Salve ou descarte as edições de “${P.name}” antes de editar outra camada (clique em Alternar edição).`,6000);return false}edEnd()}
 edBegin(L);
 if(!quiet)toast(`Edição ligada em “${L.name}”. No QGIS, o mesmo botão é o lápis “Alternar edição”: sem ele ligado, nada pode ser desenhado nem alterado.`,6500);
 return true}

async function stopEditing(){
 const L=edLayer();if(!L){edEnd();return true}
 if(!edDirty()){edEnd();toast(`Edição desligada em “${L.name}”.`,2500);return true}
 const r=await modal('Parar edição',`<p>A camada <b>“${esc(L.name)}”</b> tem alterações ainda não salvas.</p><p>Deseja salvar as alterações?</p><p class="muted">No QGIS, ao desligar o lápis, aparece esta mesma pergunta. Quem escolhe <b>Descartar</b> perde tudo o que foi feito desde a última vez em que salvou.</p>`,
  [{t:'Cancelar',v:'c'},{t:'Descartar',v:'d'},{t:'Salvar edições',primary:true,v:'s'}]);
 if(r==='s'){edEnd();S.dirty=true;toast(`Edições salvas em “${L.name}”.`,3000);return true}
 if(r==='d'){edDiscard(L);return true}
 return false}

function saveEdits(){
 const L=edLayer();if(!L)return toast('Nenhuma camada em edição. Ligue antes “Alternar edição”.',4000);
 if(!edDirty())return toast('Não há edições para salvar.',2500);
 const keep=ED.l;edBegin(L);ED.l=keep;S.dirty=true;
 toast(`Edições salvas em “${L.name}”. A camada continua em edição.`,3500)}

function edDiscard(L){
 const sid=ED.sid,snap=ED.snap;
 L.feats=snap.feats.map(edCloneFeat);L.fields=edClone(snap.fields);
 H.stack=H.stack.filter(e=>!(e&&e._edS===sid));H.redo=H.redo.filter(e=>!(e&&e._edS===sid));
 if(S.sel&&S.sel.l===L.id)S.sel=null;
 edEnd();afterHistory();H.cur=H.snap();updUndoBtns();S.dirty=true;
 toast(`Edições descartadas: “${L.name}” voltou ao estado de antes.`,4000)}

async function toggleEditing(L){
 L=L||activeLayer();if(!L)return toast('Selecione uma camada no painel Camadas.',3500);
 if(ED.l===L.id)return stopEditing();
 if(ED.l){const ok=await stopEditing();if(!ok)return}
 startEditing(L)}

// desenhar e editar geometria ligam a edição da camada ativa, como lembrete do passo do QGIS
function needEdit(L){if(!L||L.gtype==='raster'||ED.l===L.id)return true;
 if(typeof CL!=='undefined'&&L.id===CL.sampLid)return startEditing(L,true);
 if(QM.on){toast(`Modo QGIS: ligue antes a edição de “${L.name}” no botão Alternar edição (lápis). No QGIS, sem isso, nada pode ser alterado.`,6000);return false}
 return startEditing(L)}
{const setTool0=setTool;setTool=function(t){
 if(t==='draw'||t==='edit'){const L=activeLayer();if(L&&!needEdit(L))t='pan'}
 return setTool0(t)}}

// editar célula da tabela também pede a camada em edição
$('#attrWrap').addEventListener('dblclick',e=>{if(!e.target.closest('td[data-f]'))return;const L=activeLayer();
 if(L&&!needEdit(L)){e.stopImmediatePropagation();e.preventDefault()}},true);

// trocar a camada ativa com Desenhar ou Editar ligados: a edição acompanha (ou o desenho para)
function edActiveChanged(){if((S.tool==='draw'||S.tool==='edit')&&S.active!==ED.l)setTool(S.tool)}

// desfazer, refazer e remoção de camada atualizam o estado
{const ah0=afterHistory;afterHistory=function(){const r=ah0.apply(this,arguments);if(ED.l&&!layerById(ED.l))edEnd();edRefresh();return r}}
{const rl0=renderLayers;renderLayers=function(){const r=rl0.apply(this,arguments);if(ED.l&&!layerById(ED.l)){ED.l=null;ED.snap=null}edDecorate();return r}}

function edDecorate(){document.querySelectorAll('#layers .lyr').forEach(row=>{const on=row.dataset.id===ED.l;row.classList.toggle('editing',on);let b=row.querySelector('.edb');
 if(on&&!b){b=document.createElement('span');b.className='edb';b.title='Camada em edição (no QGIS: ícone de lápis ao lado do nome)';b.setAttribute('aria-label','em edição');b.textContent='✎';row.querySelector('.nm')?.after(b)}
 else if(!on&&b)b.remove()})}

function edRefresh(){
 const L=edLayer(),d=edDirty(),A=activeLayer();
 const tb=$('#bToggleEdit');if(tb){tb.classList.toggle('on',!!L);tb.title=L?`Parar a edição de “${L.name}” (no QGIS: Alternar edição, ícone de lápis)`:'Ligar a edição da camada ativa (no QGIS: Alternar edição, ícone de lápis)';tb.disabled=!L&&(!A||A.gtype==='raster')}
 const sb=$('#bSaveEdits');if(sb){sb.disabled=!d;sb.classList.toggle('pend',d)}
 const mt=$('#mToggleEdit');if(mt)mt.disabled=!L&&(!A||A.gtype==='raster');
 const ms=$('#mSaveEdits');if(ms)ms.disabled=!d;
 edDecorate()}

$('#bToggleEdit').onclick=()=>toggleEditing();
$('#bSaveEdits').onclick=saveEdits;
$('#mToggleEdit').onclick=()=>{document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));setTab('map');toggleEditing()};
$('#mSaveEdits').onclick=()=>{document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));saveEdits()};

// aviso ao fechar a página com edições não salvas (o projeto em si continua com salvamento automático)
addEventListener('beforeunload',e=>{if(edDirty()){e.preventDefault();e.returnValue=''}});

/* ---------- 1. menu de contexto da camada ---------- */
const lyrCtx=document.createElement('div');lyrCtx.id='lyrCtx';lyrCtx.setAttribute('role','menu');document.body.append(lyrCtx);
function ctxClose(){lyrCtx.style.display='none';lyrCtx.innerHTML=''}
function ctxSetActive(L){if(S.active!==L.id){S.active=L.id;renderLayers();renderStyle();renderTable();redraw();edActiveChanged()}}
function ctxOpen(L,x,y){
 ctxSetActive(L);
 const vec=L.gtype!=='raster',ed=ED.l===L.id,d=ed&&edDirty();
 const it=[
  ['zoom','Zoom para a camada'],
  ['table','Abrir tabela de atributos','F6',!vec],
  '-',
  vec&&['edit',(ed?'✓ ':'')+'Alternar edição'],
  vec&&['save','Salvar edições','',!d],
  vec&&'-',
  ['export',vec?'Exportar › Salvar feições como…':'Exportar › Salvar como…'],
  ['props','Propriedades…'],
  '-',
  ['rename','Renomear camada…'],
  ['remove','Remover camada']].filter(Boolean);
 lyrCtx.innerHTML=`<div class="ctxT">${esc(L.name)}</div>`+it.map(o=>o==='-'?'<hr>':`<button role="menuitem" data-c="${o[0]}" ${o[3]?'disabled':''}><span>${o[1]}</span>${o[2]?`<kbd>${o[2]}</kbd>`:''}</button>`).join('');
 lyrCtx.dataset.id=L.id;lyrCtx.style.display='block';
 const w=lyrCtx.offsetWidth,h=lyrCtx.offsetHeight;
 lyrCtx.style.left=Math.max(4,Math.min(x,innerWidth-w-4))+'px';lyrCtx.style.top=Math.max(4,Math.min(y,innerHeight-h-4))+'px';
 lyrCtx.querySelector('button:not(:disabled)')?.focus()}

/* ---------- 3. janela Propriedades da camada (abas do QGIS) ---------- */
// O painel "Estilo da camada" é levado para dentro da janela enquanto ela está aberta e volta ao fechar:
// é o mesmo painel, com os mesmos controles, dividido nas abas Simbologia e Rótulos.
const PD={el:null,L:null,tab:'sym',home:null,ph:null};
const GT_NOME={polygon:'Polígono',line:'Linha',point:'Ponto',raster:'Raster (imagem)'};
function pdTabs(L){const r=L.gtype==='raster';return[['info','Informações'],['src','Fonte'],['sym','Simbologia']].concat(r?[]:[['lbl','Rótulos'],['fld','Campos']])}
function pdInfoHTML(L){
 const bb=dataExtentOf(L),f2=v=>fmt(v,2),r=L.gtype==='raster',R=L.ras;
 const rows=[['Nome',esc(L.name)],['Tipo',GT_NOME[L.gtype]||L.gtype]];
 if(r)rows.push(['Tamanho',`${R.W} × ${R.H} pixels`],['Bandas',`${R.bands.length}${R.names&&R.names.length?' ('+R.names.map(esc).join(', ')+')':''}`]);
 else rows.push(['Feições',String(L.feats.length)],['Campos',String(L.fields.length)]);
 rows.push(['SRC de origem',esc(L.srcCrs||'—')],['SRC do projeto',esc(crsName(S.crs))+(crsEPSG(S.crs)?` (EPSG:${crsEPSG(S.crs)})`:'')]);
 if(bb&&bb.every(Number.isFinite))rows.push(['Extensão (projeto)',`x: ${f2(bb[0])} a ${f2(bb[2])}<br>y: ${f2(bb[1])} a ${f2(bb[3])}`]);
 if(!r)rows.push(['Em edição',ED.l===L.id?'sim':'não']);
 if(r&&window.SRF&&SRF.levelOf){const lv=SRF.levelOf(L);if(lv)rows.push(['Nível de processamento',esc(lv.t)])}
 return `<table class="pdT"><tbody>${rows.map(([a,b])=>`<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</tbody></table><p class="muted">No QGIS: Propriedades da camada › Informações.</p>`}
function pdSrcHTML(L){
 return `<div class="row"><label>Nome da camada</label><input type="text" id="pdName" value="${esc(L.name)}" style="flex:1"></div>
 <div class="row"><label>SRC de origem</label><span>${esc(L.srcCrs||'—')}</span></div>
 <div class="row"><label>SRC do projeto</label><span style="flex:1">${esc(crsName(S.crs))}${crsEPSG(S.crs)?` (EPSG:${crsEPSG(S.crs)})`:''}</span><button class="sm" id="pdSrcBtn">Conferir o SRC…</button></div>
 <p class="muted">O CartoLab converte cada camada para o SRC do projeto ao abri-la. No QGIS, essa conversão acontece na hora de desenhar; o SRC da camada fica na aba Fonte e o do projeto, no canto inferior direito da janela.</p>`}
function pdFldHTML(L){
 const tp={N:'Número',C:'Texto'};
 return `<div class="row" style="gap:6px"><button class="sm" data-pf="addf">+ Novo campo…</button><button class="sm" data-pf="delf" ${L.fields.length?'':'disabled'}>Remover campo…</button><button class="sm" data-pf="calc">Calculadora de campo…</button>${L.gtype==='polygon'?'<button class="sm" data-pf="area">Calcular área (ha)</button>':''}</div>
 ${L.fields.length?`<table class="pdT"><thead><tr><th>#</th><th>Nome</th><th>Tipo</th></tr></thead><tbody>${L.fields.map((f,i)=>`<tr><td>${i+1}</td><td>${esc(f.name)}</td><td>${tp[f.t]||esc(f.t)}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">Esta camada ainda não tem campos.</p>'}
 <p class="muted">Como no QGIS, criar ou remover campos liga a edição da camada.</p>`}
function pdSplitStyle(){const st=$('#style');if(!st||!PD.el)return;let lbl=false;
 for(const c of st.children){const hasL=!!c.querySelector?.('[data-lk]');if(c.tagName==='H4'&&c.nextElementSibling&&c.nextElementSibling.querySelector('[data-lk]'))lbl=true;else if(!hasL)lbl=false;c.classList.toggle('pdLbl',lbl||hasL);c.classList.toggle('pdSym',!(lbl||hasL))}}
function pdRender(){if(!PD.el)return;const L=layerById(PD.L);if(!L)return closeProps();
 const tabs=pdTabs(L);if(!tabs.some(t=>t[0]===PD.tab))PD.tab='sym';
 PD.el.querySelector('h3 span').textContent=`Propriedades da camada — ${L.name}`;
 PD.el.querySelector('.pdTabs').innerHTML=tabs.map(([k,t])=>`<button role="tab" data-pt="${k}" aria-selected="${k===PD.tab}" class="${k===PD.tab?'on':''}">${t}</button>`).join('');
 PD.el.querySelector('.pdBody').dataset.tab=PD.tab;
 PD.el.querySelector('#pdInfo').innerHTML=PD.tab==='info'?pdInfoHTML(L):'';
 PD.el.querySelector('#pdSrc').innerHTML=PD.tab==='src'?pdSrcHTML(L):'';
 PD.el.querySelector('#pdFld').innerHTML=PD.tab==='fld'?pdFldHTML(L):'';
 pdSplitStyle()}
function openProps(L,tab){
 if(!L)return;ctxSetActive(L);if(S.tab!=='map')setTab('map');document.body.classList.remove('sideOpen');
 if(tab)PD.tab=tab;
 if(!PD.el){
  const st=$('#style');PD.home=st.parentElement;PD.ph=document.createElement('p');PD.ph.className='muted';PD.ph.textContent='O estilo está aberto na janela Propriedades da camada.';
  const bg=document.createElement('div');bg.className='modal-bg';bg.id='propDlg';
  bg.innerHTML=`<div class="modal pdM" role="dialog" aria-modal="true"><h3><span></span></h3><div class="pdTabs" role="tablist"></div><div class="mb pdBody"><div id="pdInfo"></div><div id="pdSrc"></div><div id="pdStyleSlot"></div><div id="pdFld"></div></div><div class="mf"><span class="muted" style="margin-right:auto;font-size:12px">As alterações valem na hora (no QGIS: Aplicar ou OK).</span><button class="pri" data-pclose="1">Fechar</button></div></div>`;
  document.body.append(bg);PD.el=bg;
  st.before(PD.ph);bg.querySelector('#pdStyleSlot').append(st);
  bg.addEventListener('click',pdClick);bg.addEventListener('change',pdChange)}
 PD.L=L.id;renderStyle();pdRender();
 PD.el.querySelector('.pdTabs button.on')?.focus()}
function closeProps(){if(!PD.el)return;const st=$('#style');
 if(PD.ph&&PD.ph.parentElement){PD.ph.replaceWith(st)}else if(PD.home)PD.home.append(st);
 st.querySelectorAll('.pdSym,.pdLbl').forEach(c=>c.classList.remove('pdSym','pdLbl'));
 PD.el.remove();PD.el=null;PD.L=null;renderStyle()}
async function pdClick(e){
 if(e.target.closest('[data-pclose]'))return closeProps();
 const tb=e.target.closest('[data-pt]');if(tb){PD.tab=tb.dataset.pt;pdRender();PD.el.querySelector(`[data-pt="${PD.tab}"]`)?.focus();return}
 if(e.target.id==='pdSrcBtn'){srcAssistant();return}
 const f=e.target.closest('[data-pf]');if(f&&!f.disabled){const L=layerById(PD.L);if(!L)return;
  if(f.dataset.pf==='calc'){if(!needEdit(L))return;fieldCalc();return}
  // mesmas ações da barra da tabela de atributos
  const b=document.createElement('button');b.dataset.t=f.dataset.pf;b.hidden=true;$('#attrBar').append(b);b.click();b.remove()}}
function pdChange(e){if(e.target.id!=='pdName')return;const L=layerById(PD.L),n=e.target.value.trim();if(!L||!n||n===L.name)return;
 if(L.style.legendName===L.name)L.style.legendName=n;L.name=n;S.dirty=true;renderLayers();renderStyle();renderTable();invalidateLayout();pdRender()}
{const rs0=renderStyle;renderStyle=function(){const r=rs0.apply(this,arguments);if(PD.el){if(S.active!==PD.L&&layerById(S.active))PD.L=S.active;pdRender()}return r}}
document.addEventListener('keydown',e=>{if(!PD.el)return;const bgs=document.querySelectorAll('.modal-bg');if(bgs[bgs.length-1]!==PD.el)return;
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeProps()}
 else if((e.key==='ArrowRight'||e.key==='ArrowLeft')&&e.target.closest('.pdTabs')){const bs=[...PD.el.querySelectorAll('.pdTabs button')],i=bs.indexOf(e.target),n=bs[(i+(e.key==='ArrowRight'?1:-1)+bs.length)%bs.length];n.click()}},true);

// ações da tabela que mudam a estrutura ou os dados também ligam a edição, como no QGIS
$('#attrBar').addEventListener('click',e=>{const t=e.target.dataset.t;if(!['addf','delf','delr','area','calc'].includes(t))return;const L=activeLayer();
 if(L&&!needEdit(L)){e.stopImmediatePropagation();e.preventDefault()}},true);

async function exportAs(L){
 if(L.gtype==='raster'){if(typeof rasExportDialog==='function')return rasExportDialog(L);return}
 const f=await modal(`Salvar feições como… “${esc(L.name)}”`,`<p>Formato do arquivo:</p>
  <div class="row"><label style="min-width:0"><input type="radio" name="ctxF" value="gpkg" checked> <b>GeoPackage (.gpkg)</b>: o formato padrão do QGIS</label></div>
  <div class="row"><label style="min-width:0"><input type="radio" name="ctxF" value="shp"> Shapefile (.zip)</label></div>
  <div class="row"><label style="min-width:0"><input type="radio" name="ctxF" value="geo"> GeoJSON</label></div>
  <div class="row"><label style="min-width:0"><input type="radio" name="ctxF" value="kml"> KML/KMZ (Google Earth)</label></div>
  <p class="muted">No QGIS: clique direito na camada › Exportar › Salvar feições como…</p>`,
  [{t:'Cancelar',v:null},{t:'Continuar',primary:true,v:m=>m.querySelector('input[name=ctxF]:checked').value}]);
 if(!f)return;
 ({gpkg:()=>exportGpkgDialog(L),shp:()=>exportShpDialog(L),geo:()=>exportGeoJSON(),kml:()=>gpsExportDialog('kml')})[f]()}

lyrCtx.addEventListener('click',async e=>{const b=e.target.closest('button[data-c]');if(!b||b.disabled)return;const L=layerById(lyrCtx.dataset.id),c=b.dataset.c;ctxClose();if(!L)return;
 const row=document.querySelector(`#layers .lyr[data-id="${CSS.escape(L.id)}"]`);
 if(c==='zoom'){if(S.tab!=='map')setTab('map');zoomBB(dataExtentOf(L))}
 else if(c==='table')toggleAttr(true);
 else if(c==='edit')toggleEditing(L);
 else if(c==='save')saveEdits();
 else if(c==='export')exportAs(L);
 else if(c==='props')openProps(L,'sym');
 else if(c==='rename')row?.querySelector('[data-a="rn"]')?.click();
 else if(c==='remove')row?.querySelector('[data-a="rm"]')?.click()});
lyrCtx.addEventListener('keydown',e=>{const bs=[...lyrCtx.querySelectorAll('button:not(:disabled)')],i=bs.indexOf(document.activeElement);
 if(e.key==='Escape'){e.preventDefault();ctxClose()}
 else if(e.key==='ArrowDown'){e.preventDefault();bs[(i+1)%bs.length]?.focus()}
 else if(e.key==='ArrowUp'){e.preventDefault();bs[(i-1+bs.length)%bs.length]?.focus()}});
document.addEventListener('pointerdown',e=>{if(lyrCtx.style.display==='block'&&!e.target.closest('#lyrCtx'))ctxClose()},true);
addEventListener('resize',ctxClose);addEventListener('blur',ctxClose);
$('#layers').addEventListener('scroll',ctxClose,true);

const layers=$('#layers');
layers.addEventListener('contextmenu',e=>{const row=e.target.closest('.lyr');if(!row)return;e.preventDefault();const L=layerById(row.dataset.id);if(L)ctxOpen(L,e.clientX,e.clientY)});
// toque longo (celulares que não disparam o menu de contexto)
{let t=null,p0=null;
 layers.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;const row=e.target.closest('.lyr');if(!row||e.target.closest('button,input'))return;p0=[e.clientX,e.clientY];clearTimeout(t);t=setTimeout(()=>{t=null;const L=layerById(row.dataset.id);if(L)ctxOpen(L,p0[0],p0[1])},550)});
 const cancel=e=>{if(t&&(!e||e.type!=='pointermove'||Math.hypot(e.clientX-p0[0],e.clientY-p0[1])>8)){clearTimeout(t);t=null}};
 layers.addEventListener('pointermove',cancel);layers.addEventListener('pointerup',cancel);layers.addEventListener('pointercancel',cancel)}
// clique duplo na camada: Propriedades (gesto do QGIS). O painel é redesenhado a cada clique,
// por isso o clique duplo é reconhecido pelo intervalo entre dois cliques na mesma camada.
{let last={id:null,t:0};
 layers.addEventListener('click',e=>{const row=e.target.closest('.lyr');setTimeout(edActiveChanged,0);
  if(!row||e.target.closest('button,input')){last={id:null,t:0};return}
  const id=row.dataset.id,now=performance.now();
  if(last.id===id&&now-last.t<450){last={id:null,t:0};const L=layerById(id);if(L)openProps(L,'sym')}else last={id,t:now}})}

// F6: tabela de atributos da camada ativa (atalho do QGIS)
document.addEventListener('keydown',e=>{const tag=document.activeElement.tagName;if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||document.querySelector('.modal-bg'))return;
 if(e.key==='F6'){e.preventDefault();if(!activeLayer())return toast('Selecione uma camada.');if(S.tab!=='map')setTab('map');toggleAttr(true)}});

/* ---------- 4. caixa de ferramentas de processamento ---------- */
// Montada a partir dos menus Geoprocessamento, Vetor e Raster: o que entrar num menu aparece aqui também.
const QGN={geo:{buffer:'Buffer',clip:'Clip',diff:'Difference',inter:'Intersection',dissolve:'Dissolve',merge:'Merge vector layers',centroid:'Centroids'},
 vec:{seltool:'Select features',selattr:'Select by attribute',selloc:'Select by location',selexpr:'Select by expression',rndsel:'Random selection',rndsub:'Random selection within subsets',save:'Save selected features as',
  tjoin:'Join attributes by field value',join:'Join attributes by location',count:'Count points in polygon',sumlen:'Sum line lengths',stats:'Basic statistics for fields',geomattr:'Add geometry attributes',linex:'Line intersections',
  union:'Union',symdiff:'Symmetrical difference',hull:'Convex hull',extent:'Extract layer extent',split:'Split vector layer',valid:'Check validity',fix:'Fix geometries',explode:'Multipart to singleparts',collect:'Collect geometries',
  p2l:'Polygons to lines',l2p:'Lines to polygons',simp:'Simplify',dens:'Densify',vert:'Extract vertices',elim:'Eliminate selected polygons',grid:'Create grid',regpts:'Regular points',rndpoly:'Random points inside polygons',
  rndext:'Random points in extent',rndedge:'Random points along line',voronoi:'Voronoi polygons',delaunay:'Delaunay triangulation',nn:'Nearest neighbour analysis',kde:'Heatmap (Kernel Density Estimation)',distmat:'Distance matrix',mean:'Mean coordinate(s)'},
 ras:{georef:'Georeferencer',calc:'Raster calculator',reclass:'Reclassify by table',rasterize:'Rasterize (vector to raster)',vectorize:'Polygonize (raster to vector)',clip:'Clip raster by mask layer',mosaic:'Merge',
  slope:'Slope, Hillshade',contour:'Contour',zonal:'Zonal statistics',interp:'IDW interpolation, TIN interpolation',export:'Export › Save as'}};
const tbNorm=t=>String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
function tbIndex(){const out=[];
 for(const[attr,menuName]of[['data-geo','Geoprocessamento'],['data-vec','Vetor'],['data-ras','Raster']]){
  const first=document.querySelector(`header .mdrop [${attr}]`);if(!first)continue;const drop=first.closest('.mdrop');let grp=null;
  drop.querySelectorAll(`.mh,[${attr}]`).forEach(n=>{if(n.classList.contains('mh')){grp=n.textContent.trim();return}
   const k=n.getAttribute(attr),lb=[...n.childNodes].filter(c=>!(c.tagName==='KBD')).map(c=>c.textContent).join('').replace(/…$/,'').trim();
   const q=(QGN[attr.slice(5)]||{})[k]||n.dataset.qgis||'';
   out.push({id:attr+':'+k,btn:n,label:lb,group:grp?`${menuName} › ${grp}`:menuName,qgis:q,key:tbNorm(lb+' '+q+' '+menuName+' '+(grp||''))})})}
 return out}
const TB={el:null,idx:null,q:''};
function tbRecent(){try{return JSON.parse(localStorage.getItem('cartolab.recentes')||'[]')}catch(e){return[]}}
function tbRemember(id){try{const r=[id,...tbRecent().filter(x=>x!==id)].slice(0,5);localStorage.setItem('cartolab.recentes',JSON.stringify(r))}catch(e){}}
function tbItemHTML(it){return `<button class="tbI" data-tb="${esc(it.id)}" title="${esc(it.group)}"><span>${esc(it.label)}</span>${it.qgis?`<small>QGIS: ${esc(it.qgis)}</small>`:''}</button>`}
function tbRender(){if(!TB.el)return;TB.idx=TB.idx||tbIndex();const box=TB.el.querySelector('.tbList'),q=tbNorm(TB.q).split(/\s+/).filter(Boolean);
 if(q.length){const hit=TB.idx.filter(it=>q.every(w=>it.key.includes(w)));
  box.innerHTML=hit.length?`<div class="tbN">${hit.length} ${hit.length===1?'algoritmo':'algoritmos'}</div>`+hit.map(it=>tbItemHTML(it)+`<div class="tbG">${esc(it.group)}</div>`).join(''):'<p class="muted" style="padding:8px">Nenhum algoritmo encontrado. Tente outro nome, em português ou como no QGIS (em inglês).</p>';return}
 const rec=tbRecent().map(id=>TB.idx.find(it=>it.id===id)).filter(Boolean),groups=new Map();
 for(const it of TB.idx){if(!groups.has(it.group))groups.set(it.group,[]);groups.get(it.group).push(it)}
 box.innerHTML=(rec.length?`<details open class="tbD"><summary>Usados recentemente</summary>${rec.map(tbItemHTML).join('')}</details>`:'')+[...groups].map(([g,its])=>`<details class="tbD"><summary>${esc(g)} <span class="muted">(${its.length})</span></summary>${its.map(tbItemHTML).join('')}</details>`).join('')}
function openToolbox(focus=true){
 if(!TB.el){const d=document.createElement('section');d.id='toolbox';d.setAttribute('aria-label','Caixa de ferramentas de processamento');
  d.innerHTML=`<div class="tbH"><b>Caixa de ferramentas de processamento</b><button class="sm" data-tbx="1" title="Fechar (Ctrl+Alt+T)" aria-label="Fechar">✕</button></div><input type="search" class="tbS" placeholder="Buscar… (ex.: buffer, recortar, NDVI)" aria-label="Buscar algoritmo"><div class="tbList"></div><div class="tbF muted">No QGIS: Processar › Caixa de ferramentas (Ctrl+Alt+T)</div>`;
  document.body.append(d);TB.el=d;
  d.querySelector('.tbS').addEventListener('input',e=>{TB.q=e.target.value;tbRender()});
  d.querySelector('.tbS').addEventListener('keydown',e=>{if(e.key==='Escape'){if(TB.q){e.target.value='';TB.q='';tbRender()}else closeToolbox()}else if(e.key==='Enter'){const b=d.querySelector('.tbI');if(b)b.click()}});
  d.addEventListener('click',e=>{if(e.target.closest('[data-tbx]'))return closeToolbox();const b=e.target.closest('[data-tb]');if(!b)return;const it=(TB.idx||[]).find(x=>x.id===b.dataset.tb);if(!it)return;
   tbRemember(it.id);if(S.tab!=='map')setTab('map');document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));if(innerWidth<900)closeToolbox();it.btn.click();if(TB.el&&!TB.q)tbRender()})}
 TB.el.style.display='flex';document.body.classList.add('tbOpen');tbPlace();TB.idx=null;tbRender();$('#bToolbox')?.classList.add('on');if(focus)TB.el.querySelector('.tbS').focus()}
function tbPlace(){if(!toolboxOpen()||innerWidth<900)return;const mt=$('#maptools').getBoundingClientRect(),at=$('#attr'),ft=document.querySelector('#app > footer')||document.querySelector('footer');
 const top=Math.round(mt.bottom+8),low=at&&at.classList.contains('open')?at.getBoundingClientRect().top:(ft?ft.getBoundingClientRect().top:innerHeight);
 TB.el.style.top=top+'px';TB.el.style.bottom=Math.max(8,Math.round(innerHeight-low+8))+'px'}
addEventListener('resize',tbPlace);
if(window.ResizeObserver){const ro=new ResizeObserver(()=>tbPlace());ro.observe($('#attr'));ro.observe($('#maptools'))}
{const ta0=toggleAttr;toggleAttr=function(){const r=ta0.apply(this,arguments);setTimeout(tbPlace,30);return r}}
function closeToolbox(){if(TB.el)TB.el.style.display='none';document.body.classList.remove('tbOpen');$('#bToolbox')?.classList.remove('on')}
const toolboxOpen=()=>!!TB.el&&TB.el.style.display!=='none';
$('#bToolbox').onclick=()=>toolboxOpen()?closeToolbox():openToolbox();
$('#mToolbox').onclick=()=>{document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));openToolbox()};
document.addEventListener('keydown',e=>{if(e.ctrlKey&&e.altKey&&(e.key==='t'||e.key==='T')){e.preventDefault();toolboxOpen()?closeToolbox():openToolbox()}});

// os painéis de ferramenta sobre o mapa (Classificação, Terreno, Hidrologia, Interpolação) ficam do lado direito:
// ao abrir um deles, a caixa de ferramentas se recolhe para não cobri-lo
{const PANELS=['#clsPanel','#terPanel','#hydPanel','#intPanel'];let was=new Set();
 const chk=()=>{const now=new Set(PANELS.filter(sel=>{const p=document.querySelector(sel);return p&&p.style.display!=='none'&&p.offsetParent!==null}));
  const opened=[...now].some(x=>!was.has(x));was=now;if(opened&&toolboxOpen()){closeToolbox();toast('Caixa de ferramentas recolhida para não cobrir o painel. Ctrl+Alt+T reabre.',3500)}};
 new MutationObserver(chk).observe($('#mapView'),{childList:true,subtree:true,attributes:true,attributeFilter:['style']})}
/* ---------- 5. SRC clicável na barra de status ---------- */
{const st=$('#stInfo');st.style.cursor='pointer';st.title='Clique para conferir o SRC do projeto (no QGIS: botão do SRC no canto inferior direito)';st.setAttribute('role','button');st.tabIndex=0;
 st.addEventListener('click',()=>srcAssistant());st.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();srcAssistant()}})}

/* ---------- 6. modo QGIS ---------- */
// Desligado por padrão. Ligado: a edição precisa ser ligada antes (como no QGIS), a caixa de ferramentas fica à mão
// e os botões principais mostram, na dica, o nome e o lugar da mesma função no QGIS.
const QHINT={'#bPan':'Mover mapa (ícone de mão)','#bSel':'Selecionar feições','#bIdent':'Identificar feições','#bMeas':'Medir linha','#bMeasA':'Medir área',
 '#bToggleEdit':'Alternar edição (lápis), na barra Digitalização','#bSaveEdits':'Salvar edições da camada','#bDraw':'Adicionar feição (com a edição ligada)','#bEdit':'Ferramenta de vértices',
 '#bNote':'Anotações','#bCampo':'aplicativo QField, para coleta em campo','#bUndo':'Editar › Desfazer (Ctrl+Z)','#bRedo':'Editar › Refazer',
 '#bAttr':'Abrir tabela de atributos (F6)','#bToolbox':'Processar › Caixa de ferramentas (Ctrl+Alt+T)'};
function qmHints(on){for(const[sel,h]of Object.entries(QHINT)){const b=document.querySelector(sel);if(!b)continue;
 if(b.dataset.t0==null)b.dataset.t0=b.getAttribute('title')||'';b.setAttribute('title',on?`${b.dataset.t0}${b.dataset.t0?'\n':''}No QGIS: ${h}`:b.dataset.t0)}}
function qmApply(){document.body.classList.toggle('qgisMode',QM.on);$('#mQgisMode').classList.toggle('chk',QM.on);$('#qmTag').hidden=!QM.on;qmHints(QM.on);
 if(QM.on&&innerWidth>=900)openToolbox(false);if(!QM.on&&toolboxOpen())closeToolbox()}
async function setQgisMode(on){QM.on=on;try{localStorage.setItem('cartolab.modoQgis',on?'1':'0')}catch(e){}qmApply();
 if(on){let seen=false;try{seen=localStorage.getItem('cartolab.modoQgisVisto')==='1';localStorage.setItem('cartolab.modoQgisVisto','1')}catch(e){}
  if(!seen)await modal('Modo QGIS ligado',`<p>O CartoLab passa a se comportar mais como o QGIS:</p><ul>
   <li><b>Edição explícita:</b> para desenhar, mover vértices, mudar a tabela ou os campos, ligue antes <b>Alternar edição</b> (lápis). Depois, <b>Salvar edições</b>.</li>
   <li><b>Caixa de ferramentas de processamento</b> aberta ao lado do mapa, com busca pelo nome em português ou pelo nome do QGIS.</li>
   <li><b>Dicas “No QGIS:”</b> ao parar o mouse sobre os botões principais.</li></ul>
   <p class="muted">Para voltar ao modo normal: Ferramentas › Modo QGIS, ou clique na etiqueta “Modo QGIS” no alto da tela.</p>`)
  else toast('Modo QGIS ligado.',2500)}
 else toast('Modo QGIS desligado: a edição volta a ser ligada automaticamente.',3500)}
$('#mQgisMode').onclick=()=>{document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open'));setQgisMode(!QM.on)};
$('#qmTag').onclick=()=>setQgisMode(false);
try{QM.on=localStorage.getItem('cartolab.modoQgis')==='1'}catch(e){}
qmApply();

/* ---------- 7. classificação supervisionada: amostra com um clique ---------- */
// Além do polígono desenhado vértice a vértice, a amostra pode ser um quadrado de n × n pixels
// (2×2 = 4 até 6×6 = 36), alinhado à grade da imagem e centrado no ponto clicado.
CL.sqn=CL.sqn||0;
const SQ_OPTS=[[0,'Polígono livre (vértice a vértice)'],[2,'1 clique: 2 × 2 = 4 pixels'],[3,'1 clique: 3 × 3 = 9 pixels'],[4,'1 clique: 4 × 4 = 16 pixels'],[5,'1 clique: 5 × 5 = 25 pixels'],[6,'1 clique: 6 × 6 = 36 pixels']];
window.supSqHTML=()=>`<div class="row" style="margin:6px 0"><label style="min-width:0">Forma da amostra</label><select data-c="sqn">${SQ_OPTS.map(([v,t])=>`<option value="${v}" ${+CL.sqn===v?'selected':''}>${t}</option>`).join('')}</select></div>${CL.sqn?`<p class="muted" style="margin:0 0 6px">Clique no meio de uma área homogênea: o quadrado segue a grade dos pixels da imagem e evita a borda entre alvos (pixels mistos). Prefira muitas amostras pequenas, bem espalhadas pela imagem.</p>`:''}`;
function supGrid(){if(CL.G&&CL.G.rx)return CL.G;const v=CL.sel&&[...CL.sel][0];const b=v&&bandOf(v);if(b&&b.L)return gridOf(b.L);const R=S.layers.find(l=>l.gtype==='raster'&&l.visible);return R?gridOf(R):null}
function supSquareAt(x,y,n){const G=supGrid();if(!G)return toast('Escolha a imagem na etapa 1 antes de coletar amostras.',4000);
 const cf=(x-G.x0)/G.rx,rf=(G.y0-y)/G.ry;if(cf<0||rf<0||cf>G.W||rf>G.H)return toast('Clique dentro da imagem.',3000);
 const c0=Math.max(0,Math.min(G.W-n,Math.round(cf-n/2))),r0=Math.max(0,Math.min(G.H-n,Math.round(rf-n/2)));
 const X0=G.x0+c0*G.rx,X1=G.x0+(c0+n)*G.rx,Y0=G.y0-r0*G.ry,Y1=G.y0-(r0+n)*G.ry;
 return[[[X0,Y0],[X1,Y0],[X1,Y1],[X0,Y1],[X0,Y0]]]}
{const dc0=drawClick;drawClick=function(sx,sy,ev){const L=activeLayer();
 if(CL.mode==='sup'&&CL.sqn>0&&L&&L.id===CL.sampLid&&CL.cur!=null&&CL.sc[CL.cur]){const[x,y]=s2w(sx,sy),g=supSquareAt(x,y,+CL.sqn);if(g)addDrawnFeature(L,g);return}
 return dc0.apply(this,arguments)}}
{const sc0=supChange;supChange=function(c,t){if(c==='sqn'){CL.sqn=+t.value;if(S.tool==='draw'&&S.draw){S.draw.pts=[]}if(S.tool==='draw')updDrawBox();clsRender();redraw();return true}return sc0.apply(this,arguments)}}
{const sk0=supClick;supClick=function(c,b){const r=sk0.apply(this,arguments);if(c==='sdraw'&&CL.sqn>0&&CL.sc[CL.cur])toast(`Amostras de “${CL.sc[CL.cur].name}”: um clique cria um quadrado de ${CL.sqn} × ${CL.sqn} = ${CL.sqn*CL.sqn} pixels. Ctrl+Z desfaz a última.`,6000);return r}}
{const ud0=updDrawBox;updDrawBox=function(){const r=ud0.apply(this,arguments);const L=activeLayer(),bx=$('#drawBox');
 if(bx&&S.tool==='draw'&&CL.mode==='sup'&&CL.sqn>0&&L&&L.id===CL.sampLid&&CL.sc[CL.cur]){const n=+CL.sqn;bx.innerHTML=`<b>Amostras de “${esc(CL.sc[CL.cur].name)}”</b><br>Um clique cria um quadrado de ${n} × ${n} = ${n*n} pixels, alinhado à grade da imagem.<br><span class="muted">Ctrl+Z desfaz a última amostra.</span>`;bx.style.display='block'}return r}}
// prévia do quadrado sob o cursor
{const G0={on:false,g:null};
 const cvs=$('#cv');cvs.addEventListener('pointermove',e=>{if(!(CL.mode==='sup'&&CL.sqn>0&&S.tool==='draw'&&activeLayer()&&activeLayer().id===CL.sampLid)){if(G0.g){G0.g=null;redraw()}return}
  const r=cvs.getBoundingClientRect(),[x,y]=s2w(e.clientX-r.left,e.clientY-r.top),G=supGrid();if(!G)return;const n=+CL.sqn,cf=(x-G.x0)/G.rx,rf=(G.y0-y)/G.ry;
  if(cf<0||rf<0||cf>G.W||rf>G.H){if(G0.g){G0.g=null;redraw()}return}
  const c0=Math.max(0,Math.min(G.W-n,Math.round(cf-n/2))),r0=Math.max(0,Math.min(G.H-n,Math.round(rf-n/2)));const k=c0+','+r0+','+n;if(G0.k===k)return;G0.k=k;
  G0.g=[G.x0+c0*G.rx,G.y0-r0*G.ry,G.x0+(c0+n)*G.rx,G.y0-(r0+n)*G.ry];redraw()});
 cvs.addEventListener('pointerleave',()=>{if(G0.g){G0.g=null;G0.k=null;redraw()}});
 const dm0=drawMap;drawMap=function(){const r=dm0.apply(this,arguments);if(G0.g&&CL.sqn>0&&S.tool==='draw'){const ctx=cvs.getContext('2d'),[a,b]=w2s(G0.g[0],G0.g[1]),[c,d]=w2s(G0.g[2],G0.g[3]),dpr=cvs.width/cvs.clientWidth||1,col=CL.sc[CL.cur]?CL.sc[CL.cur].color:'#ff0';
  ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.lineWidth=2;ctx.strokeStyle='#000';ctx.strokeRect(a,b,c-a,d-b);ctx.setLineDash([4,3]);ctx.strokeStyle=col;ctx.strokeRect(a,b,c-a,d-b);ctx.restore()}return r}}

edRefresh();renderLayers();
