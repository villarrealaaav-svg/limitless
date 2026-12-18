const SYNC_URL='https://mi-horario-3746e-default-rtdb.firebaseio.com/despacho-control/state.json';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=v=>Array.isArray(v)?v:[];
const todayMX=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dayNum=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?Date.UTC(+m[1],+m[2]-1,+m[3])/864e5:null};
const diff=s=>{const a=dayNum(s),b=dayNum(todayMX());return a===null?null:a-b};
const fmt=s=>{const n=dayNum(s);if(n===null)return 'Sin fecha';return new Date(n*864e5).toLocaleDateString('es-MX',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short'})};
const when=s=>{const d=diff(s);if(d===null)return 'Sin fecha';if(d<0)return 'Venció hace '+Math.abs(d)+(Math.abs(d)===1?' día':' días');if(d===0)return 'Hoy';if(d===1)return 'Mañana';return 'En '+d+' días'};
function buildItems(S){
  const casos=arr(S.casos),cm=new Map(casos.map(c=>[c._id,c])),o=[];
  arr(S.comps).forEach(c=>{if(c.est==='hecho')return;const k=cm.get(c.cid);if(k&&k.est==='baja')return;
    o.push({tipo:c.tipo||'Compromiso',t:c.t||'',f:c.f||'',h:c.h||'',resp:c.resp||'',urg:!!c.urg,
      title:k?(k.a||k.d||k.exp):(c.t||'Compromiso'),sub:[c.tipo,c.t,k&&k.exp].filter(Boolean).join(' · ')})});
  arr(S.concil).forEach(c=>{if(c.cerr)return;
    if(c.res===''&&c.aud){const d=diff(c.aud);o.push({tipo:'Conciliación',t:d!==null&&d<0?'Registrar qué pasó en la audiencia':'Audiencia de conciliación',f:c.aud,h:c.h||'',resp:c.resp||'',urg:false,title:c.actor||'Conciliación',sub:'Conciliación · '+(c.centro||'')})}
    if(!c.dem_ok&&(c.res==='nc'||(c.tm&&c.res!=='conc')))o.push({tipo:'Término',t:c.lim?'Presentar la demanda':'Fijar fecha límite de demanda',f:c.lim||'',h:'',resp:c.resp||'',urg:!c.lim,title:c.actor||'Conciliación',sub:'Término · '+(c.centro||'')});
  });
  return o.sort((a,b)=>(a.f||'9999').localeCompare(b.f||'9999')||(a.h||'').localeCompare(b.h||''));
}
function summarize(S){
  const casos=arr(S.casos),items=buildItems(S),tar=arr(S.tar).filter(t=>t.est!=='hecho');
  const dated=items.filter(x=>x.f),personal=arr(S.personal).length?arr(S.personal):['Lic. David','Sarai','Jaxciry','Laura','Luis'];
  const team=personal.map(name=>({name,n:items.filter(x=>x.resp===name).length+tar.filter(t=>t.resp===name).length,
    late:dated.filter(x=>x.resp===name&&diff(x.f)<0).length}));
  return {casos,items,tar,personal,team,
    activos:casos.filter(c=>c.est==='activo').length,
    comps:arr(S.comps).filter(c=>c.est!=='hecho').length,
    concil:arr(S.concil).filter(c=>!c.cerr).length,
    vencidos:dated.filter(x=>diff(x.f)<0),hoy:dated.filter(x=>diff(x.f)===0),
    prox:dated.filter(x=>diff(x.f)>0&&diff(x.f)<=7),
    audiencias:dated.filter(x=>/audiencia|conciliaci/i.test(x.tipo)&&diff(x.f)>=0),
    sinFecha:items.filter(x=>!x.f),sinAsignar:items.filter(x=>!x.resp),
    upcoming:dated.filter(x=>diff(x.f)>=0).slice(0,5)};
}
function itemRow(x){
  const d=diff(x.f),cls=d===null?'gray':d<0?'red':d===0?'red':d<=3?'amber':'blue';
  return `<a class="item" href="despacho-control.html"><span class="dot ${cls}"></span><span class="item-main"><strong>${esc(x.title)}</strong><small>${esc(x.sub||x.t)}</small></span><span class="item-when"><b>${esc(when(x.f))}</b><small>${esc(fmt(x.f))}${x.h?' · '+esc(x.h):''}</small><small>${esc(x.resp||'Sin asignar')}</small></span></a>`;
}
function teamRows(m,max=1){
  const top=Math.max(1,...m.team.map(x=>x.n));
  return m.team.map(x=>`<div class="team-row"><span class="avatar">${esc(x.name.replace('Lic. ','').slice(0,1))}</span><span class="team-name">${esc(x.name)}${x.late?` <em>${x.late} vencido${x.late===1?'':'s'}</em>`:''}</span><span class="bar"><i style="width:${Math.round(x.n/top*100)}%"></i></span><b>${x.n}</b></div>`).join('')+
   `<div class="team-row muted-row"><span class="avatar ghost">?</span><span class="team-name">Sin asignar</span><span class="bar"><i style="width:${Math.round(m.sinAsignar.length/Math.max(top,m.sinAsignar.length,1)*100)}%"></i></span><b>${m.sinAsignar.length}</b></div>`;
}
function render(S){
  const m=summarize(S),view=document.body.dataset.view;
  document.querySelectorAll('[data-kpi]').forEach(el=>{
    const k=el.dataset.kpi;
    el.textContent={expedientes:m.casos.length,activos:m.activos,compromisos:m.comps,conciliaciones:m.concil,
      vencidos:m.vencidos.length,hoy:m.hoy.length,prox:m.prox.length,audiencias:m.audiencias.length,
      tareas:m.tar.length,sinFecha:m.sinFecha.length,sinAsignar:m.sinAsignar.length,equipo:m.personal.length}[k]??'—';
  });
  const up=$('#upcoming'); if(up)up.innerHTML=m.upcoming.length?m.upcoming.map(itemRow).join(''):'<p class="empty">Sin compromisos próximos con fecha.</p>';
  const fill=(id,list,empty,limit)=>{const el=$(id);if(el)el.innerHTML=list.length?list.slice(0,limit).map(itemRow).join(''):'<p class="empty">'+empty+'</p>'};
  const lim=view==='tv'?8:5;
  fill('#overdue',m.vencidos,'Nada atrasado. 🎉',lim);
  fill('#todayList',m.hoy,'Nada para hoy.',lim);
  fill('#future',m.items.filter(x=>x.f&&diff(x.f)>0),'Sin pendientes futuros con fecha.',view==='tv'?8:6);
  const team=$('#team'); if(team)team.innerHTML=teamRows(m);
  const next=$('#nextOne');
  if(next){const x=m.vencidos[0]||m.hoy[0]||m.upcoming[0];
    next.innerHTML=x?`<span class="next-label">${m.vencidos.length?'Atender primero':'Siguiente compromiso'}</span><strong>${esc(x.title)}</strong><small>${esc(x.sub||x.t)} · ${esc(when(x.f))}${x.h?' · '+esc(x.h):''}</small>`:'<span class="next-label">Despacho al día</span><strong>Sin compromisos próximos</strong><small>Todo con fecha está atendido.</small>';}
  const status=$('#syncStatus');
  if(status){const t=S.updatedAt?new Date(S.updatedAt).toLocaleString('es-MX',{timeZone:'America/Mexico_City',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',second:'2-digit'}):'ahora';
    status.innerHTML=`<span class="live-dot"></span> En vivo · actualizado ${esc(t)}`;}
  document.body.classList.add('ready');
}
let lastUpdatedAt=-1,loading=false;
async function load(force){
  if(loading&&!force)return;loading=true;
  try{const r=await fetch(SYNC_URL+'?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;const o=await r.json();
    if(force||(o&&o.updatedAt!==lastUpdatedAt)){lastUpdatedAt=o?o.updatedAt:-1;render(o||{})}}
  catch(e){const s=$('#syncStatus');if(s)s.innerHTML='<span class="live-dot off"></span> Sin conexión · reintentando…';}
  loading=false;
}
/* Escucha en vivo de Firebase: cualquier cambio en lap, cel o tablet llega al momento. */
let streamTimer=null;
function scheduleLoad(){clearTimeout(streamTimer);streamTimer=setTimeout(()=>load(true),120)}
async function listenLive(){
  try{
    const r=await fetch(SYNC_URL,{headers:{'Accept':'text/event-stream'},cache:'no-store'});
    if(!r.ok||!r.body)throw 0;
    const reader=r.body.getReader(),dec=new TextDecoder();let buf='';
    for(;;){const{done,value}=await reader.read();if(done)break;
      buf+=dec.decode(value,{stream:true});
      let i;while((i=buf.indexOf('\n\n'))>=0){const ev=buf.slice(0,i);buf=buf.slice(i+2);
        if(/^event:\s*(put|patch)/m.test(ev))scheduleLoad();}}
  }catch(e){}
  setTimeout(listenLive,3000);
}
function tickClock(){const c=$('#tvClock'),d=$('#tvDate');if(!c)return;const n=new Date();
  c.textContent=n.toLocaleTimeString('es-MX',{timeZone:'America/Mexico_City',hour:'2-digit',minute:'2-digit'});
  if(d)d.textContent=n.toLocaleDateString('es-MX',{timeZone:'America/Mexico_City',weekday:'long',day:'numeric',month:'long'});}
tickClock();setInterval(tickClock,10000);
let deferredInstall=null;
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
document.querySelectorAll('[data-install]').forEach(b=>b.hidden=!!standalone);
addEventListener('appinstalled',()=>document.querySelectorAll('[data-install]').forEach(b=>b.hidden=true));
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;document.querySelectorAll('[data-install]').forEach(b=>b.hidden=false)});
document.addEventListener('click',async e=>{if(e.target.closest('#syncStatus'))load(true);
  const b=e.target.closest('[data-install]');if(!b)return;
  if(deferredInstall){deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;b.hidden=true;}
  else{const h=$('#installHelp');if(h){h.hidden=false;h.scrollIntoView({behavior:'smooth',block:'center'})}}
});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
load(true);listenLive();setInterval(()=>load(),2500);addEventListener('focus',()=>load(true));addEventListener('online',()=>load(true));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load(true)});
