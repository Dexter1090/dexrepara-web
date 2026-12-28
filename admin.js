'use strict';
/* Pantallas del administrador: entrar, nueva guía, editar y borrar. */
const MARCAS = [[/moto|edge|razr/, 'Motorola'], [/galaxy|samsung|\b[asjmz]\d{2}/, 'Samsung'], [/redmi|poco|xiaomi|\bmi\b/, 'Xiaomi'], [/iphone|ipad/, 'Apple'], [/honor|magic/, 'Honor'], [/huawei|nova|mate|p smart/, 'Huawei'], [/oppo|reno/, 'Oppo'], [/realme/, 'Realme'], [/vivo/, 'Vivo'], [/zte|blade|nubia/, 'ZTE'], [/infinix/, 'Infinix'], [/tecno|spark|camon/, 'Tecno'], [/pixel/, 'Google'], [/nokia/, 'Nokia'], [/alcatel|tcl/, 'TCL'], [/lg\b/, 'LG']];
const marca = m => (MARCAS.find(([r]) => r.test(m.toLowerCase())) || [, ''])[1];
const campo = (n, t, v = '', extra = '') => `<label class="campo"><span>${t}</span><input name="${n}" value="${esc(v)}" autocomplete="off" ${extra}></label>`;

async function pide(ruta, metodo = 'GET', cuerpo, cabeza = {}) {
  let r;
  try {
    r = await fetch(API + ruta, { method: metodo, headers: { ...(sesion() ? { authorization: `Bearer ${sesion()}` } : {}), ...cabeza }, body: cuerpo && !(cuerpo instanceof Blob) ? JSON.stringify(cuerpo) : cuerpo });
  } catch { throw Object.assign(Error('Sin internet. Intenta otra vez.'), { red: true }); }
  const d = await r.json().catch(() => ({}));
  if (r.ok) return d;
  if (r.status === 401) { cierraSesion(); location.hash = 'entrar'; }
  throw Object.assign(Error(d.error || 'Algo falló. Intenta otra vez.'), { red: r.status >= 500 && r.status !== 503 && r.status !== 507 });
}
const cierraSesion = () => { try { localStorage.removeItem('sesion'); } catch { /* nada */ } };

/* La contraseña nunca sale del celular: se manda una clave calculada con ella. */
async function calcula(contra, sal) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(contra.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: new TextEncoder().encode(sal) }, k, 256);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function entrar() {
  let nueva = false, sal = null;
  const forma = () => {
    app.innerHTML = `<main class="hoja"><div class="cab"><a class="ico" href="#ajustes" aria-label="Regresar">${I.atras}</a></div><h1>${nueva ? 'Crea tu contraseña' : 'Entrar'}</h1>
      <form><input name="usuario" value="DexRepara" autocomplete="username" hidden>${nueva ? campo('codigo', 'Código', '', 'required autocapitalize="characters" spellcheck="false"') : ''}
      ${campo('contra', nueva ? 'Contraseña, 10 letras o más' : 'Contraseña', '', `type="password" required ${nueva ? 'minlength="10"' : ''}`).replace('autocomplete="off"', `autocomplete="${nueva ? 'new' : 'current'}-password"`)}
      <button class="boton fuerte">Entrar</button><button type="button" class="enlace" data-codigo>${nueva ? 'Ya tengo contraseña' : 'Tengo un código'}</button></form></main>`;
    app.querySelector('[data-codigo]').onclick = () => { nueva = !nueva; forma(); };
    app.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, b = f.querySelector('.fuerte'); b.disabled = true; b.textContent = 'Entrando…';
      try {
        if (nueva) sal = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
        else { sal = (await pide('admin')).sal; if (!sal) throw Error('Primero usa tu código.'); }
        const clave = await calcula(f.contra.value, sal);
        const d = await pide(nueva ? 'activar' : 'entrar', 'POST', nueva ? { codigo: f.codigo.value, sal, clave } : { clave });
        localStorage.setItem('sesion', d.sesion);
        avisa('Listo, ya entraste'); location.hash = '';
      } catch (err) { avisa(err.message); b.disabled = false; b.textContent = 'Entrar'; }
    };
  };
  forma();
}

/* ---- Subir ---- */
let subiendo = null; // { vivo, clave }
const espera = ms => new Promise(r => setTimeout(r, ms));
async function insiste(f, s) {
  for (let i = 0; ; i++) {
    try { return await f(); } catch (e) { if (!s.vivo || !e.red || i > 5) throw e; await espera(1000 * 2 ** i); }
  }
}
async function sube(fuente, s, avance) {
  const archivo = fuente instanceof File ? fuente : null;
  const v = await insiste(() => pide('videos', 'POST', archivo ? { tam: archivo.size, webm: /webm/.test(archivo.type) } : { drive: fuente }), s);
  const total = Math.ceil(v.tam / v.parte); let sig = 1, hechas = 0, mal = false;
  const obrero = async () => {
    while (s.vivo && !mal && sig <= total) {
      const n = sig++;
      await insiste(() => pide(`videos/${v.clave}/${n}`, 'PUT', archivo ? archivo.slice((n - 1) * v.parte, n * v.parte) : undefined), s);
      avance(++hechas / total);
    }
  };
  await Promise.all([obrero(), obrero(), obrero()].map(o => o.catch(e => { mal = true; throw e; })));
  if (!s.vivo) throw Error('Cancelado');
  await insiste(() => pide(`videos/${v.clave}`, 'POST'), s);
  return v.clave;
}
/* iPhone graba en HEVC si no está en «Más compatible»; muchos Android no lo abren. */
async function esHevc(archivo, url) {
  try {
    const lee = async (de, a) => new Uint8Array(await (archivo ? archivo.slice(de, a) : (await fetch(url, { headers: { range: de < 0 ? `bytes=${de}` : `bytes=${de}-${a - 1}` } }))).arrayBuffer());
    for (const b of [await lee(0, 1e6), await lee(-3e6, archivo?.size)]) for (let i = 0; i < b.length - 3; i++)
      if (b[i] === 104 && (b[i + 1] === 118 && b[i + 2] === 99 || b[i + 1] === 101 && b[i + 2] === 118) && b[i + 3] === 49) return true;
  } catch { /* solo es un aviso */ }
  return false;
}
function recorta(f, an, al, w, h, play) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), k = Math.max(w / an, h / al);
  c.width = w; c.height = h; x.drawImage(f, (w - an * k) / 2, (h - al * k) / 2, an * k, al * k);
  if (!play) { const p = x.getImageData(0, 0, w, h).data; let luz = 0; for (let i = 0; i < p.length; i += 4004) luz = Math.max(luz, p[i], p[i + 1], p[i + 2]); if (luz < 12) throw Error('La foto salió negra. Mueve la línea o elige otra foto.'); }
  else {
    x.fillStyle = '#C8FF3E'; x.beginPath(); x.arc(w / 2, h / 2, 95, 0, 7); x.fill();
    x.translate(w / 2 - 22, h / 2 - 38); x.scale(3.17, 3.17); x.fillStyle = x.strokeStyle = '#150F26'; x.lineWidth = 1.7; x.lineJoin = 'round';
    const t = new Path2D('M2 0l14 8-14 8z'); x.translate(0, 4); x.fill(t); x.stroke(t);
  }
  return new Promise((r, no) => c.toBlob(b => b ? r(b) : no(Error('No pude preparar la foto.')), 'image/jpeg', .82));
}

function editor(g) {
  const s = subiendo = { vivo: true };
  let clave = null, foto = null, dur = g?.duracion || 0, sirve = false;
  app.innerHTML = `<main class="hoja"><div class="cab"><a class="ico" href="#${g ? g.id : ''}" aria-label="Regresar">${I.atras}</a></div><h1>${g ? 'Editar guía' : 'Nueva guía'}</h1>
    <form><div id="origen"><label class="boton" style="margin-top:20px">${g ? 'Cambiar video' : 'Elegir video'}<input type="file" name="archivo" accept="video/*" hidden></label>
      ${campo('drive', 'O pega un enlace de Drive', '', 'inputmode="url" placeholder="drive.google.com/file/…"')}</div>
    <div id="sube" hidden><p class="gris" role="status"></p><span class="avance"><i style="width:0"></i></span></div>
    <div id="muestra" ${g ? '' : 'hidden'}><div class="video"><video muted playsinline preload="auto" hidden></video><img alt="" crossorigin="anonymous" ${g ? `src="${esc(g.foto)}"` : 'hidden'}></div>
      <label class="mueve" hidden><span class="gris">Mueve la línea para elegir la foto</span><input type="range" name="momento" min="0" max="1000" value="120"></label>
      <label class="enlace">Usar otra foto<input type="file" name="foto" accept="image/*" hidden></label></div>
    ${campo('modelo', 'Modelo', g?.modelo, 'required maxlength="60" placeholder="Moto G54"')}
    <div class="filtros" style="margin:10px 0 0">${CATEGORIAS.slice(1).map(c => `<button type="button" data-cat="${c}" aria-pressed="${c === (g?.categoria || 'FRP')}">${c}</button>`).join('')}</div>
    ${campo('android', 'Android', g?.android, 'maxlength="20" placeholder="14"')}
    <button class="boton fuerte">${g ? 'Guardar' : 'Publicar'}</button>${g ? '<button type="button" class="enlace peligro" data-quitar>Borrar guía</button>' : ''}</form></main>`;
  const f = app.querySelector('form'), $ = q => app.querySelector(q), v = $('#muestra video'), img = $('#muestra img'), b = $('.fuerte');
  const dice = t => { $('#sube p').textContent = t; };
  const mueve = () => { if (dur) v.currentTime = dur * f.momento.value / 1000; };
  const enseña = async (src, cors) => {
    if (cors) v.crossOrigin = 'anonymous';
    v.src = src;
    await new Promise((r, no) => { v.onloadeddata = r; v.onerror = () => no(Error('Este celular no puede abrir ese video.')); v.load(); v.play().then(() => v.pause()).catch(() => {}); });
    if (!s.vivo) return;
    dur = v.duration; sirve = true; foto = null; img.hidden = true; v.hidden = false; $('#muestra').hidden = false; $('.mueve').hidden = false; mueve();
  };
  const recibe = async fuente => {
    const archivo = fuente instanceof File ? fuente : null; let url;
    $('#origen').hidden = true; $('#sube').hidden = false; b.disabled = true;
    dice(archivo ? 'Subiendo. No cierres la app.' : 'Copiando de Drive. No cierres la app.');
    let luz; try { luz = await navigator.wakeLock?.request('screen'); } catch { /* opcional */ }
    try {
      if (archivo) { url = URL.createObjectURL(archivo); await enseña(url); }
      const c = await sube(fuente, s, p => { $('#sube i') && ($('#sube i').style.width = p * 100 + '%'); });
      if (!s.vivo) return;
      if (!archivo) await enseña(`${API}a/${c}`, true);
      clave = c;
      dice(`Video listo, dura ${reloj(dur)}`);
      if (await esHevc(archivo, `${API}a/${c}`) && s.vivo) dice(`Video listo, dura ${reloj(dur)}. Quizá no abra en algunos Android: en tu iPhone elige Ajustes, Cámara, Formatos, «Más compatible».`);
    } catch (e) {
      if (!s.vivo) return;
      avisa(e.message); $('#origen').hidden = false; $('#sube').hidden = true; f.archivo.value = ''; $('#sube i').style.width = 0;
      if (!g) { $('#muestra').hidden = true; sirve = false; }
    } finally { luz?.release().catch(() => {}); if (s.vivo) b.disabled = false; }
  };
  f.archivo.onchange = () => f.archivo.files[0] && recibe(f.archivo.files[0]);
  f.drive.onchange = () => { const t = f.drive.value.trim(); if (t) recibe(/^https?:/.test(t) ? t : 'https://' + t); };
  f.momento.oninput = () => { foto = null; img.hidden = true; v.hidden = false; mueve(); };
  f.foto.onchange = () => {
    const a = f.foto.files[0]; if (!a) return;
    const i = new Image(); i.onload = () => { foto = i; img.src = i.src; img.hidden = false; v.hidden = true; }; i.onerror = () => avisa('Esa foto no se pudo abrir.'); i.src = URL.createObjectURL(a);
  };
  f.querySelectorAll('[data-cat]').forEach(x => { x.onclick = () => f.querySelectorAll('[data-cat]').forEach(y => y.setAttribute('aria-pressed', y === x)); });
  f.onsubmit = async e => {
    e.preventDefault();
    if (b.disabled) return;
    if (!g && !clave) return avisa('Falta el video.');
    b.disabled = true; b.textContent = 'Guardando…';
    try {
      const d = { modelo: f.modelo.value, marca: marca(f.modelo.value) || g?.marca || '', categoria: f.querySelector('[data-cat][aria-pressed=true]').dataset.cat, android: f.android.value.replace(/^\s*android\s*/i, ''), duracion: Math.max(1, Math.round(dur)) };
      if (clave) d.video = clave;
      if (foto || clave && sirve) {
        if (!foto && v.seeking) await new Promise(r => { v.addEventListener('seeked', r, { once: true }); setTimeout(r, 4000); });
        const [i, an, al] = foto ? [foto, foto.naturalWidth, foto.naturalHeight] : [v, v.videoWidth, v.videoHeight];
        const una = await recorta(i, an, al, 1200, 750), dos = await recorta(i, an, al, 1200, 630, true);
        [d.foto, d.compartir] = (await Promise.all([una, dos].map(x => pide('fotos', 'POST', x)))).map(x => x.clave);
      }
      const r = await pide(g ? `guias/${g.id}` : 'guias', g ? 'PUT' : 'POST', d);
      if (g && clave) anota(g.id, 0, 1);
      clave = null; await carga();
      avisa(g ? 'Guardado' : 'Guía publicada'); location.hash = r.id;
    } catch (err) { avisa(err.message); b.disabled = false; b.textContent = g ? 'Guardar' : 'Publicar'; }
  };
  const q = $('[data-quitar]');
  if (q) q.onclick = async () => {
    if (!q.dataset.seguro) { q.dataset.seguro = 1; q.textContent = 'Toca otra vez para borrarla'; setTimeout(() => { delete q.dataset.seguro; q.textContent = 'Borrar guía'; }, 4000); return; }
    q.disabled = true;
    try { await pide(`guias/${g.id}`, 'DELETE'); await carga(); avisa('Guía borrada'); location.hash = ''; } catch (err) { avisa(err.message); q.disabled = false; }
  };
}
