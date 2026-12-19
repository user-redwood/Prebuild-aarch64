'use strict';
const MOD = '/data/adb/modules/prebuild_control';
const CONF = '/data/adb/prebuild_control.conf';
const TIERS = {
  LITTLE: {name:'Cluster Pequeno', tag:'4× A55'},
  BIG:    {name:'Cluster Grande',  tag:'3× A78'},
  PRIME:  {name:'Cluster Prime',   tag:'1× A78'}
};

let clusters = [];   // {tier,path,gov,cmax,cmin,cur,freqs[],govs[]}
let gpu = null;      // {gov,max,min,cur,freqs[],govs[]}
let conf = {};       // chaves salvas
let touchVal = '1';  // estado vivo da taxa de toque
let thermalMode = 'enabled';

/* ---- ponte KSU ---- */
function exec(cmd){
  return new Promise(res=>{
    if (typeof ksu === 'undefined' || !ksu.exec){ res({errno:1,stdout:'',stderr:'no ksu'}); return; }
    const cb = 'cb_'+Math.random().toString(36).slice(2);
    window[cb]=(errno,stdout,stderr)=>{ delete window[cb]; res({errno,stdout,stderr}); };
    try{ ksu.exec(cmd,'{}',cb); }catch(e){ res({errno:1,stdout:'',stderr:String(e)}); }
  });
}
const $ = s=>document.querySelector(s);
function toast(m){ const t=$('#toast'); t.textContent=m; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),1800); }
function mhzCpu(khz){ return Math.round(khz/1000)+' MHz'; }
function mhzGpu(hz){ return Math.round(hz/1000000)+' MHz'; }

/* ---- carregar estado ---- */
async function load(){
  const r = await exec(`sh ${MOD}/info.sh`);
  if (r.errno && !r.stdout){ $('#lockMsg').textContent='Abra este painel pelo app do KernelSU-Next.'; showLock(); return; }
  clusters=[]; gpu=null; conf={};
  let gate='bad', kver='—';
  r.stdout.split('\n').forEach(line=>{
    const f=line.split('|'); if(!f[0]) return;
    if(f[0]==='KVER') kver=f[1];
    else if(f[0]==='GATE') gate=f[1];
    else if(f[0]==='CLUSTER') clusters.push({
      tier:f[1], path:f[2], gov:f[3], cmax:+f[4], cmin:+f[5], cur:+f[6],
      freqs:f[7].trim().split(/\s+/).map(Number).filter(Boolean).sort((a,b)=>a-b),
      govs:f[8].trim().split(/\s+/).filter(Boolean)
    });
    else if(f[0]==='GPU') gpu={
      gov:f[1], max:+f[2], min:+f[3], cur:+f[4],
      freqs:f[5].trim().split(/\s+/).map(Number).filter(Boolean).sort((a,b)=>a-b),
      govs:f[6].trim().split(/\s+/).filter(Boolean)
    };
    else if(f[0]==='TOUCH') touchVal=f[1];
    else if(f[0]==='THERMAL') thermalMode=f[1];
    else if(f[0]==='CONF') conf[f[1]]=f[2];
  });
  $('#kver').textContent = kver;
  if(gate!=='ok'){ showLock(); return; }
  $('#badgeOk').classList.remove('hidden');
  render();
}
function showLock(){
  $('#badgeBad').classList.remove('hidden');
  $('#lock').classList.remove('hidden');
  $('#panel').classList.add('hidden'); $('#bar').classList.add('hidden');
}

/* ---- render ---- */
function freqRow(id,label,freqs,valIdx){
  return `<div class="row">
    <div class="lbl"><span>${label}</span><span id="${id}L">${mhzCpu(freqs[valIdx])}</span></div>
    <input type="range" id="${id}" min="0" max="${freqs.length-1}" value="${valIdx}">
  </div>`;
}
function idxOf(arr,v){ let i=arr.indexOf(v); return i<0?arr.length-1:i; }

function render(){
  $('#panel').classList.remove('hidden'); $('#bar').classList.remove('hidden');
  const host=$('#clusters'); host.innerHTML='';
  clusters.forEach((c,ci)=>{
    const meta=TIERS[c.tier]||{name:c.tier,tag:''};
    const maxI=idxOf(c.freqs,c.cmax), minI=idxOf(c.freqs,c.cmin);
    const govOpts=c.govs.map(g=>`<option ${g===c.gov?'selected':''}>${g}</option>`).join('');
    const d=document.createElement('div'); d.className='card';
    d.innerHTML=`<h2>${meta.name} <span class="tag">${meta.tag}</span></h2>
      <div class="cur" id="cur${ci}">atual: ${mhzCpu(c.cur)}</div>
      <div class="row"><div class="lbl"><span>Governor</span></div>
        <select id="gov${ci}">${govOpts}</select></div>
      ${freqRow('max'+ci,'Freq. máxima',c.freqs,maxI)}
      ${freqRow('min'+ci,'Freq. mínima',c.freqs,minI)}
      <button class="btn-max" data-cmax="${ci}">⚡ Forçar clock máximo</button>`;
    host.appendChild(d);
    // sincroniza labels + garante min<=max
    const mx=$('#max'+ci), mn=$('#min'+ci);
    mx.oninput=()=>{ $('#max'+ci+'L').textContent=mhzCpu(c.freqs[+mx.value]); if(+mn.value>+mx.value){mn.value=mx.value;$('#min'+ci+'L').textContent=mhzCpu(c.freqs[+mn.value]);} };
    mn.oninput=()=>{ if(+mn.value>+mx.value){mn.value=mx.value;} $('#min'+ci+'L').textContent=mhzCpu(c.freqs[+mn.value]); };
    d.querySelector('[data-cmax]').onclick=()=>{ mx.value=c.freqs.length-1; mn.value=c.freqs.length-1; mx.oninput(); mn.oninput(); toast(meta.name+': clock travado no máximo'); };
  });

  // GPU
  if(gpu && gpu.freqs.length){
    $('#gpuCard').classList.remove('hidden');
    $('#gpuCur').textContent='atual: '+mhzGpu(gpu.cur);
    $('#gpuGov').innerHTML=gpu.govs.map(g=>`<option ${g===gpu.gov?'selected':''}>${g}</option>`).join('');
    const gmx=$('#gpuMax'), gmn=$('#gpuMin');
    gmx.max=gpu.freqs.length-1; gmn.max=gpu.freqs.length-1;
    gmx.value=idxOf(gpu.freqs,gpu.max); gmn.value=idxOf(gpu.freqs,gpu.min);
    const upd=()=>{ $('#gpuMaxL').textContent=mhzGpu(gpu.freqs[+gmx.value]); $('#gpuMinL').textContent=mhzGpu(gpu.freqs[+gmn.value]); };
    gmx.oninput=()=>{ if(+gmn.value>+gmx.value)gmn.value=gmx.value; upd(); };
    gmn.oninput=()=>{ if(+gmn.value>+gmx.value)gmn.value=gmx.value; upd(); };
    upd();
    $('[data-gpumax]').onclick=()=>{ gmx.value=gpu.freqs.length-1; gmn.value=gpu.freqs.length-1; upd(); toast('GPU: clock travado no máximo'); };
  }

  // toggles do conf
  if(conf.APPLY_ZRAM!==undefined) $('#tZram').checked=conf.APPLY_ZRAM!=='0';
  if(conf.APPLY_VM!==undefined) $('#tVm').checked=conf.APPLY_VM!=='0';
  if(conf.APPLY_SCHEDUTIL!==undefined) $('#tSched').checked=conf.APPLY_SCHEDUTIL!=='0';

  // Extras: estado vivo (conf tem prioridade se existir)
  const tOn = conf.TOUCH_480!==undefined ? conf.TOUCH_480!=='0' : touchVal!=='0';
  $('#xTouch').checked=tOn;
  const thOn = conf.THERMAL!==undefined ? conf.THERMAL!=='off' : thermalMode!=='disabled';
  $('#xThermal').checked=thOn;
  updThermalSub();
  $('#xThermal').onchange=updThermalSub;
}
function updThermalSub(){
  const on=$('#xThermal').checked;
  const el=$('#xThermalSub');
  if(on){ el.textContent='ligado = protege contra calor (recomendado)'; el.style.color=''; }
  else  { el.textContent='⚠ DESLIGADO — risco de superaquecimento'; el.style.color='var(--danger)'; }
}

/* ---- perfis ---- */
function applyProfile(p){
  clusters.forEach((c,ci)=>{
    const mx=$('#max'+ci), mn=$('#min'+ci), gov=$('#gov'+ci);
    const top=c.freqs.length-1;
    if(p==='performance'){
      if(c.govs.includes('performance')) gov.value='performance';
      mx.value=top; mn.value=0;
    } else if(p==='battery'){
      if(c.govs.includes('schedutil')) gov.value='schedutil';
      // cap leve só no prime (bin mais alto é ineficiente); outros full range
      mx.value = (c.tier==='PRIME' && top>=2) ? top-1 : top;
      mn.value=0;
    } else { // balanced
      if(c.govs.includes('schedutil')) gov.value='schedutil';
      mx.value=top; mn.value=0;
    }
    $('#max'+ci).oninput(); $('#min'+ci).oninput();
  });
  if(gpu){
    const g=$('#gpuGov'), gmx=$('#gpuMax');
    if(p==='performance' && gpu.govs.includes('performance')) g.value='performance';
    else if(gpu.govs.includes('msm-adreno-tz')) g.value='msm-adreno-tz';
    gmx.value=gpu.freqs.length-1; gmx.oninput();
  }
}

/* ---- salvar + aplicar ---- */
function buildConf(prof){
  const L=[]; L.push('PROFILE='+prof);
  clusters.forEach((c,ci)=>{
    L.push(c.tier+'_GOV='+$('#gov'+ci).value);
    L.push(c.tier+'_MAX='+c.freqs[+$('#max'+ci).value]);
    L.push(c.tier+'_MIN='+c.freqs[+$('#min'+ci).value]);
  });
  if(gpu){
    L.push('GPU_GOV='+$('#gpuGov').value);
    L.push('GPU_MAX='+gpu.freqs[+$('#gpuMax').value]);
    L.push('GPU_MIN='+gpu.freqs[+$('#gpuMin').value]);
  }
  L.push('APPLY_ZRAM='+($('#tZram').checked?1:0));
  L.push('APPLY_VM='+($('#tVm').checked?1:0));
  L.push('APPLY_SCHEDUTIL='+($('#tSched').checked?1:0));
  L.push('TOUCH_480='+($('#xTouch').checked?1:0));
  L.push('THERMAL='+($('#xThermal').checked?'on':'off'));
  return L.join('\n')+'\n';
}
async function save(prof){
  const bar=$('#btnApply'); bar.disabled=true; bar.textContent='Aplicando…';
  const text=buildConf(prof).replace(/'/g,"");
  await exec(`cat > ${CONF} <<'EOF'\n${text}EOF`);
  const r=await exec(`sh ${MOD}/apply.sh`);
  bar.disabled=false; bar.textContent='Aplicar';
  if((r.stdout||'').includes('OK')) toast('Aplicado ✓');
  else if((r.stdout||'').includes('BLOCKED')) toast('Bloqueado: kernel incompatível');
  else toast('Falha ao aplicar');
  setTimeout(load,600);
}

/* ---- eventos ---- */
let curProfile='balanced';
document.addEventListener('click',e=>{
  const pb=e.target.closest('[data-p]');
  if(pb){ document.querySelectorAll('#profiles button').forEach(b=>b.classList.remove('active'));
    pb.classList.add('active'); curProfile=pb.dataset.p; applyProfile(curProfile); toast('Perfil: '+pb.textContent); }
});
$('#btnApply').onclick=()=>save(curProfile);
$('#btnReset').onclick=async()=>{
  await exec(`rm -f ${CONF}`);
  clusters.forEach((c,ci)=>{ const mx=$('#max'+ci),mn=$('#min'+ci),g=$('#gov'+ci);
    if(c.govs.includes('schedutil'))g.value='schedutil'; mx.value=c.freqs.length-1; mn.value=0; mx.oninput(); mn.oninput(); });
  if(gpu){ if(gpu.govs.includes('msm-adreno-tz'))$('#gpuGov').value='msm-adreno-tz';
    $('#gpuMax').value=gpu.freqs.length-1; $('#gpuMin').value=0; $('#gpuMax').oninput(); }
  $('#tZram').checked=$('#tVm').checked=$('#tSched').checked=true;
  $('#xTouch').checked=true; $('#xThermal').checked=true; updThermalSub();
  toast('Restaurado (schedutil, full range)');
};

load();
