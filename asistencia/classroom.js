/* Classroom en el panel docente: actividades por grupo, enlaces y celulares confirmados.
   Solo muestra lo que llega de Classroom; se califica allá.
   Depende de las funciones del panel: $, llamar, DATOS, dialogo, aviso, nombreBonito, opcionesGrupos, fechaLarga, pl, esc, ymd. */

const CR_CLASE = { 'Calificada': 'cal', 'No entregada': 'mal', 'Faltante': 'mal', 'Entregada': 'ok', 'Entregada tarde': 'tar', 'En revisión': 'rev', 'Revisada': 'rev', 'Pendiente': '' };
const CR_CORTO = { 'Entregada': 'Sí', 'Entregada tarde': 'Tarde', 'En revisión': 'Rev.', 'Revisada': 'Rev.', 'Faltante': 'Falta', 'Pendiente': '·' };
let CR_VISTA = 'grupo', CR_EST = null, CR_TURNO = 0;

function prepararTrabajos() {
  opcionesGrupos($('trGrupo'));
  const g = leer('asis_trGrupo');
  if (g && DATOS.grupos.some(x => x.clave === g)) $('trGrupo').value = g;
}
$('trGrupo').onchange = () => { guardar('asis_trGrupo', $('trGrupo').value); cargarTrabajos(); };
document.querySelectorAll('[data-cv]').forEach(b => b.onclick = () => irCR(b.dataset.cv));
function irCR(v) {
  CR_VISTA = v;
  document.querySelectorAll('[data-cv]').forEach(x => x.classList.toggle('activo', x.dataset.cv === v));
  $('crFiltro').classList.toggle('oculto', v !== 'grupo');
  cargarTrabajos();
}
function crGlobo(n) { $('crGlobo').textContent = n; $('crGlobo').classList.toggle('oculto', !n); }

async function cargarTrabajos() {
  const turno = ++CR_TURNO;
  $('crSalida').innerHTML = '<p class="mini" style="margin-top:14px">Cargando…</p>';
  try {
    if (CR_VISTA === 'grupo') {
      const r = await llamar('actividadesGrupo', { clave: $('trGrupo').value });
      if (turno === CR_TURNO) pintarGrupoCR(r);
    } else if (CR_VISTA === 'enlaces') {
      const r = await llamar('classroomEstado');
      if (turno === CR_TURNO) { CR_EST = r; crGlobo(r.porConfirmar); pintarEnlaces(); }
    } else {
      const r = await llamar('celulares');
      if (turno === CR_TURNO) pintarCelulares(r.alumnos);
    }
  } catch (e) { if (turno === CR_TURNO) $('crSalida').innerHTML = '<p class="error">' + esc(e.message) + '</p>'; }
}
function crCuando(t) { return t ? fechaLarga(t.slice(0, 10)) + ' a las ' + t.slice(11, 16) : 'sin datos'; }

/* ---------- Por grupo ---------- */
function pintarGrupoCR(r) {
  crGlobo(r.porConfirmar);
  if (!r.enlazada) {
    $('crSalida').innerHTML = '<div class="vacio"><b>Este grupo aún no tiene clase de Classroom</b><span>Elige cuál le corresponde en “Enlaces”.</span></div><button class="btn" id="crIr">Ir a Enlaces</button>';
    $('crIr').onclick = () => irCR('enlaces');
    return;
  }
  const sin = r.alumnos.filter(a => !a.vinculado).length, deben = r.alumnos.filter(a => a.faltan).length;
  let h = '<div class="resumen tres"><div class="dato"><span>Actividades</span><b>' + r.actividades.length + '</b></div>' +
    '<div class="dato"><span>Alumnos</span><b>' + r.alumnos.length + '</b></div>' +
    '<div class="dato ' + (deben ? 'alerta' : '') + '"><span>Deben trabajos</span><b>' + deben + '</b></div></div>';
  if (sin) h += '<p class="cr-act c-R">' + pl(sin, 'alumno de tu lista no está enlazado', 'alumnos de tu lista no están enlazados') + ' con Classroom.</p>';
  if (!r.actividades.length) h += '<div class="vacio"><b>Sin actividades publicadas</b><span>Aparecerán aquí después de publicarlas en Classroom.</span></div>';
  else {
    h += '<div class="mat-caja"><table class="mat"><thead><tr><th class="mat-nom">Alumno</th>' + r.actividades.map(a => {
      const d = a.limite ? new Date(a.limite) : null;
      return '<th><a target="_blank" rel="noopener" title="' + esc(a.titulo) + '"' + (a.enlace ? ' href="' + esc(a.enlace) + '"' : '') + '>' + esc(a.titulo) + '</a><small>' + (d ? d.getDate() + '/' + (d.getMonth() + 1) : 'Sin fecha') + (a.puntos ? ', ' + a.puntos + ' pts' : '') + '</small></th>';
    }).join('') + '<th class="mat-fin">Debe</th></tr></thead><tbody>' + r.alumnos.map(a =>
      '<tr><td class="mat-nom"><b>' + esc(nombreBonito(a.nombre)) + '</b>' + (a.vinculado ? '' : '<small>Sin enlazar</small>') + '</td>' +
      a.estados.map((x, i) => {
        if (!x) return '<td><span class="cc nada">–</span></td>';
        const t = x.c !== null ? x.c : CR_CORTO[x.e];
        return '<td><span class="cc ' + CR_CLASE[x.e] + '" title="' + esc(r.actividades[i].titulo + ': ' + x.e.toLowerCase()) + '">' + esc(t) + '</span></td>';
      }).join('') + '<td class="mat-fin"><b class="' + (a.faltan ? 'c-F' : '') + '">' + a.faltan + '</b></td></tr>').join('') + '</tbody></table></div>';
    h += '<p class="leyenda">Los números son calificaciones devueltas. “Sí”: entregada sin calificar. “Rev.”: calificada sin devolver. “Falta”: venció sin entrega ni calificación. El punto indica que aún no vence. “Debe” cuenta las faltantes y las que tienen 0 sin entrega.</p>';
  }
  h += '<p class="cr-act">Clase: ' + esc(r.clase) + '. Actualizado ' + crCuando(r.actualizado) + '.' + (r.aviso ? ' <span class="c-F">La última lectura falló: ' + esc(r.aviso) + '</span>' : '') + '</p>';
  $('crSalida').innerHTML = h;
}

/* ---------- Enlaces ---------- */
function pintarEnlaces() {
  if (!CR_EST.clases.length) {
    $('crSalida').innerHTML = '<div class="vacio"><b>Aún no llegan datos de Classroom</b><span>En la hoja “Asistencia” abre Asistencia > Conectar con Classroom, copia la llave y pégala en la hoja “Classroom UNE”.</span></div>';
    return;
  }
  $('crSalida').innerHTML = '<p class="mini" style="margin-top:14px">Elige a qué grupo corresponde cada clase y revisa a sus alumnos una sola vez.</p>' + CR_EST.clases.map((c, i) =>
    '<div class="cr-clase"><b>' + esc(c.nombre) + '</b><small>' + (c.seccion ? esc(c.seccion) + '. ' : '') + pl(c.alumnos, 'alumno', 'alumnos') + ', ' + pl(c.actividades, 'actividad', 'actividades') + '</small>' +
    (c.aviso ? '<p class="error">No se pudo leer: ' + esc(c.aviso) + '</p>' : '') +
    '<label for="crG' + i + '">Grupo en la app</label><select id="crG' + i + '" data-c="' + i + '"><option value="">Sin enlazar</option>' +
    DATOS.grupos.map(g => '<option value="' + esc(g.clave) + '"' + (g.clave === c.clave ? ' selected' : '') + '>' + esc((g.materia ? g.materia + ', ' : '') + g.grupo) + '</option>').join('') +
    '<option value="+">Crear un grupo nuevo…</option></select><div id="crN' + i + '"></div>' +
    (c.clave ? '<div class="cr-pie"><span class="' + (c.vinculados < c.alumnos ? 'c-R' : 'c-A') + '">' + c.vinculados + ' de ' + c.alumnos + ' enlazados</span><button class="btn sec chico" data-rev="' + i + '">Revisar alumnos</button></div><div id="crP' + i + '"></div>' : '') + '</div>').join('');
  $('crSalida').querySelectorAll('[data-c]').forEach(s => s.onchange = () => cambiarGrupo(+s.dataset.c, s.value));
  $('crSalida').querySelectorAll('[data-rev]').forEach(b => b.onclick = () => revisarAlumnos(+b.dataset.rev));
}
async function cambiarGrupo(i, v) {
  const c = CR_EST.clases[i];
  if (v === '+') return formGrupo(i);
  try { await llamar('enlazarClase', { idClase: c.id, clave: v }); await cargarTrabajos(); if (v) revisarAlumnos(i); }
  catch (e) { await aviso('No se pudo enlazar', e.message); cargarTrabajos(); }
}
function formGrupo(i) {
  const c = CR_EST.clases[i], pls = DATOS.planteles.map(p => p.plantel);
  $('crN' + i).innerHTML = '<div class="nueva"><div class="fila"><div><label>Grupo</label><input id="ngG" maxlength="40" placeholder="Ej. 12ICI7AM"></div><div><label>Plantel</label><input id="ngP" maxlength="60" value="' + esc(pls[0] || '') + '"></div></div>' +
    '<label for="ngMod">Modalidad</label><select id="ngMod"><option value="">Elige la modalidad…</option><option value="SICYT">SICYT, cuatrimestral</option><option value="UDG">UDG, semestral</option></select>' +
    '<label>Materia</label><input id="ngM" maxlength="120" value="' + esc(c.nombre) + '"><div class="nueva-acc"><button class="btn sec chico" id="ngX">Cancelar</button><button class="btn chico" id="ngOk">Crear y enlazar</button></div></div>';
  $('ngG').focus();
  $('ngX').onclick = pintarEnlaces;
  $('ngOk').onclick = async () => {
    if (!$('ngMod').value) { await aviso('Falta la modalidad', 'Elige si el grupo es de SICYT o de UDG.'); return; }
    $('ngOk').disabled = true;
    try {
      await llamar('crearGrupo', { idClase: c.id, grupo: $('ngG').value, materia: $('ngM').value, plantel: $('ngP').value, modalidad: $('ngMod').value });
      await recargar(); await cargarTrabajos(); revisarAlumnos(i);
    } catch (e) { await aviso('No se pudo crear', e.message); if ($('ngOk')) $('ngOk').disabled = false; }
  };
}
async function revisarAlumnos(i) {
  const c = CR_EST.clases[i], caja = $('crP' + i);
  if (!caja) return;
  caja.innerHTML = '<p class="mini">Cargando…</p>';
  try {
    const r = await llamar('alumnosClassroom', { idClase: c.id });
    const op = a => {
      // Sin lista previa se agregan todos; si ya hay lista y no hay candidato claro, decide el profesor
      const sel = a.mat || a.sugerido || (r.lista.length ? '' : 'NUEVO');
      return '<div class="cr-par' + (sel === '' ? ' duda' : '') + '"><span>' + esc(nombreBonito(a.nombre)) + '</span><select data-cid="' + esc(a.cid) + '" aria-label="Alumno de tu lista para ' + esc(a.nombre) + '">' +
        '<option value=""' + (sel === '' ? ' selected' : '') + '>Sin enlazar</option><option value="NUEVO"' + (sel === 'NUEVO' ? ' selected' : '') + '>Agregar a mi lista</option>' +
        r.lista.map(x => '<option value="' + esc(x.id) + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(nombreBonito(x.nombre)) + '</option>').join('') + '</select></div>';
    };
    caja.innerHTML = '<div class="cr-pares">' + r.alumnos.map(op).join('') + '</div><p class="mini">' + (r.lista.length ? 'A la izquierda, el nombre en Classroom; a la derecha, el de tu lista. Revisa los marcados en naranja.' : 'Tu lista está vacía: se agregarán estos alumnos. Puedes corregir los nombres en la hoja “Alumnos”.') + '</p><button class="btn" id="crGuardar' + i + '">Guardar alumnos</button>';
    $('crGuardar' + i).onclick = async ev => {
      ev.target.disabled = true;
      const pares = [...caja.querySelectorAll('[data-cid]')].map(s => ({ cid: s.dataset.cid, mat: s.value }));
      try { await llamar('vincularAlumnos', { idClase: c.id, pares: pares }); await cargarTrabajos(); }
      catch (e) { await aviso('No se guardó', e.message); ev.target.disabled = false; }
    };
  } catch (e) { caja.innerHTML = '<p class="error">' + esc(e.message) + '</p>'; }
}

/* ---------- Celulares ---------- */
function pintarCelulares(als) {
  const pend = als.filter(a => a.equipos.some(e => !e.ok)), listos = als.filter(a => a.equipos.every(e => e.ok));
  const unicos = pend.filter(a => a.equipos.length === 1);
  crGlobo(pend.reduce((n, a) => n + a.equipos.filter(e => !e.ok).length, 0));
  if (!als.length) { $('crSalida').innerHTML = '<div class="vacio"><b>Todavía no hay celulares</b><span>Aparecen cuando los alumnos registran su primera asistencia.</span></div>'; return; }
  const fila = a => a.equipos.map((e, k) => '<div class="cr-cel"><div><b>' + esc(nombreBonito(a.nombre)) + '</b><small>' + esc(a.grupos) + '. Desde ' + (e.desde ? fechaLarga(e.desde.slice(0, 10)) : 'antes') +
    (a.equipos.length > 1 ? ' <span class="c-R">Celular ' + (k + 1) + ' de ' + a.equipos.length + '</span>' : '') + '</small></div><div class="acc"><button class="link c-F" data-q="' + esc(e.id) + '">Quitar</button>' +
    (e.ok ? '<span class="tag A">Confirmado</span>' : '<button class="btn chico" data-ok="' + esc(e.id) + '">Confirmar</button>') + '</div></div>').join('');
  let h = '<p class="mini" style="margin-top:14px">Solo un celular confirmado puede ver calificaciones. Confírmalo cuando sepas que es del alumno, por ejemplo al verlo en clase.</p>';
  if (unicos.length > 1) h += '<button class="btn sec" id="crTodos">Confirmar los ' + unicos.length + ' con un solo celular</button>';
  if (pend.length) h += '<p class="seccion">Por confirmar</p>' + pend.map(fila).join('');
  if (listos.length) h += '<p class="seccion">Confirmados</p>' + listos.map(fila).join('');
  $('crSalida').innerHTML = h;
  const hacer = async (accion, d) => { try { await llamar(accion, d); await cargarTrabajos(); } catch (e) { await aviso('No se guardó', e.message); } };
  $('crSalida').querySelectorAll('[data-ok]').forEach(b => b.onclick = () => { b.disabled = true; hacer('confirmarCelular', { ids: [b.dataset.ok] }); });
  $('crSalida').querySelectorAll('[data-q]').forEach(b => b.onclick = async () => {
    if (await dialogo('¿Quitar este celular?', 'El alumno podrá volver a vincularlo en su próxima asistencia.', [{ t: 'Quitar', v: true, clase: 'peligro' }, { t: 'Cancelar', v: null, clase: 'sec' }])) hacer('quitarCelular', { id: b.dataset.q });
  });
  if ($('crTodos')) $('crTodos').onclick = async () => {
    if (await dialogo('¿Confirmar ' + unicos.length + ' celulares?', 'Hazlo solo si viste a cada alumno registrarse con su propio nombre.', [{ t: 'Confirmar todos', v: true }, { t: 'Cancelar', v: null, clase: 'sec' }]))
      hacer('confirmarCelular', { ids: unicos.map(a => a.equipos[0].id) });
  };
}

// Si el panel ya cargó antes que este archivo
if (typeof DATOS !== 'undefined' && DATOS) prepararTrabajos();
