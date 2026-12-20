/* Gestor del escritorio y de las ventanas. No hay peticiones a un servidor de datos. */
(() => {
  "use strict";
  let d=window.PORTFOLIO;
  const {esc,src,path,validLink,info,build,mailto}=window.Vistas;
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const mesa=$("#mesa"), tray=$("#bandeja"),note=$("#nota"),menu=$("#menu"),bar=$("#barra"),icons=$("#iconos");
  const isEditor=window.parent!==window && location.hash==="#vista-editor";
  const send=message=>{if(isEditor)parent.postMessage({carla:true,...message},"*")};
  const small=()=>matchMedia("(max-width: 700px), (max-aspect-ratio: 4/5)").matches;
  const width=()=>document.documentElement.clientWidth, height=()=>document.documentElement.clientHeight;
  const clamp=(val,a,b)=>Math.max(a,Math.min(val,b));
  const pct=(n,total)=>Math.round(n/total*10000)/100;
  const px=n=>Math.round(n)+"px";
  const windows=new Map();
  let active=null, z=20, uid=0, toastId, expanded="", moveHistory=[], prefs={}, iconZ=1;
  let hideNote=false, scale=1, noMotion=false, lastTarget=null;
  const storageKey="mesa-v2:"+location.pathname;
  function toast(msg){
    const out=$("#aviso");out.textContent=msg;out.classList.add("on");
    clearTimeout(toastId);toastId=setTimeout(()=>out.classList.remove("on"),2600)
  }
  function savePrefs(){
    if(!isEditor)try{localStorage.setItem(storageKey,JSON.stringify(prefs))}catch{}
  }
  if(!isEditor)try{prefs=JSON.parse(localStorage.getItem(storageKey))||{}}catch{}
  function time(){
    const fmt=(opts)=>new Date().toLocaleString("es-ES",{timeZone:"Europe/Madrid",...opts});
    const day=fmt({day:"numeric",month:"long",weekday:"long"}).replace(",","");
    $("#reloj").innerHTML=`<span>${day[0].toUpperCase()+day.slice(1)}</span>${fmt({hour:"2-digit",minute:"2-digit",hour12:false})}`;
    $("#reloj").title="Hora de Madrid";
  }
  function theme(){
    const e=d.estilo, s=document.documentElement.style, bg=$("#fondo");
    const vars={nota:e.color,etiqueta:e.texto,barra:e.barra,escala:clamp(e.escala,60,150)*scale/100};
    for(const [key,value] of Object.entries(vars))s.setProperty("--"+key,value);
    s.setProperty("--fuente",["DM Sans","Arial","Georgia","Courier New"].includes(e.fuente)?e.fuente:"Arial");
    document.body.classList.toggle("quieto",!e.movimiento||noMotion);
    bg.style.backgroundColor=e.colorFondo;
    bg.style.filter=e.fondo==="recursos/fondo/rocas.jpg"?"brightness(.899)":"none";
    bg.style.backgroundImage=path(e.fondo)?'url("'+path(e.fondo)+'")':"none";
    const title=d.perfil.nombre+" · Portfolio";
    document.title=title;$("#titulo").textContent=title;
    $('meta[name="description"]').content=[d.perfil.nombre,d.perfil.titulo,d.perfil.subtitulo].join(" · ");
  }
  const action=i=>i.destino||i.id;
  const external=i=>action(i)==="linkedin"?validLink(d.perfil.linkedin):action(i)==="enlace"?validLink(i.url):"";
  const shown=i=>i.visible&&(action(i)!=="linkedin"||validLink(d.perfil.linkedin)||isEditor);
  function runIcon(i){
    const target=action(i),url=external(i);
    if(url){window.open(url,"_blank","noopener,noreferrer");return}
    if(target==="enlace"||target==="linkedin"){toast("Completa la dirección HTTPS en el editor.");return}
    if(target==="propia")return open("propia",{icono:i});
    if(target==="vlog")return open("archivo");
    if(target==="archivo"||target==="formacion")return open(target);
    return open(target);
  }
  function paint(){
    theme();time();paintMenu();
    const mail=d.perfil.correo;
    const link=mail ? `<a href="${esc(mailto(mail))}">${esc(mail)}</a>`:"";
    note.innerHTML=`<div>${esc(d.estilo.nota).replaceAll("{correo}",link)}<span class="cursor" aria-hidden="true"></span></div>`;
    note.hidden=!d.estilo.mostrarNota||hideNote;
    icons.innerHTML="";
    const visibles=d.iconos.filter(shown);
    for(const i of visibles){
      const ext=external(i), el=document.createElement(ext?"a":"button");
      el.className="archivo";el.dataset.id=i.id;
      if(ext){el.href=ext;el.target="_blank";el.rel="noopener noreferrer"}
      el.setAttribute("aria-label",i.nombre);
      el.innerHTML=`<span class="dibujo"><img draggable="false" alt="" src="${src(i.imagen)}"></span><span class="nombre">${esc(i.nombre)}</span>`;
      icons.append(el);el.ondragstart=()=>false;
      if(!ext)el.onclick=()=>runIcon(i);
      moveable(el,i.id);
    }
    arrange();
  }
  function rect(id){
    if(id==="nota")return {x:d.estilo.notaX,y:d.estilo.notaY};
    return d.iconos.find(i=>i.id===id);
  }
  function place(el,id,x,y){
    const isNote=id==="nota",w=el.offsetWidth,h=el.offsetHeight;
    const offX=isNote?0:w/2,offY=isNote?0:el.firstElementChild.offsetHeight/2;
    const l=clamp(x/100*width()-offX,3,width()-w-3),t=clamp(y/100*height()-offY,small()?7:bar.offsetHeight+6,height()-h-(small()?44:6));
    el.style.left=px(l);el.style.top=px(t);
    return {x:pct(l+offX,width()),y:pct(t+offY,height())};
  }
  const posKey=id=>(small()?"m-":"d-")+id;
  function current(el,id){
    let pos=prefs[posKey(id)];
    if(!pos||!Number.isFinite(pos.x)||!Number.isFinite(pos.y)){
      if(small()&&id!=="nota"){
        const n=[...icons.children].indexOf(el);
        const row=Math.min(width()*.425,(height()-46)/(Math.ceil(icons.childElementCount/3)+.2));
        pos={x:(n%3+.5)*100/3,y:pct((Math.floor(n/3)+.435)*row,height())}
      }else pos=rect(id);
    }
    return {x:+pos.x,y:+pos.y};
  }
  function arrange(){
    icons.classList.toggle("larga",small()&&icons.childElementCount>12);
    for(const el of [note,...icons.children]){
      const id=el.dataset.id||"nota",p=current(el,id);
      if(el!==note||(!small()&&!note.hidden))place(el,id,p.x,p.y);
    }
  }
  function commitMove(id,from,to){
    if(!to)return;
    moveHistory.push([posKey(id),from]);if(moveHistory.length>50)moveHistory.shift();
    prefs[posKey(id)]=to;savePrefs();
    if(isEditor&&!small())send({tipo:"mover",id,...to});
  }
  function undoMove(){
    const item=moveHistory.pop();if(!item)return;
    prefs[item[0]]=item[1];savePrefs();arrange();
    if(isEditor&&item[0].startsWith('d-'))send({tipo:"mover",id:item[0].slice(2),...item[1]});
  }
  function restoreLayout(){
    prefs={};moveHistory=[];savePrefs();arrange();if(isEditor)send({tipo:"ordenar"});
  }
  /* El umbral impide abrir un archivo al soltarlo después de un arrastre. */
  function drag(el,init){
    let preventClick=false;
    el.addEventListener("click",e=>{if(preventClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();preventClick=false}},true);
    el.addEventListener("pointerdown",e=>{
      if(!e.isPrimary||e.button!==0||e.target.closest("a:not(.archivo),input,button:not(.archivo),textarea"))return;
      preventClick=false;const task=init(e);if(!task)return;
      const a=e.clientX,b=e.clientY;let moved=false;
      const move=ev=>{
        if(ev.pointerId!==e.pointerId)return;
        const dx=ev.clientX-a,dy=ev.clientY-b;
        if(!moved&&Math.hypot(dx,dy)<5)return;
        if(!moved){
          moved=true;el.setPointerCapture(e.pointerId);
          document.body.classList.add("arrastrando");el.classList.add("en-movimiento");
        }
        task.move(dx,dy);ev.preventDefault();
      };
      const end=ev=>{
        if(ev.pointerId!==e.pointerId)return;
        window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",end);window.removeEventListener("pointercancel",end);
        if(moved){
          preventClick=true;setTimeout(()=>preventClick=false,350);
          el.classList.remove("en-movimiento");document.body.classList.remove("arrastrando");task.end?.();
        }
      };
      window.addEventListener("pointermove",move,{passive:false});window.addEventListener("pointerup",end);window.addEventListener("pointercancel",end);
    });
  }
  function moveable(el,id){
    drag(el,()=>{
      if(icons.classList.contains("larga"))return;
      el.style.zIndex=String(++iconZ);
      const from=current(el,id);let to;
      return {move:(dx,dy)=>{to=place(el,id,from.x+dx*100/width(),from.y+dy*100/height())},end:()=>commitMove(id,from,to)};
    });
    el.onkeydown=e=>{
      if(!e.shiftKey||!e.key.startsWith("Arrow"))return;
      e.preventDefault();const p=current(el,id);
      const dx=e.key==="ArrowLeft"?-1:e.key==="ArrowRight"?1:0,dy=e.key==="ArrowUp"?-1:e.key==="ArrowDown"?1:0;
      commitMove(id,p,place(el,id,p.x+dx,p.y+dy));
    };
  }
  moveable(note,"nota");
  function bounds(){
    const top=small()?6:bar.offsetHeight+5, bottom=(small()?bar.offsetHeight:0)+(tray.childElementCount?49:0);
    return {left:5,top,width:width()-10,height:height()-top-bottom-5};
  }
  function size(w){
    const a=bounds(),r=w.rect;
    const auto=small()&&!w.resized;
    const width=clamp(auto?a.width-6:r.width,Math.min(315,a.width),a.width);
    const height=clamp(auto?Math.min(r.height,a.height-10):r.height,Math.min(205,a.height),a.height);
    const left=clamp(r.left,a.left,a.left+a.width-width),top=clamp(r.top,a.top,a.top+a.height-height);
    const v=w.max?a:{left,top,width,height};
    for(const [key,val] of Object.entries(v))w.el.style[key]=px(val);
    w.el.classList.toggle("maximizada",!!w.max);
    const b=w.el.querySelector(".verde");
    b.title=w.max?"Restaurar":"Ampliar";b.setAttribute("aria-label",b.title);
  }
  function title(w,name){
    w.name=name;
    w.el.querySelector("h2").textContent=name;
    w.el.setAttribute("aria-label",name);
  }
  const all=()=>[...windows.values()];
  function front(w,focus=false){
    if(w.min){w.min=false;w.el.hidden=false;updateTray();size(w)}
    active?.el.classList.remove("activa");active=w;
    w.el.style.zIndex=String(++z);w.el.classList.add("activa");
    if(focus)w.el.focus({preventScroll:true});
  }
  function topWindow(focus=false){
    const next=all().filter(v=>!v.min).sort((a,b)=>+b.el.style.zIndex- +a.el.style.zIndex)[0];
    active=null;if(next)front(next,focus);
    else if(focus&&lastTarget?.isConnected)lastTarget.focus({preventScroll:true});
  }
  function close(w){
    if(!w||!windows.has(w.keyId))return;
    w.cleanup?.();w.el.remove();windows.delete(w.keyId);updateTray();
    if(active===w)topWindow(true);
  }
  function minimize(w){
    if(!w||w.min)return;
    w.min=true;w.el.hidden=true;w.el.querySelectorAll("video").forEach(v=>v.pause());
    w.el.classList.remove("activa");updateTray();if(w===active)topWindow(true);
  }
  function maximize(w){
    if(!w)return;front(w);w.max=!w.max;size(w);
  }
  function updateTray(){
    tray.replaceChildren();
    for(const w of all().filter(w=>w.min)){
      const b=document.createElement("button");b.type="button";b.title="Restaurar "+w.name;
      b.textContent=w.name;b.onclick=()=>front(w,true);tray.append(b)
    }
    for(const w of all().filter(w=>!w.min))size(w);
  }
  function open(id,extra={}){
    closeMenu();
    if(id==="linkedin"){
      if(validLink(d.perfil.linkedin))window.open(validLink(d.perfil.linkedin),"_blank","noopener,noreferrer");return;
    }
    const spec=info(id,d,extra);if(!spec)return;
    /* Los documentos distintos pueden compartir tipo y estar abiertos simultáneamente. */
    const ident=id==="propia"?"propia:"+extra.icono.id:id;
    if(windows.has(ident)){
      const old=windows.get(ident);
      if(extra.tab!=null||id==="foto"){old.extra=extra;build(old,api)}
      front(old,true);return old;
    }
    if(!active)lastTarget=document.activeElement;
    const [name,wide,tall]=spec,el=document.createElement("section");
    const a=bounds(),n=all().filter(w=>!w.min).length%6;
    const W=Math.min(wide,a.width-12),H=Math.min(tall,a.height-25);
    const left=(width()-W)/2+(small()?0:(n%2?1:-1)*Math.ceil(n/2)*45);
    const top=Math.max(a.top,Math.min(a.top+(a.height-H)*.25, height()*.078)+n*23);
    const w={id,keyId:ident,name,el,extra,min:false,max:false,rect:{width:W,height:H,left,top}};
    el.className="ventana tipo-"+id;el.setAttribute("role","dialog");el.tabIndex=-1;
    el.innerHTML=`<header class="cabecera"><div class="semaforo">
      <button type="button" class="rojo" aria-label="Cerrar" title="Cerrar"><span>×</span></button>
      <button type="button" class="amarillo" aria-label="Minimizar" title="Minimizar"><span>−</span></button>
      <button type="button" class="verde" aria-label="Ampliar" title="Ampliar"><span>+</span></button>
      </div><h2></h2></header><div class="contenido" tabindex="0"></div><div class="tirador" title="Cambiar tamaño"></div>`;
    title(w,name);w.body=el.querySelector(".contenido");
    const head=el.querySelector(".cabecera");
    el.querySelector(".rojo").onclick=()=>close(w);
    el.querySelector(".amarillo").onclick=()=>minimize(w);
    el.querySelector(".verde").onclick=()=>maximize(w);
    el.addEventListener("pointerdown",()=>{if(active!==w)front(w)},true);
    el.onfocusin=()=>{if(active!==w)front(w)};
    head.ondblclick=e=>{if(!e.target.closest("button"))maximize(w)};
    drag(head,()=>{
      if(w.max)return;const {left,top}=el.getBoundingClientRect();
      return {move:(dx,dy)=>{Object.assign(w.rect,{left:left+dx,top:top+dy});size(w)},end:()=>Object.assign(w.rect,{left:el.offsetLeft,top:el.offsetTop})};
    });
    drag(el.querySelector(".tirador"),()=>{
      if(w.max)return;const r=el.getBoundingClientRect();const a=bounds();w.resized=true;
      return {move:(dx,dy)=>{
        w.rect={width:Math.min(r.width+dx,a.left+a.width-r.left),height:Math.min(r.height+dy,a.top+a.height-r.top),left:r.left,top:r.top};size(w)
      },end:()=>Object.assign(w.rect,{width:el.offsetWidth,height:el.offsetHeight})};
    });
    windows.set(ident,w);$("#ventanas").append(el);size(w);front(w,true);build(w,api);
    return w;
  }
  const api={open,close,title,toast,data:()=>d};
  function cascade(){
    for(const [index,w] of all().entries()){
      w.max=false;w.rect.left=32+(index%8)*32;w.rect.top=48+(index%8)*26;
      front(w);size(w);
    }
  }
  function toggleNote(){hideNote=!hideNote;note.hidden=hideNote;arrange()}
  const menus=()=>({
    marca:[["Sobre mí",()=>open("perfil")],["Currículum",()=>open("cv")],["Contacto",()=>open("contacto")]],
    Archivo:[["Proyectos",()=>open("proyectos")],["Currículum en PDF",()=>open("cv")],["Vídeo CV",()=>open("video")],["Blog",()=>open("archivo")],null,["Cerrar ventana",()=>close(active),!active]],
    Editar:[...(d.editable&&!isEditor?[["Personalizar portfolio…",()=>{location.href="editar.html"}],null]:[]),
      ["Deshacer movimiento",undoMove,!moveHistory.length],["Restaurar posiciones",restoreLayout]],
    Ver:[
      ...(d.estilo.mostrarNota?[[small()?"Leer nota":hideNote?"Mostrar nota":"Ocultar nota",()=>small()?open("nota"):toggleNote()],null]:[]),
      ...[.85,1,1.15].map((s,i)=>[(s===scale?"✓ ":"")+["Iconos pequeños","Tamaño original","Iconos grandes"][i],()=>{scale=s;theme();arrange()}]),
      null,[noMotion?"Activar movimiento":"Reducir movimiento",()=>{noMotion=!noMotion;theme()},!d.estilo.movimiento],
      ...(document.fullscreenEnabled&&!isEditor?[[document.fullscreenElement?"Salir de pantalla completa":"Pantalla completa",()=>{(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast("Esta vista no permite pantalla completa."))}]]:[])],
    Ventana:[["Minimizar",()=>minimize(active),!active],[active?.max?"Restaurar":"Ampliar",()=>maximize(active),!active],
      ["Colocar en cascada",cascade,!windows.size],["Mostrar escritorio",()=>all().forEach(minimize),!active],
      ["Cerrar todas",()=>all().forEach(close),!windows.size],
      ...(windows.size?[null,...all().map(w=>[(w.min?"◇ ":active===w?"✓ ":"")+w.name,()=>front(w,true)])]:[])],
    Ir:d.iconos.filter(shown).map(i=>[i.nombre,()=>runIcon(i)])
  });
  function closeMenu(){
    menu.hidden=true;expanded="";
    for(const b of $$("#menus button"))b.setAttribute("aria-expanded","false");
  }
  function showMenu(id,target,keyboard){
    if(expanded===id){closeMenu();return}
    const list=menus()[id];if(!list)return;
    closeMenu();expanded=id;target.setAttribute("aria-expanded","true");
    menu.replaceChildren();menu.hidden=false;menu.setAttribute("aria-label",target.textContent);
    for(const a of list){
      if(!a){menu.append(document.createElement("hr"));continue}
      const b=document.createElement("button");b.type="button";b.textContent=a[0];b.disabled=!!a[2];
      b.onclick=()=>{closeMenu();a[1]()};menu.append(b)
    }
    const r=target.getBoundingClientRect();
    menu.style.left=px(clamp(r.left,4,width()-menu.offsetWidth-5));menu.style.top=small()?"auto":px(r.bottom+2);
    menu.style.bottom=small()?px(height()-r.top+3):"auto";
    if(keyboard)menu.querySelector("button:enabled")?.focus();
  }
  function paintMenu(){
    closeMenu();
    const nav=$("#menus");nav.replaceChildren();
    for(const id of Object.keys(menus())){
      const b=document.createElement("button");
      b.textContent=id==="marca"?d.perfil.marca:id;b.type="button";b.dataset.menu=id;
      b.setAttribute("aria-expanded","false");b.setAttribute("aria-controls","menu");
      b.onclick=e=>showMenu(id,b,!e.detail);
      b.onmouseenter=()=>{if(expanded&&expanded!==id&&matchMedia("(hover:hover)").matches)showMenu(id,b,false)};
      nav.append(b);
    }
  }
  document.addEventListener("pointerdown",e=>{if(!e.target.closest("#menu,#menus"))closeMenu()},true);
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"){
      if(expanded){const src=$('#menus [aria-expanded="true"]');closeMenu();src?.focus()}
      else if(active&&!document.fullscreenElement)close(active);
      return;
    }
    if(expanded&&["ArrowUp","ArrowDown"].includes(e.key)){
      e.preventDefault();const bs=$$("#menu button:enabled");if(!bs.length)return;
      bs[(bs.indexOf(document.activeElement)+(e.key==="ArrowUp"?-1:1)+bs.length)%bs.length].focus();return;
    }
    if(e.target.closest("input,textarea,select,video,[contenteditable]"))return;
    if(!expanded&&!e.shiftKey&&active?.el.contains(document.activeElement))active.key?.(e);
  });
  window.addEventListener("resize",()=>{closeMenu();arrange();all().forEach(size)});
  paint();setInterval(time,15000);document.fonts.ready.then(arrange);
  if(isEditor){
    window.addEventListener("message",e=>{
      if(e.source!==window.parent||e.data?.tipo!=="vista"||!e.data.datos)return;
      const msg=e.data;
      if(location.protocol!=="file:"&&e.origin!==location.origin)return;
      d=msg.datos;prefs={};moveHistory=[];hideNote=false;scale=1;paint();
      if(msg.abrir!==undefined){
        if(!msg.abrir||active?.id!==msg.abrir){
          all().forEach(close);if(msg.abrir)open(msg.abrir,{tab:msg.tab||0});
        }else{
          const sc=active.body.scrollTop;active.extra.tab=msg.tab||0;active.cleanup?.();build(active,api);active.body.scrollTop=sc;
        }
      }
    });
    send({tipo:"lista"});
  } else {
    const deepLink=()=>{const id=location.hash.slice(1);
      if(["perfil","formacion","archivo","video","cv","proyectos","contacto","habilidades"].includes(id))open(id);
      if(id==="vlog"||id==="blog")open("archivo");if(id==="experiencia")open("experiencia")};
    deepLink();window.addEventListener("hashchange",deepLink);
  }
})();
