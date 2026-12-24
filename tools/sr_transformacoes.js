/* CartoLab — transformações espectrais (v4.0)
   Raster › Componentes principais (PCA) · Tasseled Cap · Mistura espectral linear.
   Os coeficientes do Tasseled Cap vêm das publicações citadas em TC_SETS; nada foi ajustado aqui.
   As funções puras (txEig, txPCAStats, txMixPrep, txMixPix, txTCApply) são testadas em tools/testes/rodar.js. */

/* ================= auxiliares locais (as constantes de sr_ferramentas.js ficam no bloco daquele arquivo) ================= */
const txNum=(v,d)=>v===v&&v!=null?fmt(v,d):'—';
const txYlab=vals=>{const v=vals.filter(x=>x===x);return v.length&&Math.max(...v)<=1.6&&Math.min(...v)>=-0.3?'reflectância':'valor do pixel (ND)'};
const TX_WL={s2:{B01:443,B02:490,B03:560,B04:665,B05:705,B06:740,B07:783,B08:842,B8A:865,B09:945,B10:1375,B11:1610,B12:2190},oli:{B1:443,B2:482,B3:561,B4:655,B5:865,B6:1609,B7:2201,B8:590,B9:1373},tm:{B1:485,B2:560,B3:660,B4:830,B5:1650,B7:2215}};
const TX_COR=['#1a7f37','#9a6700','#57606a','#0969da','#cf222e','#8250df','#bc4c00','#1b7c83'];

/* ================= álgebra pequena ================= */
// autovalores e autovetores de matriz simétrica d×d (Jacobi cíclico). A: Float64Array d*d (linha a linha).
// Devolve {val:[λ decrescentes], vec:[[v1...],[v2...]]} com vetores normalizados.
function txEig(A0,d){const A=Float64Array.from(A0),V=new Float64Array(d*d);for(let i=0;i<d;i++)V[i*d+i]=1;
 for(let sw=0;sw<100;sw++){let off=0;for(let p=0;p<d;p++)for(let q=p+1;q<d;q++)off+=A[p*d+q]*A[p*d+q];if(off<1e-30)break;
  for(let p=0;p<d;p++)for(let q=p+1;q<d;q++){const apq=A[p*d+q];if(Math.abs(apq)<1e-300)continue;
   const th=(A[q*d+q]-A[p*d+p])/(2*apq),t=Math.sign(th||1)/(Math.abs(th)+Math.sqrt(th*th+1)),c=1/Math.sqrt(t*t+1),s=t*c;
   for(let k=0;k<d;k++){const akp=A[k*d+p],akq=A[k*d+q];A[k*d+p]=c*akp-s*akq;A[k*d+q]=s*akp+c*akq}
   for(let k=0;k<d;k++){const apk=A[p*d+k],aqk=A[q*d+k];A[p*d+k]=c*apk-s*aqk;A[q*d+k]=s*apk+c*aqk}
   for(let k=0;k<d;k++){const vkp=V[k*d+p],vkq=V[k*d+q];V[k*d+p]=c*vkp-s*vkq;V[k*d+q]=s*vkp+c*vkq}}}
 const ord=[...Array(d).keys()].sort((a,b)=>A[b*d+b]-A[a*d+a]);
 return{val:ord.map(k=>Math.max(0,A[k*d+k])),vec:ord.map(k=>{const v=[];for(let i=0;i<d;i++)v.push(V[i*d+k]);
  // sinal: a maior carga em módulo fica positiva (convenção para o resultado não mudar de uma execução para outra)
  let m=0;for(let i=1;i<d;i++)if(Math.abs(v[i])>Math.abs(v[m]))m=i;return v[m]<0?v.map(x=>-x):v})}}
// inversa por Gauss-Jordan com pivô parcial; null se singular
function txInv(A0,n){const A=Float64Array.from(A0),I=new Float64Array(n*n);for(let i=0;i<n;i++)I[i*n+i]=1;
 let sc=0;for(let i=0;i<n*n;i++)sc=Math.max(sc,Math.abs(A[i]));if(!sc)return null;
 for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(A[r*n+c])>Math.abs(A[p*n+c]))p=r;if(Math.abs(A[p*n+c])<1e-12*sc)return null;
  if(p!==c)for(let k=0;k<n;k++){[A[c*n+k],A[p*n+k]]=[A[p*n+k],A[c*n+k]];[I[c*n+k],I[p*n+k]]=[I[p*n+k],I[c*n+k]]}
  const iv=1/A[c*n+c];for(let k=0;k<n;k++){A[c*n+k]*=iv;I[c*n+k]*=iv}
  for(let r=0;r<n;r++)if(r!==c){const f=A[r*n+c];if(f)for(let k=0;k<n;k++){A[r*n+k]-=f*A[c*n+k];I[r*n+k]-=f*I[c*n+k]}}}
 return I}

/* ================= PCA ================= */
// estatísticas numa amostra regular de pixels válidos. bands: arrays do mesmo tamanho; bad(v): sem dado.
// Devolve {mean,sd,C (cov ou corr),n}
function txPCAStats(bands,N,corr,bad,maxS){const d=bands.length,step=Math.max(1,Math.floor(N/(maxS||1e6))),mean=new Float64Array(d),C=new Float64Array(d*d),x=new Float64Array(d);let n=0;
 for(let i=0;i<N;i+=step){let ok=true;for(let k=0;k<d;k++){const v=bands[k][i];if(bad(v)){ok=false;break}x[k]=v}if(!ok)continue;n++;
  for(let a=0;a<d;a++)mean[a]+=(x[a]-mean[a])/n}
 // segunda passada: covariância em torno da média (estável mesmo com valores grandes, como ND de 0 a 10000)
 n=0;for(let i=0;i<N;i+=step){let ok=true;for(let k=0;k<d;k++){const v=bands[k][i];if(bad(v)){ok=false;break}x[k]=v-mean[k]}if(!ok)continue;n++;for(let a=0;a<d;a++)for(let b=0;b<=a;b++)C[a*d+b]+=x[a]*x[b]}
 if(n<2)return null;for(let a=0;a<d;a++)for(let b=0;b<=a;b++){C[a*d+b]/=n-1;C[b*d+a]=C[a*d+b]}
 const sd=[...Array(d)].map((_,k)=>Math.sqrt(C[k*d+k]));
 if(corr){for(let a=0;a<d;a++)for(let b=0;b<d;b++)C[a*d+b]=sd[a]&&sd[b]?C[a*d+b]/(sd[a]*sd[b]):(a===b?1:0)}
 return{mean:[...mean],sd,C,n}}

/* ================= Tasseled Cap ================= */
// Coeficientes transcritos das publicações (brilho, verdor, umidade), na ordem de "bands".
const TC_SETS={
 s2:{t:'Sentinel-2 MSI, reflectância no topo da atmosfera (L1C): Shi e Xu (2019)',sen:'s2',lvl:'L1',
  bands:['B01','B02','B03','B04','B05','B06','B07','B08','B8A','B09','B10','B11','B12'],opc:['B10'],
  B:[0.2381,0.2569,0.2934,0.3020,0.3099,0.3740,0.4180,0.3580,0.3834,0.0103,0.0020,0.0896,0.0780],
  G:[-0.2266,-0.2818,-0.3020,-0.4283,-0.2959,0.1602,0.3127,0.3138,0.4261,0.1454,-0.0017,-0.1341,-0.2538],
  W:[0.1825,0.1763,0.1615,0.0486,0.0170,0.0223,0.0219,-0.0755,-0.0910,-0.1369,0.0003,-0.7701,-0.5293],
  ref:'Shi, T.; Xu, H. Derivation of tasseled cap transformation coefficients for Sentinel-2 MSI at-sensor reflectance data. IEEE JSTARS, 12(10), 4038–4048, 2019. doi:10.1109/JSTARS.2019.2938388'},
 oliB:{t:'Landsat 8/9 OLI, reflectância TOA: Baig et al. (2014)',sen:'oli',lvl:'L1',bands:['B2','B3','B4','B5','B6','B7'],opc:[],
  B:[0.3029,0.2786,0.4733,0.5599,0.5080,0.1872],G:[-0.2941,-0.2430,-0.5424,0.7276,0.0713,-0.1608],W:[0.1511,0.1973,0.3283,0.3407,-0.7117,-0.4559],
  ref:'Baig, M. H. A.; Zhang, L.; Shuai, T.; Tong, Q. Derivation of a tasselled cap transformation based on Landsat 8 at-satellite reflectance. Remote Sensing Letters, 5(5), 423–431, 2014'},
 oliZs:{t:'Landsat 8/9 OLI, reflectância de superfície (Coleção 2 L2): Zhai et al. (2022)',sen:'oli',lvl:'L2',bands:['B3','B4','B5','B6','B7'],opc:[],
  B:[0.4596,0.5046,0.5458,0.4114,0.2589],G:[-0.3374,-0.4901,0.7909,0.0177,-0.1416],W:[0.2254,0.3681,0.2250,-0.6053,-0.6298],
  ref:'Zhai, Y.; Roy, D. P.; Martins, V. S.; Zhang, H. K.; Yan, L.; Li, Z. Conterminous United States Landsat-8 top of atmosphere and surface reflectance tasseled cap transformation coefficients. Remote Sensing of Environment, 274, 112992, 2022. doi:10.1016/j.rse.2022.112992'},
 oliZt:{t:'Landsat 8/9 OLI, reflectância TOA, sem o azul: Zhai et al. (2022)',sen:'oli',lvl:'L1',bands:['B3','B4','B5','B6','B7'],opc:[],
  B:[0.4321,0.4971,0.5695,0.4192,0.2569],G:[-0.3318,-0.4844,0.7856,-0.0331,-0.1923],W:[0.2633,0.3945,0.1801,-0.6121,-0.6066],
  ref:'Zhai, Y. et al. Remote Sensing of Environment, 274, 112992, 2022. doi:10.1016/j.rse.2022.112992'},
 etm:{t:'Landsat 7 ETM+, reflectância TOA: Huang et al. (2002)',sen:'tm',lvl:'L1',bands:['B1','B2','B3','B4','B5','B7'],opc:[],
  B:[0.3561,0.3972,0.3904,0.6966,0.2286,0.1596],G:[-0.3344,-0.3544,-0.4556,0.6966,-0.0242,-0.2630],W:[0.2626,0.2141,0.0926,0.0656,-0.7629,-0.5388],
  ref:'Huang, C.; Wylie, B.; Yang, L.; Homer, C.; Zylstra, G. Derivation of a tasselled cap transformation based on Landsat 7 at-satellite reflectance. International Journal of Remote Sensing, 23(8), 1741–1748, 2002'}};
// fatores para levar o arquivo à reflectância de 0 a 1 (ganho, deslocamento)
const TC_SCALES={none:['Já está em reflectância (0 a 1)',1,0],s2:['Sentinel-2 desde 2022 (× 0,0001 − 0,1)',0.0001,-0.1],s2old:['Sentinel-2 até 2021 (× 0,0001)',0.0001,0],
 ls:['Landsat Coleção 2 L2 (× 0,0000275 − 0,2)',0.0000275,-0.2],lsToa:['Landsat Coleção 2 L1 TOA (× 0,00002 − 0,1)',0.00002,-0.1]};
// aplica um conjunto: bands = arrays na ordem do conjunto (null nas opcionais ausentes). Devolve [B,G,W] Float32.
function txTCApply(set,bands,N,ka,kb,bad,sun){const out=['B','G','W'].map(()=>new Float32Array(N)),cs=['B','G','W'].map(k=>set[k]),k2=sun?1/Math.sin(sun*Math.PI/180):1;
 for(let j=0;j<set.bands.length;j++){const A=bands[j];if(!A)continue;const c0=cs[0][j],c1=cs[1][j],c2=cs[2][j];
  for(let i=0;i<N;i++){const v=A[i];if(bad(v)){out[0][i]=out[1][i]=out[2][i]=NaN;continue}const r=(v*ka+kb)*k2;out[0][i]+=c0*r;out[1][i]+=c1*r;out[2][i]+=c2*r}}
 return out}

/* ================= mistura espectral linear ================= */
// E: m membros × d bandas. modo: 'livre' (mínimos quadrados), 'soma1' (frações somam 1), 'total' (soma 1 e não negativas: FCLS).
// Pré-calcula, para cada subconjunto de membros, a solução afim x = P·y + q. Para 'total', o ótimo é a solução
// viável (todas ≥ 0) de menor resíduo entre as faces do simplex (Heinz e Chang, 2001).
function txMixPrep(E,m,d,modo){const subs=[],full=(1<<m)-1,list=modo==='total'?[...Array(full).keys()].map(k=>k+1).sort((a,b)=>txPop(b)-txPop(a)):[full];
 for(const s of list){const idx=[];for(let k=0;k<m;k++)if(s>>k&1)idx.push(k);const k=idx.length,A=new Float64Array(k*k);
  for(let a=0;a<k;a++)for(let b=0;b<k;b++){let t=0;for(let j=0;j<d;j++)t+=E[idx[a]*d+j]*E[idx[b]*d+j];A[a*k+b]=t}
  const Ai=txInv(A,k);if(!Ai){if(s===full)return{err:'Os membros de referência são linearmente dependentes (espectros iguais ou proporcionais). Escolha membros mais distintos.'};continue}
  const AiE=new Float64Array(k*d);for(let a=0;a<k;a++)for(let j=0;j<d;j++){let t=0;for(let b=0;b<k;b++)t+=Ai[a*k+b]*E[idx[b]*d+j];AiE[a*d+j]=t}
  let P=AiE,q=new Float64Array(k);
  if(modo!=='livre'){const u=new Float64Array(k);let s1=0;for(let a=0;a<k;a++){let t=0;for(let b=0;b<k;b++)t+=Ai[a*k+b];u[a]=t;s1+=t}
   // x = AiE·y + u·(1 − 1ᵀAiE·y)/s1
   const w=new Float64Array(d);for(let j=0;j<d;j++){let t=0;for(let a=0;a<k;a++)t+=AiE[a*d+j];w[j]=t}
   P=new Float64Array(k*d);for(let a=0;a<k;a++){for(let j=0;j<d;j++)P[a*d+j]=AiE[a*d+j]-u[a]*w[j]/s1;q[a]=u[a]/s1}}
  subs.push({idx,P,q})}
 return{E,m,d,modo,subs}}
function txPop(s){let c=0;while(s){c+=s&1;s>>=1}return c}
// resolve um pixel y (d valores) e escreve as frações em f (m); devolve o RMSE
function txMixPix(pr,y,f){const{E,m,d,subs}=pr;let best=Infinity;const x=txMixPix.x||(txMixPix.x=new Float64Array(64));
 for(const S of subs){const k=S.idx.length;let ok=true;for(let a=0;a<k;a++){let t=S.q[a];for(let j=0;j<d;j++)t+=S.P[a*d+j]*y[j];x[a]=t;if(pr.modo==='total'&&t<-1e-9){ok=false;break}}
  if(!ok)continue;let r2=0;for(let j=0;j<d;j++){let t=y[j];for(let a=0;a<k;a++)t-=x[a]*E[S.idx[a]*d+j];r2+=t*t}
  if(r2<best-1e-15){best=r2;f.fill(0);for(let a=0;a<k;a++)f[S.idx[a]]=pr.modo==='total'?Math.max(0,x[a]):x[a]}
  if(pr.modo!=='total')break;if(k===m)break}// subconjunto completo viável é o ótimo
 return Math.sqrt(best/d)}

/* ================= escolha de bandas ================= */
const TX_CN={s2:{COASTAL:'B01',BLUE:'B02',GREEN:'B03',RED:'B04',REDEDGE1:'B05',REDEDGE2:'B06',REDEDGE3:'B07',NIR:'B08',NIR08:'B8A','NIR (8A)':'B8A',NIR09:'B09',CIRRUS:'B10',SWIR16:'B11',SWIR22:'B12',SWIR1:'B11',SWIR2:'B12'},
 oli:{COASTAL:'B1',BLUE:'B2',GREEN:'B3',RED:'B4',NIR:'B5',NIR08:'B5',SWIR16:'B6',SWIR22:'B7',SWIR1:'B6',SWIR2:'B7',CIRRUS:'B9'},
 tm:{BLUE:'B1',GREEN:'B2',RED:'B3',NIR:'B4',NIR08:'B4',SWIR16:'B5',SWIR22:'B7',SWIR1:'B5',SWIR2:'B7'}};
// nome canônico da banda (B02, B8A; B5 no Landsat) a partir do nome da banda ou, numa camada de uma banda só, do nome do arquivo
function txKey(L,b,sen){const ns=[String(L.ras.names[b]||'')];if(L.ras.names.length===1)ns.push(String(L.name||'')+' '+String(L.file||''));
 for(const s of ns){const u=s.toUpperCase(),cn=TX_CN[sen][u.trim()];if(cn)return cn;
  const m=u.match(/(?:^|[^A-Z0-9])(?:SR_|TOA_)?B(?:AND)?[ _]?0*(\d{1,2}A?)(?=[^A-Z0-9]|$)/);if(m){const k=m[1];return sen==='s2'?'B'+(k.endsWith('A')?k:k.padStart(2,'0')):'B'+k}}
 return null}
function txWL(key,sen){return key&&TX_WL[sen]?TX_WL[sen][key]||null:null}
const txBandList=()=>rasters().filter(L=>!L.ras.emb&&!L.ras.ts&&!(L.ras.meta&&L.ras.meta.kind)).flatMap(L=>L.ras.names.map((n,b)=>({v:L.id+':'+b,L,b,lab:L.ras.names.length>1?L.name+' — '+n:L.name})));
const txDerived=L=>!!(L.pca||L.tcap||L.mistura||(L.ras&&L.ras.meta&&L.ras.meta.kind));
function txDefaultSel(){const act=activeLayer(),ok=act&&act.gtype==='raster'&&!act.ras.emb&&act.ras.bands.length>1&&!txDerived(act);
 if(ok)return act.ras.names.map((n,b)=>act.id+':'+b);
 return txBandList().filter(x=>x.L.ras.bands.length===1&&!txDerived(x.L)&&!/ndvi|ndwi|savi|evi|nbr|declividade|sombread|compos|pca|tasseled|mistura|classif/.test(norm(x.L.name))).map(x=>x.v)}
function txChecks(id,sel){const s=new Set(sel);return `<div id="${id}" style="max-height:190px;overflow:auto;border:1px solid #d0d7de;border-radius:6px;padding:4px 8px">${txBandList().map(x=>`<label style="display:flex;gap:6px;align-items:center;margin:1px 0"><input type="checkbox" value="${x.v}" ${s.has(x.v)?'checked':''}> ${esc(x.lab)}</label>`).join('')}</div>
 <div style="margin:4px 0"><button class="sm" data-tall="1">Marcar todas</button> <button class="sm" data-tall="0">Desmarcar</button></div>`}
function txWireChecks(m,id,up){m.querySelectorAll('[data-tall]').forEach(b=>b.onclick=()=>{m.querySelectorAll(`#${id} input`).forEach(c=>c.checked=b.dataset.tall==='1');up&&up()});m.querySelectorAll(`#${id} input`).forEach(c=>c.onchange=()=>up&&up())}
const txGetChecks=(m,id)=>[...m.querySelectorAll(`#${id} input:checked`)].map(c=>bandOf(c.value)).filter(x=>x.L);
// grade de saída: a da banda de pixel mais fino; devolve os arrays já na grade (sem cópia quando coincide)
function txStack(sel){const fina=sel.reduce((m,x)=>x.L.ras.rx<m.L.ras.rx-1e-9?x:m,sel[0]),G=gridOf(fina.L),N=G.W*G.H;
 const reamo=sel.filter(x=>Math.abs(x.L.ras.rx-G.rx)>1e-6*G.rx).length;
 const arr=sel.map(x=>rasSamplerSmart(x.L,x.b,G,!!x.L.style.zeroNA));const zs=sel.map(x=>!!x.L.style.zeroNA);
 return{G,N,arr,zna:zs.some(Boolean),reamo,crs:fina.L.srcCrs,names:sel.map(x=>x.L.ras.names.length>1?x.L.ras.names[x.b]:x.L.name)}}
const txYield=()=>new Promise(r=>setTimeout(r,0));
function txLimit(N,d){const mem=(navigator.deviceMemory||4)*1e9;return N*d*4<mem*0.25}

/* ================= 1. componentes principais ================= */
async function txPCADialog(){if(!needRaster())return;if(!txBandList().length)return toast('Abra uma imagem com bandas espectrais.',5000);
 const body=`<p style="margin-top:0">A <b>análise por componentes principais</b> gira os eixos do espaço espectral para que o 1º componente (CP1) concentre a maior parte da variância, o CP2 a maior parte do que sobrou, e assim por diante, sem correlação entre eles. Serve para resumir muitas bandas em poucas, realçar diferenças e preparar a classificação.</p>
 <label class="muted">Bandas</label>${txChecks('pcB',txDefaultSel())}
 <div class="row"><label>Matriz</label><select id="pcM" style="flex:1"><option value="corr" selected>Correlação: bandas padronizadas (recomendado quando as bandas têm escalas ou variâncias diferentes)</option><option value="cov">Covariância: valores originais (bandas na mesma unidade)</option></select></div>
 <div class="row"><label>Componentes</label><select id="pcK" style="flex:1"></select></div>
 <div class="row"><label>Nome</label><input id="pcN" type="text" value="Componentes principais" style="flex:1"></div>
 <p class="muted">As estatísticas são calculadas numa amostra regular de até 1 milhão de pixels válidos; a transformação é aplicada a todos os pixels.</p>`;
 const v=await modal('Componentes principais (PCA)',body,[{t:'Cancelar',v:null},{t:'Calcular',primary:true,v:m=>({sel:txGetChecks(m,'pcB'),corr:m.querySelector('#pcM').value==='corr',k:+m.querySelector('#pcK').value,name:m.querySelector('#pcN').value.trim()||'Componentes principais'})}],m=>{
  m.querySelector('.modal').style.maxWidth='640px';const up=()=>{const n=txGetChecks(m,'pcB').length,s=m.querySelector('#pcK'),o=+s.value||Math.min(n,3);s.innerHTML=[...Array(Math.max(n,1)).keys()].map(i=>`<option value="${i+1}" ${i+1===Math.min(o,n)?'selected':''}>${i+1}${i+1===n?' (todos)':''}</option>`).join('')};txWireChecks(m,'pcB',up);up()});
 if(!v)return;if(v.sel.length<2)return toast('Marque ao menos duas bandas.');if(v.sel.length>64)return toast('Use no máximo 64 bandas.');
 const S0=txStack(v.sel),d=v.sel.length,{N}=S0;if(!txLimit(N,v.k))return toast('A imagem é grande demais para esta transformação neste computador. Recorte a área de estudo.',8000);
 const bad=S0.zna?(x=>x!==x||x===0):(x=>x!==x);
 const r=await rasBusy('Calculando os componentes principais…',async prog=>{const st=txPCAStats(S0.arr,N,v.corr,bad,1e6);if(!st)return null;const eg=txEig(st.C,d);prog(0.1);
  const out=[...Array(v.k)].map(()=>new Float32Array(N));
  for(let b=0;b<d;b++){const A=S0.arr[b],mu=st.mean[b],sc=v.corr?(st.sd[b]?1/st.sd[b]:0):1,w=eg.vec.slice(0,v.k).map(e=>e[b]*sc);
   for(let i=0;i<N;i++){const x=A[i];if(bad(x)){for(let c=0;c<v.k;c++)out[c][i]=NaN;continue}const t=x-mu;for(let c=0;c<v.k;c++)out[c][i]+=w[c]*t}
   prog(0.1+0.9*(b+1)/d);await txYield()}
  return{st,eg,out}});
 if(!r)return toast('Pixels válidos insuficientes nas bandas escolhidas.',6000);
 const L=addRasterLayer(v.name,{...S0.G,bands:r.out},r.out.map((_,c)=>'CP'+(c+1)),S0.crs,{});
 if(v.k>=3){L.style.mode='rgb';L.style.rgb=[0,1,2]}
 const tot=r.eg.val.reduce((a,b)=>a+b,0)||1,pct=r.eg.val.map(x=>x/tot*100);let acc=0;const cum=pct.map(p=>acc+=p);
 // cargas: correlação entre a banda e o componente
 const load=r.eg.vec.map((e,c)=>e.map((w,b)=>v.corr?w*Math.sqrt(r.eg.val[c]):(r.st.sd[b]?w*Math.sqrt(r.eg.val[c])/r.st.sd[b]:0)));
 L.pca={corr:v.corr,bands:S0.names,mean:r.st.mean,sd:r.st.sd,val:r.eg.val,vec:r.eg.vec,n:r.st.n};
 hist('pca',{bands:S0.names,matriz:v.corr?'correlação':'covariância',k:v.k,pct:pct.map(p=>+p.toFixed(3)),out:L.name,amostra:r.st.n});S.styleVer++;renderLayers();renderStyle();redraw();invalidateLayout();
 const kk=Math.min(d,8),cols=[...Array(d)].map((_,c)=>({name:'CP'+(c+1),wl:null}));
 await modal('Componentes principais: resultado',`<p style="margin-top:0">Camada criada: <b>${esc(L.name)}</b> com ${v.k} componente(s). Amostra: ${fmt(r.st.n)} pixels. Matriz de ${v.corr?'correlação':'covariância'}.</p>
  ${srChart(cols,[{name:'variância explicada (%)',color:'#0969da',vals:pct,bar:true}],{ylab:'% da variância',h:210,regions:false,bandMarks:false,aria:'Variância explicada por componente'})}
  <table class="clt" style="width:100%;margin-top:6px"><thead><tr><th>Componente</th><th>Autovalor</th><th>% da variância</th><th>% acumulada</th></tr></thead><tbody>${r.eg.val.map((x,c)=>`<tr${c<v.k?'':' style="color:#8c959f"'}><td>CP${c+1}</td><td style="text-align:right">${txNum(x,4)}</td><td style="text-align:right">${txNum(pct[c],2)}</td><td style="text-align:right">${txNum(cum[c],2)}</td></tr>`).join('')}</tbody></table>
  <p style="margin:10px 0 4px"><b>Cargas</b> (correlação entre cada banda e cada componente; quanto mais perto de ±1, mais a banda pesa no componente):</p>
  <div style="overflow:auto"><table class="clt" style="width:100%"><thead><tr><th>Banda</th>${[...Array(kk)].map((_,c)=>`<th>CP${c+1}</th>`).join('')}</tr></thead><tbody>${S0.names.map((nm,b)=>`<tr><td>${esc(nm)}</td>${[...Array(kk)].map((_,c)=>{const x=load[c][b];return `<td style="text-align:right;background:${x>0?'rgba(9,105,218,':'rgba(207,34,46,'}${(Math.abs(x)*0.35).toFixed(2)})">${txNum(x,2)}</td>`}).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="muted">Leitura comum em cenas agrícolas: o CP1 é o brilho geral (todas as cargas com o mesmo sinal); o CP2 costuma opor o infravermelho próximo ao visível (vegetação); os últimos componentes guardam ruído. O sinal de cada componente é arbitrário: aqui a maior carga fica positiva.${S0.reamo?` ${S0.reamo} banda(s) foram levadas à grade da banda de pixel mais fino.`:''}</p>`,[{t:'Fechar',primary:true,v:true}],m=>{m.querySelector('.modal').style.minWidth='min(660px,94vw)'});
 return L}

/* ================= 2. Tasseled Cap ================= */
function txGuessSet(sel){const sen=srSensor(sel[0].L),lv=srLevelOfLayer(sel[0].L);if(sen==='s2')return's2';if(sen==='tm')return'etm';return lv&&lv.k==='L2'?'oliZs':'oliB'}
function txGuessScale(sel,setk){const mx=Math.max(...sel.map(x=>rasStats(x.L,x.b).max));if(mx<=1.6)return'none';const set=TC_SETS[setk];
 if(set.sen==='s2')return sel.some(x=>x.L.stac)?'s2old':'s2';const lv=srLevelOfLayer(sel[0].L);return lv&&lv.k==='L2'?'ls':'lsToa'}
async function txTCDialog(){if(!needRaster())return;const all=txBandList();if(!all.length)return toast('Abra uma imagem com bandas espectrais.',5000);
 const sel0=txDefaultSel().map(bandOf).filter(x=>x.L);let setk=sel0.length?txGuessSet(sel0):'s2';
 const body=`<p style="margin-top:0">O <b>Tasseled Cap</b> (Kauth e Thomas, 1976) é uma rotação fixa do espaço espectral, com coeficientes publicados para cada sensor, que produz três eixos de interpretação física: <b>brilho</b> (solo e alvos claros), <b>verdor</b> (vegetação verde) e <b>umidade</b> (água no solo e no dossel). Ao contrário da PCA, os eixos não dependem da cena: resultados de datas e lugares diferentes podem ser comparados.</p>
 <div class="row"><label>Sensor</label><select id="tcS" style="flex:1">${Object.entries(TC_SETS).map(([k,s])=>`<option value="${k}" ${k===setk?'selected':''}>${esc(s.t)}</option>`).join('')}</select></div>
 <div id="tcLv"></div><div id="tcMap"></div>
 <div class="row"><label>Valores do arquivo</label><select id="tcF" style="flex:1">${Object.entries(TC_SCALES).map(([k,s])=>`<option value="${k}">${esc(s[0])}</option>`).join('')}</select></div>
 <div class="row" id="tcSunR" style="display:none"><label>Elevação solar (°)</label><input id="tcSun" type="number" min="1" max="90" step="0.01" style="width:110px"> <span class="muted" style="font-size:12px">SUN_ELEVATION do arquivo MTL; deixe em branco para não corrigir</span></div>
 <div class="row"><label>Nome</label><input id="tcN" type="text" value="Tasseled Cap" style="flex:1"></div>
 <p class="muted" id="tcRef" style="font-size:12px"></p>`;
 const v=await modal('Tasseled Cap: brilho, verdor e umidade',body,[{t:'Cancelar',v:null},{t:'Calcular',primary:true,v:m=>{const s=TC_SETS[m.querySelector('#tcS').value];return{setk:m.querySelector('#tcS').value,map:s.bands.map((_,j)=>{const e=m.querySelector('#tcB'+j);return e&&e.value?bandOf(e.value):null}),f:m.querySelector('#tcF').value,sun:+m.querySelector('#tcSun').value||0,name:m.querySelector('#tcN').value.trim()||'Tasseled Cap'}}}],m=>{
  m.querySelector('.modal').style.maxWidth='680px';
  const fill=()=>{const k=m.querySelector('#tcS').value,s=TC_SETS[k],opts=txBandList();
   const pick=key=>{const c=opts.filter(x=>srSensor(x.L)===s.sen&&txKey(x.L,x.b,s.sen)===key);const pref=c.find(x=>sel0.some(y=>y.L===x.L&&y.b===x.b));return(pref||c[0]||{}).v||''};
   m.querySelector('#tcMap').innerHTML=`<table class="clt" style="width:100%;margin:6px 0"><thead><tr><th>Banda do sensor</th><th>Banda da imagem</th><th>Brilho</th><th>Verdor</th><th>Umidade</th></tr></thead><tbody>${s.bands.map((bk,j)=>{const p=pick(bk);return `<tr><td>${bk}${s.opc.includes(bk)?' <span class="muted">(opcional)</span>':''}</td><td><select id="tcB${j}" style="width:100%"><option value="">— não usar —</option>${opts.map(x=>`<option value="${x.v}" ${x.v===p?'selected':''}>${esc(x.lab)}</option>`).join('')}</select></td><td style="text-align:right">${s.B[j]}</td><td style="text-align:right">${s.G[j]}</td><td style="text-align:right">${s.W[j]}</td></tr>`}).join('')}</tbody></table>`;
   m.querySelector('#tcRef').textContent='Coeficientes: '+s.ref+'.';
   const got=s.bands.map((_,j)=>m.querySelector('#tcB'+j).value).filter(Boolean).map(bandOf);
   const lv=got.length?srLevelOfLayer(got[0].L):null,lvh=lv?srBadge(lv,true):'';
   m.querySelector('#tcLv').innerHTML=lvh+(lv&&lv.k!=='?'&&((s.lvl==='L1')!==(lv.k==='L1'))?`<div class="srLvl" style="background:#fff8c5;color:#9a6700;border:1px solid #9a670044;border-radius:6px;padding:4px 8px;margin:4px 0;font-size:12px"><b>!</b> Estes coeficientes foram derivados para ${s.lvl==='L1'?'reflectância no topo da atmosfera (nível 1)':'reflectância de superfície (nível 2)'}. Com outro nível o resultado é uma aproximação: os eixos ficam um pouco girados e os valores não são comparáveis com os da literatura.</div>`:'');
   if(got.length)m.querySelector('#tcF').value=txGuessScale(got,k);m.querySelector('#tcSunR').style.display=m.querySelector('#tcF').value==='lsToa'?'':'none';
   s.bands.forEach((_,j)=>{m.querySelector('#tcB'+j).onchange=()=>{}})};
  m.querySelector('#tcS').onchange=fill;m.querySelector('#tcF').onchange=()=>{m.querySelector('#tcSunR').style.display=m.querySelector('#tcF').value==='lsToa'?'':'none'};fill()});
 if(!v)return;const set=TC_SETS[v.setk],falta=set.bands.filter((bk,j)=>!v.map[j]&&!set.opc.includes(bk));
 if(falta.length)return modal('Faltam bandas',`<p>Os coeficientes de ${esc(set.t)} usam ${set.bands.length} bandas e não são válidos sem todas elas. Faltam: <b>${falta.join(', ')}</b>.</p><p class="muted">${set.sen==='s2'?'No Sentinel-2, as bandas B01 e B09 (60 m) também entram na soma. Baixe-as junto com as demais; o CartoLab as reamostra para a grade da banda de 10 m. A B10 (cirros) só existe no nível 1C e pode faltar.':'Confira se a imagem tem todas as bandas refletivas listadas.'}</p>`,[{t:'Fechar',primary:true,v:true}]);
 const usados=v.map.filter(Boolean),S0=txStack(usados),N=S0.N;if(!txLimit(N,3))return toast('A imagem é grande demais para esta transformação neste computador. Recorte a área de estudo.',8000);
 let p=0;const arrs=v.map.map(x=>x?S0.arr[p++]:null),[,ka,kb]=TC_SCALES[v.f],bad=S0.zna?(x=>x!==x||x===0):(x=>x!==x);
 const out=await rasBusy('Calculando o Tasseled Cap…',async()=>{await txYield();return txTCApply(set,arrs,N,ka,kb,bad,v.f==='lsToa'?v.sun:0)});
 const L=addRasterLayer(v.name,{...S0.G,bands:out},['Brilho','Verdor','Umidade'],S0.crs,{});L.style.mode='rgb';L.style.rgb=[0,1,2];
 const ausentes=set.bands.filter((bk,j)=>!v.map[j]);
 L.tcap={set:v.setk,ref:set.ref,escala:v.f,sun:v.sun||null,ausentes};hist('tasseled_cap',{coef:set.t,bandas:set.bands.map((bk,j)=>v.map[j]?bk+'='+S0.names[usados.indexOf(v.map[j])]:bk+'=ausente'),escala:TC_SCALES[v.f][0],sun:v.sun||null,out:L.name});
 S.styleVer++;renderLayers();renderStyle();redraw();invalidateLayout();
 const st=[0,1,2].map(b=>rasStats(L,b));
 toast(`Tasseled Cap criado: brilho médio ${txNum(st[0].mean,3)}, verdor ${txNum(st[1].mean,3)}, umidade ${txNum(st[2].mean,3)}. Composição R = brilho, G = verdor, B = umidade.${ausentes.length?' Banda opcional ausente: '+ausentes.join(', ')+'.':''}`,9000);
 return L}

/* ================= 3. mistura espectral linear ================= */
async function txMixDialog(){if(!needRaster())return;if(!txBandList().length)return toast('Abra uma imagem com bandas espectrais.',5000);
 const vets=S.layers.filter(l=>l.gtype!=='raster'&&l.feats&&l.feats.some(f=>/Polygon/.test(f.g&&f.g.type)));
 const body=`<p style="margin-top:0">O <b>modelo linear de mistura espectral</b> supõe que o pixel é uma soma ponderada dos espectros de poucos componentes puros (membros de referência), como vegetação, solo e sombra ou água (Shimabukuro e Smith, 1991). O resultado é uma imagem-fração para cada membro e o erro (RMSE) do ajuste em cada pixel.</p>
 <label class="muted">Bandas</label>${txChecks('mxB',txDefaultSel())}
 <div class="row"><label>Restrições</label><select id="mxR" style="flex:1"><option value="total" selected>Frações somam 1 e não negativas (FCLS, recomendado)</option><option value="soma1">Frações somam 1</option><option value="livre">Sem restrição (mínimos quadrados)</option></select></div>
 <div class="row"><label>Membros de referência</label><select id="mxO" style="flex:1"><option value="map">Clicar pixels no mapa (média de 3 × 3)</option>${vets.length?'<option value="vet">Média dos pixels dentro de polígonos de uma camada</option>':''}</select></div>
 <div id="mxMap"><div class="row"><label>Nomes</label><input id="mxNm" type="text" value="Vegetação, Solo, Sombra" style="flex:1"></div><p class="muted" style="margin:0">Separe por vírgulas; de 2 a 8 membros. Para cada um, você clicará um pixel puro no mapa.</p></div>
 <div id="mxVet" style="display:none">${vets.length?`<div class="row"><label>Camada</label><select id="mxL" style="flex:1">${vets.map(l=>`<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select></div><div class="row"><label>Campo da classe</label><select id="mxC" style="flex:1"></select></div>`:''}</div>
 <div class="row"><label>Nome</label><input id="mxN" type="text" value="Frações de mistura" style="flex:1"></div>`;
 const v=await modal('Mistura espectral linear',body,[{t:'Cancelar',v:null},{t:'Continuar',primary:true,v:m=>({sel:txGetChecks(m,'mxB'),modo:m.querySelector('#mxR').value,o:m.querySelector('#mxO').value,nomes:m.querySelector('#mxNm').value.split(',').map(s=>s.trim()).filter(Boolean),lid:(m.querySelector('#mxL')||{}).value,campo:(m.querySelector('#mxC')||{}).value,name:m.querySelector('#mxN').value.trim()||'Frações de mistura'})}],m=>{
  m.querySelector('.modal').style.maxWidth='640px';txWireChecks(m,'mxB');
  const tg=()=>{const o=m.querySelector('#mxO').value;m.querySelector('#mxMap').style.display=o==='map'?'':'none';m.querySelector('#mxVet').style.display=o==='vet'?'':'none'};m.querySelector('#mxO').onchange=tg;tg();
  const fl=m.querySelector('#mxL');if(fl){const fc=()=>{const l=layerById(fl.value);m.querySelector('#mxC').innerHTML=['(cada polígono é um membro)',...l.fields.map(f=>f&&f.name!=null?f.name:String(f))].map((f,i)=>`<option value="${i?esc(f):''}">${esc(f)}</option>`).join('')};fl.onchange=fc;fc()}});
 if(!v)return;const d=v.sel.length;if(d<2)return toast('Marque ao menos duas bandas.');
 const S0=txStack(v.sel),N=S0.N,G=S0.G,bad=S0.zna?(x=>x!==x||x===0):(x=>x!==x);
 // membros de referência
 let mem=[];
 if(v.o==='map'){if(v.nomes.length<2||v.nomes.length>8)return toast('Informe de 2 a 8 nomes de membros.');
  for(const nm of v.nomes){const p=await pickPoint(`Mistura espectral: clique um pixel puro de “${nm}” (Esc cancela).`);if(!p)return;
   const c=Math.floor((p[0]-G.x0)/G.rx),r=Math.floor((G.y0-p[1])/G.ry),y=new Float64Array(d);let n=0;
   for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr=r+dr,cc=c+dc;if(rr<0||cc<0||rr>=G.H||cc>=G.W)continue;const i=rr*G.W+cc;let ok=true;for(let k=0;k<d;k++)if(bad(S0.arr[k][i]))ok=false;if(!ok)continue;n++;for(let k=0;k<d;k++)y[k]+=S0.arr[k][i]}
   if(!n){toast('Ponto fora da imagem ou sem dado. Clique de novo.',4000);return}mem.push({nome:nm,y:[...y].map(t=>t/n),n})}}
 else{const P=layerById(v.lid);if(!P)return;const grp=new Map();
  P.feats.forEach((f,fi)=>{if(!/Polygon/.test(f.g&&f.g.type))return;const k=v.campo?String(f.p&&f.p[v.campo]!=null?f.p[v.campo]:'(vazio)'):'Polígono '+(fi+1);if(!grp.has(k))grp.set(k,{nome:k,s:new Float64Array(d),n:0});const g=grp.get(k);
   zonalScan(G,f,i=>{for(let k2=0;k2<d;k2++)if(bad(S0.arr[k2][i]))return;g.n++;for(let k2=0;k2<d;k2++)g.s[k2]+=S0.arr[k2][i]})});
  mem=[...grp.values()].filter(g=>g.n).map(g=>({nome:g.nome,y:[...g.s].map(t=>t/g.n),n:g.n}));
  if(mem.length<2||mem.length>8)return toast(`Encontrados ${mem.length} membro(s) com pixels válidos; são precisos de 2 a 8.`,6000)}
 const m=mem.length;if(v.modo==='livre'&&m>d)return toast(`Sem restrição, o número de membros (${m}) não pode passar o de bandas (${d}).`,6000);if(m>d+1)return toast(`Com ${d} bandas cabem no máximo ${d+1} membros.`,6000);
 const E=new Float64Array(m*d);mem.forEach((e,a)=>e.y.forEach((t,k)=>E[a*d+k]=t));const pr=txMixPrep(E,m,d,v.modo);if(pr.err)return toast(pr.err,8000);
 // conferência dos espectros antes de calcular
 const sen=srSensor(v.sel[0].L),cols=v.sel.map((x,k)=>({name:S0.names[k],wl:txWL(txKey(x.L,x.b,sen),sen)}));if(!cols.every(c=>c.wl))cols.forEach(c=>c.wl=null);
 const ordem=cols.every(c=>c.wl)?[...cols.keys()].sort((a,b)=>cols[a].wl-cols[b].wl):[...cols.keys()];
 const ok=await modal('Membros de referência',`${srChart(ordem.map(k=>cols[k]),mem.map((e,a)=>({name:e.nome,color:TX_COR[a%TX_COR.length],vals:ordem.map(k=>e.y[k])})),{ylab:txYlab(mem.flatMap(e=>e.y)),h:260,aria:'Espectros dos membros de referência'})}
  <div style="display:flex;flex-wrap:wrap;gap:10px;margin:6px 0">${mem.map((e,a)=>`<span><span style="display:inline-block;width:16px;border-top:3px solid ${TX_COR[a%TX_COR.length]}"></span> ${esc(e.nome)} <span class="muted">(${fmt(e.n)} px)</span></span>`).join('')}</div>
  <p class="muted">Os membros devem ter espectros bem distintos. Espectros parecidos tornam as frações instáveis.</p>`,[{t:'Cancelar',v:false},{t:'Calcular as frações',primary:true,v:true}],mm=>{mm.querySelector('.modal').style.minWidth='min(660px,94vw)'});if(!ok)return;
 if(!txLimit(N,m+1))return toast('A imagem é grande demais para esta transformação neste computador. Recorte a área de estudo.',8000);
 const res=await rasBusy('Calculando as frações…',async prog=>{const out=[...Array(m+1)].map(()=>new Float32Array(N)),y=new Float64Array(d),f=new Float64Array(m);let neg=0,nv=0,acc=0;const T=Math.max(50000,Math.floor(N/100));
  for(let i0=0;i0<N;i0+=T){const i1=Math.min(N,i0+T);for(let i=i0;i<i1;i++){let ok=true;for(let k=0;k<d;k++){const t=S0.arr[k][i];if(bad(t)){ok=false;break}y[k]=t}
    if(!ok){for(let a=0;a<=m;a++)out[a][i]=NaN;continue}const e=txMixPix(pr,y,f);nv++;acc+=e;let ng=false;for(let a=0;a<m;a++){out[a][i]=f[a];if(f[a]<0||f[a]>1)ng=true}out[m][i]=e;if(ng)neg++}
   prog(i1/N);await txYield()}
  return{out,neg,nv,rm:acc/(nv||1)}});
 const L=addRasterLayer(v.name,{...G,bands:res.out},[...mem.map(e=>'Fração '+e.nome),'RMSE'],S0.crs,{});if(m>=3){L.style.mode='rgb';L.style.rgb=[0,1,2]}
 L.mistura={modo:v.modo,membros:mem.map(e=>({nome:e.nome,espectro:e.y,n:e.n})),bandas:S0.names};
 hist('mistura',{modo:v.modo,bandas:S0.names,membros:mem.map(e=>({nome:e.nome,espectro:e.y.map(t=>+t.toPrecision(6)),n:e.n})),rmse_medio:res.rm,fora_0_1:res.neg,out:L.name});S.styleVer++;renderLayers();renderStyle();redraw();invalidateLayout();
 const md=mem.map((_,a)=>rasStats(L,a).mean);
 await modal('Mistura espectral: resultado',`<p style="margin-top:0">Camada criada: <b>${esc(L.name)}</b>, com ${m} imagens-fração e o RMSE.</p>
  <table class="clt" style="width:100%"><thead><tr><th>Membro</th><th>Fração média na cena</th></tr></thead><tbody>${mem.map((e,a)=>`<tr><td>${esc(e.nome)}</td><td style="text-align:right">${txNum(md[a]*100,1)} %</td></tr>`).join('')}</tbody></table>
  <p>RMSE médio do ajuste: <b>${txNum(res.rm,4)}</b> (na unidade dos valores do arquivo).${v.modo!=='total'?` Pixels com alguma fração fora de 0 a 1: <b>${txNum(res.neg/(res.nv||1)*100,1)} %</b>: indicam um membro que falta ou um membro que não é puro.`:''}</p>
  <p class="muted">Onde o RMSE é alto, o pixel não é bem explicado pelos membros escolhidos: procure ali o componente que falta (por exemplo, água, área urbana ou palha). Referências: Shimabukuro, Y. E.; Smith, J. A. The least-squares mixing models to generate fraction images derived from remote sensing multispectral data. IEEE TGRS, 29(1), 16–20, 1991. Heinz, D. C.; Chang, C.-I. Fully constrained least squares linear spectral mixture analysis. IEEE TGRS, 39(3), 529–545, 2001.</p>`,[{t:'Fechar',primary:true,v:true}],mm=>{mm.querySelector('.modal').style.minWidth='min(600px,94vw)'});
 return L}

srMenu('spec','pca','Componentes principais (PCA)…','Principal components (GRASS i.pca; SAGA)',txPCADialog);
srMenu('pca','tcap','Tasseled Cap: brilho, verdor e umidade…','Calculadora raster com os coeficientes; complemento Semi-Automatic Classification',txTCDialog);
srMenu('tcap','mist','Mistura espectral linear (frações)…','i.spec.unmix (GRASS); complemento EnMAP-Box',txMixDialog);
Object.assign(SRF,{pca:txPCADialog,tcap:txTCDialog,mistura:txMixDialog});
