'use strict';
const app = document.getElementById('app');
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  lupa: svg('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>'),
  atras: svg('<path d="m14.5 5-7 7 7 7"/>'),
  casa: svg('<path d="M4 11l8-7 8 7v9H4z"/>'),
  ajustes: svg('<path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.6"/><circle cx="8" cy="16" r="2.6"/>'),
  play: svg('<path d="M6 4l14 8-14 8z"/>'),
  mas: svg('<path d="M12 5v14M5 12h14"/>'),
  enviar: svg('<path d="M12 15V4M8 7.5 12 3.500l4 4M7 11H5v9.500h14V11h-2"/>'),
};
const CATEGORIAS = ['Todas', 'FRP', 'Financiera'];
const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let guias = [], cargadas = false, filtro = 'Todas', texto = '';

const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const llano = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const reloj = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const datos = g => [g.categoria, g.android && `Android ${g.android}`].filter(Boolean).map(esc).join(' · ');

const sesion = () => { try { return localStorage.getItem('sesion'); } catch { return null; } };

/* Avance de cada video, guardado solo en este celular */
const leer = () => { try { return JSON.parse(localStorage.getItem('avance')) || {}; } catch { return {}; } };
const escribir = a => { try { localStorage.setItem('avance', JSON.stringify(a)); } catch { /* sin espacio o navegación privada */ } };
function anota(id, seg, total) {
  const a = leer();
  if (seg < 5 || seg > total * .95) delete a[id]; else a[id] = Math.floor(seg);
  escribir(a);
}
const linea = (g, seg) => seg ? `<span class="avance"><i style="width:${Math.min(100, seg / g.duracion * 100)}%"></i></span>` : '';

function lista() {
  const q = llano(texto), av = leer();
  const hay = guias.filter(g => (filtro === 'Todas' || g.categoria === filtro) &&
    q.split(' ').every(p => llano(`${g.marca} ${g.modelo} ${g.categoria} android ${g.android}`).includes(p)));
  if (!cargadas) return '';
  if (!hay.length) return `<div class="vacio"><h1>${!guias.length ? 'No pude cargar las guías' : q ? 'Aún no tengo esa guía' : 'Aún no hay guías aquí'}</h1><p class="gris">${!guias.length ? 'Revisa tu internet y jala hacia abajo.' : q ? 'Prueba con menos letras o solo con la marca.' : 'Pronto subo la primera.'}</p></div>`;
  const grande = !q && filtro === 'Todas';
  return hay.map((g, i) => grande && !i
    ? `<a class="nueva" href="#${g.id}"><img src="${esc(g.foto)}" crossorigin="anonymous" alt=""><b>${esc(g.modelo)}</b><span class="gris">${datos(g)} · ${av[g.id] ? `Vas en ${reloj(av[g.id])}` : reloj(g.duracion)}</span>${linea(g, av[g.id])}</a>`
    : `<a class="fila" href="#${g.id}" style="animation-delay:${Math.min(i, 8) * 40}ms"><div><b>${esc(g.modelo)}</b><span class="gris">${datos(g)}</span></div><span class="gris">${av[g.id] ? `Vas en ${reloj(av[g.id])}` : reloj(g.duracion)}</span>${linea(g, av[g.id])}</a>`).join('');
}
const menu = v => `<nav class="menu"><a href="#" ${v === 'inicio' ? 'aria-current="page"' : ''}>${I.casa}Inicio</a><a href="#ajustes" ${v === 'ajustes' ? 'aria-current="page"' : ''}>${I.ajustes}Ajustes</a></nav>`;

function inicio() {
  app.innerHTML = `<main class="hoja"><div class="cab"><div class="logo" role="img" aria-label="DexRepara"></div>${sesion() ? `<a class="ico" href="#nueva" aria-label="Nueva guía">${I.mas}</a>` : ''}</div>
    <div class="gira"><i></i></div>
    <label class="busca">${I.lupa}<input id="busca" type="search" enterkeyhint="search" autocomplete="off" autocorrect="off" value="${esc(texto)}" placeholder="Busca tu modelo" aria-label="Busca tu modelo"></label>
    <div class="filtros">${CATEGORIAS.map(c => `<button data-filtro="${c}" aria-pressed="${c === filtro}">${c}</button>`).join('')}</div>
    <div id="lista" class="entra">${lista()}</div></main>${menu('inicio')}`;
}
const repinta = () => { const l = document.getElementById('lista'); if (l) { l.classList.remove('entra'); l.innerHTML = lista(); } };

function guia(g) {
  const seg = leer()[g.id];
  app.innerHTML = `<main class="hoja"><div class="cab"><a class="ico" href="#" aria-label="Regresar">${I.atras}</a>${sesion() ? `<a href="#editar/${g.id}" style="padding:10px 0;color:var(--acento)">Editar</a>` : ''}</div>
    <div class="video"><img src="${esc(g.foto)}" crossorigin="anonymous" alt=""><video hidden preload="none" src="${esc(g.video)}" aria-label="${esc(g.modelo)}"></video><button class="play" data-ver aria-label="Ver el video">${I.play}</button></div>
    <h1 style="margin-top:22px">${esc(g.modelo)}</h1><p class="gris" style="margin:7px 0 22px">${datos(g)} · ${reloj(g.duracion)}</p>
    ${seg ? `<p style="margin-bottom:6px">Vas en ${reloj(seg)}</p>${linea(g, seg)}<button class="enlace" data-cero style="margin:6px 0 10px">Ver desde el principio</button>` : ''}
    <button class="boton" data-enviar="${g.id}">${I.enviar}Compartir</button></main>${menu('')}`;
  const v = app.querySelector('video');
  let ultimo = 0;
  v.addEventListener('timeupdate', () => { if (Math.abs(v.currentTime - ultimo) > 4) { ultimo = v.currentTime; anota(g.id, ultimo, v.duration || g.duracion); } });
  const cierra = () => { if (v.currentTime) anota(g.id, v.currentTime, v.duration || g.duracion); };
  v.addEventListener('pause', cierra);
  v.addEventListener('ended', () => { cierra(); sal(v); });
  v.addEventListener('error', () => { v.hidden = true; app.querySelector('.play').hidden = false; avisa('No se pudo abrir el video. Revisa tu internet.'); });
}
/* iPhone: sin «playsinline», el video se abre solo en su reproductor a pantalla completa.
   Android: pantalla completa y horizontal. En computadora se queda en su lugar. */
function ver(cero) {
  const g = guias.find(x => x.id === actual()), v = app.querySelector('video');
  if (!g || !v) return;
  const seg = cero ? 0 : leer()[g.id] || 0;
  v.hidden = false; v.controls = true; app.querySelector('.play').hidden = true;
  const pon = () => { v.currentTime = seg; };
  if (v.readyState) pon(); else v.addEventListener('loadedmetadata', pon, { once: true });
  v.play().catch(() => {});
  if (matchMedia('(pointer: coarse)').matches && v.requestFullscreen)
    v.requestFullscreen().then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}
function sal(v) {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else if (v.webkitDisplayingFullscreen) v.webkitExitFullscreen();
}

function ajustes() {
  app.innerHTML = `<main class="hoja"><div class="cab"><h1>Ajustes</h1></div>
    ${instalada ? '' : `<a class="ajuste" href="instalar/">Instalar en tu celular<span>Ver cómo</span></a>`}
    <a class="ajuste" href="https://wa.me/522871070728" target="_blank" rel="noopener">WhatsApp<span>287-107-0728</span></a>
    <button class="ajuste" data-enviar="">Compartir DexRepara</button>
    <button class="ajuste" data-borrar>Borrar lo que llevas visto</button>
    ${sesion() ? '<div class="ajuste">Espacio para videos<span id="espacio">…</span></div><button class="ajuste" data-salir>Salir de administrador</button>' : '<a class="ajuste" href="#entrar">Administrador<span>Entrar</span></a>'}
    <div class="ajuste">Versión<span>${VERSION}</span></div>
    <p class="gris" style="border-top:1px solid var(--linea);padding-top:18px">Estas guías son informativas. DexRepara no se hace responsable del uso que cada persona les dé.</p></main>${menu('ajustes')}`;
  if (sesion()) pide('espacio').then(e => { const x = document.getElementById('espacio'); if (x) x.textContent = e.listo ? `${(e.usado / 1e9).toFixed(1)} de ${e.tope / 1e9} GB` : 'Falta activar R2'; }).catch(() => {});
}

let reloj2;
function avisa(t) {
  document.querySelector('.aviso')?.remove(); clearTimeout(reloj2);
  const d = document.createElement('div'); d.className = 'aviso'; d.setAttribute('role', 'status'); d.textContent = t;
  document.body.append(d); reloj2 = setTimeout(() => d.remove(), 2800);
}
async function envia(id) {
  const g = guias.find(x => x.id === id), url = g ? `${API}g/${g.id}` : `${BASE}instalar/`;
  if (navigator.share) { try { await navigator.share({ title: g ? `${g.modelo} · DexRepara` : 'DexRepara', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); avisa('Enlace copiado'); } catch { avisa(url); }
}

const actual = () => decodeURIComponent(location.hash.slice(1));
let alto = 0, antes = null;
function pinta() {
  const v = actual(), g = guias.find(x => x.id === v);
  if (antes === '') alto = scrollY;
  if (subiendo) { subiendo.vivo = false; subiendo = null; }
  const ed = /^editar\/(.+)/.exec(v), e = ed && guias.find(x => x.id === ed[1]);
  if (v === 'ajustes') ajustes();
  else if (v === 'entrar') entrar();
  else if (sesion() && (v === 'nueva' || e)) editor(e);
  else if (g) guia(g);
  else inicio();
  document.title = g ? `${g.modelo} · DexRepara` : 'DexRepara';
  antes = g || e || ['ajustes', 'entrar', 'nueva'].includes(v) ? v : '';
  scrollTo(0, antes === '' ? alto : 0);
}
async function carga() {
  const trae = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw 0; return (await r.json()).sort((a, b) => b.fecha.localeCompare(a.fecha)); };
  try {
    guias = await trae(API + 'guias', { cache: 'no-cache', signal: AbortSignal.timeout(9000) });
    try { localStorage.setItem('guias', JSON.stringify(guias)); } catch { /* sin espacio */ }
    return true;
  } catch {
    if (!guias.length) try { guias = await trae('guias.json'); } catch { /* sin nada guardado */ }
    return false;
  } finally { cargadas = true; }
}
async function actualiza() {
  const g = app.querySelector('.gira'); if (!g || g.classList.contains('on')) return;
  g.classList.add('on');
  const [bien] = await Promise.all([carga(), new Promise(r => setTimeout(r, 700))]);
  g.classList.remove('on'); repinta();
  if (!bien) avisa('Sin internet. Intenta otra vez.');
}

app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if ('filtro' in d) { filtro = d.filtro; app.querySelectorAll('[data-filtro]').forEach(x => x.setAttribute('aria-pressed', x === b)); repinta(); }
  else if ('ver' in d) ver(false);
  else if ('cero' in d) ver(true);
  else if ('enviar' in d) envia(d.enviar);
  else if ('salir' in d) { pide('salir', 'POST').catch(() => {}); cierraSesion(); pinta(); avisa('Listo, saliste'); }
  else if ('borrar' in d) { escribir({}); avisa('Listo, borrado'); }
});
app.addEventListener('input', e => { if (e.target.id === 'busca') { texto = e.target.value; repinta(); } });
app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'busca') e.target.blur(); });
let y0 = null;
addEventListener('touchstart', e => { y0 = scrollY <= 0 && e.touches.length === 1 && app.querySelector('.gira') ? e.touches[0].clientY : null; }, { passive: true });
addEventListener('touchmove', e => { if (y0 !== null && e.touches[0].clientY - y0 > 90) { y0 = null; actualiza(); } }, { passive: true });
addEventListener('pagehide', () => { const v = app.querySelector('video'); if (v?.currentTime) v.dispatchEvent(new Event('pause')); });
addEventListener('hashchange', pinta);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { screen.orientation?.unlock?.(); app.querySelector('video')?.pause(); } });

/* Primero lo último guardado, para abrir al instante; luego lo nuevo. */
try { guias = JSON.parse(localStorage.getItem('guias')) || []; } catch { guias = []; }
cargadas = guias.length > 0;
if (cargadas) pinta();
const vista = antes;
carga().then(() => { if (vista === null || vista === '' && actual() && antes === '') pinta(); else if (antes === '') repinta(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
