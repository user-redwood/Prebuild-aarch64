'use strict';
const MOD='/data/adb/modules/prebuild_control';
const CONF='/data/adb/prebuild_control.conf';
const UICONF='/data/adb/prebuild_control.ui';
const PAL=[
  {n:'Verde',a:'#00e08f',d:'#0b3d2c'},
  {n:'Ciano',a:'#22d3ee',d:'#06333d'},
  {n:'Azul',a:'#4f8cff',d:'#11244a'},
  {n:'Roxo',a:'#a78bfa',d:'#221a44'},
  {n:'Rosa',a:'#ff5db1',d:'#3f142c'},
  {n:'Laranja',a:'#ff9f45',d:'#3f2710'},
  {n:'Vermelho',a:'#ff5d5d',d:'#3d0b0b'},
  {n:'Amarelo',a:'#ffd23f',d:'#3c3209'}
];
let uiAccent=0,uiAmoled=false;
const LS=(k,v)=>{try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch(e){return null}};
function applyTheme(a,d,amoled){const r=document.documentElement.style;
  r.setProperty('--accent',a);r.setProperty('--accent-dim',d);
  if(amoled){r.setProperty('--bg','#000000');r.setProperty('--card-bg','#070808');r.setProperty('--line','#171d1a');}
  else{r.setProperty('--bg','#0a0c0b');r.setProperty('--card-bg','#121614');r.setProperty('--line','#1f2623');}}
// aplica o tema salvo o quanto antes (evita piscar o verde)
(function(){try{const a=LS('ui_accent');if(a)applyTheme(a,LS('ui_dim')||'#0b3d2c',LS('ui_amoled')==='1');}catch(e){}})();
const TIERS={LITTLE:{name:'Cluster Pequeno',tag:'4× A55'},BIG:{name:'Cluster Grande',tag:'3× A78'},PRIME:{name:'Cluster Prime',tag:'1× A78'}};
const GB=1073741824;

let clusters=[],gpu=null,conf={},touchVal='1',thermalMode='enabled';
let zram=null,batt=null,feats=[],monTimer=null,curProfile='balanced';
let dirty=false,hasApplied=false,home={},curTab='home';

function exec(cmd){return new Promise(res=>{
  if(typeof ksu==='undefined'||!ksu.exec){res({errno:1,stdout:'',stderr:'no ksu'});return;}
  const cb='cb_'+Math.random().toString(36).slice(2);
  window[cb]=(e,o,s)=>{delete window[cb];res({errno:e,stdout:o,stderr:s});};
  try{ksu.exec(cmd,'{}',cb);}catch(e){res({errno:1,stdout:'',stderr:String(e)});}
});}
const $=s=>document.querySelector(s);
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),1800);}
const mhzCpu=k=>Math.round(k/1000)+' MHz';
const mhzGpu=h=>Math.round(h/1000000)+' MHz';
const idxOf=(a,v)=>{let i=a.indexOf(v);return i<0?a.length-1:i;};

/* ---------- dropdown custom ---------- */
function buildSelect(id,opts,cur){
  opts=(opts||[]).filter(Boolean);if(cur&&opts.indexOf(cur)<0)opts=[cur].concat(opts);
  if(!opts.length)opts=[cur||'—'];if(!cur)cur=opts[0];
  const o=opts.map(v=>`<div class="csel-opt ${v===cur?'sel':''}" data-v="${v}">${v}<span class="tick">✓</span></div>`).join('');
  return `<div class="csel" id="${id}" data-value="${cur}"><button class="csel-btn" type="button">${cur}<span class="arw">▾</span></button><div class="csel-menu hidden">${o}</div></div>`;
}
function getSel(id){const e=$('#'+id);return e?e.dataset.value:'';}
function setSel(id,v){const e=$('#'+id);if(!e)return;e.dataset.value=v;
  const b=e.querySelector('.csel-btn');if(b)b.childNodes[0].nodeValue=v;
  e.querySelectorAll('.csel-opt').forEach(o=>o.classList.toggle('sel',o.dataset.v===v));}
function closeSelects(except){document.querySelectorAll('.csel.open').forEach(c=>{if(c!==except){c.classList.add&&c.classList.remove('open');c.querySelector('.csel-menu').classList.add('hidden');}});}

/* ---------- barra contextual ---------- */
function updateBar(){
  const panel=!$('#tab-panel').classList.contains('hidden');
  $('#bar').classList.toggle('hidden',!(panel&&(dirty||hasApplied)));
  $('#btnApply').classList.toggle('hidden',!dirty);
  $('#btnReset').classList.toggle('hidden',!hasApplied);
}
function markDirty(){dirty=true;updateBar();}

/* ---------- carregar ---------- */
async function load(){
  const r=await exec(`sh ${MOD}/info.sh`);
  if(r.errno&&!r.stdout){$('#lockMsg').textContent='Abra este painel pelo app do KernelSU-Next.';showLock();return;}
  clusters=[];gpu=null;conf={};home={};let gate='bad',kver='—';
  r.stdout.split('\n').forEach(l=>{const f=l.split('|');if(!f[0])return;
    if(f[0]==='KVER')kver=f[1];
    else if(f[0]==='GATE')gate=f[1];
    else if(f[0]==='HOME')home[f[1]]=f.slice(2).join('|');
    else if(f[0]==='CLUSTER')clusters.push({tier:f[1],path:f[2],gov:f[3],cmax:+f[4],cmin:+f[5],cur:+f[6],
      freqs:f[7].trim().split(/\s+/).map(Number).filter(Boolean).sort((a,b)=>a-b),
      govs:f[8].trim().split(/\s+/).filter(Boolean)});
    else if(f[0]==='GPU')gpu={gov:f[1],max:+f[2],min:+f[3],cur:+f[4],
      freqs:f[5].trim().split(/\s+/).map(Number).filter(Boolean).sort((a,b)=>a-b),
      govs:f[6].trim().split(/\s+/).filter(Boolean)};
    else if(f[0]==='TOUCH')touchVal=f[1];
    else if(f[0]==='THERMAL')thermalMode=f[1];
    else if(f[0]==='CONF')conf[f[1]]=f[2];
  });
  $('#kver').textContent=kver;
  if(gate!=='ok'){showLock();return;}
  $('#badgeOk').classList.remove('hidden');$('#tabs').classList.remove('hidden');
  hasApplied=Object.keys(conf).length>0;dirty=false;
  renderHome();renderPanel();loadZram();loadUi();switchTab(curTab);
}
function renderHome(){
  $('#homeChip').textContent=home.device||home.kernel||'—';
  const rows=[
    ['Dispositivo',home.device],
    ['Versão do Linux',home.linux],
    ['Kernel',home.kernel],
    ['Arquitetura',home.arch],
    ['Root/Variante',home.variant],
    ['Assinatura',home.sig?('Prebuild · v'+home.sig):null],
    ['SUSFS',home.susfs],
    ['Ativo há',fmtUptime(home.uptime)]
  ].filter(r=>r[1]);
  $('#homeStatus').innerHTML=rows.map(r=>`<div class="krow"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
}
function fmtUptime(s){s=+s;if(!s)return '';const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);
  return (d?d+'d ':'')+(h?h+'h ':'')+m+'min';}
/* ---------- aparência ---------- */
function renderSwatches(){const h=$('#swatches');if(!h)return;
  h.innerHTML=PAL.map((p,i)=>`<div class="swatch${i===uiAccent?' sel':''}" data-sw="${i}" style="background:${p.a}" title="${p.n}"></div>`).join('');}
function selectAccent(i){uiAccent=i;applyTheme(PAL[i].a,PAL[i].d,uiAmoled);renderSwatches();saveUi();}
function toggleAmoled(v){uiAmoled=v;applyTheme(PAL[uiAccent].a,PAL[uiAccent].d,uiAmoled);saveUi();}
async function saveUi(){
  LS('ui_accent',PAL[uiAccent].a);LS('ui_dim',PAL[uiAccent].d);LS('ui_amoled',uiAmoled?'1':'0');
  await exec(`printf 'accent=%s\\ndim=%s\\namoled=%s\\n' '${PAL[uiAccent].a}' '${PAL[uiAccent].d}' '${uiAmoled?1:0}' > ${UICONF}`);}
async function loadUi(){
  const r=await exec(`cat ${UICONF} 2>/dev/null`),o={};
  (r.stdout||'').split('\n').forEach(l=>{const i=l.indexOf('=');if(i>0)o[l.slice(0,i)]=l.slice(i+1).trim();});
  if(o.accent){const idx=PAL.findIndex(p=>p.a===o.accent);uiAccent=idx<0?0:idx;}
  uiAmoled=o.amoled==='1';
  applyTheme(PAL[uiAccent].a,PAL[uiAccent].d,uiAmoled);
  LS('ui_accent',PAL[uiAccent].a);LS('ui_dim',PAL[uiAccent].d);LS('ui_amoled',uiAmoled?'1':'0');
  renderSwatches();const am=$('#amoled');if(am){am.checked=uiAmoled;am.onchange=()=>toggleAmoled(am.checked);}}
async function saveLog(kind){
  const dir='/sdcard/Prebuild',ts=Date.now();
  const f=kind==='dmesg'?`${dir}/dmesg-${ts}.txt`:`${dir}/last_kmsg-${ts}.txt`;
  const cmd=kind==='dmesg'
    ?`mkdir -p ${dir}; dmesg > ${f} 2>/dev/null; echo ${f}`
    :`mkdir -p ${dir}; (cat /sys/fs/pstore/console-ramoops-0 2>/dev/null || cat /proc/last_kmsg 2>/dev/null) > ${f}; echo ${f}`;
  const r=await exec(cmd),out=(r.stdout||'').trim();
  toast(out?('Salvo: '+out):'Falha ao salvar');
}
function showLock(){$('#badgeBad').classList.remove('hidden');$('#lock').classList.remove('hidden');
  document.querySelectorAll('.tabview').forEach(s=>s.classList.add('hidden'));$('#bar').classList.add('hidden');}

/* ---------- PAINEL ---------- */
function freqRow(id,label,freqs,v){return `<div class="row"><div class="lbl"><span>${label}</span><span id="${id}L">${mhzCpu(freqs[v])}</span></div><input type="range" id="${id}" min="0" max="${freqs.length-1}" value="${v}"></div>`;}
function renderPanel(){
  const host=$('#clusters');host.innerHTML='';
  clusters.forEach((c,ci)=>{const m=TIERS[c.tier]||{name:c.tier,tag:''};
    const maxI=idxOf(c.freqs,c.cmax),minI=idxOf(c.freqs,c.cmin);
    const d=document.createElement('div');d.className='card';
    d.innerHTML=`<h2>${m.name} <span class="tag">${m.tag}</span></h2><div class="cur">atual: ${mhzCpu(c.cur)}</div>
      <div class="row"><div class="lbl"><span>Governor</span></div>${buildSelect('gov'+ci,c.govs,c.gov)}</div>
      ${freqRow('max'+ci,'Freq. máxima',c.freqs,maxI)}${freqRow('min'+ci,'Freq. mínima',c.freqs,minI)}
      <button class="btn-max" data-cmax="${ci}">Forçar clock máximo</button>`;
    host.appendChild(d);
    const mx=$('#max'+ci),mn=$('#min'+ci);
    mx.oninput=()=>{$('#max'+ci+'L').textContent=mhzCpu(c.freqs[+mx.value]);if(+mn.value>+mx.value){mn.value=mx.value;$('#min'+ci+'L').textContent=mhzCpu(c.freqs[+mn.value]);}markDirty();};
    mn.oninput=()=>{if(+mn.value>+mx.value)mn.value=mx.value;$('#min'+ci+'L').textContent=mhzCpu(c.freqs[+mn.value]);markDirty();};
    d.querySelector('[data-cmax]').onclick=()=>{mx.value=c.freqs.length-1;mn.value=c.freqs.length-1;mx.oninput();mn.oninput();toast(m.name+': clock no máximo');};
  });
  if(gpu&&gpu.freqs.length){$('#gpuCard').classList.remove('hidden');
    $('#gpuCur').textContent='atual: '+mhzGpu(gpu.cur);
    $('#gpuGovWrap').innerHTML=buildSelect('gpuGov',gpu.govs,gpu.gov);
    const gmx=$('#gpuMax'),gmn=$('#gpuMin');gmx.max=gpu.freqs.length-1;gmn.max=gpu.freqs.length-1;
    gmx.value=idxOf(gpu.freqs,gpu.max);gmn.value=idxOf(gpu.freqs,gpu.min);
    const u=()=>{$('#gpuMaxL').textContent=mhzGpu(gpu.freqs[+gmx.value]);$('#gpuMinL').textContent=mhzGpu(gpu.freqs[+gmn.value]);};
    gmx.oninput=()=>{if(+gmn.value>+gmx.value)gmn.value=gmx.value;u();markDirty();};
    gmn.oninput=()=>{if(+gmn.value>+gmx.value)gmn.value=gmx.value;u();markDirty();};u();
    $('[data-gpumax]').onclick=()=>{gmx.value=gpu.freqs.length-1;gmn.value=gpu.freqs.length-1;u();markDirty();toast('GPU: clock no máximo');};
  }
  if(conf.APPLY_ZRAM!==undefined)$('#tZram').checked=conf.APPLY_ZRAM!=='0';
  if(conf.APPLY_VM!==undefined)$('#tVm').checked=conf.APPLY_VM!=='0';
  if(conf.APPLY_SCHEDUTIL!==undefined)$('#tSched').checked=conf.APPLY_SCHEDUTIL!=='0';
  $('#xTouch').checked=conf.TOUCH_480!==undefined?conf.TOUCH_480!=='0':!String(touchVal).includes('240');
  $('#xThermal').checked=conf.THERMAL!==undefined?conf.THERMAL!=='off':thermalMode!=='disabled';
  ['tZram','tVm','tSched','xTouch'].forEach(id=>$('#'+id).onchange=markDirty);
  $('#xThermal').onchange=()=>{updThermalSub();markDirty();};
  updThermalSub();
}
function updThermalSub(){const on=$('#xThermal').checked,el=$('#xThermalSub');
  if(on){el.textContent='ligado = protege contra calor (recomendado)';el.style.color='';}
  else{el.textContent='⚠ DESLIGADO — risco de superaquecimento';el.style.color='var(--danger)';}}

/* ---------- ZRAM ---------- */
async function loadZram(){
  const r=await exec(`sh ${MOD}/tweaks/zram.sh get_current`);zram={};
  r.stdout.split('\n').forEach(l=>{const i=l.indexOf('=');if(i<0)return;zram[l.slice(0,i)]=l.slice(i+1);});
  if(!zram.available){return;}
  $('#zramCard').classList.remove('hidden');
  const algos=(zram.available||'zstd').split(',').filter(Boolean);
  $('#zAlgoWrap').innerHTML=buildSelect('zAlgo',algos,zram.algorithm);
  $('#zEnabled').checked=zram.enabled==='1';
  const gbNow=Math.max(1,Math.round((+zram.disksize||0)/GB))||4;
  const zs=$('#zSize');zs.value=Math.min(8,Math.max(1,gbNow));
  $('#zSizeL').textContent=zs.value+' GB';zs.oninput=()=>$('#zSizeL').textContent=zs.value+' GB';
  $('#zramState').textContent=zram.enabled==='1'?'ativo':'inativo';
  $('#zramCur').textContent='atual: '+(Math.round((+zram.disksize||0)/GB*10)/10)+' GB, '+(zram.algorithm||'?');
}
async function applyZram(){
  const b=$('#zApply');b.disabled=true;b.textContent='Aplicando…';
  const en=$('#zEnabled').checked?1:0, al=getSel('zAlgo'), sz=(+$('#zSize').value)*GB;
  await exec(`sh ${MOD}/tweaks/zram.sh save disksize=${sz} algorithm=${al} enabled=${en}`);
  await exec(`sh ${MOD}/tweaks/zram.sh apply_async ${sz} ${al} ${en}`);
  let done=false;
  for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,1000));
    const s=(await exec(`sh ${MOD}/tweaks/zram.sh status`)).stdout.trim();
    if(s==='ok'||s==='error'){done=true;
      const log=((await exec(`cat /data/adb/prebuild_control/.zram_log`)).stdout||'').trim().split('\n').pop()||'';
      toast(log?log.replace(/^(OK|error|warn):\s*/,''):(s==='ok'?'ZRAM aplicado ✓':'Falha no ZRAM'));
      break;}}
  if(!done)toast('ZRAM: ainda processando… confira em instantes');
  b.disabled=false;b.textContent='Aplicar ZRAM (recria o swap)';loadZram();
}

/* ---------- MONITOR (ao vivo, atualiza só o que muda) ---------- */
let monEls={},monTempKeys='';
function monRow(key,label,sub){return `<div class="mrow"><span>${label}${sub?` <small data-k="${key}_s">—</small>`:''}</span><b data-k="${key}">—</b></div>`;}
function mapMon(){monEls={};document.querySelectorAll('#tab-monitor [data-k]').forEach(e=>monEls[e.dataset.k]=e);}
function setLive(key,text){const e=monEls[key];if(!e||text==null)return;
  if(e.dataset.v!==text){e.dataset.v=text;e.textContent=text;e.classList.remove('bump');void e.offsetWidth;e.classList.add('bump');}}
function buildMon(){
  $('#monCpu').innerHTML=clusters.length?clusters.map((c,i)=>monRow('cpu'+i,(TIERS[c.tier]||{name:c.tier}).name,true)).join(''):'—';
  $('#monGpu').innerHTML=monRow('gfreq','Frequência')+monRow('gbusy','Uso')+'<div class="bar2"><i id="gbar" style="width:0%"></i></div>';
  $('#monBatt').innerHTML=monRow('bcap','Nível')+monRow('bstat','Status')+monRow('btemp','Temperatura')+monRow('bcur','Corrente');
  $('#monTemp').innerHTML='—';monTempKeys='';mapMon();
}
async function pollMon(){
  const r=await exec(`sh ${MOD}/monitor.sh`);
  const cpu=[],temps=[];let gf=null,gb=null,bc=null,bt=null,bcur=null,bst=null;
  r.stdout.split('\n').forEach(l=>{const f=l.split('|');
    if(f[0]==='CUR')cpu.push({freq:+f[2],gov:f[3]});
    else if(f[0]==='GCUR'){gf=+f[1];gb=f[2]!==''&&f[2]!=null?+f[2]:null;}
    else if(f[0]==='TEMP')temps.push({type:f[1],c:+f[2]/1000});
    else if(f[0]==='BATT'){bc=f[1];bt=+f[2]/10;bcur=(+f[3]/1000);bst=f[4];}
  });
  // CPU por cluster
  cpu.forEach((c,i)=>{setLive('cpu'+i,mhzCpu(c.freq));setLive('cpu'+i+'_s','('+c.gov+')');});
  // GPU
  if(gf!=null)setLive('gfreq',mhzGpu(gf));
  if(gb!=null){setLive('gbusy',gb+'%');const bar=$('#gbar');if(bar)bar.style.width=gb+'%';}
  else{setLive('gbusy','—');}
  // Temperaturas (reconstrói só se o conjunto mudar)
  const keys=temps.map(t=>t.type).join(',');
  if(keys!==monTempKeys){monTempKeys=keys;
    $('#monTemp').innerHTML=temps.length?temps.map(t=>monRow('t_'+t.type.replace(/[^a-z0-9]/gi,''),t.type)).join(''):'—';mapMon();}
  temps.forEach(t=>setLive('t_'+t.type.replace(/[^a-z0-9]/gi,''),t.c.toFixed(1)+' °C'));
  // Bateria
  if(bc!=null)setLive('bcap',bc+'%');
  if(bst!=null)setLive('bstat',bst||'-');
  if(bt!=null)setLive('btemp',bt.toFixed(1)+' °C');
  if(bcur!=null)setLive('bcur',bcur.toFixed(0)+' mA');
}
function startMon(){buildMon();pollMon();monTimer=setInterval(pollMon,1500);}
function stopMon(){if(monTimer){clearInterval(monTimer);monTimer=null;}}

/* ---------- BATERIA ---------- */
async function loadBatt(){
  const r=await exec(`sh ${MOD}/tweaks/charging.sh get_current`);batt={};
  r.stdout.split('\n').forEach(l=>{const i=l.indexOf('=');if(i<0)return;batt[l.slice(0,i)]=l.slice(i+1);});
  if(!batt.node){$('#battCur').textContent='Controle de carga indisponível neste aparelho.';$('#cApply').disabled=true;return;}
  $('#battCur').textContent=`nível ${batt.capacity||'?'}% · ${batt.status||'-'} · ${((+batt.temp||0)/10).toFixed(1)} °C`;
  $('#cPause').checked=batt.pause==='1';
  const lim=+batt.limit||100;const cl=$('#cLimit');cl.value=lim>=50?lim:100;
  $('#cLimitL').textContent=cl.value+'%';cl.oninput=()=>$('#cLimitL').textContent=cl.value+'%';
}
async function applyBatt(){
  const p=$('#cPause').checked?1:0,l=+$('#cLimit').value;
  await exec(`sh ${MOD}/tweaks/charging.sh save pause=${p} limit=${l}`);
  const r=await exec(`sh ${MOD}/tweaks/charging.sh apply ${p} ${l}`);toast((r.stdout||'ok').trim());loadBatt();
}

/* ---------- KERNEL ---------- */
async function loadFeats(){
  const r=await exec(`sh ${MOD}/tweaks/features.sh list`);feats=[];
  r.stdout.split('\n').forEach(l=>{const f=l.split('|');if(f[0]!=='FEAT')return;
    feats.push({id:f[1],label:f[2],type:f[3],avail:f[4]==='1',cur:f[5],opt:f[6]});});
  const host=$('#featList');host.innerHTML='';
  if(!feats.length){host.textContent='Nenhuma função exposta por este kernel.';return;}
  feats.forEach(ft=>{const d=document.createElement('div');d.className='feat';
    if(!ft.avail){d.innerHTML=`<div class="f-txt"><b>${ft.label}</b><small>${ft.id}</small></div><span class="na">indisponível</span>`;host.appendChild(d);return;}
    const pairs=(ft.opt||'').split(',').map(x=>x.split(':')).filter(x=>x[0]!=='');
    let offV='0',onV='1',on=ft.cur!=='0'&&ft.cur!=='-1';
    if(ft.type==='keyval'&&pairs.length===2){offV=pairs[0][0];onV=pairs[1][0];on=String(ft.cur)===onV;}
    d.innerHTML=`<div class="f-txt"><b>${ft.label}</b><small>atual: ${ft.cur}</small></div><label class="sw"><input type="checkbox" ${on?'checked':''}><span class="sl"></span></label>`;
    d.querySelector('input').onchange=async e=>{const v=e.target.checked?onV:offV;await exec(`sh ${MOD}/tweaks/features.sh set ${ft.id} ${v}`);toast(ft.label+' → '+v);loadFeats();};
    host.appendChild(d);});
}

/* ---------- conf principal ---------- */
function buildConf(prof){const L=['PROFILE='+prof];
  clusters.forEach((c,ci)=>{L.push(c.tier+'_GOV='+getSel('gov'+ci));L.push(c.tier+'_MAX='+c.freqs[+$('#max'+ci).value]);L.push(c.tier+'_MIN='+c.freqs[+$('#min'+ci).value]);});
  if(gpu&&gpu.freqs.length){L.push('GPU_GOV='+getSel('gpuGov'));L.push('GPU_MAX='+gpu.freqs[+$('#gpuMax').value]);L.push('GPU_MIN='+gpu.freqs[+$('#gpuMin').value]);}
  L.push('APPLY_ZRAM='+($('#tZram').checked?1:0));L.push('APPLY_VM='+($('#tVm').checked?1:0));L.push('APPLY_SCHEDUTIL='+($('#tSched').checked?1:0));
  L.push('TOUCH_480='+($('#xTouch').checked?1:0));L.push('THERMAL='+($('#xThermal').checked?'on':'off'));
  return L.join('\n')+'\n';}
async function defineMain(){const b=$('#btnApply');b.disabled=true;b.textContent='Definindo…';
  const text=buildConf(curProfile).replace(/'/g,'');
  await exec(`cat > ${CONF} <<'EOF'\n${text}EOF`);
  const r=await exec(`sh ${MOD}/apply.sh`);b.disabled=false;b.textContent='Definir';
  toast((r.stdout||'').includes('OK')?'Definido ✓':((r.stdout||'').includes('BLOCKED')?'Kernel incompatível':'Falha'));
  dirty=false;hasApplied=true;setTimeout(load,600);}
async function revert(){
  clusters.forEach((c,ci)=>{setSel('gov'+ci,c.govs.includes('schedutil')?'schedutil':c.gov);const mx=$('#max'+ci),mn=$('#min'+ci);mx.value=c.freqs.length-1;mn.value=0;mx.oninput();mn.oninput();});
  if(gpu&&gpu.freqs.length){setSel('gpuGov',gpu.govs.includes('msm-adreno-tz')?'msm-adreno-tz':gpu.gov);$('#gpuMax').value=gpu.freqs.length-1;$('#gpuMin').value=0;$('#gpuMax').oninput();}
  $('#tZram').checked=$('#tVm').checked=$('#tSched').checked=true;$('#xTouch').checked=true;$('#xThermal').checked=true;updThermalSub();
  const text=buildConf('balanced').replace(/'/g,'');
  await exec(`cat > ${CONF} <<'EOF'\n${text}EOF`);
  await exec(`sh ${MOD}/apply.sh`);await exec(`rm -f ${CONF}`);
  dirty=false;hasApplied=false;updateBar();toast('Revertido ao padrão');setTimeout(load,600);
}
function applyProfile(p){clusters.forEach((c,ci)=>{const mx=$('#max'+ci),mn=$('#min'+ci),top=c.freqs.length-1;
  if(p==='performance'){if(c.govs.includes('performance'))setSel('gov'+ci,'performance');mx.value=top;mn.value=0;}
  else if(p==='battery'){if(c.govs.includes('schedutil'))setSel('gov'+ci,'schedutil');mx.value=(c.tier==='PRIME'&&top>=2)?top-1:top;mn.value=0;}
  else{if(c.govs.includes('schedutil'))setSel('gov'+ci,'schedutil');mx.value=top;mn.value=0;}
  mx.oninput();mn.oninput();});
  if(gpu&&gpu.freqs.length){if(p==='performance'&&gpu.govs.includes('performance'))setSel('gpuGov','performance');else if(gpu.govs.includes('msm-adreno-tz'))setSel('gpuGov','msm-adreno-tz');$('#gpuMax').value=gpu.freqs.length-1;$('#gpuMax').oninput();}
  markDirty();}

/* ---------- abas ---------- */
function switchTab(t){
  curTab=t;
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));
  document.querySelectorAll('.tabview').forEach(s=>s.classList.add('hidden'));
  $('#tab-'+t).classList.remove('hidden');
  stopMon();updateBar();
  if(t==='monitor')startMon();else if(t==='battery')loadBatt();else if(t==='kernel')loadFeats();
}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{
  const btn=e.target.closest('.csel-btn');
  const opt=e.target.closest('.csel-opt');
  if(btn){const c=btn.parentElement,menu=c.querySelector('.csel-menu'),isOpen=c.classList.contains('open');
    closeSelects(c);if(isOpen){c.classList.remove('open');menu.classList.add('hidden');}else{c.classList.add('open');menu.classList.remove('hidden');}return;}
  if(opt){const c=opt.closest('.csel');setSel(c.id,opt.dataset.v);c.classList.remove('open');c.querySelector('.csel-menu').classList.add('hidden');
    if(c.id.indexOf('gov')===0||c.id==='gpuGov')markDirty();return;}
  closeSelects(null);
  const sw=e.target.closest('[data-sw]');if(sw){selectAccent(+sw.dataset.sw);return;}
  const tb=e.target.closest('.tabs button');if(tb){switchTab(tb.dataset.tab);return;}
  const pb=e.target.closest('[data-p]');if(pb){document.querySelectorAll('#profiles button').forEach(b=>b.classList.remove('active'));pb.classList.add('active');curProfile=pb.dataset.p;applyProfile(curProfile);toast('Perfil: '+pb.textContent);}
});
$('#btnApply').onclick=defineMain;
$('#btnReset').onclick=revert;
$('#zApply').onclick=applyZram;
$('#cApply').onclick=applyBatt;
$('#toolDmesg').onclick=()=>saveLog('dmesg');
$('#toolKmsg').onclick=()=>saveLog('kmsg');

load();
