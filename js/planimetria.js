/* Planimetria navigabile di Verdi8.
   I contorni delle stanze arrivano dalla pagina (window.V8FP), in pixel dell'immagine della pianta.
   In pagina: tocchi o passi sopra una stanza e si accende. A schermo intero: zoom (rotella, pizzico,
   doppio tocco, pulsanti), trascinamento, e la stanza scelta viene inquadrata. */
(function(){
"use strict";
var D=window.V8FP,host=document.getElementById('fp');if(!D||!host)return;
var REDUCE=matchMedia('(prefers-reduced-motion: reduce)').matches;
var NS='http://www.w3.org/2000/svg',UID='fpm'+Math.random().toString(36).slice(2,7);
var P=null,pi=0,act=-1,locked=false,full=false,touched=false,tourT=null;
var V={s:1,x:0,y:0},G={ox:0,oy:0,ww:0,wh:0,f:1,SW:0,SH:0};

function el(t,c,h){var e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e}
function sv(t,a){var e=document.createElementNS(NS,t);for(var k in a)e.setAttribute(k,a[k]);return e}
var ICO={
  max:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  plus:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  minus:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
  fit:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5M9 12h6"/></svg>',
  x:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
};

/* struttura */
host.innerHTML='';
var tabs=null,TB=[];
if(D.plans.length>1){tabs=el('div','fp-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Piani');
  D.plans.forEach(function(p,i){var b=el('button','fp-tab');b.type='button';b.setAttribute('role','tab');b.textContent=p.label;
    b.addEventListener('click',function(){setPlan(i)});tabs.appendChild(b);TB.push(b)});host.appendChild(tabs)}
var stage=el('div','fp-stage'),world=el('div','fp-world'),img=document.createElement('img');
img.decoding='async';img.draggable=false;
var svg=sv('svg',{'aria-hidden':'true',preserveAspectRatio:'none'});
var defs=sv('defs',{}),mask=sv('mask',{id:UID,maskUnits:'userSpaceOnUse'}),mrect=sv('rect',{fill:'#fff'}),hole=sv('path',{fill:'#000'});
mask.appendChild(mrect);mask.appendChild(hole);defs.appendChild(mask);svg.appendChild(defs);
var dim=sv('rect',{'class':'fp-dim',mask:'url(#'+UID+')'}),hit=sv('g',{'class':'fp-hit'}),edge=sv('path',{'class':'fp-edge',pathLength:'1'});
/* ombra della stanza sollevata */
var blur=sv('filter',{id:UID+'b',x:'-20%',y:'-20%',width:'140%',height:'140%'});blur.appendChild(sv('feGaussianBlur',{stdDeviation:'16'}));defs.appendChild(blur);
var shad=sv('path',{'class':'fp-shad',filter:'url(#'+UID+'b)'});
svg.appendChild(dim);svg.appendChild(shad);svg.appendChild(hit);svg.appendChild(edge);
/* 3D: la pianta si inclina e la stanza scelta si alza come un blocco (strati sovrapposti + la sua immagine in cima) */
var tilt=el('div','fp-tilt'),lift=el('div','fp-lift'),SL=[],NS3=9,CID=UID+'c';
for(var z=1;z<=NS3;z++){var ss=sv('svg',{preserveAspectRatio:'none'});ss.appendChild(sv('path',{'class':'fp-slab'}));ss.style.setProperty('--z',(z/NS3).toFixed(3));lift.appendChild(ss);SL.push(ss)}
var top3=sv('svg',{preserveAspectRatio:'none','class':'fp-top3'}),clip=sv('clipPath',{id:CID}),cpath=sv('path',{}),timg=sv('image',{'clip-path':'url(#'+CID+')',preserveAspectRatio:'none',x:0,y:0}),tedge=sv('path',{'class':'fp-tedge'});
var tdefs=sv('defs',{});clip.appendChild(cpath);tdefs.appendChild(clip);top3.appendChild(tdefs);top3.appendChild(timg);top3.appendChild(tedge);top3.style.setProperty('--z','1');lift.appendChild(top3);SL.push(top3);
tilt.appendChild(img);tilt.appendChild(svg);tilt.appendChild(lift);world.appendChild(tilt);stage.appendChild(world);
var tip=el('div','fp-tip','<b></b><em></em><span></span>');tip.setAttribute('aria-hidden','true');stage.appendChild(tip);
var hint=el('div','fp-hint','<i></i>Tocca una stanza');stage.appendChild(hint);
var maxb=el('button','fp-max',ICO.max);maxb.type='button';maxb.setAttribute('aria-label','Apri la planimetria a schermo intero');stage.appendChild(maxb);
var zoom=el('div','fp-zoom');
[['plus','Ingrandisci',function(){zoomBy(1.6)}],['minus','Riduci',function(){zoomBy(1/1.6)}],['fit','Vedi tutta la pianta',function(){fit(true)}]].forEach(function(z){
  var b=el('button','',ICO[z[0]]);b.type='button';b.setAttribute('aria-label',z[1]);b.addEventListener('click',z[2]);zoom.appendChild(b)});
stage.appendChild(zoom);
var live=el('p','');live.setAttribute('aria-live','polite');live.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
var chips=el('div','fp-rooms');chips.setAttribute('aria-label','Stanze');
host.appendChild(stage);host.appendChild(chips);host.appendChild(live);

/* schermo intero */
var dlg=el('dialog','fp-x');dlg.setAttribute('aria-label','Planimetria di '+D.name);
var xh=el('div','fp-xh','<h2>Planimetria<span>'+D.name+'</span></h2>'),xb=el('div','fp-xb');
var close=el('button','fp-close',ICO.x);close.type='button';close.setAttribute('aria-label','Chiudi');
xh.appendChild(close);dlg.appendChild(xh);dlg.appendChild(xb);document.body.appendChild(dlg);
var openBtn=document.querySelector('.fp-open');

/* utilità di forma */
function dOf(r){return r.p.map(function(q){var s='';for(var i=0;i<q.length;i+=2)s+=(i?'L':'M')+q[i]+' '+q[i+1];return s+'Z'}).join('')}
function box(r){var a=1e9,b=1e9,c=-1e9,d=-1e9;r.p.forEach(function(q){for(var i=0;i<q.length;i+=2){a=Math.min(a,q[i]);c=Math.max(c,q[i]);b=Math.min(b,q[i+1]);d=Math.max(d,q[i+1])}});return{x0:a,y0:b,x1:c,y1:d}}
/* punto per l'etichetta: centro del pezzo più grande della stanza */
function anchor(r){var best=null,ba=-1;r.p.forEach(function(q){var a=1e9,b=1e9,c=-1e9,d=-1e9;for(var i=0;i<q.length;i+=2){a=Math.min(a,q[i]);c=Math.max(c,q[i]);b=Math.min(b,q[i+1]);d=Math.max(d,q[i+1])}
  var A=(c-a)*(d-b);if(A>ba){ba=A;best={x:(a+c)/2,y:(b+d)/2}}});return best}

function setPlan(i){pi=i;P=D.plans[i];
  TB.forEach(function(b,k){b.setAttribute('aria-selected',k===i?'true':'false')});
  img.src=P.img;img.alt='Planimetria di '+D.name+(D.plans.length>1?', '+P.label.toLowerCase():'');
  SL.concat([svg]).forEach(function(x){x.setAttribute('viewBox','0 0 '+P.w+' '+P.h)});
  timg.setAttribute('href',P.img);timg.setAttribute('width',P.w);timg.setAttribute('height',P.h);
  [mrect,dim].forEach(function(r){r.setAttribute('width',P.w);r.setAttribute('height',P.h)});
  if(!full)stage.style.aspectRatio=P.w+' / '+P.h;
  hit.innerHTML='';chips.innerHTML='';
  P.rooms.forEach(function(r,k){
    var p=sv('path',{d:dOf(r)});hit.appendChild(p);
    p.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse'&&!locked&&!drag.on){stopTour();select(k)}});
    p.addEventListener('pointerleave',function(e){if(e.pointerType==='mouse'&&!locked&&!drag.on)select(-1)});
    p.addEventListener('click',function(e){e.stopPropagation();if(drag.moved)return;pick(k)});
    var c=el('button','fp-chip','<i></i>'+r.n+(lab(r)?' <small>'+lab(r)+'</small>':''));c.type='button';c.setAttribute('aria-pressed','false');
    c.addEventListener('click',function(){pick(k)});
    c.addEventListener('mouseenter',function(){if(!locked){stopTour();select(k)}});
    c.addEventListener('mouseleave',function(){if(!locked)select(-1)});
    chips.appendChild(c)});
  locked=false;select(-1);V={s:1,x:0,y:0};layout()}

function pick(k){touched=true;stopTour();stage.classList.add('used');
  if(locked&&act===k){locked=false;select(-1);fit(true);return}
  locked=true;select(k,true)}

function lab(r){return r.m||(r.a?'circa '+r.a+' m²':'')}
function select(k,fly){var was=act;act=k;var r=k>=0?P.rooms[k]:null,up=!!r&&locked;
  stage.classList.toggle('on',!!r);
  if(up){var dd=dOf(r),an=anchor(r);SL.forEach(function(x){x.querySelector('path:not(.fp-tedge)')&&x.querySelector('path').setAttribute('d',dd)});
    cpath.setAttribute('d',dd);tedge.setAttribute('d',dd);shad.setAttribute('d',dd);
    tilt.style.transformOrigin=(an.x*G.f)+'px '+(an.y*G.f)+'px';
    if(was!==k&&!REDUCE){lift.classList.add('reset');void lift.offsetWidth;lift.classList.remove('reset')}}
  var wasUp=stage.classList.contains('lift');stage.classList.toggle('lift',up);if(up!==wasUp||up&&was!==k)track(950);
  [].forEach.call(chips.children,function(c,i){c.setAttribute('aria-pressed',i===k&&locked?'true':'false')});
  if(!r){hole.setAttribute('d','');edge.setAttribute('d','');tip.classList.remove('on');return}
  var d=dOf(r);hole.setAttribute('d',up?'':d);edge.setAttribute('d',d);
  if(was!==k&&!REDUCE){edge.classList.remove('draw');void edge.getBoundingClientRect();edge.classList.add('draw')}
  tip.children[0].textContent=r.n;tip.children[1].textContent=lab(r);tip.children[2].textContent=r.s||'';
  tip.classList.add('on');
  if(locked){live.textContent=[r.n,lab(r),r.s].filter(Boolean).join(', ');
    if(full){var c=chips.children[k];chips.scrollTo({left:c.offsetLeft-(chips.clientWidth-c.offsetWidth)/2,behavior:REDUCE?'auto':'smooth'})}}
  if(fly)flyTo(r);else place()}

/* geometria: la pianta sta tutta nel riquadro, poi zoom e spostamento sopra */
function layout(){if(!P)return;var SW=stage.clientWidth,SH=stage.clientHeight;if(!SW||!SH)return;
  var pad=full?12:14,f=Math.min((SW-pad*2)/P.w,(SH-pad*2)/P.h);
  G={SW:SW,SH:SH,f:f,ww:P.w*f,wh:P.h*f,ox:(SW-P.w*f)/2,oy:(SH-P.h*f)/2};
  lift.style.setProperty('--H',Math.round(Math.max(G.ww,G.wh)*.05)+'px');
  if(act>=0){var an=anchor(P.rooms[act]);tilt.style.transformOrigin=(an.x*G.f)+'px '+(an.y*G.f)+'px'}
  world.style.width=G.ww+'px';world.style.height=G.wh+'px';world.style.left=G.ox+'px';world.style.top=G.oy+'px';
  clamp();apply()}
function clamp(){var w=G.ww*V.s,h=G.wh*V.s;
  V.x=w<=G.SW?(G.SW-w)/2-G.ox:Math.min(-G.ox,Math.max(G.SW-G.ox-w,V.x));
  V.y=h<=G.SH?(G.SH-h)/2-G.oy:Math.min(-G.oy,Math.max(G.SH-G.oy-h,V.y))}
function apply(){world.style.transform='translate('+V.x+'px,'+V.y+'px) scale('+V.s+')';place()}
/* l'etichetta sta sopra la stanza (o sotto, se sopra non c'è spazio) per non coprirla */
function track(ms){var t0=performance.now();(function f(){place();if(performance.now()-t0<ms)requestAnimationFrame(f)})()}
function place(){if(act<0||!P)return;
  if(stage.classList.contains('lift')){var sr=stage.getBoundingClientRect(),er=tedge.getBoundingClientRect(),w2=tip.offsetWidth/2+8,h2=tip.offsetHeight/2+8;
    var ty=er.top-sr.top-h2;if(ty<h2)ty=er.bottom-sr.top+h2;
    tip.style.left=Math.max(w2,Math.min(G.SW-w2,(er.left+er.right)/2-sr.left))+'px';tip.style.top=Math.max(h2,Math.min(G.SH-h2,ty))+'px';return}
  var r=P.rooms[act],a=anchor(r),b=box(r),k=G.f*V.s;
  var tw=tip.offsetWidth/2+8,th=tip.offsetHeight/2+8;
  var x=G.ox+V.x+a.x*k,top=G.oy+V.y+b.y0*k,bot=G.oy+V.y+b.y1*k;
  var y=top-th>=th?top-th:(bot+th<=G.SH-th?bot+th:G.oy+V.y+a.y*k);
  tip.style.left=Math.max(tw,Math.min(G.SW-tw,x))+'px';tip.style.top=Math.max(th,Math.min(G.SH-th,y))+'px'}
function animate(fn){if(REDUCE){fn();return}world.classList.add('fly');tip.style.transition='opacity .2s, left .75s cubic-bezier(.16,1,.3,1), top .75s cubic-bezier(.16,1,.3,1)';fn();
  clearTimeout(animate.t);animate.t=setTimeout(function(){world.classList.remove('fly');tip.style.transition=''},780)}
function flyTo(r){var b=box(r),bw=(b.x1-b.x0)*G.f,bh=(b.y1-b.y0)*G.f;
  var q=full?.6:.42,s=Math.max(1,Math.min(full?4:2.2,Math.min(G.SW*q/bw,G.SH*q/bh)));
  animate(function(){V.s=s;V.x=G.SW/2-G.ox-(b.x0+b.x1)/2*G.f*s;V.y=G.SH/2-G.oy-(b.y0+b.y1)/2*G.f*s;clamp();apply()})}
function fit(an){var go=function(){V={s:1,x:0,y:0};clamp();apply()};an?animate(go):go()}
function zoomAt(px,py,ns){ns=Math.max(1,Math.min(6,ns));var u=(px-G.ox-V.x)/V.s,v=(py-G.oy-V.y)/V.s;
  V.x=px-G.ox-u*ns;V.y=py-G.oy-v*ns;V.s=ns;clamp();apply()}
function zoomBy(k){animate(function(){zoomAt(G.SW/2,G.SH/2,V.s*k)})}

/* trascinamento e pizzico (solo a schermo intero) */
var PT={},drag={on:false,moved:false,x:0,y:0,d:0,s:1};
function pts(){return Object.keys(PT).map(function(k){return PT[k]})}
function local(e){var r=stage.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
stage.addEventListener('pointerdown',function(e){touched=true;stopTour();if(!full)return;
  if(e.target.closest('button'))return;
  PT[e.pointerId]=local(e);try{stage.setPointerCapture(e.pointerId)}catch(_){}
  var p=pts();drag.on=true;drag.moved=false;
  if(p.length===1){drag.x=p[0].x-V.x;drag.y=p[0].y-V.y}
  else if(p.length===2){drag.d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);drag.s=V.s;drag.mx=(p[0].x+p[1].x)/2;drag.my=(p[0].y+p[1].y)/2}});
stage.addEventListener('pointermove',function(e){if(!full||!PT[e.pointerId])return;var o=PT[e.pointerId],n=local(e);
  if(Math.abs(n.x-o.x)+Math.abs(n.y-o.y)>0)PT[e.pointerId]=n;var p=pts();
  if(p.length===1){var nx=p[0].x-drag.x,ny=p[0].y-drag.y;if(!drag.moved&&Math.hypot(nx-V.x,ny-V.y)<6)return;
    drag.moved=true;stage.classList.add('drag');V.x=nx;V.y=ny;clamp();apply()}
  else if(p.length===2){drag.moved=true;var d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),mx=(p[0].x+p[1].x)/2,my=(p[0].y+p[1].y)/2;
    V.x+=mx-drag.mx;V.y+=my-drag.my;drag.mx=mx;drag.my=my;zoomAt(mx,my,drag.s*d/drag.d)}});
function up(e){delete PT[e.pointerId];var p=pts();
  if(p.length===1){drag.x=p[0].x-V.x;drag.y=p[0].y-V.y}
  if(!p.length){drag.on=false;stage.classList.remove('drag');setTimeout(function(){drag.moved=false},0)}}
stage.addEventListener('pointerup',up);stage.addEventListener('pointercancel',up);
stage.addEventListener('wheel',function(e){if(!full)return;e.preventDefault();var p=local(e);zoomAt(p.x,p.y,V.s*Math.exp(-e.deltaY*.0016))},{passive:false});
stage.addEventListener('dblclick',function(e){if(e.target.closest('button'))return;
  if(!full){openFull();return}var p=local(e);animate(function(){V.s>2.2?(V={s:1,x:0,y:0},clamp(),apply()):zoomAt(p.x,p.y,V.s*2)})});
/* tocco fuori dalle stanze: spegne */
stage.addEventListener('click',function(e){if(drag.moved||e.target.closest('button'))return;if(locked){locked=false;select(-1);fit(true)}});

/* apertura e chiusura */
function openFull(){if(full)return;stopTour();full=true;
  if(tabs)xh.insertBefore(tabs,close);xb.appendChild(stage);xb.appendChild(chips);
  stage.style.aspectRatio='';document.documentElement.classList.add('fp-lock');
  if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');
  V={s:1,x:0,y:0};requestAnimationFrame(function(){layout();if(act>=0&&locked)flyTo(P.rooms[act])});close.focus()}
function closeFull(){if(!full)return;full=false;
  if(dlg.open&&dlg.close)dlg.close();else dlg.removeAttribute('open');
  document.documentElement.classList.remove('fp-lock');
  if(tabs)host.insertBefore(tabs,host.firstChild);host.insertBefore(stage,live);host.insertBefore(chips,live);
  stage.style.aspectRatio=P.w+' / '+P.h;V={s:1,x:0,y:0};layout();(openBtn||maxb).focus()}
maxb.addEventListener('click',function(e){e.stopPropagation();openFull()});
if(openBtn)openBtn.addEventListener('click',openFull);
close.addEventListener('click',closeFull);
dlg.addEventListener('close',closeFull);
dlg.addEventListener('cancel',function(e){e.preventDefault();closeFull()});

/* giro di presentazione: la prima volta che la pianta entra in vista le stanze si accendono una dopo l'altra */
function stopTour(){clearTimeout(tourT);tourT=null}
function tour(k){if(touched||full)return;if(k>=P.rooms.length){select(-1);return}select(k);tourT=setTimeout(function(){tour(k+1)},1150)}
if(!REDUCE&&'IntersectionObserver' in window){var tio=new IntersectionObserver(function(es){if(es[0].isIntersecting){tio.disconnect();tourT=setTimeout(function(){tour(0)},500)}},{threshold:.65});tio.observe(stage)}

/* i collegamenti alla pianta (galleria, menu, scheda "Planimetria") scorrono fin lì e sollevano la prima stanza */
var sec=document.getElementById('planimetria');
[].forEach.call(document.querySelectorAll('a[href="#planimetria"]'),function(a){
  a.addEventListener('pointerdown',function(e){e.stopPropagation()});
  a.addEventListener('click',function(e){if(!sec)return;e.preventDefault();e.stopPropagation();touched=true;stopTour();
    var y=sec.getBoundingClientRect().top+scrollY-(innerWidth>900?100:88);
    scrollTo({top:Math.max(0,y),behavior:REDUCE?'auto':'smooth'});
    history.replaceState(null,'','#planimetria');
    setTimeout(function(){if(!locked&&!full){stage.classList.add('used');locked=true;select(0,true)}},REDUCE?0:750)})});

if('ResizeObserver' in window)new ResizeObserver(function(){layout()}).observe(stage);else addEventListener('resize',layout);
setPlan(0);
})();
