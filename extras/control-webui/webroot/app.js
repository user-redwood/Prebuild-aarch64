'use strict';
const MOD='/data/adb/modules/prebuild_control';
const CONF='/data/adb/prebuild_control.conf';
const TIERS={LITTLE:{name:'Cluster Pequeno',tag:'4× A55'},BIG:{name:'Cluster Grande',tag:'3× A78'},PRIME:{name:'Cluster Prime',tag:'1× A78'}};
const GB=1073741824;

let clusters=[],gpu=null,conf={},touchVal='1',thermalMode='enabled';
let zram=null,batt=null,feats=[],monTimer=null,curProfile='balanced';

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

/* ---------- carregar estado base ---------- */
async function load(){
  const r=await exec(`sh ${MOD}/info.sh`);
  if(r.errno&&!r.stdout){$('#lockMsg').textContent='Abra este painel pelo app do KernelSU-Next.';showLock();return;}
  clusters=[];gpu=null;conf={};let gate='bad',kver='—';
  r.stdout.split('\n').forEach(l=>{const f=l.split('|');if(!f[0])return;
    if(f[0]==='KVER')kver=f[1];
    else if(f[0]==='GATE')gate=f[1];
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
  renderPanel();
  loadZram();
}
function showLock(){$('#badgeBad').classList.remove('hidden');$('#lock').classList.remove('hidden');
  document.querySelectorAll('.tabview').forEach(s=>s.classList.add('hidden'));$('#bar').classList.add('hidden');}

/* ---------- PAINEL ---------- */
function freqRow(id,label,freqs,v){return `<div class="row"><div class="lbl"><span>${label}</span><span id="${id}L">${mhzCpu(freqs[v])}</span></div><input type="range" id="${id}" min="0" max="${freqs.length-1}" value="${v}"></div>`;}
function renderPanel(){
  $('#tab-panel').classList.remove('hidden');$('#bar').classList.remove('hidden');
  const host=$('#clusters');host.innerHTML='';
  clusters.forEach((c,ci)=>{const m=TIERS[c.tier]||{name:c.tier,tag:''};
    const maxI=idxOf(c.freqs,c.cmax),minI=idxOf(c.freqs,c.cmin);
    const go=c.govs.map(g=>`<option ${g===c.gov?'selected':''}>${g}</option>`).join('');
    const d=document.createElement('div');d.className='card';
    d.innerHTML=`<h2>${m.name} <span class="tag">${m.tag}</span></h2><div class="cur">atual: ${mhzCpu(c.cur)}</div>
      <div class="row"><div class="lbl"><span>Governor</span></div><select id="gov${ci}">${go}</select></div>
      ${freqRow('max'+ci,'Freq. máxima',c.freqs,maxI)}${freqRow('min'+ci,'Freq. mínima',c.freqs,minI)}
      <button class="btn-max" data-cmax="${ci}">⚡ Forçar clock máximo</button>`;
    host.appendChild(d);
    const mx=$('#max'+ci),mn=$('#min'+ci);
    mx.oninput=()=>{$('#max'+ci+'L').textContent=mhzCpu(c.freqs[+mx.value]);if(+mn.value>+mx.value){mn.value=mx.value;$('#min'+ci+'L').textContent=mhzCpu(c.freqs[+mn.value]);}};
    mn.oninput=()=>{if(+mn.value>+mx.value)mn.value=mx.value;$('#min'+ci+'L').textContent=mhzCpu(c.freqs[+mn.value]);};
    d.querySelector('[data-cmax]').onclick=()=>{mx.value=c.freqs.length-1;mn.value=c.freqs.length-1;mx.oninput();mn.oninput();toast(m.name+': clock no máximo');};
  });
  if(gpu&&gpu.freqs.length){$('#gpuCard').classList.remove('hidden');
    $('#gpuCur').textContent='atual: '+mhzGpu(gpu.cur);
    $('#gpuGov').innerHTML=gpu.govs.map(g=>`<option ${g===gpu.gov?'selected':''}>${g}</option>`).join('');
    const gmx=$('#gpuMax'),gmn=$('#gpuMin');gmx.max=gpu.freqs.length-1;gmn.max=gpu.freqs.length-1;
    gmx.value=idxOf(gpu.freqs,gpu.max);gmn.value=idxOf(gpu.freqs,gpu.min);
    const u=()=>{$('#gpuMaxL').textContent=mhzGpu(gpu.freqs[+gmx.value]);$('#gpuMinL').textContent=mhzGpu(gpu.freqs[+gmn.value]);};
    gmx.oninput=()=>{if(+gmn.value>+gmx.value)gmn.value=gmx.value;u();};gmn.oninput=()=>{if(+gmn.value>+gmx.value)gmn.value=gmx.value;u();};u();
    $('[data-gpumax]').onclick=()=>{gmx.value=gpu.freqs.length-1;gmn.value=gpu.freqs.length-1;u();toast('GPU: clock no máximo');};
  }
  if(conf.APPLY_ZRAM!==undefined)$('#tZram').checked=conf.APPLY_ZRAM!=='0';
  if(conf.APPLY_VM!==undefined)$('#tVm').checked=conf.APPLY_VM!=='0';
  if(conf.APPLY_SCHEDUTIL!==undefined)$('#tSched').checked=conf.APPLY_SCHEDUTIL!=='0';
  $('#xTouch').checked=conf.TOUCH_480!==undefined?conf.TOUCH_480!=='0':!String(touchVal).includes('240');
  $('#xThermal').checked=conf.THERMAL!==undefined?conf.THERMAL!=='off':thermalMode!=='disabled';
  updThermalSub();$('#xThermal').onchange=updThermalSub;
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
  $('#zAlgo').innerHTML=algos.map(a=>`<option ${a===zram.algorithm?'selected':''}>${a}</option>`).join('');
  $('#zEnabled').checked=zram.enabled==='1';
  const gbNow=Math.max(1,Math.round((+zram.disksize||0)/GB))||4;
  const zs=$('#zSize');zs.value=Math.min(8,Math.max(1,gbNow));
  $('#zSizeL').textContent=zs.value+' GB';zs.oninput=()=>$('#zSizeL').textContent=zs.value+' GB';
  $('#zramState').textContent=zram.enabled==='1'?'ativo':'inativo';
  $('#zramCur').textContent='atual: '+(Math.round((+zram.disksize||0)/GB*10)/10)+' GB, '+(zram.algorithm||'?');
}
async function applyZram(){
  const b=$('#zApply');b.disabled=true;b.textContent='Aplicando…';
  const en=$('#zEnabled').checked?1:0, al=$('#zAlgo').value, sz=(+$('#zSize').value)*GB;
  await exec(`sh ${MOD}/tweaks/zram.sh save disksize=${sz} algorithm=${al} enabled=${en}`);
  await exec(`sh ${MOD}/tweaks/zram.sh apply_async ${sz} ${al} ${en}`);
  // poll status
  for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,800));
    const s=(await exec(`sh ${MOD}/tweaks/zram.sh status`)).stdout.trim();
    if(s==='ok'){toast('ZRAM aplicado ✓');break;}
    if(s==='error'){toast('Falha no ZRAM');break;}}
  b.disabled=false;b.textContent='Aplicar ZRAM (recria o swap)';loadZram();
}

/* ---------- MONITOR ---------- */
async function pollMon(){
  const r=await exec(`sh ${MOD}/monitor.sh`);
  const cpu=[],temps=[];let g='',b='';
  r.stdout.split('\n').forEach(l=>{const f=l.split('|');
    if(f[0]==='CUR')cpu.push(`<div class="mrow"><span>${(TIERS[f[1]]||{name:f[1]}).name} <small>(${f[3]})</small></span><b>${mhzCpu(+f[2])}</b></div>`);
    else if(f[0]==='GCUR')g=`<div class="mrow"><span>Frequência</span><b>${mhzGpu(+f[1])}</b></div>`+(f[2]?`<div class="mrow"><span>Uso</span><b>${f[2]}%</b></div><div class="bar2"><i style="width:${f[2]}%"></i></div>`:'');
    else if(f[0]==='TEMP')temps.push(`<div class="mrow"><span>${f[1]}</span><b>${(+f[2]/1000).toFixed(1)} °C</b></div>`);
    else if(f[0]==='BATT'){const cur=(+f[3]/1000).toFixed(0);
      b=`<div class="mrow"><span>Nível</span><b>${f[1]}%</b></div><div class="mrow"><span>Status</span><b>${f[4]||'-'}</b></div><div class="mrow"><span>Temp</span><b>${(+f[2]/10).toFixed(1)} °C</b></div><div class="mrow"><span>Corrente</span><b>${cur} mA</b></div>`;}
  });
  $('#monCpu').innerHTML=cpu.join('')||'—';
  $('#monGpu').innerHTML=g||'—';
  $('#monTemp').innerHTML=temps.join('')||'—';
  $('#monBatt').innerHTML=b||'—';
}
function startMon(){pollMon();monTimer=setInterval(pollMon,2000);}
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
  const p=$('#cPause').checked?1:0, l=+$('#cLimit').value;
  await exec(`sh ${MOD}/tweaks/charging.sh save pause=${p} limit=${l}`);
  const r=await exec(`sh ${MOD}/tweaks/charging.sh apply ${p} ${l}`);
  toast((r.stdout||'ok').trim());loadBatt();
}

/* ---------- KERNEL (features) ---------- */
async function loadFeats(){
  const r=await exec(`sh ${MOD}/tweaks/features.sh list`);feats=[];
  r.stdout.split('\n').forEach(l=>{const f=l.split('|');if(f[0]!=='FEAT')return;
    feats.push({id:f[1],label:f[2],type:f[3],avail:f[4]==='1',cur:f[5],opt:f[6]});});
  const host=$('#featList');host.innerHTML='';
  if(!feats.length){host.textContent='Nenhuma função exposta por este kernel.';return;}
  feats.forEach(ft=>{
    const d=document.createElement('div');d.className='feat';
    if(!ft.avail){d.innerHTML=`<div class="f-txt"><b>${ft.label}</b><small>${ft.id}</small></div><span class="na">indisponível</span>`;host.appendChild(d);return;}
    const pairs=(ft.opt||'').split(',').map(x=>x.split(':')).filter(x=>x[0]!=='');
    let offV='0',onV='1',on=ft.cur!=='0'&&ft.cur!=='-1';
    if(ft.type==='keyval'&&pairs.length===2){offV=pairs[0][0];onV=pairs[1][0];on=String(ft.cur)===onV;}
    d.innerHTML=`<div class="f-txt"><b>${ft.label}</b><small>atual: ${ft.cur}</small></div>
      <label class="sw"><input type="checkbox" ${on?'checked':''}><span class="sl"></span></label>`;
    d.querySelector('input').onchange=async e=>{const v=e.target.checked?onV:offV;
      await exec(`sh ${MOD}/tweaks/features.sh set ${ft.id} ${v}`);toast(ft.label+' → '+v);loadFeats();};
    host.appendChild(d);
  });
}

/* ---------- conf principal + aplicar ---------- */
function buildConf(prof){const L=['PROFILE='+prof];
  clusters.forEach((c,ci)=>{L.push(c.tier+'_GOV='+$('#gov'+ci).value);
    L.push(c.tier+'_MAX='+c.freqs[+$('#max'+ci).value]);L.push(c.tier+'_MIN='+c.freqs[+$('#min'+ci).value]);});
  if(gpu){L.push('GPU_GOV='+$('#gpuGov').value);L.push('GPU_MAX='+gpu.freqs[+$('#gpuMax').value]);L.push('GPU_MIN='+gpu.freqs[+$('#gpuMin').value]);}
  L.push('APPLY_ZRAM='+($('#tZram').checked?1:0));L.push('APPLY_VM='+($('#tVm').checked?1:0));L.push('APPLY_SCHEDUTIL='+($('#tSched').checked?1:0));
  L.push('TOUCH_480='+($('#xTouch').checked?1:0));L.push('THERMAL='+($('#xThermal').checked?'on':'off'));
  return L.join('\n')+'\n';}
async function saveMain(prof){const b=$('#btnApply');b.disabled=true;b.textContent='Aplicando…';
  const text=buildConf(prof).replace(/'/g,'');
  await exec(`cat > ${CONF} <<'EOF'\n${text}EOF`);
  const r=await exec(`sh ${MOD}/apply.sh`);b.disabled=false;b.textContent='Aplicar';
  toast((r.stdout||'').includes('OK')?'Aplicado ✓':((r.stdout||'').includes('BLOCKED')?'Kernel incompatível':'Falha'));
  setTimeout(load,600);}
function applyProfile(p){clusters.forEach((c,ci)=>{const mx=$('#max'+ci),mn=$('#min'+ci),g=$('#gov'+ci),top=c.freqs.length-1;
  if(p==='performance'){if(c.govs.includes('performance'))g.value='performance';mx.value=top;mn.value=0;}
  else if(p==='battery'){if(c.govs.includes('schedutil'))g.value='schedutil';mx.value=(c.tier==='PRIME'&&top>=2)?top-1:top;mn.value=0;}
  else{if(c.govs.includes('schedutil'))g.value='schedutil';mx.value=top;mn.value=0;}
  mx.oninput();mn.oninput();});
  if(gpu){const g=$('#gpuGov');if(p==='performance'&&gpu.govs.includes('performance'))g.value='performance';else if(gpu.govs.includes('msm-adreno-tz'))g.value='msm-adreno-tz';$('#gpuMax').value=gpu.freqs.length-1;$('#gpuMax').oninput();}}

/* ---------- abas ---------- */
function switchTab(t){
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));
  document.querySelectorAll('.tabview').forEach(s=>s.classList.add('hidden'));
  $('#tab-'+t).classList.remove('hidden');
  $('#bar').classList.toggle('hidden',t!=='panel');
  stopMon();
  if(t==='monitor')startMon();
  else if(t==='battery')loadBatt();
  else if(t==='kernel')loadFeats();
}

document.addEventListener('click',e=>{
  const tb=e.target.closest('.tabs button');if(tb){switchTab(tb.dataset.tab);return;}
  const pb=e.target.closest('[data-p]');if(pb){document.querySelectorAll('#profiles button').forEach(b=>b.classList.remove('active'));pb.classList.add('active');curProfile=pb.dataset.p;applyProfile(curProfile);toast('Perfil: '+pb.textContent);}
});
$('#btnApply').onclick=()=>saveMain(curProfile);
$('#btnReset').onclick=async()=>{await exec(`rm -f ${CONF}`);
  clusters.forEach((c,ci)=>{const mx=$('#max'+ci),mn=$('#min'+ci),g=$('#gov'+ci);if(c.govs.includes('schedutil'))g.value='schedutil';mx.value=c.freqs.length-1;mn.value=0;mx.oninput();mn.oninput();});
  if(gpu){if(gpu.govs.includes('msm-adreno-tz'))$('#gpuGov').value='msm-adreno-tz';$('#gpuMax').value=gpu.freqs.length-1;$('#gpuMax').oninput();}
  $('#tZram').checked=$('#tVm').checked=$('#tSched').checked=true;$('#xTouch').checked=true;$('#xThermal').checked=true;updThermalSub();
  toast('Restaurado');};
$('#zApply').onclick=applyZram;
$('#cApply').onclick=applyBatt;

load();
