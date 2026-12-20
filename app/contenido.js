/* Vistas de cada documento. Los datos se tratan como texto, nunca como HTML. */
(() => {
  "use strict";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const lines = v => esc(v).replace(/\n/g,"<br>");
  const paragraphs = v => String(v ?? "").split(/\n\n+/).filter(Boolean).map(s => `<p>${lines(s)}</p>`).join("");
  const validLink = str => {
    try {const u = new URL(str); return u.protocol === "https:" ? u.href : ""} catch {return ""}
  };
  const path = s => {
    if (!s || typeof s!=="string") return "";
    if (/^recursos\/[a-zA-Z0-9._/-]+$/.test(s) && !s.includes("..")) return s;
    if (/^data:(image\/(png|jpe?g|gif|webp|avif)|video\/(mp4|webm|ogg)|application\/pdf|text\/vtt);base64,/i.test(s)) return s;
    return validLink(s);
  };
  const src = s => esc(path(s));
  const mailto = mail => "mailto:" + encodeURIComponent(String(mail).trim()).replace(/%40/g,"@");
  const link = (url,name) => validLink(url) ? `<a href="${esc(validLink(url))}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>` : "";
  const item = (left,right) => `<div class="fila"><div>${left}</div><div>${right}</div></div>`;
  const empty = name => `<p class="vacio">No hay ${name} en esta carpeta.</p>`;
  const count = (n,one,many) => n+" "+(n===1?one:many);
  function info(id,d,extra) {
    const specs = {
      propia:[extra?.icono?.nombre||"Ventana",590,545],
      perfil:["Sobre mí",750,505], habilidades:["Habilidades e idiomas",610,595],
      cv:["Currículum en PDF",720,820], video:["Vídeo CV",validLink(d.video.enlaceExterno)?490:790,validLink(d.video.enlaceExterno)?300:586],
      experiencia:["Experiencia laboral",650,620], formacion:["Formación",690,540], archivo:["Blog",890,650],
      proyectos:["Proyectos",1040,747], contacto:["Contacto",560,350],
      nota:["Nota de bienvenida",390,345],

    };
    return specs[id];
  }

  function build(w,api) {
    const d=api.data(), p=d.perfil, box=w.body, x=w.extra;
    const show = html => {box.innerHTML=html; box.scrollTop=0};
    const $ = sel=>box.querySelector(sel);
    const all = sel=>[...box.querySelectorAll(sel)];
    const on = (sel,fn) => {const e=$(sel); if(e) e.onclick=fn};
    const watch = (sel,fn) => all(sel).forEach((el,i)=>el.onclick=()=>fn(el,i));
    const email = p.correo ? `<a class="mail" href="${esc(mailto(p.correo))}">${esc(p.correo)}</a>` : "";
    switch(w.id){
      case "propia":{
        const a=x.icono;
        show(`<article class="papel ficha"><h2>${esc(a.nombre)}</h2>${paragraphs(a.texto)}
        ${path(a.detalle)?`<img class="proyecto-imagen" src="${src(a.detalle)}" alt="${esc(a.nombre)}">`:""}
        ${link(a.url,a.boton||"Abrir enlace ↗")}</article>`);
        break;
      }
      case "perfil":
        show(`<article class="papel perfil-sencillo">
          <div class="perfil-identidad">
            ${path(p.retrato)?`<img class="perfil-retrato" src="${src(p.retrato)}" alt="Retrato de ${esc(p.nombre)}">`:""}
            <h2>${esc(p.nombre)}</h2>
            <p class="perfil-carrera">${esc(p.titulo)}</p>
          </div>
          <div class="perfil-descripcion">
            ${paragraphs(p.descripcion)}
            <h3>Ahora mismo</h3>${paragraphs(p.futuro)}
          </div>
        </article>`);break;
      case "habilidades":
        show(`<article class="papel">${d.habilidades.map(h=>item(esc(h.nombre),lines(h.texto))).join("")||empty("habilidades")}</article>`);
        break;
      case "experiencia":
        show(`<article class="papel">${d.experiencia.map(e=>item(esc(e.nombre),`<strong>${esc(e.funcion)}</strong>${paragraphs(e.texto)}`)).join("")||empty("experiencias")}</article>`);
        break;
      case "formacion":
        show(`<article class="papel">${d.estudios.map(e=>item(esc(e.fecha),`<strong>${esc(e.nombre)}</strong><br>${esc(e.lugar)}${paragraphs(e.texto)}`)).join("")||empty("estudios")}</article>`);break;
      case "proyectos":
        show(`<article class="papel seleccion">${d.proyectos.map((pr,i)=>`
          <section class="proyecto">
            <div class="resumen">
              <h3>${esc(pr.nombre)}</h3>
              <div>${esc(pr.grupo)}<br>${esc(pr.fecha)}</div>
              <div>${esc(pr.subtitulo)}</div>
            </div>
            <div class="proyecto-portada">
              ${path(pr.imagen)?`<img src="${src(pr.imagen)}" alt="Portada de ${esc(pr.nombre)}" loading="lazy">`:""}
              <p>${esc(pr.resultado || pr.descripcion)}</p>
            </div>
            <details class="proyecto-detalle"><summary>Ver proyecto</summary>
              ${paragraphs(pr.descripcion)}
              ${path(pr.detalle)?`<img class="proyecto-imagen" src="${src(pr.detalle)}" alt="Resultados de ${esc(pr.nombre)}" loading="lazy">`:""}
              <h4>Resultados</h4>${paragraphs(pr.resultado)}
              ${pr.tecnicas?item("Herramientas",esc(pr.tecnicas)):""}
              <div class="documentos-proyecto">${path(pr.documento)?`<a href="${src(pr.documento)}" download="${esc(pr.nombre)} - Memoria.pdf">Descargar memoria (PDF) ↓</a>`:""} ${link(pr.enlace,"Consultar repositorio o demo ↗")}</div>
            </details>
          </section>`).join("")||empty("proyectos")}</article>`);
        break;
      case "archivo":
        show(`<section class="diario blog-lista">${d.vlog.map(u=>`
          <article class="post">
            ${path(u.imagen)?`<img class="post-portada" src="${src(u.imagen)}" alt="Imagen de ${esc(u.nombre)}">`:""}
            <div class="post-cuerpo">
              <div class="metadata">${esc(u.fecha)}</div>
              <h2>${esc(u.nombre)}</h2>
              ${u.texto?.trim()?`<p class="post-avance">${esc(u.texto.trim().replace(/\s+/g," ").length>145?u.texto.trim().replace(/\s+/g," ").slice(0,141).replace(/\s+\S*$/,"")+"…":u.texto.trim())}</p>`:""}
              <details><summary>Leer post</summary>
                ${paragraphs(u.texto)}
                ${!u.usarCV&&path(u.archivo)?`<video controls playsinline preload="metadata" src="${src(u.archivo)}"></video>`:""}
              </details>
            </div>
          </article>`).join("")||empty("posts")}</section>`);
        break;
      case "cv": {
        const pdf=path(d.cv.archivo);
        if(!pdf){show(empty("documentos"));break}
        const preview=path(d.cv.vista);
        let href=pdf;
        if(pdf.startsWith("data:")){
          const bytes=Uint8Array.from(atob(pdf.split(",")[1]),s=>s.charCodeAt(0));
          href=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));
          w.cleanup=()=>URL.revokeObjectURL(href);
        }
        show(`<div class="herramientas pdf-tools">${preview?'<button type="button" class="cambiar">Visor PDF</button><button type="button" class="zoom-pdf">Ampliar</button>':""}
           <span class="espacio"></span><a target="_blank" rel="noopener" href="${esc(href)}">Abrir PDF</a>
           <a download href="${esc(href)}">Descargar</a></div>
           <div class="pdf"></div>`);
        const embed=useImage=>{
          const area=$(".pdf");
          area.innerHTML=useImage?`<img src="${src(preview)}" alt="Currículum de ${esc(p.nombre)}">`:
            `<object title="Currículum" type="application/pdf" data="${esc(href)}#view=FitH"><p>Tu navegador necesita abrir el PDF en otra pestaña. <a target="_blank" rel="noopener" href="${esc(href)}">Abrir el documento</a></p></object>`;
          if(!preview)return;
          $(".cambiar").textContent=useImage?"Visor PDF":"Vista previa";$(".zoom-pdf").hidden=!useImage;
          const zoom=()=>{$(".zoom-pdf").textContent=area.classList.toggle("ampliada")?"Ajustar":"Ampliar"};
          on(".cambiar",()=>embed(!useImage));on(".zoom-pdf",zoom);on(".pdf img",zoom);
        };
        embed(!!preview); break;
      }
      case "video": {
        const v=d.video, file=src(v.archivo);
        if(validLink(v.enlaceExterno)&&!file){
          show(`<article class="papel"><p>Vídeo alojado externamente.</p><p>${link(v.enlaceExterno,"Ver vídeo en su alojamiento ↗")}</p></article>`);
          break;
        }
        show(`<article class="multimedia">${file ? `<video controls playsinline preload="metadata" ${path(v.portada)?`poster="${src(v.portada)}"`:""} src="${file}">${path(v.subtitulos)?`<track label="Español" kind="captions" srclang="es" src="${src(v.subtitulos)}">`:""}</video>`
          :path(v.portada)?`<img class="portada" alt="" src="${src(v.portada)}">`:empty("vídeos")}
          ${v.texto?`<div class="texto"><details><summary>Transcripción</summary>${paragraphs(v.texto)}</details></div>`:""}</article>`);
        const vid=$("video");if(vid)vid.onplay=()=>{document.querySelectorAll("video").forEach(v=>{if(v!==vid)v.pause()})};
        break;
      }
      case "contacto": {
        show(`<article class="papel contacto">${paragraphs(p.contacto)}
          ${item("Correo",email||"Pendiente")}
          ${item("LinkedIn",link(p.linkedin,p.linkedin)||"Pendiente")}
          ${item("GitHub",link(p.github,p.github)||"Pendiente")}</article>`);
        break;
      }
      case "nota":show(`<div class="papel texto-nota">${lines(d.estilo.nota).replaceAll("{correo}",email)}</div>`);break;
    }
  }
  window.Vistas={esc,link,validLink,mailto,src,path,info,build};
})();
