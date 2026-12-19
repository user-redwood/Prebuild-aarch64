'use strict';
const MOD='/data/adb/modules/prebuild_control';
const CONF='/data/adb/prebuild_control.conf';
const UICONF='/data/adb/prebuild_control.ui';

/* ================= i18n ================= */
const LANGS=[['pt','Português'],['en','English'],['es','Español']];
const I18N={
  pt:{
    tab_home:'Início',tab_panel:'Painel',tab_monitor:'Monitor',tab_battery:'Bateria',tab_kernel:'Kernel',
    badge_ok:'Kernel Prebuild',badge_bad:'Kernel incompatível',
    lock_h:'Kernel não suportado',lock_p:'Este painel só funciona no kernel Prebuild (redwood).',
    welcome_h:'Bem-vindo ao Prebuild Engine',welcome_p:'Painel de ajuste do kernel Prebuild',
    card_status:'Status do kernel',card_tools:'Ferramentas',tools_sub:'Coleta de logs para diagnóstico',
    tool_dmesg:'Salvar dmesg',tool_kmsg:'Salvar last_kmsg',tool_kmsg_s:'log do boot anterior',
    card_appear:'Aparência',appear_sub:'Idioma, cor de destaque e fundo',lang_lbl:'Idioma',
    amoled:'Full AMOLED',amoled_s:'fundo preto puro (economia em telas OLED)',
    prof_batt:'Bateria',prof_bal:'Equilíbrio',prof_perf:'Desempenho',
    gov:'Governor',fmax:'Freq. máxima',fmin:'Freq. mínima',force_max:'Forçar clock máximo',force_max_gpu:'Forçar clock máximo (GPU)',
    zram_on:'ZRAM ativo',zram_on_s:'swap comprimido na RAM',algo:'Algoritmo',size:'Tamanho',zram_apply:'Aplicar ZRAM (recria o swap)',
    card_extras:'Extras',extras_sub:'Térmico e toque (específicos do redwood)',
    touch480:'Taxa de toque 480 Hz',touch480_s:'desligado = 240 Hz (mais bateria)',
    thermal:'Throttling térmico',thermal_on:'ligado = protege contra calor (recomendado)',thermal_off:'⚠ DESLIGADO — risco de superaquecimento',
    card_tuning:'Tuning',tuning_sub:'Ajustes de memória e resposta (reversíveis)',
    t_zram:'zram page-cluster',t_zram_s:'sem readahead no swap',t_vm:'VM / cache',t_vm_s:'dirty ratios, vfs_cache_pressure',
    t_sched:'schedutil por cluster',t_sched_s:'rate limits',
    mon_cpu:'CPU',mon_gpu:'GPU',mon_temp:'Temperaturas',mon_batt:'Bateria',
    mon_title:'Monitor em tempo real',mon_gate_sub:'Atualiza frequências, uso e temperaturas ao vivo',mon_start:'Iniciar monitor',mon_stop:'Pausar monitor',
    mon_freq:'Frequência',mon_use:'Uso',mon_level:'Nível',mon_status:'Status',mon_temp1:'Temperatura',mon_current:'Corrente',
    batt_ctrl:'Controle de carga',batt_pause:'Pausar carga agora',batt_pause_s:'para de carregar imediatamente',
    batt_limit:'Limite de carga',batt_hint:'100% = sem limite. Abaixo disso, um monitor pausa a carga ao atingir o valor.',batt_apply:'Aplicar controle de carga',
    kernel_fn:'Funções do kernel Prebuild',kernel_fn_sub:'Controla nós expostos pelo próprio kernel',
    bar_reset:'Reverter ao padrão',bar_apply:'Definir',
    cl_little:'Cluster Pequeno',cl_big:'Cluster Grande',cl_prime:'Cluster Prime',
    st_device:'Dispositivo',st_linux:'Versão do Linux',st_kernel:'Kernel',st_arch:'Arquitetura',st_variant:'Root/Variante',st_sig:'Assinatura',st_susfs:'SUSFS',st_uptime:'Ativo há',
    cur_label:'atual:',feat_none:'Nenhuma função exposta por este kernel.',feat_na:'indisponível',
     to_fail:'Falha',to_saved:'Salvo:',to_savefail:'Falha ao salvar',to_defined:'Definido ✓',to_incompat:'Kernel incompatível',
    to_reverted:'Revertido ao padrão',to_profile:'Perfil:',to_gpumax:'GPU: clock no máximo',to_cpumax:'clock no máximo',
    to_applying:'Aplicando…',to_zram_ok:'ZRAM aplicado ✓',to_zram_fail:'Falha no ZRAM',to_zram_proc:'ZRAM: ainda processando… confira em instantes',
    to_batt_na:'Controle de carga indisponível neste aparelho.',open_app:'Abra este painel pelo app do KernelSU-Next.'
  },
  en:{
    tab_home:'Home',tab_panel:'Panel',tab_monitor:'Monitor',tab_battery:'Battery',tab_kernel:'Kernel',
    badge_ok:'Prebuild kernel',badge_bad:'Unsupported kernel',
    lock_h:'Unsupported kernel',lock_p:'This panel only works on the Prebuild kernel (redwood).',
    welcome_h:'Welcome to Prebuild Engine',welcome_p:'Prebuild kernel tuning panel',
    card_status:'Kernel status',card_tools:'Tools',tools_sub:'Log collection for diagnostics',
    tool_dmesg:'Save dmesg',tool_kmsg:'Save last_kmsg',tool_kmsg_s:'previous boot log',
    card_appear:'Appearance',appear_sub:'Language, accent color and background',lang_lbl:'Language',
    amoled:'Full AMOLED',amoled_s:'pure black background (saves power on OLED)',
    prof_batt:'Battery',prof_bal:'Balanced',prof_perf:'Performance',
    gov:'Governor',fmax:'Max freq',fmin:'Min freq',force_max:'Force max clock',force_max_gpu:'Force max clock (GPU)',
    zram_on:'ZRAM enabled',zram_on_s:'compressed swap in RAM',algo:'Algorithm',size:'Size',zram_apply:'Apply ZRAM (recreates swap)',
    card_extras:'Extras',extras_sub:'Thermal and touch (redwood-specific)',
    touch480:'480 Hz touch rate',touch480_s:'off = 240 Hz (more battery)',
    thermal:'Thermal throttling',thermal_on:'on = protects against heat (recommended)',thermal_off:'⚠ OFF — overheating risk',
    card_tuning:'Tuning',tuning_sub:'Memory and response tweaks (reversible)',
    t_zram:'zram page-cluster',t_zram_s:'no swap readahead',t_vm:'VM / cache',t_vm_s:'dirty ratios, vfs_cache_pressure',
    t_sched:'schedutil per cluster',t_sched_s:'rate limits',
    mon_cpu:'CPU',mon_gpu:'GPU',mon_temp:'Temperatures',mon_batt:'Battery',
    mon_title:'Real-time monitor',mon_gate_sub:'Live frequencies, usage and temperatures',mon_start:'Start monitor',mon_stop:'Pause monitor',
    mon_freq:'Frequency',mon_use:'Usage',mon_level:'Level',mon_status:'Status',mon_temp1:'Temperature',mon_current:'Current',
    batt_ctrl:'Charge control',batt_pause:'Pause charging now',batt_pause_s:'stops charging immediately',
    batt_limit:'Charge limit',batt_hint:'100% = no limit. Below that, a monitor pauses charging at the set value.',batt_apply:'Apply charge control',
    kernel_fn:'Prebuild kernel functions',kernel_fn_sub:'Controls nodes exposed by the kernel',
    bar_reset:'Reset to default',bar_apply:'Apply',
    cl_little:'Little cluster',cl_big:'Big cluster',cl_prime:'Prime cluster',
    st_device:'Device',st_linux:'Linux version',st_kernel:'Kernel',st_arch:'Architecture',st_variant:'Root/Variant',st_sig:'Signature',st_susfs:'SUSFS',st_uptime:'Uptime',
    cur_label:'current:',feat_none:'No functions exposed by this kernel.',feat_na:'unavailable',
    to_fail:'Failed',to_saved:'Saved:',to_savefail:'Save failed',to_defined:'Applied ✓',to_incompat:'Incompatible kernel',
    to_reverted:'Reset to default',to_profile:'Profile:',to_gpumax:'GPU: max clock',to_cpumax:'max clock',
    to_applying:'Applying…',to_zram_ok:'ZRAM applied ✓',to_zram_fail:'ZRAM failed',to_zram_proc:'ZRAM: still processing… check shortly',
    to_batt_na:'Charge control unavailable on this device.',open_app:'Open this panel from the KernelSU-Next app.'
  },
  es:{
    tab_home:'Inicio',tab_panel:'Panel',tab_monitor:'Monitor',tab_battery:'Batería',tab_kernel:'Kernel',
    badge_ok:'Kernel Prebuild',badge_bad:'Kernel incompatible',
    lock_h:'Kernel no soportado',lock_p:'Este panel solo funciona en el kernel Prebuild (redwood).',
    welcome_h:'Bienvenido a Prebuild Engine',welcome_p:'Panel de ajuste del kernel Prebuild',
    card_status:'Estado del kernel',card_tools:'Herramientas',tools_sub:'Recolección de registros para diagnóstico',
    tool_dmesg:'Guardar dmesg',tool_kmsg:'Guardar last_kmsg',tool_kmsg_s:'registro del arranque anterior',
    card_appear:'Apariencia',appear_sub:'Idioma, color de acento y fondo',lang_lbl:'Idioma',
    amoled:'Full AMOLED',amoled_s:'fondo negro puro (ahorra en pantallas OLED)',
    prof_batt:'Batería',prof_bal:'Equilibrio',prof_perf:'Rendimiento',
    gov:'Governor',fmax:'Frec. máxima',fmin:'Frec. mínima',force_max:'Forzar reloj máximo',force_max_gpu:'Forzar reloj máximo (GPU)',
    zram_on:'ZRAM activo',zram_on_s:'swap comprimido en RAM',algo:'Algoritmo',size:'Tamaño',zram_apply:'Aplicar ZRAM (recrea el swap)',
    card_extras:'Extras',extras_sub:'Térmico y toque (específicos de redwood)',
    touch480:'Tasa de toque 480 Hz',touch480_s:'apagado = 240 Hz (más batería)',
    thermal:'Throttling térmico',thermal_on:'activado = protege contra el calor (recomendado)',thermal_off:'⚠ APAGADO — riesgo de sobrecalentamiento',
    card_tuning:'Tuning',tuning_sub:'Ajustes de memoria y respuesta (reversibles)',
    t_zram:'zram page-cluster',t_zram_s:'sin readahead en swap',t_vm:'VM / cache',t_vm_s:'dirty ratios, vfs_cache_pressure',
    t_sched:'schedutil por clúster',t_sched_s:'rate limits',
    mon_cpu:'CPU',mon_gpu:'GPU',mon_temp:'Temperaturas',mon_batt:'Batería',
    mon_title:'Monitor en tiempo real',mon_gate_sub:'Frecuencias, uso y temperaturas en vivo',mon_start:'Iniciar monitor',mon_stop:'Pausar monitor',
    mon_freq:'Frecuencia',mon_use:'Uso',mon_level:'Nivel',mon_status:'Estado',mon_temp1:'Temperatura',mon_current:'Corriente',
    batt_ctrl:'Control de carga',batt_pause:'Pausar carga ahora',batt_pause_s:'deja de cargar inmediatamente',
    batt_limit:'Límite de carga',batt_hint:'100% = sin límite. Por debajo, un monitor pausa la carga al alcanzar el valor.',batt_apply:'Aplicar control de carga',
    kernel_fn:'Funciones del kernel Prebuild',kernel_fn_sub:'Controla nodos expuestos por el kernel',
    bar_reset:'Restablecer',bar_apply:'Aplicar',
    cl_little:'Clúster pequeño',cl_big:'Clúster grande',cl_prime:'Clúster prime',
    st_device:'Dispositivo',st_linux:'Versión de Linux',st_kernel:'Kernel',st_arch:'Arquitectura',st_variant:'Root/Variante',st_sig:'Firma',st_susfs:'SUSFS',st_uptime:'Activo hace',
    cur_label:'actual:',feat_none:'Ninguna función expuesta por este kernel.',feat_na:'no disponible',
    to_fail:'Error',to_saved:'Guardado:',to_savefail:'Error al guardar',to_defined:'Aplicado ✓',to_incompat:'Kernel incompatible',
    to_reverted:'Restablecido',to_profile:'Perfil:',to_gpumax:'GPU: reloj al máximo',to_cpumax:'reloj al máximo',
    to_applying:'Aplicando…',to_zram_ok:'ZRAM aplicado ✓',to_zram_fail:'Error en ZRAM',to_zram_proc:'ZRAM: aún procesando… revise en un momento',
    to_batt_na:'Control de carga no disponible en este dispositivo.',open_app:'Abra este panel desde la app de KernelSU-Next.'
  }
};
const LS=(k,v)=>{try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch(e){return null}};
let lang=LS('ui_lang')||'pt';if(!I18N[lang])lang='pt';
function t(k){const d=I18N[lang]||I18N.pt;return (d&&d[k])||I18N.pt[k]||k;}
function applyLang(){
  document.documentElement.lang=lang;
  document.querySelectorAll('[data-i18n]').forEach(e=>{e.textContent=t(e.dataset.i18n);});
}
async function setLang(code){
  if(!I18N[code]||code===lang)return;
  LS('ui_lang',code);
  await exec(`[ -f ${UICONF} ] && sed -i '/^lang=/d' ${UICONF}; printf 'lang=%s\\n' '${code}' >> ${UICONF}`);
  location.reload();
}
function renderLangSel(){const h=$('#langWrap');if(!h)return;
  const cur=(LANGS.find(l=>l[0]===lang)||LANGS[0])[1];
  h.innerHTML=buildSelect('langSel',LANGS.map(l=>l[1]),cur);}

/* ================= tema ================= */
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
function applyTheme(a,d,amoled){const r=document.documentElement.style;
  r.setProperty('--accent',a);r.setProperty('--accent-dim',d);
  if(amoled){r.setProperty('--bg','#000000');r.setProperty('--card-bg','#070808');r.setProperty('--line','#171d1a');}
  else{r.setProperty('--bg','#0a0c0b');r.setProperty('--card-bg','#121614');r.setProperty('--line','#1f2623');}}
// aplica o tema salvo o quanto antes (evita piscar o verde)
(function(){try{const a=LS('ui_accent');if(a)applyTheme(a,LS('ui_dim')||'#0b3d2c',LS('ui_amoled')==='1');}catch(e){}})();
const TIERS={LITTLE:{k:'cl_little',tag:'4× A55'},BIG:{k:'cl_big',tag:'3× A78'},PRIME:{k:'cl_prime',tag:'1× A78'}};
const GB=1073741824;

let clusters=[],gpu=null,conf={},touchVal='1',thermalMode='enabled';
let zram=null,batt=null,feats=[],monTimer=null,curProfile='balanced';
let dirty=false,hasApplied=false,home={},curTab='home',tweaksData=null;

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
  if(r.errno&&!r.stdout){$('#lockMsg').textContent=t('open_app');showLock();return;}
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
    [t('st_device'),home.device],
    [t('st_linux'),home.linux],
    [t('st_kernel'),home.kernel],
    [t('st_arch'),home.arch],
    [t('st_variant'),home.variant],
    [t('st_sig'),home.sig?('Prebuild · v'+home.sig):null],
    [t('st_susfs'),home.susfs],
    [t('st_uptime'),fmtUptime(home.uptime)]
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
  await exec(`printf 'accent=%s\\ndim=%s\\namoled=%s\\nlang=%s\\n' '${PAL[uiAccent].a}' '${PAL[uiAccent].d}' '${uiAmoled?1:0}' '${lang}' > ${UICONF}`);}
async function loadUi(){
  const r=await exec(`cat ${UICONF} 2>/dev/null`),o={};
  (r.stdout||'').split('\n').forEach(l=>{const i=l.indexOf('=');if(i>0)o[l.slice(0,i)]=l.slice(i+1).trim();});
  if(o.lang&&I18N[o.lang]){LS('ui_lang',o.lang);if(o.lang!==lang){lang=o.lang;location.reload();return;}}
  if(o.accent){const idx=PAL.findIndex(p=>p.a===o.accent);uiAccent=idx<0?0:idx;}
  uiAmoled=o.amoled==='1';
  applyTheme(PAL[uiAccent].a,PAL[uiAccent].d,uiAmoled);
  LS('ui_accent',PAL[uiAccent].a);LS('ui_dim',PAL[uiAccent].d);LS('ui_amoled',uiAmoled?'1':'0');
  renderSwatches();renderLangSel();const am=$('#amoled');if(am){am.checked=uiAmoled;am.onchange=()=>toggleAmoled(am.checked);}}
async function saveLog(kind){
  const dir='/sdcard/Prebuild',ts=Date.now();
  const f=kind==='dmesg'?`${dir}/dmesg-${ts}.txt`:`${dir}/last_kmsg-${ts}.txt`;
  const cmd=kind==='dmesg'
    ?`mkdir -p ${dir}; dmesg > ${f} 2>/dev/null; echo ${f}`
    :`mkdir -p ${dir}; (cat /sys/fs/pstore/console-ramoops-0 2>/dev/null || cat /proc/last_kmsg 2>/dev/null) > ${f}; echo ${f}`;
  const r=await exec(cmd),out=(r.stdout||'').trim();
  toast(out?(t('to_saved')+' '+out):t('to_savefail'));
}
function showLock(){$('#badgeBad').classList.remove('hidden');$('#lock').classList.remove('hidden');
  document.querySelectorAll('.tabview').forEach(s=>s.classList.add('hidden'));$('#bar').classList.add('hidden');}

/* ---------- PAINEL ---------- */
function freqRow(id,label,freqs,v){return `<div class="row"><div class="lbl"><span>${label}</span><span id="${id}L">${mhzCpu(freqs[v])}</span></div><input type="range" id="${id}" min="0" max="${freqs.length-1}" value="${v}"></div>`;}
function renderPanel(){
  const host=$('#clusters');host.innerHTML='';
  clusters.forEach((c,ci)=>{const m=TIERS[c.tier]||{k:'',tag:''};const name=m.k?t(m.k):c.tier;
    const maxI=idxOf(c.freqs,c.cmax),minI=idxOf(c.freqs,c.cmin);
    const d=document.createElement('div');d.className='card';
    d.innerHTML=`<h2>${name} <span class="tag">${m.tag}</span></h2><div class="cur">${t('cur_label')} ${mhzCpu(c.cur)}</div>
      <div class="row"><div class="lbl"><span>${t('gov')}</span></div>${buildSelect('gov'+ci,c.govs,c.gov)}</div>
      ${freqRow('max'+ci,t('fmax'),c.freqs,maxI)}${freqRow('min'+ci,t('fmin'),c.freqs,minI)}
      <button class="btn-max" data-cmax="${ci}">${t('force_max')}</button>`;
    host.appendChild(d);
    const mx=$('#max'+ci),mn=$('#min'+ci);
    mx.oninput=()=>{$('#max'+ci+'L').textContent=mhzCpu(c.freqs[+mx.value]);if(+mn.value>+mx.value){mn.value=mx.value;$('#min'+ci+'L').textContent=mhzCpu(c.freqs[+mn.value]);}markDirty();};
    mn.oninput=()=>{if(+mn.value>+mx.value)mn.value=mx.value;$('#min'+ci+'L').textContent=mhzCpu(c.freqs[+mn.value]);markDirty();};
    d.querySelector('[data-cmax]').onclick=()=>{mx.value=c.freqs.length-1;mn.value=c.freqs.length-1;mx.oninput();mn.oninput();toast(name+': '+t('to_cpumax'));};
  });
  if(gpu&&gpu.freqs.length){$('#gpuCard').classList.remove('hidden');
    $('#gpuCur').textContent=t('cur_label')+' '+mhzGpu(gpu.cur);
    $('#gpuGovWrap').innerHTML=buildSelect('gpuGov',gpu.govs,gpu.gov);
    const gmx=$('#gpuMax'),gmn=$('#gpuMin');gmx.max=gpu.freqs.length-1;gmn.max=gpu.freqs.length-1;
    gmx.value=idxOf(gpu.freqs,gpu.max);gmn.value=idxOf(gpu.freqs,gpu.min);
    const u=()=>{$('#gpuMaxL').textContent=mhzGpu(gpu.freqs[+gmx.value]);$('#gpuMinL').textContent=mhzGpu(gpu.freqs[+gmn.value]);};
    gmx.oninput=()=>{if(+gmn.value>+gmx.value)gmn.value=gmx.value;u();markDirty();};
    gmn.oninput=()=>{if(+gmn.value>+gmx.value)gmn.value=gmx.value;u();markDirty();};u();
    $('[data-gpumax]').onclick=()=>{gmx.value=gpu.freqs.length-1;gmn.value=gpu.freqs.length-1;u();markDirty();toast(t('to_gpumax'));};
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
  if(on){el.textContent=t('thermal_on');el.style.color='';}
  else{el.textContent=t('thermal_off');el.style.color='var(--danger)';}}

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
  $('#zramCur').textContent=t('cur_label')+' '+(Math.round((+zram.disksize||0)/GB*10)/10)+' GB, '+(zram.algorithm||'?');
}
async function applyZram(){
  const b=$('#zApply');b.disabled=true;b.textContent=t('to_applying');
  const en=$('#zEnabled').checked?1:0, al=getSel('zAlgo'), sz=(+$('#zSize').value)*GB;
  await exec(`sh ${MOD}/tweaks/zram.sh save disksize=${sz} algorithm=${al} enabled=${en}`);
  await exec(`sh ${MOD}/tweaks/zram.sh apply_async ${sz} ${al} ${en}`);
  let done=false;
  for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,1000));
    const s=(await exec(`sh ${MOD}/tweaks/zram.sh status`)).stdout.trim();
    if(s==='ok'||s==='error'){done=true;
      const log=((await exec(`cat /data/adb/prebuild_control/.zram_log`)).stdout||'').trim().split('\n').pop()||'';
      toast(log?log.replace(/^(OK|error|warn):\s*/,''):(s==='ok'?t('to_zram_ok'):t('to_zram_fail')));
      break;}}
  if(!done)toast(t('to_zram_proc'));
  b.disabled=false;b.textContent=t('zram_apply');loadZram();
}

/* ---------- MONITOR (ao vivo, atualiza só o que muda) ---------- */
let monEls={},monTempKeys='';
function monRow(key,label,sub){return `<div class="mrow"><span>${label}${sub?` <small data-k="${key}_s">—</small>`:''}</span><b data-k="${key}">—</b></div>`;}
function mapMon(){monEls={};document.querySelectorAll('#tab-monitor [data-k]').forEach(e=>monEls[e.dataset.k]=e);}
function setLive(key,text){const e=monEls[key];if(!e||text==null)return;
  if(e.dataset.v!==text){e.dataset.v=text;e.textContent=text;e.classList.remove('bump');void e.offsetWidth;e.classList.add('bump');}}
function buildMon(){
  $('#monCpu').innerHTML=clusters.length?clusters.map((c,i)=>monRow('cpu'+i,(TIERS[c.tier]&&t(TIERS[c.tier].k))||c.tier,true)).join(''):'—';
  $('#monGpu').innerHTML=monRow('gfreq',t('mon_freq'))+monRow('gbusy',t('mon_use'))+'<div class="bar2"><i id="gbar" style="width:0%"></i></div>';
  $('#monBatt').innerHTML=monRow('bcap',t('mon_level'))+monRow('bstat',t('mon_status'))+monRow('btemp',t('mon_temp1'))+monRow('bcur',t('mon_current'));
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
  cpu.forEach((c,i)=>{setLive('cpu'+i,mhzCpu(c.freq));setLive('cpu'+i+'_s','('+c.gov+')');});
  if(gf!=null)setLive('gfreq',mhzGpu(gf));
  if(gb!=null){setLive('gbusy',gb+'%');const bar=$('#gbar');if(bar)bar.style.width=gb+'%';}
  else{setLive('gbusy','—');}
  const keys=temps.map(t=>t.type).join(',');
  if(keys!==monTempKeys){monTempKeys=keys;
    $('#monTemp').innerHTML=temps.length?temps.map(x=>monRow('t_'+x.type.replace(/[^a-z0-9]/gi,''),x.type)).join(''):'—';mapMon();}
  temps.forEach(x=>setLive('t_'+x.type.replace(/[^a-z0-9]/gi,''),x.c.toFixed(1)+' °C'));
  if(bc!=null)setLive('bcap',bc+'%');
  if(bst!=null)setLive('bstat',bst||'-');
  if(bt!=null)setLive('btemp',bt.toFixed(1)+' °C');
  if(bcur!=null)setLive('bcur',bcur.toFixed(0)+' mA');
}
let monOn=false,monBusy=false;
async function pollLoop(){
  if(!monOn)return;
  if(document.hidden){monTimer=setTimeout(pollLoop,2000);return;} // pausa em 2º plano
  if(!monBusy){monBusy=true;try{await pollMon();}catch(e){}monBusy=false;}
  if(monOn)monTimer=setTimeout(pollLoop,1800);
}
async function startMon(){
  if(monOn)return;monOn=true;buildMon();
  $('#monGate').classList.add('hidden');$('#monLive').classList.remove('hidden');
  await exec(`sh ${MOD}/monitor.sh init`); // cacheia os caminhos uma vez
  pollLoop();
}
function stopMon(){monOn=false;if(monTimer){clearTimeout(monTimer);monTimer=null;}
  const g=$('#monGate'),lv=$('#monLive');if(g)g.classList.remove('hidden');if(lv)lv.classList.add('hidden');}

/* ---------- BATERIA ---------- */
async function loadBatt(){
  const r=await exec(`sh ${MOD}/tweaks/charging.sh get_current`);batt={};
  r.stdout.split('\n').forEach(l=>{const i=l.indexOf('=');if(i<0)return;batt[l.slice(0,i)]=l.slice(i+1);});
  if(!batt.node){$('#battCur').textContent=t('to_batt_na');$('#cApply').disabled=true;return;}
  $('#battCur').textContent=`${batt.capacity||'?'}% · ${batt.status||'-'} · ${((+batt.temp||0)/10).toFixed(1)} °C`;
  $('#cPause').checked=batt.pause==='1';
  const lim=+batt.limit||100;const cl=$('#cLimit');cl.value=lim>=50?lim:100;
  $('#cLimitL').textContent=cl.value+'%';cl.oninput=()=>$('#cLimitL').textContent=cl.value+'%';
}
async function applyBatt(){
  const p=$('#cPause').checked?1:0,l=+$('#cLimit').value;
  await exec(`sh ${MOD}/tweaks/charging.sh save pause=${p} limit=${l}`);
  const r=await exec(`sh ${MOD}/tweaks/charging.sh apply ${p} ${l}`);toast((r.stdout||'ok').trim());loadBatt();
}

/* ---------- KERNEL (tweaks.json) ---------- */
const FEATS_FALLBACK={features:[{id:'ttl',path:'/sys/module/nf_ttl_fix/parameters/ttl_value',type:'toggle',off:'0',on:'65',
  label:{pt:'TTL/hop-limit fixo (tethering)',en:'Fixed TTL/hop-limit (tethering)',es:'TTL/hop-limit fijo (tethering)'},
  desc:{pt:'Mantém o TTL fixo para ocultar o compartilhamento de internet',en:'Keeps TTL fixed to hide tethering from the carrier',es:'Mantiene el TTL fijo para ocultar el anclaje a la operadora'}}]};
async function getTweaks(){
  if(tweaksData)return tweaksData;
  try{const res=await fetch('tweaks.json',{cache:'no-store'});tweaksData=await res.json();}
  catch(e){tweaksData=FEATS_FALLBACK;}
  if(!tweaksData||!tweaksData.features)tweaksData=FEATS_FALLBACK;
  return tweaksData;
}
const i18nField=(o)=>o?(o[lang]||o.pt||''):'';
async function loadFeats(){
  const data=await getTweaks();const list=data.features||[];
  const host=$('#featList');host.innerHTML='';
  if(!list.length){host.textContent=t('feat_none');return;}
  for(const ft of list){
    const r=await exec(`sh ${MOD}/tweaks/features.sh get ${ft.path}`);
    const o={};r.stdout.split('\n').forEach(l=>{const i=l.indexOf('=');if(i>0)o[l.slice(0,i)]=l.slice(i+1);});
    const label=i18nField(ft.label)||ft.id,desc=i18nField(ft.desc);
    const d=document.createElement('div');d.className='feat';
    if((o.avail||'').trim()!=='1'){
      d.innerHTML=`<div class="f-txt"><b>${label}</b><small>${desc||ft.id}</small></div><span class="na">${t('feat_na')}</span>`;
      host.appendChild(d);continue;}
    const cur=(o.val||'').trim();
    if(ft.type==='keyval'&&Array.isArray(ft.options)){
      const opts=ft.options.map(x=>String(x.v));
      d.innerHTML=`<div class="f-txt"><b>${label}</b><small>${desc}</small></div>`;
      const wrap=document.createElement('div');wrap.className='feat-sel';
      wrap.innerHTML=buildSelect('feat_'+ft.id,opts,cur);d.appendChild(wrap);
    }else{ // toggle
      const on=cur===String(ft.on);
      d.innerHTML=`<div class="f-txt"><b>${label}</b><small>${desc}</small></div><label class="sw"><input type="checkbox" ${on?'checked':''}><span class="sl"></span></label>`;
      d.querySelector('input').onchange=async e=>{const v=e.target.checked?ft.on:ft.off;
        await exec(`sh ${MOD}/tweaks/features.sh set ${ft.path} ${v}`);toast(label);loadFeats();};
    }
    host.appendChild(d);
  }
}

/* ---------- conf principal ---------- */
function buildConf(prof){const L=['PROFILE='+prof];
  clusters.forEach((c,ci)=>{L.push(c.tier+'_GOV='+getSel('gov'+ci));L.push(c.tier+'_MAX='+c.freqs[+$('#max'+ci).value]);L.push(c.tier+'_MIN='+c.freqs[+$('#min'+ci).value]);});
  if(gpu&&gpu.freqs.length){L.push('GPU_GOV='+getSel('gpuGov'));L.push('GPU_MAX='+gpu.freqs[+$('#gpuMax').value]);L.push('GPU_MIN='+gpu.freqs[+$('#gpuMin').value]);}
  L.push('APPLY_ZRAM='+($('#tZram').checked?1:0));L.push('APPLY_VM='+($('#tVm').checked?1:0));L.push('APPLY_SCHEDUTIL='+($('#tSched').checked?1:0));
  L.push('TOUCH_480='+($('#xTouch').checked?1:0));L.push('THERMAL='+($('#xThermal').checked?'on':'off'));
  return L.join('\n')+'\n';}
async function defineMain(){const b=$('#btnApply');b.disabled=true;b.textContent=t('to_applying');
  const text=buildConf(curProfile).replace(/'/g,'');
  await exec(`cat > ${CONF} <<'EOF'\n${text}EOF`);
  const r=await exec(`sh ${MOD}/apply.sh`);b.disabled=false;b.textContent=t('bar_apply');
  toast((r.stdout||'').includes('OK')?t('to_defined'):((r.stdout||'').includes('BLOCKED')?t('to_incompat'):t('to_fail')));
  dirty=false;hasApplied=true;setTimeout(load,600);}
async function revert(){
  clusters.forEach((c,ci)=>{setSel('gov'+ci,c.govs.includes('schedutil')?'schedutil':c.gov);const mx=$('#max'+ci),mn=$('#min'+ci);mx.value=c.freqs.length-1;mn.value=0;mx.oninput();mn.oninput();});
  if(gpu&&gpu.freqs.length){setSel('gpuGov',gpu.govs.includes('msm-adreno-tz')?'msm-adreno-tz':gpu.gov);$('#gpuMax').value=gpu.freqs.length-1;$('#gpuMin').value=0;$('#gpuMax').oninput();}
  $('#tZram').checked=$('#tVm').checked=$('#tSched').checked=true;$('#xTouch').checked=true;$('#xThermal').checked=true;updThermalSub();
  const text=buildConf('balanced').replace(/'/g,'');
  await exec(`cat > ${CONF} <<'EOF'\n${text}EOF`);
  await exec(`sh ${MOD}/apply.sh`);await exec(`rm -f ${CONF}`);
  dirty=false;hasApplied=false;updateBar();toast(t('to_reverted'));setTimeout(load,600);
}
function applyProfile(p){clusters.forEach((c,ci)=>{const mx=$('#max'+ci),mn=$('#min'+ci),top=c.freqs.length-1;
  if(p==='performance'){if(c.govs.includes('performance'))setSel('gov'+ci,'performance');mx.value=top;mn.value=0;}
  else if(p==='battery'){if(c.govs.includes('schedutil'))setSel('gov'+ci,'schedutil');mx.value=(c.tier==='PRIME'&&top>=2)?top-1:top;mn.value=0;}
  else{if(c.govs.includes('schedutil'))setSel('gov'+ci,'schedutil');mx.value=top;mn.value=0;}
  mx.oninput();mn.oninput();});
  if(gpu&&gpu.freqs.length){if(p==='performance'&&gpu.govs.includes('performance'))setSel('gpuGov','performance');else if(gpu.govs.includes('msm-adreno-tz'))setSel('gpuGov','msm-adreno-tz');$('#gpuMax').value=gpu.freqs.length-1;$('#gpuMax').oninput();}
  markDirty();}

/* ---------- abas ---------- */
function switchTab(x){
  curTab=x;
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===x));
  document.querySelectorAll('.tabview').forEach(s=>s.classList.add('hidden'));
  $('#tab-'+x).classList.remove('hidden');
  stopMon();updateBar();
  if(x==='battery')loadBatt();else if(x==='kernel')loadFeats();
}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{
  const btn=e.target.closest('.csel-btn');
  const opt=e.target.closest('.csel-opt');
  if(btn){const c=btn.parentElement,menu=c.querySelector('.csel-menu'),isOpen=c.classList.contains('open');
    closeSelects(c);if(isOpen){c.classList.remove('open');menu.classList.add('hidden');}else{c.classList.add('open');menu.classList.remove('hidden');}return;}
  if(opt){const c=opt.closest('.csel');setSel(c.id,opt.dataset.v);c.classList.remove('open');c.querySelector('.csel-menu').classList.add('hidden');
    if(c.id==='langSel'){const code=(LANGS.find(l=>l[1]===opt.dataset.v)||['pt'])[0];setLang(code);return;}
    if(c.id.indexOf('feat_')===0){const fid=c.id.slice(5),ft=(tweaksData&&tweaksData.features||[]).find(x=>x.id===fid);
      if(ft){exec(`sh ${MOD}/tweaks/features.sh set ${ft.path} ${opt.dataset.v}`).then(()=>toast(i18nField(ft.label)||fid));}return;}
    if(c.id.indexOf('gov')===0||c.id==='gpuGov')markDirty();return;}
  closeSelects(null);
  const sw=e.target.closest('[data-sw]');if(sw){selectAccent(+sw.dataset.sw);return;}
  const tb=e.target.closest('.tabs button');if(tb){switchTab(tb.dataset.tab);return;}
  const pb=e.target.closest('[data-p]');if(pb){document.querySelectorAll('#profiles button').forEach(b=>b.classList.remove('active'));pb.classList.add('active');curProfile=pb.dataset.p;applyProfile(curProfile);toast(t('to_profile')+' '+pb.textContent);}
});
$('#btnApply').onclick=defineMain;
$('#btnReset').onclick=revert;
$('#zApply').onclick=applyZram;
$('#cApply').onclick=applyBatt;
$('#toolDmesg').onclick=()=>saveLog('dmesg');
$('#toolKmsg').onclick=()=>saveLog('kmsg');
$('#monStart').onclick=startMon;
$('#monStop').onclick=stopMon;

applyLang();
load();
