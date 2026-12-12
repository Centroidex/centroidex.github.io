/* Trabajos: actividades, tareas y prácticas (panel docente)
   Depende de las funciones del panel: $, llamar, DATOS, vista, dialogo, aviso, nombreBonito,
   opcionesGrupos, fechaLarga, fechaTexto, cargarScript, URL_ALUMNO, pl, esc, ymd, pad2. */

const TIPO_CLASE = { 'Actividad': 't-act', 'Tarea': 't-tar', 'Práctica': 't-pra' };
const TIPO_PLURAL = { 'Actividad': 'Actividades', 'Tarea': 'Tareas', 'Práctica': 'Prácticas' };
const EST_T = { 'A tiempo': 'A', 'Tardía': 'R', 'No entregada': 'P' };
const JSQR = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.min.js';
const EXCELJS = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
let TR = null, TR_VISTA = 'act', ACT = null, CAL = null, tipoNuevo = 'Actividad';

function grupoDe(clave) { return DATOS.grupos.find(x => x.clave === clave) || { clave: clave, grupo: clave, materia: '', plantel: '' }; }
function tileFecha(f) {
  const d = new Date(f + 'T12:00:00'), L = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  return '<div class="fecha-t"><b>' + L[d.getDay()] + '</b>' + pad2(d.getDate()) + '|' + pad2(d.getMonth() + 1) + '</div>';
}
function chipTipo(t) { return '<span class="tipo ' + TIPO_CLASE[t] + '">' + esc(t) + '</span>'; }
function fechaCortaT(f) { return f ? Number(f.slice(8, 10)) + ' ' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][Number(f.slice(5, 7)) - 1] : ''; }

/* ---------- Pestaña ---------- */
function prepararTrabajos() {
  opcionesGrupos($('trGrupo'));
  const g = leer('asis_trGrupo');
  if (g && DATOS.grupos.some(x => x.clave === g)) $('trGrupo').value = g;
  $('trFecha').value = ymd(new Date());
}
$('trGrupo').onchange = () => { guardar('asis_trGrupo', $('trGrupo').value); cargarTrabajos(); };
document.querySelectorAll('[data-tv]').forEach(b => b.onclick = () => {
  TR_VISTA = b.dataset.tv;
  document.querySelectorAll('[data-tv]').forEach(x => x.classList.toggle('activo', x === b));
  $('btnNuevaAct').classList.toggle('oculto', TR_VISTA !== 'act');
  $('trNueva').classList.add('oculto');
  cargarTrabajos();
});

async function cargarTrabajos() {
  const clave = $('trGrupo').value;
  if (!clave) return;
  $('trSalida').innerHTML = '<p class="mini">Cargando…</p>';
  try {
    if (TR_VISTA === 'act') { TR = await llamar('trabajos', { clave: clave }); TR.clave = clave; pintarActividades(); }
    else { CAL = await llamar('reporteTrabajos', { clave: clave }); CAL.clave = clave; pintarCalificaciones(); }
  } catch (e) { $('trSalida').innerHTML = '<p class="error">' + esc(e.message) + '</p>'; }
}

function pintarActividades() {
  const t = TR.total;
  let h = '';
  if (!TR.actividades.length) {
    h += '<div class="vacio"><b>Aún no hay trabajos en esta materia</b><span>Crea la actividad del día con “Nueva actividad” y después escanea las credenciales de quienes la entreguen.</span></div>';
  } else {
    h += '<ul class="acts">' + TR.actividades.map(a => {
      const sin = Math.max(0, t - a.aTiempo - a.tardias);
      const cuentas = [pl(a.aTiempo, 'a tiempo', 'a tiempo'), pl(a.tardias, 'tardía', 'tardías'), sin + ' sin entregar'];
      return '<li><button class="act" data-id="' + esc(a.id) + '">' + tileFecha(a.fecha) +
        '<div class="act-txt">' + chipTipo(a.tipo) + '<b>' + esc(a.nombre) + '</b>' +
        '<small><span class="c-A">' + cuentas[0] + '</span>, <span class="c-R">' + cuentas[1] + '</span>, ' + cuentas[2] + '</small>' +
        '<div class="barra-clase"><i class="A" style="width:' + (t ? a.aTiempo / t * 100 : 0) + '%"></i><i class="R" style="width:' + (t ? a.tardias / t * 100 : 0) + '%"></i></div></div>' +
        '<div class="act-num"><b>' + (a.aTiempo + a.tardias) + '</b><small>de ' + t + '</small></div></button></li>';
    }).join('') + '</ul>';
  }
  h += '<div class="cred-aviso"><div class="mosaico-t"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="13" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 15.5c.6-1.3 1.7-2 3-2s2.4.7 3 2M14.5 10h3M14.5 13h3"/></svg></div>' +
    '<div><b>Credenciales del grupo</b><span>Cada alumno ve la suya en su celular (botón “Mi credencial” en la página de asistencia). También puedes imprimirlas.</span></div>' +
    '<button class="btn sec chico" id="btnCreds">Imprimir</button></div>';
  $('trSalida').innerHTML = h;
  $('trSalida').querySelectorAll('.act').forEach(b => b.onclick = () => abrirActividad(b.dataset.id));
  $('btnCreds').onclick = () => abrirCredenciales(TR.clave);
}

/* ---------- Nueva actividad ---------- */
$('btnNuevaAct').onclick = () => { $('trNueva').classList.toggle('oculto'); if (!$('trNueva').classList.contains('oculto')) $('trNombre').focus(); };
document.querySelectorAll('[data-tipo]').forEach(b => b.onclick = () => {
  tipoNuevo = b.dataset.tipo;
  document.querySelectorAll('[data-tipo]').forEach(x => x.classList.toggle('activo', x === b));
  if (!$('trNombre').value || /^(Actividad|Tarea|Práctica) \d+$/.test($('trNombre').value)) $('trNombre').value = sugerirNombre();
});
function sugerirNombre() {
  const n = TR ? TR.actividades.filter(a => a.tipo === tipoNuevo).length + 1 : 1;
  return tipoNuevo + ' ' + n;
}
$('trCancelar').onclick = () => $('trNueva').classList.add('oculto');
$('trCrear').onclick = async () => {
  const b = $('trCrear');
  b.disabled = true;
  try {
    const r = await llamar('crearActividad', { clave: $('trGrupo').value, tipo: tipoNuevo, nombre: $('trNombre').value.trim() || sugerirNombre(), fecha: $('trFecha').value });
    $('trNueva').classList.add('oculto'); $('trNombre').value = ''; $('trFecha').value = ymd(new Date());
    await abrirActividad(r.actividad.id);
  } catch (e) { await aviso('No se pudo crear', e.message); }
  finally { b.disabled = false; }
};

/* ---------- Una actividad ---------- */
async function abrirActividad(id) {
  try {
    ACT = await llamar('actividad', { id: id });
    pintarActividad();
    vista('vActividad');
    window.scrollTo(0, 0);
  } catch (e) { await aviso('No se pudo abrir', e.message); }
}
async function recargarActividad() { ACT = await llamar('actividad', { id: ACT.actividad.id }); pintarActividad(); }

function cuentasAct() {
  const c = k => ACT.alumnos.filter(a => a.estado === k).length;
  return { A: c('A tiempo'), R: c('Tardía'), P: c('No entregada') };
}
function marcaEntrega(a) {
  if (a.estado === 'A tiempo') return a.hora || 'A tiempo';
  if (a.estado === 'Tardía') return fechaCortaT(a.fecha);
  return '';
}
function pintarActividad() {
  const a = ACT.actividad, g = grupoDe(a.clave), c = cuentasAct();
  $('aTipo').innerHTML = chipTipo(a.tipo);
  $('aNombre').textContent = a.nombre;
  $('aSub').textContent = (g.materia ? g.materia + ', grupo ' : 'Grupo ') + g.grupo + '. Entrega: ' + fechaTexto(a.fecha) + '.';
  $('aCuentas').innerHTML =
    '<div class="dato"><span>A tiempo</span><b class="c-A">' + c.A + '</b></div>' +
    '<div class="dato"><span>Tardías</span><b class="c-R">' + c.R + '</b></div>' +
    '<div class="dato"><span>Sin entregar</span><b>' + c.P + '</b></div>';
  const pasada = ACT.hoy > a.fecha;
  $('aRegla').textContent = pasada
    ? 'La fecha de entrega ya pasó: lo que registres hoy cuenta como entrega tardía (50 %).'
    : 'Lo que registres hasta el ' + fechaTexto(a.fecha) + ' cuenta a tiempo (100 %); después, como tardía (50 %).';
  $('aLista').innerHTML = ACT.alumnos.map((x, i) => {
    const k = EST_T[x.estado] || 'P';
    return '<button class="ent ' + k + '" data-m="' + esc(x.id) + '"><i>' + (i + 1) + '</i><span>' + esc(nombreBonito(x.nombre)) + '</span>' +
      '<b>' + (k === 'P' ? 'Sin entregar' : (k === 'A' ? 'A tiempo ' : 'Tardía ') + '<small>' + esc(marcaEntrega(x)) + '</small>') + '</b></button>';
  }).join('');
}
$('aLista').onclick = async e => {
  const b = e.target.closest('[data-m]');
  if (!b) return;
  const al = ACT.alumnos.find(x => x.id === b.dataset.m);
  if (await corregirEntrega(al)) recargarActividad();
};
async function corregirEntrega(al) {
  const ahora = al.estado === 'No entregada' ? 'Aún no la entrega.' : 'Ahora: ' + al.estado.toLowerCase() + (al.fecha ? ', ' + fechaLarga(al.fecha) + (al.hora ? ' ' + al.hora : '') : '') + '.';
  const v = await dialogo(nombreBonito(al.nombre), ahora, [
    { t: 'A tiempo', v: 'A tiempo', clase: 'op A' }, { t: 'Tardía', v: 'Tardía', clase: 'op R' },
    { t: 'No entregada', v: 'No entregada', clase: 'op P' }, { t: 'Cancelar', v: null, clase: 'sec' }
  ]);
  if (!v || v === al.estado) return false;
  try { await llamar('marcarEntrega', { id: ACT.actividad.id, matricula: al.id, estado: v }); return true; }
  catch (e) { await aviso('No se pudo guardar', e.message); return false; }
}
$('aVolver').onclick = () => { vista('vPanel'); cargarTrabajos(); };
$('aBorrar').onclick = async () => {
  const c = cuentasAct(), n = c.A + c.R;
  const ok = await dialogo('¿Borrar “' + ACT.actividad.nombre + '”?',
    (n ? 'También se borrarán ' + pl(n, 'entrega registrada', 'entregas registradas') + '. ' : '') + 'No se puede deshacer.',
    [{ t: 'Borrar actividad', v: true, clase: 'peligro' }, { t: 'Cancelar', v: null, clase: 'sec' }]);
  if (!ok) return;
  try { await llamar('borrarActividad', { id: ACT.actividad.id }); vista('vPanel'); cargarTrabajos(); }
  catch (e) { await aviso('No se pudo borrar', e.message); }
};

/* ---------- Escáner de credenciales ---------- */
let esc_stream = null, esc_det = null, esc_vivo = false, esc_vistos = {}, esc_toastT = null, esc_audio = null;
$('aEscanear').onclick = abrirEscaner;

async function abrirEscaner() {
  $('eTitulo').textContent = ACT.actividad.nombre;
  pintarCuentaEsc();
  toastEsc('', 'Apunta a la credencial del alumno', '');
  vista('vEscaner');
  try {
    esc_stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  } catch (e) {
    vista('vActividad');
    await aviso('No se pudo abrir la cámara', 'Permite el acceso a la cámara para esta página en tu navegador y vuelve a intentarlo.');
    return;
  }
  const v = $('eVideo');
  v.srcObject = esc_stream;
  await v.play().catch(() => {});
  esc_det = null;
  try {
    if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) esc_det = new BarcodeDetector({ formats: ['qr_code'] });
  } catch (e) {}
  if (!esc_det) {
    try { await cargarScript(JSQR); } catch (e) { cerrarEscaner(); await aviso('No se pudo cargar el lector', 'Revisa tu conexión a internet.'); return; }
  }
  esc_vivo = true;
  leerCuadro();
}

const lienzo = document.createElement('canvas'), ctx2 = lienzo.getContext('2d', { willReadFrequently: true });
async function leerCuadro() {
  if (!esc_vivo) return;
  const v = $('eVideo');
  let texto = null;
  if (v.readyState >= 2 && v.videoWidth) {
    try {
      if (esc_det) {
        const r = await esc_det.detect(v);
        if (r.length) texto = r[0].rawValue;
      } else {
        const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
        lienzo.width = Math.round(v.videoWidth * k); lienzo.height = Math.round(v.videoHeight * k);
        ctx2.drawImage(v, 0, 0, lienzo.width, lienzo.height);
        const img = ctx2.getImageData(0, 0, lienzo.width, lienzo.height);
        const r = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (r) texto = r.data;
      }
    } catch (e) {}
  }
  if (texto) procesarLectura(texto);
  setTimeout(() => requestAnimationFrame(leerCuadro), 110);
}

function sonar(ok) {
  try {
    esc_audio = esc_audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = esc_audio.createOscillator(), g = esc_audio.createGain();
    o.frequency.value = ok ? 880 : 240; g.gain.value = .08;
    o.connect(g); g.connect(esc_audio.destination); o.start(); o.stop(esc_audio.currentTime + (ok ? .12 : .25));
  } catch (e) {}
  if (navigator.vibrate) navigator.vibrate(ok ? 60 : [60, 60, 60]);
}

async function procesarLectura(t) {
  const ahora = Date.now();
  if (esc_vistos[t] && ahora - esc_vistos[t] < 4000) return;
  esc_vistos[t] = ahora;
  if (!/^ASIS1:/.test(t)) { sonar(false); toastEsc('mal', 'Ese QR no es una credencial', 'Pide al alumno que abra “Mi credencial”.'); return; }
  const id = t.split(':')[1];
  const al = ACT.alumnos.find(x => x.id === id);
  toastEsc('esp', al ? nombreBonito(al.nombre) : 'Registrando…', 'Registrando…');
  try {
    const r = await llamar('escanearCredencial', { id: ACT.actividad.id, credencial: t });
    sonar(true);
    const x = ACT.alumnos.find(y => y.id === id);
    if (x && !r.yaEstaba) { x.estado = r.estado; x.fecha = r.fecha; x.hora = r.hora; }
    pintarCuentaEsc();
    toastEsc(r.yaEstaba ? 'ya' : EST_T[r.estado], nombreBonito(r.nombre),
      r.yaEstaba ? 'Ya estaba registrada (' + r.estado.toLowerCase() + ')' : r.estado === 'A tiempo' ? 'Entrega a tiempo' : 'Entrega tardía');
  } catch (e) { sonar(false); toastEsc('mal', 'No se registró', e.message); }
}

function pintarCuentaEsc() { const c = cuentasAct(); $('eCuenta').innerHTML = (c.A + c.R) + '<span> de ' + ACT.alumnos.length + '</span>'; }
function toastEsc(clase, titulo, texto) {
  const t = $('eToast');
  t.className = 'e-toast ' + clase;
  $('eToastT').textContent = titulo; $('eToastX').textContent = texto;
  t.classList.remove('pulso'); void t.offsetWidth; if (clase && clase !== 'esp') t.classList.add('pulso');
  clearTimeout(esc_toastT);
  if (clase && clase !== 'esp') esc_toastT = setTimeout(() => toastEsc('', 'Apunta a la siguiente credencial', ''), 3500);
}
function cerrarEscaner() {
  esc_vivo = false;
  if (esc_stream) esc_stream.getTracks().forEach(t => t.stop());
  esc_stream = null;
  vista('vActividad');
  recargarActividad().catch(() => {});
}
$('eListo').onclick = cerrarEscaner;

/* ---------- QR de entrega tardía ---------- */
let tar_timer = null, tar_fin = 0, tar_cod = '', tar_ult = 0, tar_ocupado = false;
$('aTardia').onclick = async () => {
  const a = ACT.actividad;
  $('tTitulo').textContent = a.nombre;
  $('tSub').innerHTML = chipTipo(a.tipo) + ' Entrega del ' + esc(fechaTexto(a.fecha));
  tar_cod = ''; $('tQr').removeAttribute('src');
  vista('vTardia');
  try { wake = await navigator.wakeLock.request('screen'); } catch (e) {}
  await refrescarTardia();
  clearInterval(tar_timer); tar_timer = setInterval(tickTardia, 500);
};
async function refrescarTardia() {
  try {
    ACT = await llamar('actividad', { id: ACT.actividad.id, conCodigo: true });
    if (ACT.codigo !== tar_cod) {
      tar_cod = ACT.codigo;
      const qr = qrcode(0, 'M'); qr.addData(URL_ALUMNO + '?t=' + ACT.codigo); qr.make();
      $('tQr').src = qr.createDataURL(10, 0);
    }
    tar_fin = Date.now() + ACT.restante * 1000;
    $('tEstado').textContent = '';
    pintarListaTardia();
  } catch (e) { $('tEstado').textContent = 'Sin conexión, reintentando. ' + e.message; tar_fin = Date.now() + 3000; }
  tar_ult = Date.now();
}
async function tickTardia() {
  const rest = Math.max(0, (tar_fin - Date.now()) / 1000);
  $('tBarra').style.width = Math.min(100, rest / (ACT.intervalo || 20) * 100) + '%';
  if (!tar_ocupado && (rest <= .2 || Date.now() - tar_ult > 4000)) { tar_ocupado = true; await refrescarTardia(); tar_ocupado = false; }
}
function pintarListaTardia() {
  const c = cuentasAct();
  $('tCuenta').textContent = c.A + c.R; $('tTotal').textContent = ACT.alumnos.length;
  $('tDetalle').textContent = c.A + ' a tiempo, ' + pl(c.R, 'tardía', 'tardías') + ', ' + c.P + ' sin entregar. Toca un nombre para corregirlo.';
  const el = $('qLista'), filas = ACT.alumnos;
  const ancho = !matchMedia('(max-width: 820px)').matches;
  const cols = !ancho ? 1 : filas.length > 46 ? 3 : filas.length > 8 ? 2 : 1;
  const porCol = Math.max(1, Math.ceil(filas.length / cols));
  const alto = ancho ? Math.max(20, Math.min(40, Math.floor((el.clientHeight - 4) / porCol))) : 44;
  el.style.gridTemplateRows = 'repeat(' + porCol + ', ' + alto + 'px)';
  el.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
  const letra = Math.max(12, Math.min(17, alto * 0.5));
  el.innerHTML = filas.map((x, i) => {
    const k = EST_T[x.estado] || 'P';
    const marca = k === 'A' ? 'A tiempo' : k === 'R' ? 'Tardía' : '';
    const hoy = k === 'R' && x.fecha === ACT.hoy;
    return '<div class="r ' + (k === 'P' ? 'no' : k) + (hoy ? ' nuevo' : '') + '" data-m="' + esc(x.id) + '" style="height:' + alto + 'px;font-size:' + letra + 'px">' +
      '<i>' + (i + 1) + '</i><span>' + esc(nombreBonito(x.nombre)) + '</span><b>' + marca + '</b></div>';
  }).join('');
}
$('qLista').onclick = async e => {
  const b = e.target.closest('[data-m]');
  if (!b) return;
  if (await corregirEntrega(ACT.alumnos.find(x => x.id === b.dataset.m))) refrescarTardia();
};
$('tVolver').onclick = () => { clearInterval(tar_timer); if (wake) wake.release().catch(() => {}); vista('vActividad'); recargarActividad().catch(() => {}); };
$('tFull').onclick = () => $('btnFull').onclick();

/* ---------- Credenciales impresas ---------- */
async function abrirCredenciales(clave) {
  try {
    const r = await llamar('credenciales', { clave: clave });
    $('cTitulo').textContent = 'Credenciales, grupo ' + r.grupo;
    $('cHojas').innerHTML = r.alumnos.map((a, i) => {
      const qr = qrcode(0, 'M'); qr.addData(a.token); qr.make();
      return '<div class="cred"><div class="cred-txt"><span class="cred-et">Credencial de trabajos</span><b>' + esc(nombreBonito(a.nombre)) + '</b>' +
        '<span>Grupo ' + esc(r.grupo) + (r.plantel ? ' | ' + esc(r.plantel) : '') + '</span><small>N.º ' + (i + 1) + ' en la lista</small></div>' +
        '<img alt="" src="' + qr.createDataURL(6, 0) + '"></div>';
    }).join('');
    vista('vCred');
    window.scrollTo(0, 0);
  } catch (e) { await aviso('No se pudieron generar', e.message); }
}
$('cVolver').onclick = () => vista('vPanel');
$('cImprimir').onclick = () => window.print();

/* ---------- Calificaciones ---------- */
function pintarCalificaciones() {
  const r = CAL, p = r.ponderacion, g = grupoDe(r.clave);
  let h = '<div class="pond"><div class="pond-cab"><b>Valor de cada tipo de trabajo</b><span>' + esc(g.materia || g.grupo) + '</span></div><div class="pond-campos">' +
    ['Actividad', 'Tarea', 'Práctica'].map(t => '<label>' + TIPO_PLURAL[t] + '<span class="con-pct"><input type="number" min="0" max="100" step="1" data-p="' + t + '" value="' + Math.round(p[t] * 10) / 10 + '"><i>%</i></span></label>').join('') +
    '</div><div class="pond-pie"><span id="pSuma"></span><button class="btn chico" id="pGuardar">Guardar</button></div>' +
    '<p class="mini">A tiempo vale 100 %, tardía 50 % y sin entregar 0 %. Si un tipo todavía no tiene trabajos, su valor se reparte entre los demás.' + (p.definida ? '' : ' Mientras no lo guardes, los tres valen igual.') + '</p></div>';

  if (!r.actividades.length) {
    h += '<div class="vacio"><b>Sin trabajos registrados</b><span>Cuando crees actividades, tareas o prácticas, aquí verás la calificación de cada alumno.</span></div>';
  } else {
    const conDato = r.alumnos.filter(a => a.final !== null);
    const prom = conDato.length ? Math.round(conDato.reduce((t, a) => t + a.final, 0) / conDato.length) : null;
    const tipos = ['Actividad', 'Tarea', 'Práctica'].filter(t => r.actividades.some(a => a.tipo === t));
    h += '<div class="resumen tres"><div class="dato"><span>Trabajos</span><b>' + r.actividades.length + '</b></div>' +
      '<div class="dato"><span>Alumnos</span><b>' + r.alumnos.length + '</b></div>' +
      '<div class="dato"><span>Promedio</span><b>' + (prom === null ? '—' : prom + ' %') + '</b></div></div>';
    h += '<div class="mat-caja"><table class="mat"><thead><tr><th class="mat-nom">Alumno</th>' +
      r.actividades.map(a => '<th title="' + esc(a.nombre + ', ' + fechaLarga(a.fecha)) + '"><span class="tipo ' + TIPO_CLASE[a.tipo] + '">' + a.tipo.charAt(0) + '</span><small>' + Number(a.fecha.slice(8, 10)) + '/' + Number(a.fecha.slice(5, 7)) + '</small></th>').join('') +
      '<th class="mat-fin">Final</th></tr></thead><tbody>' +
      r.alumnos.map(a => '<tr><td class="mat-nom"><b>' + esc(nombreBonito(a.nombre)) + '</b><small>' +
        tipos.map(t => TIPO_PLURAL[t] + ' ' + Math.round(a.porTipo[t]) + ' %').join(', ') + '</small></td>' +
        a.estados.map((e, i) => '<td><span class="cel ' + EST_T[e] + '" title="' + esc(r.actividades[i].nombre + ': ' + e.toLowerCase()) + '"></span></td>').join('') +
        '<td class="mat-fin"><span class="pct ' + nivel(a.final, 70) + '">' + (a.final === null ? '—' : Math.round(a.final) + ' %') + '</span></td></tr>').join('') +
      '</tbody></table></div>';
    h += '<p class="leyenda"><span class="pt A"></span>a tiempo (100 %)<span class="pt R"></span>tardía (50 %)<span class="pt P"></span>sin entregar. Las letras de arriba: A actividad, T tarea, P práctica.</p>';
    h += '<button class="btn verde" id="calExcel">Descargar Excel</button>';
  }
  $('trSalida').innerHTML = h;
  const sumar = () => {
    const s = [...document.querySelectorAll('[data-p]')].reduce((t, x) => t + (Number(x.value) || 0), 0);
    $('pSuma').textContent = 'Suman ' + Math.round(s * 10) / 10 + ' %';
    $('pSuma').className = Math.round(s) === 100 ? 'c-A' : 'c-F';
  };
  document.querySelectorAll('[data-p]').forEach(x => x.oninput = sumar);
  sumar();
  $('pGuardar').onclick = async () => {
    const pesos = {};
    document.querySelectorAll('[data-p]').forEach(x => pesos[x.dataset.p] = Number(x.value) || 0);
    try { await llamar('guardarPonderacion', { clave: CAL.clave, pesos: pesos }); await cargarTrabajos(); }
    catch (e) { await aviso('No se guardó', e.message); }
  };
  if ($('calExcel')) $('calExcel').onclick = async () => {
    const b = $('calExcel'); b.disabled = true; b.textContent = 'Generando…';
    try { await cargarScript(EXCELJS); await excelTrabajos(); }
    catch (e) { await aviso('No se pudo generar el Excel', e.message); }
    finally { b.disabled = false; b.textContent = 'Descargar Excel'; }
  };
}

async function excelTrabajos() {
  const r = CAL, g = grupoDe(r.clave), p = r.ponderacion;
  const tipos = ['Actividad', 'Tarea', 'Práctica'].filter(t => r.actividades.some(a => a.tipo === t));
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Trabajos', { views: [{ state: 'frozen', xSplit: 2, ySplit: 7 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  const MARINO = 'FF0F2557', BORDE = 'FFE2E7EE', GRIS = 'FFF5F7FA';
  const borde = { top: { style: 'thin', color: { argb: BORDE } }, left: { style: 'thin', color: { argb: BORDE } }, bottom: { style: 'thin', color: { argb: BORDE } }, right: { style: 'thin', color: { argb: BORDE } } };
  const color = { 'A tiempo': ['FFE3F4EA', 'FF1D7A46'], 'Tardía': ['FFFDF0E3', 'FF9A5414'], 'No entregada': ['FFFFFFFF', 'FF8A94A3'] };
  const nCols = 2 + r.actividades.length + tipos.length + 1;
  ws.mergeCells(1, 1, 1, nCols);
  ws.getCell(1, 1).value = 'Calificación de trabajos'; ws.getCell(1, 1).font = { bold: true, size: 16, color: { argb: MARINO } };
  const pesos = tipos.map(t => TIPO_PLURAL[t] + ' ' + Math.round(p[t] * 10) / 10 + ' %').join(', ');
  [['Materia', g.materia], ['Grupo', g.grupo], ['Plantel', g.plantel], ['Valor por tipo', pesos + ' (a tiempo 100 %, tardía 50 %, sin entregar 0 %)']].forEach((x, i) => {
    ws.mergeCells(2 + i, 1, 2 + i, nCols);
    ws.getCell(2 + i, 1).value = { richText: [{ text: x[0] + ':  ', font: { bold: true, color: { argb: 'FF44546A' } } }, { text: String(x[1] || ''), font: { color: { argb: MARINO } } }] };
  });
  const enc = ['No.', 'Alumno'].concat(r.actividades.map(a => a.tipo + '\n' + a.nombre + '\n' + a.fecha.slice(8, 10) + '/' + a.fecha.slice(5, 7)), tipos.map(t => TIPO_PLURAL[t] + ' %'), ['Final %']);
  const fe = ws.getRow(7);
  enc.forEach((v, i) => {
    const c = fe.getCell(i + 1); c.value = v; c.border = borde;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MARINO } };
    c.alignment = { horizontal: i === 1 ? 'left' : 'center', vertical: 'middle', wrapText: true };
  });
  fe.height = 48;
  r.alumnos.forEach((a, k) => {
    const fila = ws.getRow(8 + k);
    const vals = [k + 1, nombreBonito(a.nombre)].concat(a.estados, tipos.map(t => a.porTipo[t] / 100), [a.final === null ? null : a.final / 100]);
    vals.forEach((v, i) => {
      const c = fila.getCell(i + 1); c.value = v; c.border = borde;
      c.alignment = { horizontal: i === 1 ? 'left' : 'center', vertical: 'middle' };
      if (k % 2) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIS } };
      if (color[v]) { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color[v][0] } }; c.font = { color: { argb: color[v][1] } }; }
      if (i >= 2 + r.actividades.length) { c.numFmt = '0%'; if (i === vals.length - 1) c.font = { bold: true, color: { argb: MARINO } }; }
    });
  });
  ws.getColumn(1).width = 5;
  ws.getColumn(2).width = Math.max(28, Math.min(46, Math.max(...r.alumnos.map(a => a.nombre.length)) + 4));
  for (let i = 3; i <= nCols; i++) ws.getColumn(i).width = 13;
  const buf = await wb.xlsx.writeBuffer();
  const limpio = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w\-]+/g, '_').replace(/_+/g, '_');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = 'Trabajos_' + limpio(g.materia) + '_' + limpio(g.grupo) + '_' + ymd(new Date()) + '.xlsx';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// Si el panel ya cargó antes que este archivo
if (typeof DATOS !== 'undefined' && DATOS) prepararTrabajos();
