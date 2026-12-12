/* Compartir la app de asistencia con los alumnos (Android e iPhone) */
const ENLACE_APP = URL_ALUMNO + '?instalar';
const TEXTO_APP = 'App de asistencia de la clase. Ábrela y toca “Agregar a la pantalla de inicio” para tenerla en tu celular: ';

$('btnCompartir').onclick = () => {
  $('sEnlace').value = ENLACE_APP;
  if (!$('sQr').src) {
    const qr = qrcode(0, 'M'); qr.addData(ENLACE_APP); qr.make();
    $('sQr').src = qr.createDataURL(10, 0);
  }
  $('sOtra').classList.toggle('oculto', !navigator.share);
  vista('vCompartir');
  window.scrollTo(0, 0);
};
$('sVolver').onclick = () => vista('vPanel');
$('sCopiar').onclick = async () => {
  try { await navigator.clipboard.writeText(ENLACE_APP); }
  catch (e) { $('sEnlace').select(); document.execCommand('copy'); }
  $('sCopiar').textContent = 'Copiado';
  setTimeout(() => { $('sCopiar').textContent = 'Copiar'; }, 2000);
};
$('sWhats').onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(TEXTO_APP + ENLACE_APP), '_blank');
$('sOtra').onclick = () => navigator.share({ title: 'Registro de asistencia', text: TEXTO_APP, url: ENLACE_APP }).catch(() => {});
