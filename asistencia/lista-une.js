/* Lista de asistencia con el formato de UNE: una hoja por mes, de lunes a sábado.
   Punto = asistió (también con retardo), diagonal = falta, J = justificada (no suma en TF).
   Si hubo dos clases el mismo día, la casilla lleva dos marcas. */

const MES_L = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MARCA = { 'Asistencia': '•', 'Retardo': '•', 'Falta': '/', 'Justificada': 'J' };

function programaDe(grupo) { return /ARQ/i.test(grupo) ? 'Licenciatura en Arquitectura' : /ICI/i.test(grupo) ? 'Licenciatura en Ingeniería Civil' : ''; }
// 2026-C se escribe SICYT 2026-33 en la lista oficial
function oficialDe(ciclo, mod) {
  if (mod === 'UDG') return ciclo ? 'UDG ' + ciclo : '';
  const m = /^(\d{4})-([ABC])$/.exec(ciclo || '');
  return m ? 'SICYT ' + m[1] + '-3' + ('ABC'.indexOf(m[2]) + 1) : '';
}
function oficialActual(mod) { return oficialDe(DATOS.ciclos[mod].nombre || cicloHoy(mod), mod); }

/* ---------- Datos del encabezado (Ajustes) ---------- */
let LOGO_NUEVO = '';
function pintarDatosLista() {
  const d = DATOS.listas && DATOS.listas[MOD];
  if (!d) return;
  $('liProf').value = d.profesor;
  $('liCiclo').value = d.oficial || oficialActual(MOD);
  $('liIni').value = d.inicio; $('liFin').value = d.fin;
  if (!LOGO_NUEVO) $('liMsg').textContent = d.conLogo ? 'El logo ya está guardado.' : '';
}
$('liLogo').onchange = async e => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const im = new Image(), u = URL.createObjectURL(f);
    await new Promise((s, n) => { im.onload = s; im.onerror = n; im.src = u; });
    // Un PNG pequeño se guarda tal cual; los demás se reducen hasta que quepan
    LOGO_NUEVO = '';
    if (f.type === 'image/png' && f.size < 6400) {
      LOGO_NUEVO = await new Promise(s => { const r = new FileReader(); r.onload = () => s(r.result); r.readAsDataURL(f); });
    } else {
      for (let w = Math.min(300, im.width); w >= 60; w = Math.round(w * .8)) {
        const c = document.createElement('canvas'); c.width = w; c.height = Math.max(1, Math.round(w * im.height / im.width));
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        const t = c.toDataURL('image/png');
        if (t.length <= 8800) { LOGO_NUEVO = t; break; }
      }
    }
    URL.revokeObjectURL(u);
    if (!LOGO_NUEVO) throw new Error();
    $('liImg').src = LOGO_NUEVO; $('liImg').classList.remove('oculto');
    $('liMsg').textContent = 'Toca Guardar para conservar el logo.';
  } catch (x) { LOGO_NUEVO = ''; await aviso('No se pudo usar esa imagen', 'Prueba con otra imagen en PNG o JPG.'); }
};
$('btnLista').onclick = async () => {
  const b = $('btnLista'); b.disabled = true;
  try {
    const r = await llamar('guardarLista', { modalidad: MOD, profesor: $('liProf').value, oficial: $('liCiclo').value, inicio: $('liIni').value, fin: $('liFin').value, logo: LOGO_NUEVO });
    DATOS.listas = r.listas; LOGO_NUEVO = ''; $('liLogo').value = '';
    $('liMsg').textContent = 'Datos de ' + MOD + ' guardados.' + (r.listas[MOD].conLogo ? ' El logo ya está guardado.' : '');
  } catch (e) { await aviso('No se guardó', e.message); }
  finally { b.disabled = false; }
};

/* ---------- Descarga ---------- */
$('btnUne').onclick = async () => {
  const b = $('btnUne'), clave = REP.clave, g = DATOS.grupos.find(x => x.clave === clave) || { grupo: clave, materia: '', plantel: '', modalidad: 'SICYT' }; b.disabled = true; b.textContent = 'Generando…';
  try {
    // Siempre con todas las clases del ciclo, aunque el reporte en pantalla esté filtrado
    const [r, d] = await Promise.all([llamar('reporte', { clave: clave, desde: '', hasta: '' }), llamar('datosLista', { modalidad: g.modalidad })]);
    await cargarScript('https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js');
    if (d.logo) d.proporcion = await new Promise(s => { const im = new Image(); im.onload = () => s(im.height / im.width); im.onerror = () => { d.logo = ''; s(0); }; im.src = d.logo; });
    if (!d.oficial) d.oficial = oficialActual(g.modalidad);
    const wb = libroUNE(ExcelJS, r, g, d), buf = await wb.xlsx.writeBuffer();
    const limpio = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\-]+/g, '_');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.download = 'Lista_' + limpio(g.materia) + '_' + limpio(g.grupo) + '.xlsx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  } catch (e) { await aviso('No se pudo generar la lista', e.message); }
  finally { b.disabled = false; b.textContent = 'Descargar lista UNE'; }
};

/* r = { sesiones: [{ fecha }], alumnos: [{ nombre, estados }] }, g = grupo, d = datos del encabezado */
function libroUNE(ExcelJS, r, g, d) {
  const wb = new ExcelJS.Workbook();
  const p2 = n => String(n).padStart(2, '0');
  const logo = d.logo ? wb.addImage({ base64: d.logo, extension: 'png' }) : null;
  const F = 'Arial', GRIS = { argb: 'FF595959' };
  const N = (t, x) => ({ text: t, font: Object.assign({ name: F, size: 11 }, x) }), B = (t, x) => N(t, Object.assign({ bold: true }, x));

  [...new Set(r.sesiones.map(s => s.fecha.slice(0, 7)))].sort().forEach(mes => {
    const y = +mes.slice(0, 4), m = +mes.slice(5, 7), ult = new Date(y, m, 0).getDate();
    const delMes = r.sesiones.map((s, i) => ({ f: s.fecha, i: i })).filter(s => s.f.startsWith(mes));
    // El mes completo, recortado al inicio y fin del ciclo (sin dejar fuera ninguna clase registrada)
    let ini = mes + '-01', fin = mes + '-' + p2(ult);
    if (d.inicio && d.inicio > ini) ini = d.inicio;
    if (d.fin && d.fin < fin) fin = d.fin;
    delMes.forEach(s => { if (s.f < ini) ini = s.f; if (s.f > fin) fin = s.f; });
    const dias = [];
    for (let k = +ini.slice(8); k <= +fin.slice(8); k++) {
      const f = mes + '-' + p2(k), w = new Date(y, m - 1, k).getDay(), ses = delMes.filter(s => s.f === f).map(s => s.i);
      if (w || ses.length) dias.push({ l: 'DLMMJVS'[w], ses: ses }); // domingo solo si hubo clase
    }
    const nd = dias.length, cTF = 4 + nd, letra = c => { let t = ''; while (c) { t = String.fromCharCode(65 + (c - 1) % 26) + t; c = (c - 1 - (c - 1) % 26) / 26; } return t; };
    const ws = wb.addWorksheet(MES_L[m - 1] + ' ' + y, {
      views: [{ showGridLines: false }],
      pageSetup: { paperSize: 1, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 1, horizontalCentered: true, margins: { left: .4, right: .4, top: .5, bottom: .5, header: .2, footer: .2 } }
    });

    // Anchos: el bloque de días mide siempre lo mismo
    const anchos = [4.5, 15, 23].concat(dias.map(() => 74 / nd), [4.8]);
    anchos.forEach((w, i) => ws.getColumn(i + 1).width = w);

    // Encabezado
    const alto = 18, corte = 3 + Math.round(nd * .53);
    for (let i = 1; i <= 6; i++) ws.getRow(i).height = alto;
    const bloque = (c1, c2, partes) => {
      ws.mergeCells(1, c1, 6, c2);
      const c = ws.getCell(1, c1);
      c.value = { richText: partes };
      c.alignment = { vertical: 'top', horizontal: 'left', wrapText: true, indent: 1 };
      for (let i = 1; i <= 6; i++) ws.getCell(i, c1).border = { left: { style: 'thick', color: GRIS } };
    };
    ws.mergeCells(1, 1, 6, 2);
    if (logo !== null) ws.addImage(logo, { tl: { col: .35, row: .5 }, ext: { width: 118 / Math.max(1, (d.proporcion || .68) / .95), height: 118 / Math.max(1, (d.proporcion || .68) / .95) * (d.proporcion || .68) } });
    bloque(3, 3, [B('Centro Universitario\nUNE A.C.\n'), B('LISTA DE\nASISTENCIA', { size: 14, color: GRIS })]);
    bloque(4, corte, [N('Materia: '), B(g.materia + '\n'), N('Profesor: '), B((d.profesor || '') + '\n'), N('Programa Educativo: '), B(programaDe(g.grupo))]);
    const plantel = String(g.plantel || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    bloque(corte + 1, cTF, [N('Plantel: '), B(plantel + '\n'), N('Ciclo Escolar: '), B((d.oficial || '') + '\n'), N('Grupo: '), B(g.grupo + '\n'), N('Fecha de inicio: '), B(ini + '\n'), N('Fecha de fin: '), B(fin)]);
    ws.getRow(7).height = 14;

    // Tabla
    const fino = { style: 'thin', color: { argb: 'FF404040' } }, claro = { style: 'hair', color: { argb: 'FF808080' } };
    const cab = ws.getRow(8); cab.height = 17;
    ws.mergeCells(8, 2, 8, 3);
    ['No', 'NOMBRE DE ALUMNO', null].concat(dias.map(x => x.l), ['TF']).forEach((v, i) => {
      const c = cab.getCell(i + 1);
      if (v !== null) c.value = v;
      c.font = { name: F, size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF262626' } };
      c.alignment = { horizontal: 'center', vertical: 'middle' };
    });
    const n = r.alumnos.length, altoFila = n > 34 ? 14 : 16.5;
    r.alumnos.forEach((a, k) => {
      const q = 9 + k, fila = ws.getRow(q); fila.height = altoFila;
      ws.mergeCells(q, 2, q, 3);
      let faltas = 0;
      const marcas = dias.map(x => x.ses.map(i => { const e = a.estados[i]; if (e === 'Falta') faltas++; return MARCA[e] || ''; }).filter(Boolean).join(' '));
      const rango = letra(4) + q + ':' + letra(3 + nd) + q;
      [k + 1, a.nombre, null].concat(marcas, [{ formula: 'SUMPRODUCT(LEN(' + rango + ')-LEN(SUBSTITUTE(' + rango + ',"/","")))', result: faltas }]).forEach((v, i) => {
        const c = fila.getCell(i + 1);
        if (v !== null && v !== '') c.value = v;
        c.font = { name: F, size: i < 3 ? 9.5 : v === '•' ? 13 : 10.5, bold: i >= 3 };
        c.alignment = { horizontal: i === 1 || i === 2 ? 'left' : 'center', vertical: 'middle', shrinkToFit: i >= 1 };
        c.border = { left: i === 2 ? undefined : fino, right: i === 1 ? undefined : fino, top: claro, bottom: k === n - 1 ? fino : claro };
      });
    });

    // Firmas al pie de la hoja carta
    const pt = w => (7 * w + 5) * .75;
    const ancho = anchos.reduce((t, w) => t + pt(w), 0), usado = alto * 6 + 14 + 17 + n * altoFila;
    const f = 9 + n, hueco = Math.max(45, ancho * 1.24 - usado - 20);
    const partes = Math.ceil(hueco / 400);
    for (let i = 0; i < partes; i++) ws.getRow(f + i).height = hueco / partes;
    const pie = f + partes, firma = (c1, c2, t) => {
      ws.mergeCells(pie, c1, pie, c2);
      const c = ws.getCell(pie, c1); c.value = t; c.font = { name: F, size: 11 }; c.alignment = { horizontal: 'center', vertical: 'middle' };
      for (let i = c1; i <= c2; i++) ws.getCell(pie, i).border = { top: { style: 'thin' } };
    };
    ws.getRow(pie).height = 20;
    firma(1, 3, 'FIRMA DEL PROFESOR');
    firma(4 + Math.round(nd * .42), cTF, 'FIRMA DEL DIRECTOR');
    ws.pageSetup.printArea = 'A1:' + letra(cTF) + pie;
  });
  return wb;
}
