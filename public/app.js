'use strict';
/* Soporte Digital Flower Agency — lógica del cliente */
const $ = (id) => document.getElementById(id);
/* Versión de la app (constante ÚNICA: subirla en cada despliegue, junto
   con el ?v=NN del index y el CACHE del sw.js). Se muestra como sello
   «Soporte DFA · vNN» en el pie de la lista de casos y en «Mi perfil»:
   si un teléfono sirve una carcasa vieja, el sello lo delata (muestra
   la versión vieja o no aparece) y no hay que adivinar si un problema
   visual es caché o un bug real. */
const APP_VERSION = 'v39';
for (const idSello of ['version-pie', 'version-perfil']) {
  const sello = $(idSello);
  if (sello) sello.textContent = 'Soporte DFA · ' + APP_VERSION;
}
/* Aviso de novedades (v31, pedido de Mell el 28/11/2026): cada vez que
   la app trae algo nuevo, al abrirla le sale a CADA usuaria (creadoras
   y administradoras, incluida Mell, pa' que vea cómo les sale a ellas)
   un aviso de «qué hay de nuevo», como hace WhatsApp al actualizar.
   Mecanismo REUTILIZABLE: un aviso por versión, mostrado una sola vez
   por usuaria — se marca como visto al tocar «Entendido» y se guarda
   en el teléfono con clave por versión Y por cuenta, así cada cuenta
   lo ve una vez en cada aparato. En futuras versiones solo hay que
   cambiar el texto de aquí (y la versión sale sola de APP_VERSION). */
const NOVEDADES = {
  version: APP_VERSION,
  texto: `✨ ¡Tenemos novedades!
📲 Ahora puedes instalar la app en tu teléfono con un solo botón: busca «📲 Instalar app» en la pantalla de entrada o arriba en la app, tócalo y sigue el paso que te salga. Queda en tu pantalla como cualquier app, pa' que entres directo a tu caso.`,
};
function claveNovedades() {
  return 'sdfa_novedades_' + NOVEDADES.version + '_visto_' + (yo ? yo.id : '');
}
function mostrarNovedades() {
  if (!yo || NOVEDADES.version !== APP_VERSION) return;
  try { if (localStorage.getItem(claveNovedades())) return; } catch (e) { /* sin almacenamiento: se muestra igual */ }
  $('novedades-texto').innerHTML = esc(NOVEDADES.texto).replace(/\n/g, '<br>');
  $('modal-novedades').hidden = false;
}
$('btn-novedades-ok').onclick = () => {
  try { localStorage.setItem(claveNovedades(), '1'); } catch (e) { /* si no se puede guardar, se cierra igual */ }
  $('modal-novedades').hidden = true;
  /* v32: si una cuenta nueva estaba esperando detrás del aviso de
     novedades, su tour de bienvenida arranca ahora. */
  quizaIniciarTour();
};
/* ---------------- Tour de bienvenida (v32) ----------------
   Pedido de Mell (28/11/2026): quien se registra POR PRIMERA VEZ
   recibe una guía paso a paso DENTRO de la pantalla real — no un
   cartel suelto —: un foco que oscurece todo menos el elemento de
   verdad, una flecha apuntándole y un globito corto con «Siguiente»
   y «Saltar». Solo le sale a cuentas nuevas (tour_visto=false, que
   así nacen en el servidor); las cuentas anteriores traen
   tour_visto=true por la migración y las administradoras nunca lo
   ven. Al terminar o saltar se avisa al servidor (POST /api/tour/
   visto) y no vuelve a salir. Si un elemento no está en pantalla
   (ej. Anuncios oculto porque aún no hay anuncios), su paso se
   salta solo. */
const PASOS_TOUR = [
  { sel: null, texto: 'Hola, bienvenida 🌸 Este es el área de soporte de Digital Flower Agency. Aquí atendemos tu caso de forma privada. Te enseño rapidito dónde está cada cosa.' },
  { sel: 'btn-nuevo-caso', texto: 'Aquí puedes crear tus casos. Toca este botón, cuéntanos qué te pasó y por ese chat nos mandas tus capturas, videos y todo lo de tu caso.' },
  { sel: 'panel-historias', texto: 'Aquí en las Historias puedes publicar cómo va tu día o lo que quieras mostrarle a tus compañeras. Lo que subas se borra solo a las 24 horas.' },
  { sel: 'panel-anuncios', texto: 'En la parte de Anuncios te van a salir los avisos importantes de la agencia. Ahí puedes reaccionar y comentar, y todas lo pueden ver.' },
  { sel: null, texto: 'Tu caso es privado: solo tú y la administración lo pueden ver. ¡Ya estás lista!', final: true },
];
let tourActivo = false;
let tourPaso = 0;
let tourTarget = null;
let tourEspera = null;
function tourListo() {
  return Boolean(yo) && yo.rol !== 'admin' && yo.tour_visto === false && !vistaPrevia;
}
function quizaIniciarTour() {
  if (!tourListo() || tourActivo || tourEspera) return;
  /* Se espera a que la lista esté pintada (el botón de crear caso
     visible) y a que el aviso de novedades no esté delante. */
  let intentos = 0;
  tourEspera = setInterval(() => {
    intentos++;
    if (!tourListo() || tourActivo) { clearInterval(tourEspera); tourEspera = null; return; }
    const btn = $('btn-nuevo-caso');
    const listo = $('modal-novedades').hidden && !$('vista-lista').hidden
      && btn && !btn.hidden && btn.getBoundingClientRect().height > 0;
    if (listo) { clearInterval(tourEspera); tourEspera = null; iniciarTour(); }
    else if (intentos > 40) { clearInterval(tourEspera); tourEspera = null; }
  }, 300);
}
function elementoTour(sel) {
  if (!sel) return null;
  const el = $(sel);
  if (!el || el.hidden) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : null;
}
function iniciarTour() {
  tourActivo = true;
  tourPaso = -1;
  $('tour').hidden = false;
  tourSiguientePaso();
}
function tourSiguientePaso() {
  tourPaso++;
  while (tourPaso < PASOS_TOUR.length) {
    const paso = PASOS_TOUR[tourPaso];
    if (!paso.sel || elementoTour(paso.sel)) break;
    tourPaso++;
  }
  if (tourPaso >= PASOS_TOUR.length) { terminarTour(); return; }
  pintarPasoTour();
}
function pintarPasoTour() {
  const paso = PASOS_TOUR[tourPaso];
  $('tour-texto').textContent = paso.texto;
  $('tour-siguiente').textContent = paso.final ? 'Empezar' : 'Siguiente';
  $('tour-saltar').hidden = Boolean(paso.final);
  tourTarget = paso.sel ? elementoTour(paso.sel) : null;
  if (tourTarget) {
    try { tourTarget.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* sin scroll suave */ }
    posicionarTour();
    setTimeout(posicionarTour, 400);
  } else {
    posicionarTour();
  }
}
function posicionarTour() {
  if (!tourActivo) return;
  const spot = $('tour-spot');
  const flecha = $('tour-flecha');
  const globo = $('tour-globo');
  globo.classList.remove('centrada');
  globo.style.left = ''; globo.style.top = ''; globo.style.transform = '';
  if (!tourTarget) {
    spot.hidden = true;
    flecha.hidden = true;
    globo.classList.add('centrada');
    return;
  }
  const r = tourTarget.getBoundingClientRect();
  const pad = 6;
  spot.hidden = false;
  spot.style.left = (r.left - pad) + 'px';
  spot.style.top = (r.top - pad) + 'px';
  spot.style.width = (r.width + pad * 2) + 'px';
  spot.style.height = (r.height + pad * 2) + 'px';
  const gh = globo.offsetHeight || 170;
  const gw = globo.offsetWidth || 320;
  const debajo = (window.innerHeight - r.bottom) > gh + 76;
  globo.style.top = (debajo ? r.bottom + 58 : Math.max(10, r.top - gh - 58)) + 'px';
  globo.style.left = Math.min(Math.max(10, r.left + r.width / 2 - gw / 2), window.innerWidth - gw - 10) + 'px';
  flecha.hidden = false;
  flecha.style.left = Math.min(Math.max(6, r.left + r.width / 2 - 20), window.innerWidth - 46) + 'px';
  if (debajo) {
    flecha.style.top = (r.bottom + 9) + 'px';
    flecha.style.transform = 'rotate(-90deg)'; /* ➜ apuntando hacia arriba, al elemento */
  } else {
    flecha.style.top = (r.top - 49) + 'px';
    flecha.style.transform = 'rotate(90deg)'; /* ➜ apuntando hacia abajo, al elemento */
  }
}
async function terminarTour() {
  ocultarTour();
  if (yo) yo.tour_visto = true;
  try { await api('/api/tour/visto', { method: 'POST', body: '{}' }); }
  catch (e) { /* si no se pudo guardar, le saldrá de nuevo al entrar */ }
}
function ocultarTour() {
  tourActivo = false;
  tourTarget = null;
  if (tourEspera) { clearInterval(tourEspera); tourEspera = null; }
  const t = $('tour');
  if (t) t.hidden = true;
}
$('tour-siguiente').onclick = () => {
  if (PASOS_TOUR[tourPaso] && PASOS_TOUR[tourPaso].final) terminarTour();
  else tourSiguientePaso();
};
$('tour-saltar').onclick = () => terminarTour();
window.addEventListener('resize', () => { if (tourActivo) posicionarTour(); });

const ESTADOS = ['nuevo', 'esperando_evidencia', 'evidencia_completa', 'listos', 'resuelto', 'cerrado'];
const ESTADO_LABELS = {
  nuevo: 'Nuevo', esperando_evidencia: 'Esperando evidencia', evidencia_completa: 'Evidencia completa',
  listos: 'Listos', resuelto: 'Resuelto', cerrado: 'Cerrado',
};
const STICKERS = ['🌸', '💜', '🦋', '🌷', '💐', '✨', '🙏', '💪', '👍', '❤️', '🌺', '🍀'];

let token = localStorage.getItem('sdfa_token') || '';
let yo = null;
let casoActual = null;
/* Mensajes del caso abierto, por id (para responder y eliminar). */
let mensajesPorId = new Map();
/* Casos de la última lista cargada, por id (para el menú de la lista). */
let casosPorId = new Map();
/* Mensaje al que se está respondiendo (cita tipo WhatsApp), o null. */
let respondiendoA = null;
let filtroEstado = 'todos';
let poll = null;
let deferredInstall = null;
/* Vista previa "Ver como creadora": solo visual y solo para la administradora.
   Nunca cambia el rol real (yo.rol) ni los permisos en el servidor. */
let vistaPrevia = false;
function rolVista() { return vistaPrevia ? 'creadora' : (yo ? yo.rol : null); }
function bloqueadoPorPreview() {
  if (!vistaPrevia) return false;
  alert('Estás viendo la app como creadora (vista previa). Vuelve a administradora para enviar o guardar cambios de verdad.');
  return true;
}

/* ---------------- API ---------------- */
async function api(path, opts = {}) {
  const r = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(opts.headers || {}) },
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { salir(); throw new Error(data.error || 'Sesión expirada'); }
  if (!r.ok) throw new Error(data.error || 'Algo salió mal, inténtalo de nuevo.');
  return data;
}
function urlAdjunto(m) {
  return m.archivo + '?token=' + encodeURIComponent(token);
}
function urlFoto(foto) {
  return foto ? foto + '?token=' + encodeURIComponent(token) : '';
}
function inicialesDe(nombre) {
  return (nombre || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
}
/* Rellena un elemento .avatar con la foto de perfil o, si no hay, las iniciales. */
function pintarAvatar(el, nombre, foto) {
  if (!el) return;
  if (foto) el.innerHTML = `<img src="${urlFoto(foto)}" alt="">`;
  else el.textContent = inicialesDe(nombre);
}
/* HTML de un avatar (foto o iniciales) para listas y mensajes. */
function avatarHTML(nombre, foto, clase) {
  return foto
    ? `<span class="avatar ${clase || ''}"><img src="${urlFoto(foto)}" alt=""></span>`
    : `<span class="avatar ${clase || ''}">${esc(inicialesDe(nombre))}</span>`;
}
function esc(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
/* Convierte los enlaces de un texto YA escapado en enlaces tocables que se
   abren al tocarlos (pedido de Mell, 26/11/2026: los links de los videos que
   mandan las creadoras no se podían tocar en el chat). */
function linkify(htmlEscapado) {
  return String(htmlEscapado || '').replace(/(https?:\/\/[^\s<]+|www\.[^\s<]+|(?:tiktok\.com|vm\.tiktok\.com|shop\.tiktok\.com|discord\.gg|drive\.google\.com|docs\.google\.com|instagram\.com|youtube\.com|youtu\.be)\/[^\s<]*)/g, (u) => {
    let cola = '';
    let limpio = u;
    while (/[.,;:!?)\]]$/.test(limpio)) { cola = limpio.slice(-1) + cola; limpio = limpio.slice(0, -1); }
    const href = /^https?:\/\//.test(limpio) ? limpio : 'https://' + limpio;
    return `<a class="link-msg" href="${href}" target="_blank" rel="noopener noreferrer">${limpio}</a>${cola}`;
  });
}
function hora(iso) {
  try {
    return new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  } catch (e) { return ''; }
}

/* ---------------- Vistas ---------------- */
function mostrar(id) {
  for (const v of ['vista-auth', 'vista-lista', 'vista-nuevo', 'vista-chat', 'vista-perfil']) $(v).hidden = v !== id;
  /* El panel de stickers y la barra de escribir solo existen dentro del chat:
     al salir de esa vista se cierran siempre. */
  if (id !== 'vista-chat') { $('stickers').hidden = true; $('menu-mas').hidden = true; }
  /* En el chat, el pie del shell se esconde (body.en-chat) para que la
     conversación ocupe toda la altura, como un chat normal. */
  document.body.classList.toggle('en-chat', id === 'vista-chat');
  clearInterval(poll); poll = null;
  if (id === 'vista-lista') { cargarLista(); poll = setInterval(cargarLista, 15000); }
  if (id === 'vista-chat') { poll = setInterval(() => cargarMensajes(false), 6000); }
  /* App shell: el scroll vive en el área de contenido, no en la ventana.
     Al cambiar de vista, esa área vuelve arriba. */
  $(id).scrollTop = 0;
}
function salir() {
  token = ''; yo = null; casoActual = null; vistaPrevia = false;
  localStorage.removeItem('sdfa_token');
  $('btn-salir').hidden = true; $('quien').textContent = '';
  $('btn-perfil').hidden = true; $('mi-avatar').hidden = true;
  $('btn-vista-creadora').hidden = true; $('franja-preview').hidden = true;
  $('btn-usuarias').hidden = true; $('panel-usuarias').hidden = true;
  $('btn-directorio').hidden = true; $('panel-directorio').hidden = true;
  $('panel-anuncios').hidden = true;
  $('panel-historias').hidden = true;
  cerrarVisorHistoria();
  $('modal-novedades').hidden = true;
  ocultarTour();
  cerrarMenuCaso();
  mostrar('vista-auth');
}

/* ---------------- Autenticación ---------------- */
$('tab-login').onclick = () => {
  $('tab-login').classList.add('activa'); $('tab-registro').classList.remove('activa');
  $('form-login').hidden = false; $('form-registro').hidden = true;
};
$('tab-registro').onclick = () => {
  $('tab-registro').classList.add('activa'); $('tab-login').classList.remove('activa');
  $('form-registro').hidden = false; $('form-login').hidden = true;
};
$('form-login').onsubmit = async (e) => {
  e.preventDefault(); $('login-error').textContent = '';
  try {
    const d = await api('/api/login', { method: 'POST', body: JSON.stringify({ email: $('login-email').value, password: $('login-pass').value }) });
    entrar(d);
  } catch (err) { $('login-error').textContent = err.message; }
};
/* Vista previa de la foto elegida en el registro */
$('reg-foto').onchange = () => {
  const f = $('reg-foto').files[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  $('reg-foto-preview').innerHTML = `<img src="${url}" alt="">`;
};
async function subirFoto(file) {
  const fd = new FormData(); fd.append('foto', file);
  const r = await fetch('/api/profile/foto', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'No se pudo subir la foto.');
  return d.user;
}
$('form-registro').onsubmit = async (e) => {
  e.preventDefault(); $('reg-error').textContent = '';
  try {
    const d = await api('/api/register', {
      method: 'POST',
      body: JSON.stringify({ nombre: $('reg-nombre').value, email: $('reg-email').value, tiktok: $('reg-tiktok').value, password: $('reg-pass').value }),
    });
    token = d.token; // la foto se sube ya autenticada, antes de entrar
    const fotoFile = $('reg-foto').files[0];
    if (fotoFile) {
      try { d.user = await subirFoto(fotoFile); } catch (err) { /* la cuenta ya se creó: la foto se puede poner luego en Mi perfil */ }
    }
    e.target.reset();
    $('reg-foto-preview').textContent = '🌸';
    entrar(d);
  } catch (err) { $('reg-error').textContent = err.message; }
};
function entrar(d) {
  token = d.token; yo = d.user; vistaPrevia = false;
  localStorage.setItem('sdfa_token', token);
  $('btn-salir').hidden = false;
  $('btn-perfil').hidden = false;
  $('quien').textContent = yo.rol === 'admin' ? `🌸 ${yo.nombre} (administradora)` : `Hola, ${yo.nombre}`;
  $('mi-avatar').hidden = false;
  pintarAvatar($('mi-avatar'), yo.nombre, yo.foto);
  aplicarVista();
  mostrar('vista-lista');
  estadoNotif();
  asegurarSuscripcion();
  mostrarNovedades();
  /* v32: tour de bienvenida pa' cuentas nuevas (tour_visto=false). */
  quizaIniciarTour();
}
$('btn-salir').onclick = salir;

/* ---------------- Mi perfil ---------------- */
$('btn-perfil').onclick = () => {
  if (!yo) return;
  $('perfil-nombre').value = yo.nombre || '';
  $('perfil-tiktok').value = yo.tiktok || '';
  $('perfil-error').textContent = ''; $('perfil-ok').textContent = '';
  pintarAvatar($('perfil-foto-preview'), yo.nombre, yo.foto);
  mostrar('vista-perfil');
};
$('btn-volver-perfil').onclick = () => mostrar('vista-lista');
$('perfil-foto').onchange = async () => {
  const f = $('perfil-foto').files[0];
  $('perfil-foto').value = '';
  if (!f || !yo) return;
  $('perfil-error').textContent = ''; $('perfil-ok').textContent = '';
  try {
    yo = await subirFoto(f);
    pintarAvatar($('perfil-foto-preview'), yo.nombre, yo.foto);
    pintarAvatar($('mi-avatar'), yo.nombre, yo.foto);
    $('perfil-ok').textContent = '✔ Foto actualizada.';
    refrescarVistaActual();
  } catch (err) { $('perfil-error').textContent = err.message; }
};
$('form-perfil').onsubmit = async (e) => {
  e.preventDefault();
  $('perfil-error').textContent = ''; $('perfil-ok').textContent = '';
  try {
    const d = await api('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify({ nombre: $('perfil-nombre').value, tiktok: $('perfil-tiktok').value }),
    });
    yo = d.user;
    $('quien').textContent = yo.rol === 'admin' ? `🌸 ${yo.nombre} (administradora)` : `Hola, ${yo.nombre}`;
    pintarAvatar($('mi-avatar'), yo.nombre, yo.foto);
    pintarAvatar($('perfil-foto-preview'), yo.nombre, yo.foto);
    $('perfil-ok').textContent = '✔ Perfil guardado.';
  } catch (err) { $('perfil-error').textContent = err.message; }
};

/* ---------------- Vista previa como creadora (solo administradora) ---------------- */
function aplicarVista() {
  const rv = rolVista();
  $('lista-titulo').textContent = rv === 'admin' ? 'Casos de la agencia' : 'Mis casos';
  $('btn-nuevo-caso').hidden = rv === 'admin';
  $('admin-resumen').hidden = rv !== 'admin';
  $('filtros-estado').hidden = rv !== 'admin';
  $('btn-usuarias').hidden = rv !== 'admin';
  $('btn-directorio').hidden = rv !== 'admin';
  if (rv !== 'admin') { $('panel-usuarias').hidden = true; $('panel-directorio').hidden = true; cerrarMenuCaso(); }
  $('franja-preview').hidden = !vistaPrevia;
  /* El botón de entrar a la vista previa es para TODAS las administradoras
     (yo.rol === 'admin', incluidas las promovidas desde el panel), no solo
     para la cuenta principal, y solo fuera de la vista previa (dentro,
     manda el de la franja). */
  $('btn-vista-creadora').hidden = !yo || yo.rol !== 'admin' || vistaPrevia;
}
function textoChatSub(caso) {
  return rolVista() === 'admin'
    ? `${caso.creadoraNombre} ${caso.creadoraTiktok || ''} · ${ESTADO_LABELS[caso.estado]}`
    : `Tu caso · ${ESTADO_LABELS[caso.estado]} · Solo tú y la administradora ven este chat`;
}
function refrescarVistaActual() {
  if (!$('vista-lista').hidden) cargarLista();
  if (!$('vista-chat').hidden && casoActual) {
    $('chat-sub').textContent = textoChatSub(casoActual);
    renderDetalles(casoActual);
    cargarMensajes(false);
  }
}
$('btn-vista-creadora').onclick = () => {
  if (!yo || yo.rol !== 'admin') return;
  vistaPrevia = true;
  aplicarVista();
  refrescarVistaActual();
};
$('btn-volver-admin').onclick = () => {
  vistaPrevia = false;
  aplicarVista();
  refrescarVistaActual();
};

/* ---------------- Administradoras: promover y degradar usuarias ----------------
   Solo lo ve y lo usa una administradora; el servidor vuelve a verificar
   el rol en cada llamada, así que ocultarlo aquí es solo presentación. */
let usuariasCache = [];
$('btn-usuarias').onclick = () => {
  const panel = $('panel-usuarias');
  panel.hidden = !panel.hidden;
  if (!panel.hidden) cargarUsuarias();
};
async function cargarUsuarias() {
  if (!yo || yo.rol !== 'admin') return;
  try {
    const { usuarias } = await api('/api/admin/usuarios');
    usuariasCache = usuarias;
    $('lista-usuarias').innerHTML = usuarias.map((u) => {
      let accion;
      if (u.esPrincipal) {
        accion = '<span class="chip chip-admin">Administradora principal</span>';
      } else if (u.rol === 'admin') {
        accion = `<button type="button" class="btn btn-soft" data-rol="creadora" data-id="${u.id}">Quitar administración</button>`;
      } else {
        accion = `<button type="button" class="btn btn-primary" data-rol="admin" data-id="${u.id}">Hacer administradora</button>`;
      }
      return `<div class="usuaria-item">
        ${avatarHTML(u.nombre, u.foto)}
        <span class="caso-info">
          <span class="t">${esc(u.nombre)}${u.id === yo.id ? ' (tú)' : ''} ${u.tiktok ? `<span class="muted">${esc(u.tiktok)}</span>` : ''}</span>
          <span class="s" style="display:block">${esc(u.email)}</span>
          <span class="chips"><span class="chip ${u.rol === 'admin' ? 'chip-admin' : ''}">${u.rol === 'admin' ? 'Administradora' : 'Creadora'}</span></span>
        </span>
        ${accion}
      </div>`;
    }).join('');
    for (const b of $('lista-usuarias').querySelectorAll('button[data-rol]')) {
      b.onclick = () => cambiarRolUsuaria(Number(b.dataset.id), b.dataset.rol);
    }
  } catch (e) { alert(e.message); }
}
async function cambiarRolUsuaria(id, rol) {
  const u = usuariasCache.find((x) => x.id === id);
  const nombre = u ? u.nombre : 'esta usuaria';
  const texto = rol === 'admin'
    ? `¿Hacer administradora a ${nombre}? Va a ver TODOS los casos de la agencia, igual que tú.`
    : `¿Quitarle la administración a ${nombre}? Volverá a ver solo sus propios casos.`;
  if (!confirm(texto)) return;
  try {
    await api(`/api/admin/usuarios/${id}/rol`, { method: 'PATCH', body: JSON.stringify({ rol }) });
    if (id === yo.id) {
      /* Me cambié el rol a mí misma: refresco mi sesión local al momento. */
      const d = await api('/api/me');
      yo = d.user;
      aplicarVista();
    }
    cargarUsuarias();
    cargarLista();
  } catch (err) { alert(err.message); }
}

/* ---------------- Directorio: escribir directo a una creadora (v25) ----------------
   Pedido de Mell (25/11/2026): poder buscar a las chicas por nombre y
   escribirles ella primero, sin esperar a que abran un caso. La lista
   sale del mismo endpoint de usuarias (el servidor verifica el rol);
   al tocar «Escribir», el servidor abre (o reusa) la conversación
   directa de esa creadora y se entra a su chat. */
let directorioCache = [];
$('btn-directorio').onclick = () => {
  const panel = $('panel-directorio');
  panel.hidden = !panel.hidden;
  if (!panel.hidden) { cargarDirectorio(); $('buscar-creadora').focus(); }
};
async function cargarDirectorio() {
  if (!yo || yo.rol !== 'admin') return;
  try {
    const { usuarias } = await api('/api/admin/usuarios');
    directorioCache = usuarias.filter((u) => u.rol !== 'admin');
    pintarDirectorio();
  } catch (e) { alert(e.message); }
}
function pintarDirectorio() {
  const ql = $('buscar-creadora').value.trim().toLowerCase();
  const lista = directorioCache.filter((u) => !ql
    || (u.nombre || '').toLowerCase().includes(ql)
    || (u.tiktok || '').toLowerCase().includes(ql));
  $('lista-creadoras').innerHTML = lista.length ? lista.map((u) => `
    <div class="usuaria-item">
      ${avatarHTML(u.nombre, u.foto)}
      <span class="caso-info">
        <span class="t">${esc(u.nombre)} ${u.tiktok ? `<span class="muted">${esc(u.tiktok)}</span>` : ''}</span>
      </span>
      <button type="button" class="btn btn-primary" data-escribir="${u.id}">✉️ Escribir</button>
    </div>`).join('') : '<p class="muted">Ninguna creadora coincide con esa búsqueda.</p>';
  for (const b of $('lista-creadoras').querySelectorAll('button[data-escribir]')) {
    b.onclick = () => escribirDirecto(Number(b.dataset.escribir));
  }
}
$('buscar-creadora').oninput = pintarDirectorio;
async function escribirDirecto(id) {
  try {
    const d = await api(`/api/creadoras/${id}/directo`, { method: 'POST', body: '{}' });
    $('panel-directorio').hidden = true;
    abrirCaso(d.caso.id);
  } catch (e) { alert(e.message); }
}

/* ---------------- Lista de casos ---------------- */
/* ---------------- Anuncios (v29) ----------------
   Sección visible para TODAS las usuarias arriba de la lista de casos,
   del más reciente al más viejo y con su fecha. Solo las cuentas
   administradoras ven el formulario de publicar y el botón de borrar
   (el servidor además lo exige: POST/DELETE son solo-admin). */
function fechaAnuncio(iso) {
  try {
    return new Date(iso).toLocaleString('es', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  } catch (e) { return ''; }
}
/* Reacciones y comentarios de los anuncios (v30, pedido de Mell el
   27/11/2026): los anuncios son el espacio común — todas ven las
   reacciones y los comentarios de las demás, como en una publicación.
   Los chats de los casos siguen privados y entre creadoras no hay
   mensajes directos. La barra de emojis abierta y el comentario a
   medio escribir se conservan entre repintados, pa' que reaccionar
   en un anuncio no borre lo que se estaba escribiendo en otro. */
const barrasReaccAbiertas = new Set();
const EMOJIS_RAPIDOS_ANUNCIO = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
function reaccionesAnuncioHTML(a) {
  if (!a.reacciones) return '';
  const chips = Object.entries(a.reacciones)
    .filter(([, u]) => Array.isArray(u) && u.length)
    .map(([e, u]) => `<button type="button" class="reaccion${yo && u.includes(yo.id) ? ' mia' : ''}" data-reacc-anuncio="${a.id}" data-emoji="${e}" title="Toca para poner o quitar tu reacción">${e}${u.length > 1 ? ' ' + u.length : ''}</button>`)
    .join('');
  return chips ? `<div class="reacciones">${chips}</div>` : '';
}
function barraReaccAnuncioHTML(a) {
  if (!barrasReaccAbiertas.has(a.id)) return '';
  return `<div class="anuncio-reacc-bar">
    ${EMOJIS_RAPIDOS_ANUNCIO.map((e) => `<button type="button" data-reacc-anuncio="${a.id}" data-emoji="${e}" title="Reaccionar con ${e}">${e}</button>`).join('')}
    <input type="text" class="anuncio-reacc-input" data-reacc-input-anuncio="${a.id}" placeholder="Otro emoji de tu teclado…" autocomplete="off">
  </div>`;
}
function comentariosAnuncioHTML(a, esAdmin) {
  const lista = (a.comentarios || []).map((c) => `
    <div class="comentario">
      <p class="comentario-texto"><strong>${esc(c.autorNombre || 'Usuaria')}:</strong> ${linkify(esc(c.texto)).replace(/\n/g, '<br>')} <span class="muted small">· ${fechaAnuncio(c.createdAt)}</span></p>
      ${(esAdmin || (yo && c.autorId === yo.id)) ? `<button type="button" class="btn btn-ghost comentario-borrar" data-borrar-comentario="${a.id}:${c.id}" title="Borrar comentario">🗑️</button>` : ''}
    </div>`).join('');
  return `
    <div class="comentarios">${lista}</div>
    <div class="comentario-form">
      <input type="text" class="comentario-input" data-comentario-input="${a.id}" placeholder="Escribe un comentario…" maxlength="1000" autocomplete="off">
      <button type="button" class="btn btn-primary comentario-enviar" data-comentar="${a.id}">Comentar</button>
    </div>`;
}
async function cargarAnuncios() {
  if (!yo) return;
  try {
    const { anuncios } = await api('/api/anuncios');
    const esAdmin = rolVista() === 'admin';
    /* Borradores de comentarios a medio escribir, por anuncio. */
    const borradores = {};
    for (const inp of $('lista-anuncios').querySelectorAll('[data-comentario-input]')) {
      if (inp.value) borradores[inp.dataset.comentarioInput] = inp.value;
    }
    $('form-anuncio').hidden = !esAdmin;
    /* Sin anuncios y sin ser admin, la sección ni se muestra. */
    $('panel-anuncios').hidden = !esAdmin && !anuncios.length;
    $('anuncios-vacio').hidden = anuncios.length > 0;
    $('lista-anuncios').innerHTML = anuncios.map((a) => `
      <article class="anuncio-item">
        <p class="anuncio-texto">${linkify(esc(a.texto)).replace(/\n/g, '<br>')}</p>
        <div class="anuncio-pie">
          <span class="muted small">${esc(a.autorNombre || 'Equipo')} · ${fechaAnuncio(a.createdAt)}</span>
          ${esAdmin ? `<button type="button" class="btn btn-ghost anuncio-borrar" data-borrar-anuncio="${a.id}" title="Borrar anuncio">🗑️ Borrar</button>` : ''}
        </div>
        ${reaccionesAnuncioHTML(a)}
        <div class="anuncio-acciones">
          <button type="button" class="btn btn-ghost anuncio-accion" data-toggle-reacc="${a.id}">😊 Reaccionar</button>
          <span class="muted small">💬 ${(a.comentarios || []).length} comentario${(a.comentarios || []).length === 1 ? '' : 's'}</span>
        </div>
        ${barraReaccAnuncioHTML(a)}
        ${comentariosAnuncioHTML(a, esAdmin)}
      </article>`).join('');
    for (const inp of $('lista-anuncios').querySelectorAll('[data-comentario-input]')) {
      const v = borradores[inp.dataset.comentarioInput];
      if (v) inp.value = v;
    }
    for (const b of $('lista-anuncios').querySelectorAll('[data-borrar-anuncio]')) {
      b.onclick = () => borrarAnuncio(Number(b.dataset.borrarAnuncio));
    }
    for (const b of $('lista-anuncios').querySelectorAll('[data-reacc-anuncio]')) {
      b.onclick = () => enviarReaccionAnuncio(Number(b.dataset.reaccAnuncio), b.dataset.emoji);
    }
    for (const b of $('lista-anuncios').querySelectorAll('[data-toggle-reacc]')) {
      b.onclick = () => {
        const id = Number(b.dataset.toggleReacc);
        if (barrasReaccAbiertas.has(id)) barrasReaccAbiertas.delete(id); else barrasReaccAbiertas.add(id);
        cargarAnuncios();
      };
    }
    for (const b of $('lista-anuncios').querySelectorAll('[data-comentar]')) {
      b.onclick = () => comentarAnuncio(Number(b.dataset.comentar));
    }
    for (const b of $('lista-anuncios').querySelectorAll('[data-borrar-comentario]')) {
      b.onclick = () => {
        const partes = b.dataset.borrarComentario.split(':').map(Number);
        borrarComentarioAnuncio(partes[0], partes[1]);
      };
    }
    for (const inp of $('lista-anuncios').querySelectorAll('[data-comentario-input]')) {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); comentarAnuncio(Number(inp.dataset.comentarioInput)); }
      });
    }
    for (const inp of $('lista-anuncios').querySelectorAll('[data-reacc-input-anuncio]')) {
      inp.addEventListener('input', () => {
        const v = inp.value.trim();
        if (!v) return;
        let emoji = v;
        try { emoji = [...new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(v)][0].segment; }
        catch (err) { emoji = [...v][0]; }
        if (!emoji || /[\p{L}\p{N}\s]/u.test(emoji)) return;
        inp.value = '';
        enviarReaccionAnuncio(Number(inp.dataset.reaccInputAnuncio), emoji);
      });
    }
  } catch (e) { /* si los anuncios fallan, la lista de casos sigue */ }
}
async function enviarReaccionAnuncio(id, emoji) {
  if (bloqueadoPorPreview()) return;
  try {
    await api(`/api/anuncios/${id}/reaccion`, { method: 'POST', body: JSON.stringify({ emoji }) });
    cargarAnuncios();
  } catch (e) { alert(e.message); }
}
async function comentarAnuncio(id) {
  if (bloqueadoPorPreview()) return;
  const inp = $('lista-anuncios').querySelector(`[data-comentario-input="${id}"]`);
  const texto = inp ? inp.value.trim() : '';
  if (!texto) return;
  try {
    await api(`/api/anuncios/${id}/comentarios`, { method: 'POST', body: JSON.stringify({ texto }) });
    if (inp) inp.value = '';
    cargarAnuncios();
  } catch (e) { alert(e.message); }
}
async function borrarComentarioAnuncio(aid, cid) {
  if (bloqueadoPorPreview()) return;
  if (!confirm('¿Borrar este comentario?')) return;
  try {
    await api(`/api/anuncios/${aid}/comentarios/${cid}`, { method: 'DELETE' });
    cargarAnuncios();
  } catch (e) { alert(e.message); }
}
$('btn-publicar-anuncio').onclick = async () => {
  if (bloqueadoPorPreview()) return;
  const texto = $('anuncio-texto').value.trim();
  $('anuncio-error').textContent = '';
  if (!texto) { $('anuncio-error').textContent = 'Escribe el anuncio antes de publicarlo.'; return; }
  try {
    await api('/api/anuncios', { method: 'POST', body: JSON.stringify({ texto }) });
    $('anuncio-texto').value = '';
    cargarAnuncios();
  } catch (e) { $('anuncio-error').textContent = e.message; }
};
async function borrarAnuncio(id) {
  if (bloqueadoPorPreview()) return;
  if (!confirm('¿Borrar este anuncio? Dejará de verse para todas las creadoras.')) return;
  try {
    await api('/api/anuncios/' + id, { method: 'DELETE' });
    cargarAnuncios();
  } catch (e) { alert(e.message); }
}

/* ---------------- Historias (v31) ----------------
   Sección NUEVA, independiente de los Anuncios: una fila de
   cuadraditos arriba de la lista, tipo Instagram/WhatsApp, con las
   cosas del día. TODAS las usuarias publican su historia (texto,
   foto o video) y todas ven las de las demás; el servidor borra cada
   historia a las 24 horas de publicada. Al tocar un cuadradito se
   abre el visor a pantalla completa y se pasa a la anterior o la
   siguiente con las flechas. Cada quien borra las suyas y las
   administradoras cualquiera (el servidor lo vuelve a verificar).
   Sin reacciones ni comentarios: eso es solo de los Anuncios. */
let historiasCache = [];
let historiaIdx = 0;
function miniHistoriaHTML(h) {
  if (h.archivo && (h.mime || '').startsWith('image/')) {
    return `<img class="historia-previa-media historia-difuminada" src="${urlFoto(h.archivo)}" alt="">`;
  }
  if (h.archivo && (h.mime || '').startsWith('video/')) {
    return `<video class="historia-previa-media historia-difuminada" src="${urlFoto(h.archivo)}" muted playsinline preload="metadata"></video><span class="historia-play">▶</span>`;
  }
  /* Historia de texto (v33): como en WhatsApp, desde fuera se intuye
     el contenido: la plantilla y el texto se ven con un difuminado
     suave. Si una historia vieja no trae texto, se muestran las
     iniciales de la autora dentro de esa misma vista previa. */
  const contenido = String(h.texto || '').trim() || inicialesDe(h.autorNombre);
  return `<span class="historia-previa-fondo plantilla-bg plantilla-${esc(h.plantilla || 'dfa-purpura')} historia-difuminada"><span class="historia-previa-texto">${esc(contenido)}</span></span>`;
}
function claseCuadroHistoria(h) {
  /* Desde v33 la plantilla de una historia de texto vive en su fondo
     interior difuminado, no en el cuadro exterior: así el anillo y el
     borde del tile se quedan nítidos. */
  return '';
}
async function cargarHistorias() {
  if (!yo) return;
  try {
    const { historias } = await api('/api/historias');
    historiasCache = historias;
    /* La API llega ordenada de la más reciente a la más antigua. La
       fila muestra UN tile por autora y su vista previa es la primera
       aparición de esa autora: su historia más reciente. El índice
       guardado en el tile sigue siendo el de historiasCache, así el
       visor abre exactamente en esa historia y no cambia su avance. */
    const autorasConTile = new Set();
    const tilesHistorias = [];
    historias.forEach((h, i) => {
      const autora = h.autorId != null ? `id:${h.autorId}` : `nombre:${h.autorNombre || ''}`;
      if (autorasConTile.has(autora)) return;
      autorasConTile.add(autora);
      tilesHistorias.push({ h, i });
    });
    $('panel-historias').hidden = false;
    $('fila-historias').innerHTML = `
      <button type="button" class="historia-item" id="btn-nueva-historia" title="Publicar tu historia del día">
        <span class="historia-cuadro historia-mas">+</span>
        <span class="historia-nombre">Tu historia</span>
      </button>` + tilesHistorias.map(({ h, i }) => `
      <button type="button" class="historia-item" data-historia="${i}" title="Historia de ${esc(h.autorNombre || '')}">
        <span class="historia-cuadro${claseCuadroHistoria(h)}">${miniHistoriaHTML(h)}</span>
        <span class="historia-nombre">${esc((h.autorNombre || '').split(' ')[0])}</span>
      </button>`).join('');
    $('btn-nueva-historia').onclick = () => { $('form-historia').hidden = !$('form-historia').hidden; };
    for (const b of $('fila-historias').querySelectorAll('[data-historia]')) {
      b.onclick = () => abrirVisorHistoria(Number(b.dataset.historia));
    }
  } catch (e) { /* si las historias fallan, la lista de casos sigue */ }
}
/* ---------------- Historias de texto con plantillas (v32) ----------------
   Tipo Instagram: al crear una historia se elige entre «Foto o video»
   (como siempre, con opción de cámara donde el aparato la ofrece) y
   «Escribir texto», que publica el texto sobre una plantilla de
   fondo: colores sólidos/degradados y tres plantillas de la agencia
   hechas con CSS. La lista de ids debe coincidir con la del servidor
   (PLANTILLAS_HISTORIA en server.js), que es quien valida. */
const PLANTILLAS_HISTORIA = [
  { id: 'purpura', nombre: 'Púrpura' },
  { id: 'rosado', nombre: 'Rosado' },
  { id: 'malva', nombre: 'Malva' },
  { id: 'azul', nombre: 'Azul' },
  { id: 'verde', nombre: 'Verde' },
  { id: 'anaranjado', nombre: 'Anaranjado' },
  { id: 'negro', nombre: 'Negro' },
  { id: 'dfa-malva-flores', nombre: 'Malva con flores rosadas 🌸' },
  { id: 'dfa-purpura', nombre: 'Púrpura Digital Flower 🌸' },
  { id: 'dfa-rosado-flores', nombre: 'Rosado suave con flores 🌸' },
];
let historiaModo = 'media';
let plantillaSel = 'dfa-purpura';
function pintarPlantillas() {
  $('historia-plantillas').innerHTML = PLANTILLAS_HISTORIA.map((p) =>
    `<button type="button" class="plantilla-chip plantilla-${p.id}${p.id === plantillaSel ? ' sel' : ''}" data-plantilla="${p.id}" title="${esc(p.nombre)}" aria-label="${esc(p.nombre)}"></button>`).join('');
  for (const b of $('historia-plantillas').querySelectorAll('[data-plantilla]')) {
    b.onclick = () => { plantillaSel = b.dataset.plantilla; pintarPlantillas(); pintarPreviewHistoria(); };
  }
}
function pintarPreviewHistoria() {
  const prev = $('historia-preview');
  prev.className = 'historia-preview plantilla-' + plantillaSel;
  const t = $('historia-texto').value.trim();
  $('historia-preview-texto').textContent = t || 'Tu texto se va a ver así 🌸';
}
function ponerModoHistoria(modo) {
  historiaModo = modo;
  $('historia-zona-media').hidden = modo !== 'media';
  $('historia-zona-texto').hidden = modo !== 'texto';
  $('historia-modo-media').className = 'btn ' + (modo === 'media' ? 'btn-primary' : 'btn-soft');
  $('historia-modo-texto').className = 'btn ' + (modo === 'texto' ? 'btn-primary' : 'btn-soft');
  if (modo === 'texto') { pintarPlantillas(); pintarPreviewHistoria(); }
}
$('historia-modo-media').onclick = () => ponerModoHistoria('media');
$('historia-modo-texto').onclick = () => ponerModoHistoria('texto');
$('historia-texto').addEventListener('input', pintarPreviewHistoria);
function archivoHistoriaElegido() {
  return $('historia-archivo').files[0] || $('historia-camara').files[0] || null;
}
function nombreArchivoHistoria() {
  const f = archivoHistoriaElegido();
  $('historia-archivo-nombre').textContent = f ? f.name : '';
}
$('historia-archivo').onchange = () => { $('historia-camara').value = ''; nombreArchivoHistoria(); };
$('historia-camara').onchange = () => { $('historia-archivo').value = ''; nombreArchivoHistoria(); };
$('btn-publicar-historia').onclick = async () => {
  if (bloqueadoPorPreview()) return;
  $('historia-error').textContent = '';
  const fd = new FormData();
  if (historiaModo === 'texto') {
    const texto = $('historia-texto').value.trim();
    if (!texto) { $('historia-error').textContent = 'Escribe algo pa’ tu historia de texto.'; return; }
    fd.append('texto', texto);
    fd.append('plantilla', plantillaSel);
  } else {
    const texto = $('historia-texto-media').value.trim();
    const f = archivoHistoriaElegido();
    if (!texto && !f) { $('historia-error').textContent = 'Escribe algo o adjunta una foto o un video.'; return; }
    fd.append('texto', texto);
    if (f) fd.append('file', f);
  }
  try {
    const r = await fetch('/api/historias', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'No se pudo publicar la historia.');
    $('historia-texto').value = '';
    $('historia-texto-media').value = '';
    $('historia-archivo').value = '';
    $('historia-camara').value = '';
    $('historia-archivo-nombre').textContent = '';
    $('form-historia').hidden = true;
    cargarHistorias();
  } catch (e) { $('historia-error').textContent = e.message; }
};
/* Visor de historias a pantalla completa, con barritas de progreso
   arriba y flechas pa' pasar de una a otra, como en Instagram.
   Al abrir una historia se registra la vista (el servidor la guarda;
   SOLO la autora ve quién vio la suya). Debajo va la barra de
   reacciones: una reacción por persona y por historia, con toggle,
   como en Instagram; la autora ve además el detalle de reacciones
   y la lista de vistas de SU historia. */
const EMOJIS_HISTORIA = ['❤️', '😂', '😊', '😮', '😢', '🙏', '👍'];
const vistasRegistradas = new Set();
function registrarVistaHistoria(h) {
  if (!h || vistasRegistradas.has(h.id)) return;
  vistasRegistradas.add(h.id);
  api(`/api/historias/${h.id}/vista`, { method: 'POST', body: '{}' }).catch(() => { /* la vista es un extra */ });
}
function reaccionesHistoriaHTML(h) {
  return EMOJIS_HISTORIA.map((e) =>
    `<button type="button" class="vh-reacc${h.miReaccion === e ? ' mia' : ''}" data-reacc-historia="${e}" title="Reaccionar con ${e}">${e}</button>`).join('');
}
function vistasHistoriaHTML(h) {
  /* Este bloque solo se pinta cuando el servidor mandó las vistas,
     y eso solo pasa si quien mira es la autora de la historia. */
  if (!Array.isArray(h.vistas)) return '';
  const vistas = h.vistas.length
    ? `<p class="vh-vistas-titulo">👁 Visto por ${h.vistas.length}:</p>` +
      h.vistas.map((v) => `<span class="vh-vista">${avatarHTML(v.nombre, v.foto, 'avatar-msg')} ${esc(v.nombre)}</span>`).join('')
    : '<p class="vh-vistas-titulo">👁 Todavía nadie la ha visto.</p>';
  const reacc = (h.reaccionesDetalle || []).length
    ? `<p class="vh-vistas-titulo">Reacciones:</p>` +
      h.reaccionesDetalle.map((r) => `<p class="vh-reacc-detalle">${r.emoji} ${esc(r.nombres.join(', '))}</p>`).join('')
    : '';
  return vistas + reacc;
}
async function enviarReaccionHistoria(emoji) {
  const h = historiasCache[historiaIdx];
  if (!h || bloqueadoPorPreview()) return;
  try {
    const d = await api(`/api/historias/${h.id}/reaccion`, { method: 'POST', body: JSON.stringify({ emoji }) });
    h.miReaccion = d.miReaccion;
    if (d.reaccionesDetalle) h.reaccionesDetalle = d.reaccionesDetalle;
    $('vh-reacciones').innerHTML = reaccionesHistoriaHTML(h);
    const bloque = vistasHistoriaHTML(h);
    $('vh-vistas').innerHTML = bloque;
    $('vh-vistas').hidden = !bloque;
  } catch (e) { alert(e.message); }
}
function detenerVideoHistoria() {
  const vid = $('vh-video');
  if (!vid) return;
  try { vid.pause(); } catch (e) { /* sin video en curso */ }
  vid.removeAttribute('src');
  try { vid.load(); } catch (e) { /* nada que recargar */ }
}
function pintarHistoria() {
  const h = historiasCache[historiaIdx];
  if (!h) { cerrarVisorHistoria(); return; }
  detenerVideoHistoria();
  $('vh-barras').innerHTML = historiasCache.map((_, i) =>
    `<span class="vh-barra${i < historiaIdx ? ' vista' : ''}${i === historiaIdx ? ' actual' : ''}"></span>`).join('');
  pintarAvatar($('vh-avatar'), h.autorNombre, h.autorFoto);
  $('vh-nombre').textContent = h.autorNombre || '';
  $('vh-hora').textContent = hora(h.createdAt);
  const img = $('vh-img');
  const vid = $('vh-video');
  const txt = $('vh-texto');
  img.hidden = true; img.removeAttribute('src');
  vid.hidden = true;
  if (h.archivo && (h.mime || '').startsWith('image/')) {
    img.src = urlFoto(h.archivo);
    img.hidden = false;
  } else if (h.archivo && (h.mime || '').startsWith('video/')) {
    vid.src = urlFoto(h.archivo);
    vid.hidden = false;
    vid.play().catch(() => { /* si el teléfono no lo auto-reproduce, quedan los controles */ });
  }
  /* v32: historia de texto con plantilla — el visor entero toma el
     fondo de su plantilla y, en las de la agencia, la capa decorativa
     (flores 🌸 o la marca de agua «Digital Flower Agency»). En las
     historias con foto o video el visor se queda oscuro como siempre. */
  const visor = $('visor-historia');
  for (const p of PLANTILLAS_HISTORIA) visor.classList.remove('plantilla-' + p.id);
  visor.classList.remove('con-plantilla');
  const fondo = $('vh-fondo');
  fondo.hidden = true; fondo.textContent = ''; fondo.classList.remove('marca');
  if (!h.archivo) {
    const pl = h.plantilla || 'dfa-purpura';
    visor.classList.add('con-plantilla', 'plantilla-' + pl);
    if (pl === 'dfa-malva-flores' || pl === 'dfa-rosado-flores') {
      fondo.textContent = '🌸 '.repeat(70);
      fondo.hidden = false;
    } else if (pl === 'dfa-purpura') {
      fondo.textContent = '🌸 Digital Flower Agency · '.repeat(14);
      fondo.classList.add('marca');
      fondo.hidden = false;
    }
  }
  txt.classList.toggle('solo', !h.archivo);
  if (h.texto) { txt.textContent = h.texto; txt.hidden = false; }
  else { txt.hidden = true; txt.textContent = ''; }
  $('vh-borrar').hidden = !(yo && (yo.rol === 'admin' || h.autorId === yo.id));
  /* v34: el botón de descargar solo sale en historias de foto. */
  $('vh-descargar').hidden = !(h.archivo && (h.mime || '').startsWith('image/'));
  $('vh-anterior').hidden = historiaIdx <= 0;
  $('vh-siguiente').hidden = historiaIdx >= historiasCache.length - 1;
  registrarVistaHistoria(h);
  $('vh-reacciones').innerHTML = reaccionesHistoriaHTML(h);
  for (const b of $('vh-reacciones').querySelectorAll('[data-reacc-historia]')) {
    b.onclick = () => enviarReaccionHistoria(b.dataset.reaccHistoria);
  }
  const bloqueVistas = vistasHistoriaHTML(h);
  $('vh-vistas').innerHTML = bloqueVistas;
  $('vh-vistas').hidden = !bloqueVistas;
}
function abrirVisorHistoria(i) {
  if (!historiasCache.length) return;
  historiaIdx = Math.max(0, Math.min(i, historiasCache.length - 1));
  $('visor-historia').hidden = false;
  pintarHistoria();
}
function cerrarVisorHistoria() {
  const v = $('visor-historia');
  if (v) {
    v.hidden = true;
    /* Sin restos de la plantilla de la historia anterior. */
    v.classList.remove('con-plantilla');
    for (const p of PLANTILLAS_HISTORIA) v.classList.remove('plantilla-' + p.id);
    const fondo = $('vh-fondo');
    if (fondo) { fondo.hidden = true; fondo.textContent = ''; }
  }
  detenerVideoHistoria();
}
$('vh-cerrar').onclick = cerrarVisorHistoria;
$('vh-descargar').onclick = () => {
  const h = historiasCache[historiaIdx];
  if (h && h.archivo) descargarImagen(urlFoto(h.archivo));
};
$('vh-anterior').onclick = () => { if (historiaIdx > 0) { historiaIdx--; pintarHistoria(); } };
$('vh-siguiente').onclick = () => { if (historiaIdx < historiasCache.length - 1) { historiaIdx++; pintarHistoria(); } };
$('vh-borrar').onclick = async () => {
  const h = historiasCache[historiaIdx];
  if (!h || bloqueadoPorPreview()) return;
  if (!confirm('¿Borrar esta historia?')) return;
  try {
    await api('/api/historias/' + h.id, { method: 'DELETE' });
    historiasCache = historiasCache.filter((x) => x.id !== h.id);
    if (!historiasCache.length) cerrarVisorHistoria();
    else {
      if (historiaIdx >= historiasCache.length) historiaIdx = historiasCache.length - 1;
      pintarHistoria();
    }
    cargarHistorias();
  } catch (e) { alert(e.message); }
};

async function cargarLista() {
  cargarHistorias();
  cargarAnuncios();
  if (vistaPrevia) {
    /* Vista previa: se muestra la lista como la vería una creadora sin casos.
       Los casos reales de la agencia NO se cargan ni se pintan aquí. */
    $('lista-casos').innerHTML = '';
    $('lista-vacia').hidden = false;
    return;
  }
  try {
    const { casos } = await api('/api/cases');
    casosPorId = new Map(casos.map((c) => [c.id, c]));
    if (yo.rol === 'admin') {
      const r = await api('/api/admin/resumen');
      $('admin-resumen').innerHTML =
        `<div class="stat"><b>${r.sinLeer}</b>mensajes sin leer</div>` +
        ESTADOS.map((e) => `<div class="stat"><b>${r.porEstado[e] || 0}</b>${ESTADO_LABELS[e]}</div>`).join('');
      $('filtros-estado').innerHTML =
        `<button class="filtro ${filtroEstado === 'todos' ? 'activo' : ''}" data-f="todos">Todos</button>` +
        ESTADOS.map((e) => `<button class="filtro ${filtroEstado === e ? 'activo' : ''}" data-f="${e}">${ESTADO_LABELS[e]}<span class="n">${r.porEstado[e] || 0}</span></button>`).join('');
      for (const b of $('filtros-estado').querySelectorAll('.filtro')) {
        b.onclick = () => { filtroEstado = b.dataset.f; cargarLista(); };
      }
    }
    /* v35 (pedido de Mell, 07/12/2026): en «Todos» NO salen los casos
       cerrados — le descoordinaban la lista mezclados con los activos.
       Los cerrados no se borran: viven en su filtro «Cerrado». */
    const visibles = filtroEstado === 'todos' ? casos.filter((c) => c.estado !== 'cerrado') : casos.filter((c) => c.estado === filtroEstado);
    $('lista-vacia').hidden = visibles.length > 0;
    $('lista-casos').innerHTML = visibles.map((c) => {
      const sinLeer = yo.rol === 'admin' ? c.sinLeerAdmin : c.sinLeerCreadora;
      const ult = c.ultimoMensaje
        ? (c.ultimoMensaje.tipo === 'texto' ? esc(c.ultimoMensaje.texto) : c.ultimoMensaje.tipo === 'sticker' ? '🌸 Sticker' : '📎 Adjunto')
        : 'Sin mensajes';
      return `<div class="caso-item${sinLeer ? ' sin-leer' : ''}" role="button" tabindex="0" data-id="${c.id}">
        ${sinLeer ? '<span class="punto-rojo" title="Mensajes sin leer"></span>' : ''}
        ${avatarHTML(c.creadoraNombre, c.creadoraFoto)}
        <span class="caso-info">
          <span class="t">${esc(c.creadoraNombre)} ${c.creadoraTiktok ? `<span class="muted">${esc(c.creadoraTiktok)}</span>` : ''}</span>
          <span class="s" style="display:block">${esc(c.titulo)} · ${ult}</span>
          <span class="chips">
            <span class="chip">${ESTADO_LABELS[c.estado] || c.estado}</span>
            ${c.gravedad === 'grave' ? '<span class="chip grave">🚨 Grave</span>' : c.gravedad === 'no_grave' ? '<span class="chip nograve">No grave</span>' : ''}
          </span>
        </span>
        ${sinLeer ? `<span class="badge">${sinLeer}</span>` : ''}
        <span class="muted small">${c.ultimoMensaje ? hora(c.ultimoMensaje.createdAt) : ''}</span>
        ${rolVista() === 'admin' ? `<button type="button" class="btn-opciones" data-opciones="${c.id}" title="Opciones del caso (eliminar)">⋮</button>` : ''}
      </div>`;
    }).join('');
    actualizarInsignia(casos.reduce((a, c) => a + (yo.rol === 'admin' ? c.sinLeerAdmin : c.sinLeerCreadora), 0));
    for (const b of $('lista-casos').querySelectorAll('.caso-item')) {
      b.onclick = (e) => {
        /* El botón ⋮ tiene su propio manejo (abre el menú de eliminar):
           su clic no debe abrir el caso. */
        if (e.target.closest('[data-opciones]')) return;
        /* Tras una pulsación larga (que abre el menú de eliminar), el
           navegador dispara también el clic: no debe abrir el caso. */
        if (Date.now() < suprimirClickCasoHasta) return;
        abrirCaso(Number(b.dataset.id));
      };
      b.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirCaso(Number(b.dataset.id)); }
      };
    }
  } catch (e) { /* la sesión se maneja en api() */ }
}
$('btn-nuevo-caso').onclick = () => mostrar('vista-nuevo');
$('btn-cancelar-caso').onclick = () => mostrar('vista-lista');

/* ---------------- Abrir caso ---------------- */
$('form-caso').onsubmit = async (e) => {
  e.preventDefault(); $('caso-error').textContent = '';
  if (vistaPrevia) { $('caso-error').textContent = 'Esto es solo una vista previa: así abre su caso una creadora. Vuelve a administradora para trabajar de verdad.'; return; }
  try {
    const d = await api('/api/cases', {
      method: 'POST',
      body: JSON.stringify({
        titulo: $('caso-titulo').value, tipo: $('caso-tipo').value, descripcion: $('caso-descripcion').value,
        yaApelo: $('caso-apelo').value, linkVideo: $('caso-link').value, pps: $('caso-pps').value,
      }),
    });
    e.target.reset();
    abrirCaso(d.caso.id);
  } catch (err) { $('caso-error').textContent = err.message; }
};

/* ---------------- Chat ---------------- */
async function abrirCaso(id) {
  try {
    const { caso } = await api('/api/cases/' + id);
    casoActual = caso;
    cancelarRespuesta();
    cerrarMenuMsg();
    $('chat-titulo').textContent = caso.titulo;
    $('chat-sub').textContent = textoChatSub(caso);
    pintarAvatar($('chat-avatar'), caso.creadoraNombre, caso.creadoraFoto);
    renderDetalles(caso);
    mostrar('vista-chat');
    await cargarMensajes(true);
  } catch (e) { alert(e.message); }
}
function renderDetalles(caso) {
  const ev = caso.evidencia || {};
  $('detalles-contenido').innerHTML = `
    <p class="small muted" style="white-space:pre-wrap">${esc(caso.descripcion)}</p>
    <ul class="check">
      <li class="${ev.yaApelo ? 'ok' : ''}">Ya indicó si apeló o no ${caso.yaApelo ? `(dijo que ${caso.yaApelo === 'si' ? 'SÍ' : 'NO'})` : ''}</li>
      <li class="${ev.linkVideo ? 'ok' : ''}">Link del video sancionado ${caso.linkVideo ? `— <a href="${esc(caso.linkVideo)}" target="_blank" rel="noopener">abrir video</a>` : '(obligatorio si el caso es por un video)'}</li>
      <li class="${ev.pps ? 'ok' : ''}">PPS / salud de la cuenta ${caso.pps ? `— ${esc(caso.pps)}` : ''}</li>
      <li class="${ev.fotos ? 'ok' : ''}">Capturas / fotos enviadas (${ev.fotos || 0})</li>
      <li class="${ev.videos ? 'ok' : ''}">Videos enviados (${ev.videos || 0})</li>
      <li class="${ev.documentos ? 'ok' : ''}">Documentos o PDF enviados (${ev.documentos || 0})</li>
      <li class="${ev.audios ? 'ok' : ''}">Notas de voz enviadas (${ev.audios || 0})</li>
    </ul>`;
  $('dato-link').value = caso.linkVideo || '';
  $('dato-pps').value = caso.pps || '';
  $('dato-apelo').value = caso.yaApelo || '';
  $('form-datos').style.display = rolVista() === 'admin' ? 'none' : '';
  $('admin-controles').hidden = rolVista() !== 'admin';
  if (rolVista() === 'admin') {
    $('admin-estado').innerHTML = ESTADOS.map((e) => `<option value="${e}" ${e === caso.estado ? 'selected' : ''}>${ESTADO_LABELS[e]}</option>`).join('');
    $('admin-gravedad').value = caso.gravedad || 'sin_clasificar';
  }
}
$('form-datos').onsubmit = async (e) => {
  e.preventDefault();
  if (bloqueadoPorPreview()) return;
  try {
    const d = await api(`/api/cases/${casoActual.id}/datos`, {
      method: 'PATCH',
      body: JSON.stringify({ linkVideo: $('dato-link').value, pps: $('dato-pps').value, yaApelo: $('dato-apelo').value }),
    });
    casoActual = d.caso; renderDetalles(d.caso);
  } catch (err) { alert(err.message); }
};
/* Estado y gravedad de la administradora: se guardan SOLOS al cambiar
   cualquiera de los dos selectores (sin botón de Guardar: en el teléfono
   el panel quedaba dentro de los detalles plegados y los cambios no se
   aplicaban si no se pulsaba Guardar). Al guardar se muestra el ✓ y se
   recarga el caso para que la cabecera y la lista queden al día. */
let adminGuardando = false;
async function guardarAdmin() {
  if (!casoActual || adminGuardando) return;
  adminGuardando = true;
  try {
    await api(`/api/cases/${casoActual.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado: $('admin-estado').value, gravedad: $('admin-gravedad').value }),
    });
    const aviso = $('admin-guardado');
    if (aviso) { aviso.hidden = false; setTimeout(() => { aviso.hidden = true; }, 2500); }
    await abrirCaso(casoActual.id);
  } catch (err) { alert(err.message); }
  adminGuardando = false;
}
$('admin-estado').addEventListener('change', guardarAdmin);
$('admin-gravedad').addEventListener('change', guardarAdmin);
$('btn-volver').onclick = () => { casoActual = null; cancelarRespuesta(); cerrarMenuMsg(); mostrar('vista-lista'); };

/* Eliminar un caso completo (solo administradoras, con confirmación).
   Lo usan tanto el botón de dentro del caso como el menú de la lista. */
async function eliminarCaso(id, titulo) {
  if (bloqueadoPorPreview()) return;
  if (!confirm(`¿Eliminar el caso "${titulo || ''}"? Se borra el caso completo con su chat y sus adjuntos. Esto no se puede deshacer.`)) return;
  try {
    await api(`/api/cases/${id}`, { method: 'DELETE' });
    if (casoActual && casoActual.id === id) casoActual = null;
    cancelarRespuesta();
    cerrarMenuMsg();
    mostrar('vista-lista');
  } catch (err) { alert(err.message); }
}
$('btn-eliminar-caso').onclick = () => {
  if (!casoActual || yo.rol !== 'admin') return;
  eliminarCaso(casoActual.id, casoActual.titulo);
};

/* ------------- Eliminar caso desde la LISTA (solo administradoras) -------------
   - Teléfono: mantener presionado un caso abre el menú "Eliminar caso".
   - Computadora: clic derecho sobre el caso abre el mismo menú.
   - Siempre (admin): el botón visible ⋮ de cada caso abre ese menú, sin
     depender de gestos que con el mouse no existen.
   Para las creadoras no hay menú: eliminar casos es solo de administradoras
   (y el servidor también lo exige con su propio permiso). */
const menuCaso = document.createElement('div');
menuCaso.className = 'msg-menu';
menuCaso.hidden = true;
menuCaso.innerHTML = `<button type="button" data-acc="eliminar-caso">🗑️ Eliminar caso</button>`;
document.body.appendChild(menuCaso);
let menuCasoId = null;
let menuCasoAbiertoEn = 0;
let suprimirClickCasoHasta = 0;
function cerrarMenuCaso() {
  menuCaso.hidden = true;
  menuCasoId = null;
}
function puedeModerarCasos() { return Boolean(yo) && rolVista() === 'admin'; }
function abrirMenuCaso(id, x, y) {
  if (!puedeModerarCasos()) return;
  menuCasoId = id;
  menuCasoAbiertoEn = Date.now();
  menuCaso.hidden = false;
  const ancho = 210, alto = 64;
  menuCaso.style.left = Math.max(8, Math.min(x, window.innerWidth - ancho - 8)) + 'px';
  menuCaso.style.top = Math.max(8, Math.min(y, window.innerHeight - alto - 8)) + 'px';
}
menuCaso.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-acc="eliminar-caso"]');
  if (!b || menuCasoId == null) return;
  const id = menuCasoId;
  const c = casosPorId.get(id);
  cerrarMenuCaso();
  eliminarCaso(id, c ? c.titulo : '');
});
document.addEventListener('click', (e) => {
  if (menuCaso.hidden || menuCaso.contains(e.target)) return;
  if (Date.now() - menuCasoAbiertoEn < 400) return; // clic fantasma de la pulsación larga
  cerrarMenuCaso();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarMenuCaso(); });

const listaCasosEl = $('lista-casos');
/* Botón visible ⋮ en cada caso (computadora y teléfono): abre el mismo
   menú de eliminar, sin tener que adivinar el clic derecho ni la
   pulsación larga. */
listaCasosEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-opciones]');
  if (!b) return;
  e.stopPropagation();
  const r = b.getBoundingClientRect();
  abrirMenuCaso(Number(b.dataset.opciones), r.left, r.bottom + 4);
});
/* Clic derecho (computadora) sobre un caso: menú de eliminar */
listaCasosEl.addEventListener('contextmenu', (e) => {
  const item = e.target.closest('.caso-item');
  if (!item || !puedeModerarCasos()) return;
  e.preventDefault();
  abrirMenuCaso(Number(item.dataset.id), e.clientX, e.clientY);
});
/* Pulsación larga (teléfono) sobre un caso: menú de eliminar */
let toqueCaso = null;
let timerCaso = null;
listaCasosEl.addEventListener('touchstart', (e) => {
  if (!puedeModerarCasos()) return;
  const item = e.target.closest('.caso-item');
  if (!item || e.touches.length !== 1) return;
  const t = e.touches[0];
  toqueCaso = { item, x: t.clientX, y: t.clientY };
  clearTimeout(timerCaso);
  timerCaso = setTimeout(() => {
    if (!toqueCaso) return;
    suprimirClickCasoHasta = Date.now() + 600;
    abrirMenuCaso(Number(item.dataset.id), toqueCaso.x, toqueCaso.y);
    toqueCaso = null;
  }, 550);
}, { passive: true });
listaCasosEl.addEventListener('touchmove', (e) => {
  if (!toqueCaso) return;
  const t = e.touches[0];
  if (Math.abs(t.clientX - toqueCaso.x) > 10 || Math.abs(t.clientY - toqueCaso.y) > 10) {
    clearTimeout(timerCaso);
    toqueCaso = null;
  }
}, { passive: true });
function finToqueCaso() { clearTimeout(timerCaso); toqueCaso = null; }
listaCasosEl.addEventListener('touchend', finToqueCaso, { passive: true });
listaCasosEl.addEventListener('touchcancel', finToqueCaso, { passive: true });

/* Extracto de un mensaje para citarlo al responder (espejo del servidor). */
function extractoLocal(m) {
  if (m.eliminado) return 'Mensaje eliminado';
  if (m.tipo === 'texto') return String(m.texto || '').slice(0, 120);
  if (m.tipo === 'sticker') return '🌸 Sticker';
  if (m.tipo === 'audio') return '🎤 Nota de voz';
  if ((m.mime || '').startsWith('image/')) return '🖼️ Foto';
  if ((m.mime || '').startsWith('video/')) return '🎬 Video';
  return '📄 ' + (m.nombreArchivo || 'Documento');
}

/* Firma de la última lista de mensajes ya pintada (ids en orden). Sirve
   para NO repintar el chat cuando la vuelta de sondeo trae exactamente
   lo mismo: repintar con innerHTML destruye los elementos <audio> y
   <video> que se están reproduciendo y la nota de voz se cortaba a la
   mitad (el sondeo corre cada 6 segundos). */
let firmaMensajes = '';

/* Chips de reacciones de un mensaje (v20): una pastilla por emoji con
   su conteo; la mía va resaltada. Sin reacciones, no se pinta nada. */
function reaccionesHTML(m) {
  if (!m.reacciones) return '';
  const chips = Object.entries(m.reacciones)
    .filter(([, u]) => (u || []).length)
    .map(([e, u]) => `<span class="reaccion${yo && u.includes(yo.id) ? ' mia' : ''}">${e}${u.length > 1 ? ' ' + u.length : ''}</span>`)
    .join('');
  return chips ? `<div class="reacciones">${chips}</div>` : '';
}

async function cargarMensajes(bajar) {
  if (!casoActual) return;
  try {
    const { mensajes } = await api(`/api/cases/${casoActual.id}/messages`);
    mensajesPorId = new Map(mensajes.map((m) => [m.id, m]));
    const caja = $('chat-mensajes');
    /* La firma incluye las reacciones (v20): si la otra parte reacciona
       a un mensaje, la lista se repinta aunque no haya mensajes nuevos. */
    const firma = mensajes.map((m) => m.id + ':' + (m.reacciones ? Object.entries(m.reacciones).map(([e, u]) => e + (u || []).length).join('') : '')).join(',');
    if (firma === firmaMensajes) {
      /* Nada nuevo: no se toca el DOM, para no interrumpir un audio o
         video que se esté escuchando. Solo se honra el bajar al final. */
      if (bajar) caja.scrollTop = caja.scrollHeight;
      return;
    }
    const reproduciendo = [...caja.querySelectorAll('audio, video')].some((el) => !el.paused && !el.ended);
    if (reproduciendo) {
      /* Hay cambios, pero alguien está escuchando una nota o viendo un
         video: repintar ahora lo cortaría. Se deja para la próxima
         vuelta (la firma aún no se actualiza, así que se reintenta). */
      return;
    }
    const estabaAbajo = caja.scrollHeight - caja.scrollTop - caja.clientHeight < 140;
    caja.innerHTML = mensajes.map((m) => {
      /* Cada quien ve SUS mensajes (texto, stickers y adjuntos) siempre de
         su lado: la clase propio/ajeno se aplica a TODOS los tipos.
         Los mensajes eliminados ya no llegan aquí: el servidor los borra
         por completo y no los sirve a nadie. */
      const mio = m.autorId === yo.id;
      const lado = mio ? 'propio' : 'ajeno';
      const clase = m.tipo === 'sticker' ? `msg sticker ${lado}` : `msg ${lado}`;
      let cuerpo = '';
      if (m.tipo === 'texto') cuerpo = linkify(esc(m.texto)).replace(/\n/g, '<br>');
      else if (m.tipo === 'sticker') cuerpo = esc(m.texto);
      else if (m.tipo === 'audio') cuerpo = `<audio controls src="${urlAdjunto(m)}"></audio>`;
      else if ((m.mime || '').startsWith('image/')) cuerpo = `<img class="foto-msg" src="${urlAdjunto(m)}" alt="foto">`;
      else if ((m.mime || '').startsWith('video/')) cuerpo = `<video controls src="${urlAdjunto(m)}"></video>`;
      else cuerpo = `<a class="doc" href="${urlAdjunto(m)}" target="_blank">📄 ${esc(m.nombreArchivo || 'Documento')}</a>`;
      const cita = m.respuesta
        ? `<div class="cita"><strong>${esc(m.respuesta.autorNombre || '')}</strong><span>${linkify(esc(m.respuesta.texto || ''))}</span></div>`
        : '';
      return `<div class="msg-row ${mio ? 'mio' : 'ajeno'}" data-id="${m.id}">
        ${avatarHTML(m.autorNombre, m.autorFoto, 'avatar-msg')}
        <div class="${clase}">
          ${m.tipo !== 'sticker' ? `<div class="autor">${esc(m.autorNombre || '')}</div>` : ''}
          ${cita}
          ${cuerpo}
          ${reaccionesHTML(m)}
          ${m.tipo === 'texto' && m.texto
            ? `<div class="msg-pie"><button type="button" class="btn-copiar-msg" data-copiar-msg="${m.id}" title="Copiar el texto de este mensaje">📋 Copiar</button><span class="hora">${hora(m.createdAt)}</span></div>`
            : `<div class="hora">${hora(m.createdAt)}</div>`}
        </div>
        <button type="button" class="btn-opciones-msg" data-opciones-msg="${m.id}" title="Opciones del mensaje (responder / copiar / eliminar)">⋮</button>
      </div>`;
    }).join('');
    firmaMensajes = firma;
    if (bajar || estabaAbajo) caja.scrollTop = caja.scrollHeight;
  } catch (e) { /* poll silencioso */ }
}

/* ---------------- Visor de fotos a pantalla completa ----------------
   Las fotos del chat se ven como miniaturas pequeñas en la burbuja
   (v19); al tocarlas se abren aquí, enteras y con su proporción. Doble toque (o doble clic)
   acerca la imagen y se puede recorrer arrastrando; ✕ o tocar el
   fondo la cierra. Antes la foto era un enlace que abría el archivo
   suelto fuera del chat, en una vista pequeña donde había que mover
   la imagen por dentro de un cuadrito. */
let visorUrl = '';
function abrirVisor(url) {
  const visor = $('visor-foto');
  $('visor-img').src = url;
  visorUrl = url;
  visor.classList.remove('zoom');
  visor.hidden = false;
}
function cerrarVisor() {
  $('visor-foto').hidden = true;
  $('visor-foto').classList.remove('zoom');
  $('visor-img').removeAttribute('src');
  visorUrl = '';
}
/* v34 (pedido de Mell, 29/11/2026): descargar la imagen que se está
   viendo al dispositivo. Se trae como blob y se baja con un enlace
   <a download> (así la PWA instalada la guarda de verdad en el
   teléfono, incluido iOS); si el blob falla por lo que sea, se abre
   la imagen directamente como respaldo. La URL ya trae el token de
   sesión en el query, así que el fetch va autenticado igual que la
   vista. El nombre de archivo sale del propio nombre del adjunto. */
async function descargarImagen(url) {
  if (!url) return;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('sin respuesta');
    const blob = await r.blob();
    let nombre = (url.split('?')[0].split('/').pop() || 'foto').trim();
    if (!nombre.includes('.')) nombre += '.jpg';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (e) {
    window.open(url, '_blank');
  }
}
$('visor-cerrar').onclick = cerrarVisor;
$('visor-descargar').onclick = (e) => { e.stopPropagation(); descargarImagen(visorUrl); };
$('visor-foto').addEventListener('click', (e) => { if (e.target === e.currentTarget) cerrarVisor(); });
$('visor-img').addEventListener('dblclick', () => $('visor-foto').classList.toggle('zoom'));
$('chat-mensajes').addEventListener('click', (e) => {
  const img = e.target.closest('img.foto-msg');
  if (img) abrirVisor(img.src);
});

/* ---------------- Candado de app instalada (v20) ----------------
   En el teléfono la app se abría como página web: con el pellizco o el
   doble toque la pantalla se agrandaba y después se movía de lado al
   arrastrar (video de Mell, 25/11/2026). Como aplicación instalada eso
   no debe pasar: se bloquea el gesto de zoom y el doble toque rápido
   sobre el contenido (los botones y campos quedan fuera del bloqueo
   del doble toque, pa' no comerse toques legítimos). El visor de fotos
   queda EXENTO: ahí el pellizco sí acerca la imagen. */
function visorAbierto() {
  const v = $('visor-foto');
  const h = $('visor-historia');
  return Boolean((v && !v.hidden) || (h && !h.hidden));
}
document.addEventListener('gesturestart', (e) => { if (!visorAbierto()) e.preventDefault(); });
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 1 && !visorAbierto()) e.preventDefault();
}, { passive: false });
let ultimoToqueFin = 0;
document.addEventListener('touchend', (e) => {
  if (visorAbierto()) return;
  if (e.target.closest('button, a, input, textarea, select, audio, video')) return;
  const ahora = Date.now();
  if (ahora - ultimoToqueFin < 300) e.preventDefault();
  ultimoToqueFin = ahora;
}, { passive: false });

/* ---------------- Responder con cita (tipo WhatsApp) ---------------- */
function activarRespuesta(m) {
  if (!m || m.eliminado) return;
  respondiendoA = m;
  $('reply-autor').textContent = 'Respondiendo a ' + (m.autorNombre || '');
  $('reply-extracto').textContent = extractoLocal(m);
  $('reply-bar').hidden = false;
  $('input-texto').focus();
}
function cancelarRespuesta() {
  respondiendoA = null;
  $('reply-bar').hidden = true;
}
$('btn-cancelar-respuesta').onclick = cancelarRespuesta;

/* Como en WhatsApp: con el campo vacío se ven la camarita y el micrófono;
   en cuanto se escribe algo, los dos se reemplazan por el botón de enviar
   (➤). Mientras se está grabando, el micrófono se queda visible y la
   barra de grabación muestra sus propios controles (enviar / cancelar). */
function actualizarBtnEnviar() {
  const escribiendo = $('input-texto').value.trim().length > 0;
  const grabandoAhora = typeof recorder !== 'undefined' && Boolean(recorder) && recorder.state === 'recording';
  $('btn-enviar').hidden = !escribiendo;
  $('btn-audio').hidden = escribiendo && !grabandoAhora;
  $('btn-camara').hidden = escribiendo;
}

async function enviarTexto() {
  if (bloqueadoPorPreview()) return;
  const t = $('input-texto').value.trim();
  if (!t || !casoActual) return;
  $('input-texto').value = ''; autoAltura(); actualizarBtnEnviar();
  const citaId = respondiendoA ? respondiendoA.id : undefined;
  cancelarRespuesta();
  try {
    await api(`/api/cases/${casoActual.id}/messages`, { method: 'POST', body: JSON.stringify({ texto: t, respuestaA: citaId }) });
    cargarMensajes(true);
  } catch (e) { alert(e.message); }
}
$('btn-enviar').onclick = enviarTexto;
$('input-texto').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviarTexto(); }
});
function autoAltura() {
  const ta = $('input-texto');
  ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px';
}
$('input-texto').addEventListener('input', () => { autoAltura(); actualizarBtnEnviar(); });

/* Menú «+» del composer (estilo WhatsApp): un solo botón a la izquierda
   de la barra abre un panel solo con Foto, Video y Archivo. Los stickers
   ya no van en ese panel: se abren con el iconito dentro de la barra de
   escribir. La cámara, al lado de la barra, abre las fotos directamente. */
$('btn-mas').onclick = () => { $('stickers').hidden = true; $('menu-mas').hidden = !$('menu-mas').hidden; };
function cerrarMenuMas() { $('menu-mas').hidden = true; }
$('btn-camara').onclick = () => { cerrarMenuMas(); $('stickers').hidden = true; $('input-foto').click(); };

/* Stickers: botón pequeño dentro de la barra de escribir, en la esquina
   derecha del campo, como en WhatsApp. */
$('stickers').innerHTML = STICKERS.map((s) => `<button type="button" data-s="${s}">${s}</button>`).join('');
$('btn-sticker').onclick = () => { cerrarMenuMas(); $('stickers').hidden = !$('stickers').hidden; };
for (const b of $('stickers').querySelectorAll('button')) {
  b.onclick = async () => {
    $('stickers').hidden = true;
    if (bloqueadoPorPreview()) return;
    const citaId = respondiendoA ? respondiendoA.id : undefined;
    cancelarRespuesta();
    try {
      await api(`/api/cases/${casoActual.id}/messages`, { method: 'POST', body: JSON.stringify({ sticker: b.dataset.s, respuestaA: citaId }) });
      cargarMensajes(true);
    } catch (e) { alert(e.message); }
  };
}

/* Adjuntos: se eligen desde el menú «+» y cada opción abre su propio
   selector — 🖼️ fotos, 🎬 videos y 📎 archivos/PDF. */
async function subirAdjunto(f) {
  if (!f || !casoActual) return;
  if (bloqueadoPorPreview()) return;
  const fd = new FormData(); fd.append('file', f);
  try {
    const r = await fetch(`/api/cases/${casoActual.id}/upload`, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'No se pudo subir el archivo.');
    cargarMensajes(true);
  } catch (e) { alert(e.message); }
}
for (const [menuId, inputId] of [['menu-foto', 'input-foto'], ['menu-video', 'input-video'], ['menu-archivo', 'input-archivo']]) {
  $(menuId).onclick = () => { cerrarMenuMas(); $('stickers').hidden = true; $(inputId).click(); };
  $(inputId).onchange = () => {
    const f = $(inputId).files[0];
    $(inputId).value = '';
    subirAdjunto(f);
  };
}

/* Notas de voz — como en WhatsApp: TOCAR el micrófono una vez para
   empezar a grabar, SIN mantenerlo apretado. Mientras se graba, la barra
   de grabación muestra el tiempo y dos controles claros: ➤ para detener
   y enviar la nota, y 🗑️ para cancelarla y borrarla sin enviarla. Un
   toque accidental muy corto (menos de 1 segundo) se descarta en vez de
   mandar un audio vacío. */
let recorder = null, chunks = [];
let grabInicio = 0;           // cuándo arrancó la grabación (tiempo y mínimo de 1 s)
let grabTimer = null;         // intervalo que pinta el tiempo en el indicador
let grabIniciando = false;    // getUserMedia en curso, aún no se está grabando
let descartarGrab = false;    // cancelar la nota: al detenerse NO se envía
let cancelarAlGrabar = false; // tocó cancelar mientras se pedía el micrófono

function fmtTiempoGrab(ms) {
  const s = Math.floor(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function pintarGrabando() {
  $('grabando-tiempo').textContent = '🔴 Grabando ' + fmtTiempoGrab(Date.now() - grabInicio);
}
function limpiarIndicadorGrabacion() {
  if (grabTimer) { clearInterval(grabTimer); grabTimer = null; }
  $('grabando').hidden = true;
  $('btn-audio').classList.remove('grabando-on');
}

async function empezarGrabacion() {
  if (bloqueadoPorPreview()) return;
  if (recorder || grabIniciando) return;
  grabIniciando = true;
  descartarGrab = false;
  cancelarAlGrabar = false;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    grabIniciando = false;
    alert('Para mandar notas de voz hay que permitir el micrófono.');
    return;
  }
  chunks = [];
  recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  recorder.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop());
    const duracion = Date.now() - grabInicio;
    const rec = recorder;
    const descartar = descartarGrab;
    recorder = null;
    descartarGrab = false;
    limpiarIndicadorGrabacion();
    actualizarBtnEnviar();
    /* Canceló con 🗑️: la nota se borra y no se envía nada. */
    if (descartar) return;
    /* Toque accidental (grabó menos de 1 s): no se manda un audio vacío. */
    if (duracion < 1000) return;
    /* El nombre y el tipo salen del formato REAL de la grabación: en el
       iPhone MediaRecorder produce MP4/AAC y en Chrome WebM. Antes el
       archivo se mandaba siempre como ".webm", así que una nota grabada
       en iPhone quedaba guardada con el formato equivocado y no se
       podía reproducir (en iOS daba error). */
    const tipoReal = (rec.mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    const EXT_AUDIO = {
      'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/m4a': 'm4a', 'audio/x-m4a': 'm4a',
      'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/aac': 'aac',
    };
    const blob = new Blob(chunks, { type: tipoReal });
    const fd = new FormData();
    fd.append('file', blob, 'nota-de-voz.' + (EXT_AUDIO[tipoReal] || 'webm'));
    try {
      const r = await fetch(`/api/cases/${casoActual.id}/upload`, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd });
      const d = await r.json().catch(() => ({}));
      if (r.ok) cargarMensajes(true);
      else alert(d.error || 'No se pudo enviar la nota de voz.');
    } catch (err) {
      alert('No se pudo enviar la nota de voz. Revisa tu conexión e inténtalo de nuevo.');
    }
  };
  grabInicio = Date.now();
  recorder.start();
  grabIniciando = false;
  $('grabando').hidden = false;
  $('btn-audio').classList.add('grabando-on');
  pintarGrabando();
  grabTimer = setInterval(pintarGrabando, 250);
  actualizarBtnEnviar();
  /* Si tocó cancelar mientras se pedía el permiso del micrófono, la
     grabación se detiene enseguida y se descarta. */
  if (cancelarAlGrabar) cancelarGrabacion();
}

/* ➤ de la barra de grabación (o tocar el micrófono otra vez): detiene
   la grabación y la nota se envía sola al detenerse. */
function enviarGrabacion() {
  if (recorder && recorder.state === 'recording') recorder.stop();
}

/* 🗑️ de la barra de grabación: detiene y DESCARTA la nota, no se envía. */
function cancelarGrabacion() {
  descartarGrab = true;
  if (grabIniciando) { cancelarAlGrabar = true; return; }
  if (recorder && recorder.state === 'recording') recorder.stop();
}

const btnAudioEl = $('btn-audio');
btnAudioEl.addEventListener('click', () => {
  /* Un toque: si no se está grabando, empieza; si ya se está grabando,
     el toque detiene y envía (igual que el ➤ de la barra). */
  if (recorder && recorder.state === 'recording') enviarGrabacion();
  else empezarGrabacion();
});
$('btn-audio-enviar').addEventListener('click', enviarGrabacion);
$('btn-audio-cancelar').addEventListener('click', cancelarGrabacion);
/* Sin mantener apretado ya no hace falta capturar el puntero; se deja
   el contextmenu bloqueado por si el dedo se demora sobre el botón. */
btnAudioEl.addEventListener('contextmenu', (e) => e.preventDefault());

/* ------------- Opciones del mensaje: responder, copiar y eliminar -------------
   - Teléfono: deslizar el mensaje a la izquierda = responder; mantener
     presionado = menú de opciones.
   - Computadora: clic derecho sobre el mensaje = menú (Responder /
     Eliminar), y además cada mensaje lleva un botón visible ⋮ que abre
     el mismo menú con el mouse, sin gestos ni adivinanzas. */
const menuMsg = document.createElement('div');
menuMsg.className = 'msg-menu';
menuMsg.hidden = true;
menuMsg.innerHTML = `
  <div class="menu-reacciones">
    <button type="button" data-reacc="👍" title="Me gusta">👍</button>
    <button type="button" data-reacc="❤️" title="Me encanta">❤️</button>
    <button type="button" data-reacc="😂" title="Me divierte">😂</button>
    <button type="button" data-reacc="😮" title="Me asombra">😮</button>
    <button type="button" data-reacc="😢" title="Me entristece">😢</button>
    <button type="button" data-reacc="🙏" title="Gracias">🙏</button>
    <button type="button" data-reacc-mas="1" title="Otro emoji de tu teclado">➕</button>
  </div>
  <input id="reacc-input" class="reacc-input" type="text" placeholder="Toca aquí y elige un emoji de tu teclado…" autocomplete="off" hidden>
  <button type="button" data-acc="responder">↩️ Responder</button>
  <button type="button" data-acc="copiar">📋 Copiar</button>
  <button type="button" data-acc="eliminar">🗑️ Eliminar</button>`;
document.body.appendChild(menuMsg);
let menuMsgId = null;

function cerrarMenuMsg() {
  menuMsg.hidden = true;
  menuMsgId = null;
}
function puedeEliminar(m) {
  return yo && (yo.rol === 'admin' || m.autorId === yo.id);
}
let menuAbiertoEn = 0;
function abrirMenuMsg(m, x, y) {
  if (!m || m.eliminado) return;
  menuMsgId = m.id;
  menuAbiertoEn = Date.now();
  menuMsg.querySelector('[data-acc="eliminar"]').hidden = !puedeEliminar(m);
  /* Copiar solo tiene sentido en mensajes de texto con contenido. */
  menuMsg.querySelector('[data-acc="copiar"]').hidden = !(m.tipo === 'texto' && m.texto);
  menuMsg.hidden = false;
  const ancho = 250, alto = 280;
  menuMsg.style.left = Math.max(8, Math.min(x, window.innerWidth - ancho - 8)) + 'px';
  menuMsg.style.top = Math.max(8, Math.min(y, window.innerHeight - alto - 8)) + 'px';
}
async function enviarReaccion(mid, emoji) {
  cerrarMenuMsg();
  try {
    await api(`/api/cases/${casoActual.id}/messages/${mid}/reaccion`, { method: 'POST', body: JSON.stringify({ emoji }) });
    cargarMensajes(false);
  } catch (err) { alert(err.message); }
}
menuMsg.addEventListener('click', async (e) => {
  /* Reacciones: la fila de emojis va encima de las opciones; al tocar
     uno se pone la reacción (o se quita si ya la tenía) y el menú se
     cierra. La lista se repinta sola al volver el sondeo, y también se
     fuerza aquí pa' que se vea al momento. Desde la v23 la fila trae
     las rápidas tipo WhatsApp y un botón ➕ que abre el teclado de
     emojis del teléfono pa' elegir cualquier otro. */
  const rb = e.target.closest('button[data-reacc]');
  if (rb && menuMsgId != null) { enviarReaccion(menuMsgId, rb.dataset.reacc); return; }
  const mas = e.target.closest('button[data-reacc-mas]');
  if (mas && menuMsgId != null) {
    const inp = menuMsg.querySelector('#reacc-input');
    inp.hidden = false;
    inp.value = '';
    inp.focus();
    return;
  }
  const b = e.target.closest('button[data-acc]');
  if (!b || menuMsgId == null) return;
  const m = mensajesPorId.get(menuMsgId);
  const acc = b.dataset.acc;
  cerrarMenuMsg();
  if (!m) return;
  if (acc === 'responder') { activarRespuesta(m); return; }
  if (acc === 'copiar') { if (await copiarTextoMsg(m.texto)) avisoCopiado(); return; }
  if (acc === 'eliminar') {
    if (bloqueadoPorPreview()) return;
    if (!confirm('¿Eliminar este mensaje para todos? Desaparece por completo del chat, también para la otra persona.')) return;
    try {
      await api(`/api/cases/${casoActual.id}/messages/${m.id}`, { method: 'DELETE' });
      if (respondiendoA && respondiendoA.id === m.id) cancelarRespuesta();
      cargarMensajes(false);
    } catch (err) { alert(err.message); }
  }
});
/* El campo del botón ➕: en cuanto la usuaria elige un emoji de su
   teclado, se toma el primer grafema y se manda como reacción. */
menuMsg.addEventListener('input', (e) => {
  if (e.target.id !== 'reacc-input' || menuMsgId == null) return;
  const v = e.target.value.trim();
  if (!v) return;
  let emoji = v;
  try { emoji = [...new Intl.Segmenter('es', { granularity: 'grapheme' }).segment(v)][0].segment; }
  catch (err) { emoji = [...v][0]; }
  if (!emoji || /[\p{L}\p{N}\s]/u.test(emoji)) return;
  enviarReaccion(menuMsgId, emoji);
});
document.addEventListener('click', (e) => {
  if (menuMsg.hidden || menuMsg.contains(e.target)) return;
  /* El toque largo que abre el menú genera un click fantasma al soltar el
     dedo: no debe cerrar el menú que acaba de abrir. */
  if (Date.now() - menuAbiertoEn < 400) return;
  cerrarMenuMsg();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarMenuMsg(); });

const cajaChat = $('chat-mensajes');
/* Botón visible ⋮ de cada mensaje: abre el menú de opciones con un clic
   normal del mouse (o del dedo), igual que el clic derecho. */
cajaChat.addEventListener('click', (e) => {
  const b = e.target.closest('[data-opciones-msg]');
  if (!b) return;
  e.stopPropagation();
  const r = b.getBoundingClientRect();
  abrirMenuMsg(mensajesPorId.get(Number(b.dataset.opcionesMsg)), r.left, r.bottom + 4);
});
/* v36 (pedido de Mell, 07/12/2026): clic izquierdo sobre un mensaje de
   texto lo copia automáticamente, sin tener que arrastrar pa'
   seleccionar y darle copiar. No copia si el clic fue en el botón ⋮,
   en el botón «Copiar» de la v38 (ese copia por su propia vía), un
   enlace, una foto, un audio/video o una reacción, ni si la persona
   alcanzó a seleccionar texto arrastrando (eso se respeta tal cual). */
/* Copia un texto al portapapeles y devuelve si lo logró: primero la
   API moderna y, de respaldo, el textarea temporal con
   execCommand('copy'), porque en algunos contextos de la PWA instalada
   (sobre todo iPhone) la API moderna no está disponible o se niega. */
async function copiarTextoMsg(texto) {
  if (!texto) return false;
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch (err) {
    const ta = document.createElement('textarea');
    ta.value = texto;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    ta.remove();
    return ok;
  }
}
let toastCopiado = null;
let timerToastCopiado = null;
function avisoCopiado() {
  if (!toastCopiado) {
    toastCopiado = document.createElement('div');
    toastCopiado.className = 'toast-copiado';
    toastCopiado.textContent = '✓ Mensaje copiado';
    document.body.appendChild(toastCopiado);
  }
  toastCopiado.classList.add('visible');
  clearTimeout(timerToastCopiado);
  timerToastCopiado = setTimeout(() => toastCopiado.classList.remove('visible'), 1400);
}
cajaChat.addEventListener('click', async (e) => {
  if (e.target.closest('[data-opciones-msg], [data-copiar-msg], a, img, video, audio, .reacciones')) return;
  const sel = window.getSelection && window.getSelection();
  if (sel && String(sel).length > 0) return;
  const fila = e.target.closest('.msg-row');
  if (!fila) return;
  const m = mensajesPorId.get(Number(fila.dataset.id));
  if (!m || m.tipo !== 'texto' || !m.texto) return;
  if (await copiarTextoMsg(m.texto)) avisoCopiado();
});
/* v38 (pedido de Mell, 21/12/2026): botón VISIBLE «📋 Copiar» dentro de
   cada mensaje de texto, pa' copiar sin adivinar gestos — el clic sobre
   la burbuja de la v36 no se descubría en el teléfono y dentro del caso
   no había ninguna opción a la vista pa' copiar un mensaje y pegarlo
   en otro lado. Al tocarlo copia el texto completo, el propio botón
   cambia a «✓ Copiado» por un momento y sale el aviso flotante. La
   misma opción quedó también en el menú ⋮ del mensaje. */
cajaChat.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copiar-msg]');
  if (!b) return;
  e.stopPropagation();
  const m = mensajesPorId.get(Number(b.dataset.copiarMsg));
  if (!m || m.tipo !== 'texto' || !m.texto) return;
  if (!(await copiarTextoMsg(m.texto))) return;
  avisoCopiado();
  const original = b.innerHTML;
  b.innerHTML = '✓ Copiado';
  b.classList.add('copiado');
  setTimeout(() => { b.innerHTML = original; b.classList.remove('copiado'); }, 1200);
});
/* Clic derecho (computadora) sobre un mensaje: menú de opciones */
cajaChat.addEventListener('contextmenu', (e) => {
  const fila = e.target.closest('.msg-row');
  if (!fila) return;
  e.preventDefault();
  abrirMenuMsg(mensajesPorId.get(Number(fila.dataset.id)), e.clientX, e.clientY);
});
/* Táctil: deslizar el mensaje en horizontal = responder (como WhatsApp);
   mantener presionado = menú de opciones.
   La dirección del gesto se decide al principio y se BLOQUEA: si el dedo
   se mueve sobre todo en horizontal, el gesto es de deslizar y la deriva
   vertical posterior ya NO lo cancela; si se mueve sobre todo en vertical,
   es el scroll de la conversación y no se toca nada. Antes, cualquier
   deriva vertical de más de 12px a mitad del gesto lo mataba (toque=null)
   y por eso el mensaje se veía deslizar pero nunca quedaba citado. */
let toque = null;
let timerLargo = null;
cajaChat.addEventListener('touchstart', (e) => {
  const fila = e.target.closest('.msg-row');
  if (!fila || e.touches.length !== 1) return;
  const t = e.touches[0];
  toque = { fila, x: t.clientX, y: t.clientY, dx: 0, dir: null };
  clearTimeout(timerLargo);
  timerLargo = setTimeout(() => {
    if (toque && !toque.dir) {
      abrirMenuMsg(mensajesPorId.get(Number(fila.dataset.id)), toque.x, toque.y);
      toque = null;
    }
  }, 500);
}, { passive: true });
cajaChat.addEventListener('touchmove', (e) => {
  if (!toque) return;
  const t = e.touches[0];
  const dx = t.clientX - toque.x;
  const dy = t.clientY - toque.y;
  if (!toque.dir) {
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      toque.dir = 'h';
      clearTimeout(timerLargo);
      toque.fila.classList.add('deslizando');
    } else if (Math.abs(dy) > 10) {
      /* Es scroll vertical: se suelta el gesto sin tocar el mensaje. */
      clearTimeout(timerLargo);
      toque.fila.style.transform = '';
      toque = null;
      return;
    } else {
      return; // todavía no se sabe la dirección del gesto
    }
  }
  if (toque.dir === 'h') {
    /* Sin preventDefault la conversación haría scroll a mitad del gesto
       y el navegador cancelaría el toque sin responder. */
    e.preventDefault();
    toque.dx = dx;
    /* El mensaje acompaña el dedo hasta un tope, como en WhatsApp */
    toque.fila.style.transform = `translateX(${Math.max(-76, Math.min(76, dx))}px)`;
  }
}, { passive: false });
cajaChat.addEventListener('touchend', () => {
  clearTimeout(timerLargo);
  if (!toque) return;
  const { fila, dx, dir } = toque;
  fila.classList.remove('deslizando');
  fila.style.transform = '';
  toque = null;
  if (dir === 'h' && Math.abs(dx) >= 48) {
    activarRespuesta(mensajesPorId.get(Number(fila.dataset.id)));
  }
}, { passive: true });
cajaChat.addEventListener('touchcancel', () => {
  clearTimeout(timerLargo);
  if (toque) {
    toque.fila.classList.remove('deslizando');
    toque.fila.style.transform = '';
    toque = null;
  }
}, { passive: true });

/* ---------------- Instalación (PWA) ----------------
   v39 (pedido de Mell, 23/12/2026): botón «📲 Instalar app» DENTRO de
   la app —en la pantalla de entrada y en el encabezado— pa' que las
   creadoras la instalen sin seguir la guía manual de pasos.
   - Android/Chrome: se captura beforeinstallprompt y el botón llama
     al prompt nativo; si acepta, el botón se oculta (también al
     dispararse appinstalled).
   - iPhone/iPad: Safari nunca dispara beforeinstallprompt, así que
     el botón se muestra igual y al tocarlo abre la guía paso a paso
     de 3 pantallas con dibujos (Compartir → «Agregar a pantalla de
     inicio» → «Agregar»).
   - Si la app YA corre instalada (display-mode: standalone o
     navigator.standalone en iOS), el botón NUNCA se muestra. */
const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function appYaInstalada() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
    || window.navigator.standalone === true;
}
function refrescarBotonesInstalar() {
  const mostrar = !appYaInstalada() && (!!deferredInstall || esIOS);
  document.querySelectorAll('.btn-instalar-app').forEach((b) => { b.hidden = !mostrar; });
  const hint = $('hint-instalar-auth');
  if (hint) hint.hidden = !mostrar;
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); deferredInstall = e;
  refrescarBotonesInstalar();
});
window.addEventListener('appinstalled', () => {
  deferredInstall = null;
  refrescarBotonesInstalar();
});
async function instalarApp() {
  if (deferredInstall) {
    const prompt = deferredInstall; deferredInstall = null;
    prompt.prompt();
    try { await prompt.userChoice; } catch (e) { /* si no elige, el botón vuelve a salir */ }
    refrescarBotonesInstalar();
    return;
  }
  if (esIOS) { abrirGuiaInstalarIOS(); return; }
  alert('Para instalar la app: en la computadora, busca el icono de instalar en la barra de direcciones del navegador.');
}
document.querySelectorAll('.btn-instalar-app').forEach((b) => { b.onclick = instalarApp; });
/* Guía paso a paso de iPhone (v39, ajuste de Mell 23/12/2026): 3
   pantallas con dibujos grandes de lo que hay que tocar —Compartir,
   «Agregar a pantalla de inicio» y «Agregar»— que se avanzan con
   «Siguiente»; en la última el botón pasa a «¡Listo! 🌸» y cierra.
   La ✕ cierra en cualquier pantalla, y al abrir siempre empieza en
   la pantalla 1. */
let pasoInstalar = 1;
function mostrarPasoInstalar(n) {
  pasoInstalar = n;
  for (let i = 1; i <= 3; i++) {
    const p = $('instalar-paso-' + i);
    if (p) p.hidden = i !== n;
  }
  document.querySelectorAll('.instalar-dot').forEach((d) => {
    d.classList.toggle('activa', Number(d.dataset.paso) === n);
  });
  $('btn-instalar-siguiente').textContent = n === 3 ? '¡Listo! 🌸' : 'Siguiente';
}
function abrirGuiaInstalarIOS() {
  mostrarPasoInstalar(1);
  $('modal-instalar-ios').hidden = false;
}
function cerrarGuiaInstalarIOS() { $('modal-instalar-ios').hidden = true; }
$('btn-instalar-siguiente').onclick = () => {
  if (pasoInstalar < 3) mostrarPasoInstalar(pasoInstalar + 1);
  else cerrarGuiaInstalarIOS();
};
$('btn-instalar-ios-cerrar').onclick = cerrarGuiaInstalarIOS;
refrescarBotonesInstalar();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

/* ---------------- Actualizador automático (v21) ----------------
   Pedido de Mell (25/11/2026): la app va a seguir creciendo y no se le
   puede estar pidiendo a cada creadora que la quite del inicio y la
   vuelva a poner en cada cambio. La copia instalada pregunta al
   servidor su versión al abrir, al volver a primer plano y cada 90
   segundos; si el servidor va por otra versión, la app se recarga
   sola y entra la nueva (la carcasa se sirve sin caché y con los
   assets versionados, así que la recarga lo trae todo fresco).
   Guarda anti-bucle: una sola recarga por versión en cada sesión.
   Y no recarga encima de la usuaria: si está escribiendo un mensaje
   o viendo una foto en el visor, espera a la próxima revisión. */
async function revisarActualizacion() {
  try {
    const r = await fetch('/api/version', { cache: 'no-store' });
    if (!r.ok) return;
    const d = await r.json();
    if (!d.version || d.version === APP_VERSION) return;
    if (sessionStorage.getItem('dfa-upd') === d.version) return;
    const escribiendo = (($('input-texto') && $('input-texto').value.trim()) || visorAbierto());
    if (escribiendo) return;
    sessionStorage.setItem('dfa-upd', d.version);
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update().catch(() => {});
    }
    location.reload();
  } catch (e) { /* sin red: se reintenta en la próxima revisión */ }
}
revisarActualizacion();
setInterval(revisarActualizacion, 90000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) revisarActualizacion(); });

/* ---------------- Notificaciones push (v24) ----------------
   El botón «Activar notificaciones» pide el permiso (gesto de la
   usuaria, como exige el teléfono) y suscribe ESTE teléfono a los
   avisos: mensaje nuevo de una creadora → aviso a las
   administradoras; respuesta del equipo → aviso a la creadora. En el
   iPhone solo funciona con la app instalada en la pantalla de inicio.
   Si el permiso ya estaba dado, asegurarSuscripcion() renueva la
   suscripción en silencio al entrar (los teléfonos las rotan). */
function urlBase64ToUint8Array(base64) {
  const relleno = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + relleno).replace(/-/g, '+').replace(/_/g, '/');
  const crudo = atob(b64);
  const arr = new Uint8Array(crudo.length);
  for (let i = 0; i < crudo.length; i++) arr[i] = crudo.charCodeAt(i);
  return arr;
}
function pushSoportado() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}
async function estadoNotif() {
  const btn = $('btn-notif');
  if (!btn) return;
  if (!pushSoportado() || !yo) { btn.hidden = true; return; }
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (Notification.permission === 'granted' && sub) { btn.hidden = true; return; }
    btn.hidden = false;
    btn.textContent = Notification.permission === 'denied' ? '🔕 Notificaciones bloqueadas' : '🔔 Activar notificaciones';
  } catch (e) { btn.hidden = false; }
}
async function asegurarSuscripcion() {
  if (!pushSoportado() || !yo || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const d = await api('/api/push/vapid');
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(d.clave) });
    }
    await api('/api/push/suscribir', { method: 'POST', body: JSON.stringify(sub) });
  } catch (e) { /* si falla, el botón sigue visible pa' reintentar */ }
}
$('btn-notif').onclick = async () => {
  if (!pushSoportado()) { alert('Este teléfono o navegador no admite las notificaciones de la app. En iPhone funcionan con la app instalada en la pantalla de inicio.'); return; }
  if (Notification.permission === 'denied') { alert('Las notificaciones están bloqueadas en los ajustes del teléfono. Actívalas en Ajustes → Notificaciones → Soporte DFA y vuelve a tocar el botón.'); return; }
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { estadoNotif(); return; }
    const reg = await navigator.serviceWorker.ready;
    const d = await api('/api/push/vapid');
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(d.clave) });
    await api('/api/push/suscribir', { method: 'POST', body: JSON.stringify(sub) });
    alert('Listo 🌸 Las notificaciones quedaron activadas en este teléfono.');
    estadoNotif();
  } catch (e) { alert('No se pudieron activar las notificaciones: ' + e.message); }
};
/* Número de mensajes sin leer sobre el ícono de la app instalada. */
function actualizarInsignia(total) {
  if (!('setAppBadge' in navigator)) return;
  try {
    if (total > 0) navigator.setAppBadge(total).catch(() => {});
    else if ('clearAppBadge' in navigator) navigator.clearAppBadge().catch(() => {});
  } catch (e) { /* no todos los teléfonos lo admiten */ }
}

/* ---------------- Llamada del caso (v24, aviso en v26) ----------------
   Botón «Llamar» del chat: abre la sala privada de llamada de ESTE
   caso (audio y video) Y avisa a la otra parte (v26): el servidor deja
   un mensaje en el chat y le manda una notificación de llamada que al
   tocarla abre este caso; la otra parte toca «Llamar» y entra a la
   misma sala. Sin ese aviso la llamada no le entraba a nadie, porque
   la sala solo se abría en el teléfono de quien llamaba.
   La sala se abre PRIMERO, dentro del gesto del toque, pa' que el
   navegador no la bloquee como ventana emergente; el aviso va detrás. */
$('btn-llamar').onclick = () => {
  if (!casoActual || !casoActual.sala) {
    alert('Este caso todavía no tiene sala de llamada. Sal del caso y vuelve a entrar.');
    return;
  }
  if (bloqueadoPorPreview()) return;
  window.open('https://meet.jit.si/' + encodeURIComponent(casoActual.sala), '_blank');
  api(`/api/cases/${casoActual.id}/llamar`, { method: 'POST', body: '{}' })
    .then(() => cargarMensajes(true))
    .catch(() => { /* la sala ya se abrió; el aviso se puede reintentar tocando de nuevo */ });
};

/* ---------------- Arranque ---------------- */
(async () => {
  if (!token) return;
  try {
    const d = await api('/api/me');
    entrar({ token, user: d.user });
    /* Apertura directa de un caso (v26): al tocar una notificación (de
       mensaje o de llamada) la app llega con ?caso=NN y entra directo
       a ese chat. El parámetro se limpia de la dirección pa' que un
       refresco no vuelva a abrirlo. */
    const casoParam = new URLSearchParams(location.search).get('caso');
    if (casoParam) {
      history.replaceState(null, '', location.pathname);
      const idCaso = Number(casoParam);
      if (idCaso) abrirCaso(idCaso);
    }
  } catch (e) { salir(); }
})();
