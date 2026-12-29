const C = Calculo, CLAVE = 'sin-humo', $ = s => document.querySelector(s);
const app = $('#app'), menu = $('#menu'), dialogo = $('#dialogo');
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const android = /Android/.test(navigator.userAgent);
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const n = x => Math.round(x).toLocaleString('es-ES', { useGrouping: 'always' });
const dias = x => `${n(x)} ${x === 1 ? 'día' : 'días'}`;
const hoy = () => C.fecha(new Date());

let e = null, pantalla = 'hoy', vista = null, instalador = null, saltar = false, ultimoDia = hoy();
try { e = JSON.parse(localStorage.getItem(CLAVE)); } catch {}
function guardar(nuevo) {
  e = nuevo;
  try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch { alertaGuardar(); }
  pintar();
}
const alertaGuardar = () => abrir('<h1>No se ha podido guardar</h1><p>El móvil no deja guardar datos en esta ventana. Abre la app desde su icono, no en modo privado.</p><div class="pila"><button data-cerrar>Entendido</button></div>');

const perfil = () => {
  // Quien aún fuma sigue sumando años desde que rellenó la ficha.
  const pasado = C.entre(e.fichaEl, hoy()) / 365.25;
  return { edad: e.edad + pasado, anios: e.anios + (e.pulmonTs ? 0 : pasado), cigs: e.cigs };
};

/* ---------- Pantallas ---------- */
function pintar() {
  menu.hidden = !e;
  menu.querySelectorAll('button').forEach(b => b.dataset.ir === pantalla ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  app.innerHTML = !e ? (!instalada() && !saltar && (iphone || android) ? pInstalar() : pFicha()) : { hoy: pHoy, pulmon: pPulmon, ajustes: pAjustes }[pantalla]();
}

function pInstalar() {
  const pasos = iphone
    ? ['Abre esta página en <b>Safari</b>.', 'Pulsa el botón <b>Compartir</b> (el cuadrado con la flecha hacia arriba). Si no lo ves, pulsa antes los tres puntos <b>···</b>.', 'Baja y elige <b>Añadir a pantalla de inicio</b>.', 'Pulsa <b>Añadir</b> y abre la app desde su icono nuevo.']
    : ['Abre esta página en <b>Chrome</b>.', 'Pulsa los tres puntos de arriba a la derecha.', 'Elige <b>Añadir a pantalla de inicio</b> y luego <b>Instalar</b>.', 'Abre la app desde su icono nuevo.'];
  return `<h1>Primero, ponla en tu móvil</h1><p class="nota" style="margin-top:.5rem">Se instala desde aquí, sin tienda de aplicaciones.</p>
  <div class="panel"><ol class="pasos">${pasos.map(p => `<li>${p}</li>`).join('')}</ol></div>
  <div class="pila">${instalador ? '<button data-ac="instalar">Instalar ahora</button>' : ''}<button class="leve" data-ac="saltar">Seguir sin instalar</button></div>`;
}

function pFicha(editar) {
  const v = editar ? e : {};
  const campo = (id, texto, max) => `<label for="${id}">${texto}</label><input id="${id}" name="${id}" type="number" inputmode="numeric" min="1" max="${max}" required value="${v[id] ?? ''}">`;
  return `<h1>${editar ? 'Tus datos' : 'Vamos a dejarlo'}</h1><p class="nota" style="margin-top:.5rem">Se guardan solo en este móvil.</p>
  <form id="ficha" novalidate>
  ${campo('edad', '¿Cuántos años tienes?', 110)}${campo('anios', '¿Cuántos años has fumado, más o menos?', 90)}${campo('cigs', '¿Cuántos cigarros al día?', 100)}
  ${editar ? '' : `<label for="cuando">¿Cuándo lo dejas?</label><select id="cuando"><option value="hoy">Empiezo hoy</option><option value="ya">Ya lo he dejado</option><option value="no">Todavía estoy fumando</option></select>
  <div id="desdeCaja" hidden><label for="desde">¿Cuál fue tu primer día sin fumar?</label><input id="desde" type="date" max="${hoy()}"></div>`}
  <p class="error" role="alert" hidden></p>
  <div class="pila"><button>${editar ? 'Guardar' : 'Ver mis pulmones'}</button>${editar ? '<button type="button" class="leve" data-cerrar>Cancelar</button>' : ''}</div></form>`;
}

function pHoy() {
  const r = C.racha(e), falta = C.pendientes(e, hoy());
  if (!e.pulmonTs) {
    const p = C.pulmon(perfil(), 0);
    return `<h1>Cuando quieras, empezamos</h1>
    <div class="panel"><p>Tus pulmones podrían estar como los de alguien de unos <b>${p.edadPulmon} años</b>. El día que lo dejes empiezan a mejorar.</p></div>
    ${C.total(e) ? `<p style="margin-top:1rem">Ya has conseguido ${dias(C.total(e))} sin fumar en total. Eso cuenta.</p>` : ''}
    <div class="pila"><button data-ac="empezar">Lo dejo hoy</button></div>`;
  }
  const d = C.diasPulmon(e, Date.now()), s = C.siguiente(d), hecho = C.marcado(e, hoy()), manana = C.entre(hoy(), e.rachaDesde) > 0;
  const evitados = C.total(e) * e.cigs;
  return `<div class="racha"><b>${n(r)}</b><span>${r === 1 ? 'día' : 'días'} sin fumar</span></div>
  ${falta ? `<div class="panel" style="margin-top:0"><h2>${falta === 1 ? 'Ayer se quedó sin marcar' : `Te quedan ${falta} días sin marcar`}</h2><p>¿${falta === 1 ? 'Estuviste' : 'Has estado'} sin fumar?</p>
    <div class="pila"><button data-ac="ponerAlDia">Sí, sin fumar</button><button class="leve" data-ac="fume">No, fumé</button></div></div>`
  : manana ? '<p style="text-align:center">Hoy no pasa nada. Mañana es otra vez tu día 1.</p>'
  : `<div class="pila" style="margin-top:.5rem">${hecho ? '<button class="hecho" disabled>Hoy ya está marcado ✓</button>' : '<button data-ac="marcar">Hoy no he fumado</button>'}<button class="leve" data-ac="fume">He fumado</button></div>`}
  ${s ? `<div class="panel"><h2>${s.titulo}</h2><div class="barra"><i style="width:${Math.max(3, d / s.dias * 100)}%"></i></div><p>${faltan(s, d)}</p></div>` : ''}
  ${C.total(e) ? `<div class="cifras"><div><b>${n(C.mejor(e))}</b>mejor racha</div><div><b>${n(evitados)}</b>cigarros menos</div></div>` : ''}`;
}
const faltan = (s, d) => { const x = Math.ceil(s.dias - d); return `Falta${x === 1 ? '' : 'n'} ${dias(x)}`; };

const TIEMPOS = [['Hoy', null], ['14 días', 14], ['90 días', 90], ['1 año', 365], ['10 años', 3650]];
function pPulmon() {
  const p0 = perfil(), d = C.diasPulmon(e, Date.now()), p = C.pulmon(p0, d);
  const ver = C.pulmon(p0, Math.max(d, vista || 0));
  const act = C.siguiente(d);
  return `<h1>Tus pulmones</h1>${dibujo(ver.oscuro)}
  <div class="tiempos" role="group" aria-label="Ver los pulmones con el tiempo">${TIEMPOS.map(([t, v]) => `<button data-vista="${v || ''}" aria-pressed="${v === vista}">${t}</button>`).join('')}</div>
  <p class="nota" style="margin-top:.6rem;text-align:center">${vista ? (d >= vista ? 'Esto ya lo has superado.' : `Así irían tras ${vista === 3650 ? '10 años' : vista === 365 ? '1 año' : dias(vista)} sin fumar.`) : 'Dibujo orientativo, no es una radiografía.'}</p>
  <div class="panel"><h2>${p.estado}</h2>
    <p>Has fumado unos ${n(p.cigarros)} cigarros. Por término medio, eso deja los pulmones como los de alguien de unos <b>${p.edadPulmon} años</b>${p.edadExtra ? `, ${p.edadExtra} más de los que tienes` : ''}.</p>
    <p class="nota">Es una estimación. Solo una espirometría, que se pide en el centro de salud, dice cómo están de verdad.</p></div>
  <h2>Cómo van mejorando</h2>
  <ol class="etapas">${C.ETAPAS.map(x => { const si = d >= x.dias, ah = e.pulmonTs && x === act; return `<li class="${si ? 'si' : ah ? 'ahora' : ''}"><i>${si ? '✓' : ''}</i><div><small class="plazo">${plazo(x.dias)}${si ? ', conseguido' : e.pulmonTs ? `. ${faltan(x, d)}` : ''}</small><b>${x.titulo}</b><small>${x.texto}</small></div></li>`; }).join('')}</ol>
  <div class="panel" style="margin-top:0"><h2>Dentro de 10 años</h2><p>Años de más que tendrían tus pulmones:</p>
    <div class="duelo"><div>Sin fumar<b>unos ${p.en10.deja}</b></div><div>Fumando<b style="color:var(--coral)">unos ${p.en10.sigue}</b></div></div>
    <p class="nota">Parte de lo perdido no vuelve, pero al dejarlo el desgaste se frena casi al ritmo normal de la edad.</p></div>`;
}
const plazo = d => d < 365 ? (d === 1 ? 'Día 1' : `Día ${d}`) : `Día ${n(d)} (${d / 365} años)`;

function pAjustes() {
  return `<h1>Ajustes</h1>
  <div class="panel"><h2>Aviso diario</h2><p>Tu calendario te recordará cada día que marques.</p>
    <label for="hora">Hora</label><select id="hora">${Array.from({ length: 16 }, (_, i) => i + 8).map(h => `<option value="${h}"${h === (e.hora || 21) ? ' selected' : ''}>${h}:00</option>`).join('')}</select>
    <div class="pila">${avisos()}</div>
    <p class="nota" style="margin-top:.8rem">${iphone ? 'Se abrirá el calendario: pulsa Añadir.' : 'Se abrirá Google Calendar: elige la notificación a la hora del evento y pulsa Guardar.'} Si cambias la hora, borra antes el aviso anterior.</p></div>
  <div class="panel"><h2>Ayuda para dejarlo</h2><p>Con apoyo es más fácil. Tu médico puede ayudarte con tratamiento, y la Asociación Española Contra el Cáncer atiende gratis.</p>
    <div class="pila"><a class="boton leve" href="tel:900100036">Llamar al 900 100 036</a></div></div>
  <div class="pila"><button class="leve" data-ac="editar">Cambiar mis datos</button><button class="leve" data-ac="borrar">Empezar de cero</button></div>
  <details><summary>De dónde salen los datos</summary>
    <p>Los plazos son de la <a href="https://www.who.int/news-room/q-a-detail/health-benefits-of-smoking-cessation" target="_blank" rel="noopener">OMS</a>, los <a href="https://www.cdc.gov/tobacco/about/benefits-of-quitting.html" target="_blank" rel="noopener">CDC</a> y la <a href="https://www.cancer.org/healthy/stay-away-from-tobacco/benefits-of-quitting-smoking-over-time.html" target="_blank" rel="noopener">American Cancer Society</a>. Cada persona lleva su ritmo.</p>
    <p>La edad de los pulmones usa la pérdida media de capacidad por año de <a href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3017006/" target="_blank" rel="noopener">una revisión de estudios</a>. Dos personas que han fumado lo mismo pueden estar muy distintas.</p>
    <p>El color del dibujo es ilustrativo.</p></details>
  <p class="nota" style="margin-top:1rem">Esta app no sustituye al médico. Si te ahogas, toses sangre o te duele el pecho, pide ayuda médica ya.</p>`;
}
function avisos() {
  const h = String(e.hora || 21).padStart(2, '0'), d = hoy().replaceAll('-', '');
  const google = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: '¿Hoy sin fumar? Márcalo en Sin Humo', dates: `${d}T${h}0000/${d}T${h}1000`, recur: 'RRULE:FREQ=DAILY' }).toString().replaceAll('+', '%20');
  // La carpeta de avisos queda fuera de la app a propósito: así el iPhone la abre en Safari.
  const apple = `../avisos/${h}.ics`;
  const b = (url, t, c = '') => `<a class="boton ${c}" href="${url}" target="_blank" rel="noopener">${t}</a>`;
  return iphone ? b(apple, 'Poner aviso') : android ? b(google, 'Poner aviso') : b(google, 'Con Google Calendar') + b(apple, 'Con otro calendario', 'leve');
}

/* ---------- Dibujo ---------- */
function dibujo(o) {
  const mez = (a, b) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * o)).join()})`;
  const claro = mez([244, 154, 140], [104, 88, 88]), base = mez([222, 98, 84], [62, 54, 58]);
  let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let manchas = '';
  for (let i = 0; i < 70; i++) { const x = 20 + az() * 280, y = 60 + az() * 225, r = 2 + az() * 8; if (i / 70 < o) manchas += `<circle cx="${x | 0}" cy="${y | 0}" r="${r.toFixed(1)}"/>`; }
  const izq = 'M136 92C132 58 110 40 88 58C48 90 20 158 18 226C17 262 32 280 58 272C88 263 118 258 132 240C142 224 138 130 136 92Z';
  const der = 'M184 92C188 58 210 40 232 58C272 90 300 158 302 226C303 262 288 280 262 272C236 264 214 260 200 244C186 228 208 208 198 184C186 164 182 130 184 92Z';
  return `<svg class="pulmones" viewBox="0 0 320 290" role="img" aria-label="Dibujo de unos pulmones, ${o > .6 ? 'muy oscuros' : o > .3 ? 'algo oscuros' : 'casi limpios'}">
  <defs><radialGradient id="g" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${claro}"/><stop offset="1" stop-color="${base}"/></radialGradient><clipPath id="c"><path d="${izq}"/><path d="${der}"/></clipPath></defs>
  <g class="respira"><path d="${izq}" fill="url(#g)"/><path d="${der}" fill="url(#g)"/>
  <g clip-path="url(#c)"><g fill="#241d20" opacity=".38">${manchas}</g>
  <g fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="3" stroke-linecap="round"><path d="M28 172Q84 150 138 170M44 236Q84 196 138 170M182 160Q240 176 296 236"/></g></g>
  <g fill="none" stroke="#f3ddd3" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="17" d="M160 10V84"/><path stroke-width="11" d="M160 84Q150 108 112 122M160 84Q170 108 208 122"/><path stroke-width="5" d="M112 122Q84 134 72 164M112 122Q104 160 110 200M208 122Q236 134 248 164M208 122Q220 150 232 200"/></g>
  <g stroke="#cfa79a" stroke-width="2.5"><path d="M152 24h16M152 38h16M152 52h16M152 66h16"/></g></g></svg>`;
}

/* ---------- Acciones ---------- */
function abrir(html) { dialogo.innerHTML = html; if (!dialogo.open) dialogo.showModal(); }
const acciones = {
  saltar() { saltar = true; pintar(); },
  async instalar() { const i = instalador; instalador = null; await i.prompt(); pintar(); },
  empezar() { guardar({ ...e, anios: Math.round(perfil().anios * 10) / 10, edad: Math.floor(perfil().edad), fichaEl: hoy(), rachaDesde: hoy(), marcadoHasta: null, pulmonTs: Date.now() }); },
  marcar() { guardar({ ...e, marcadoHasta: hoy() }); },
  ponerAlDia() { guardar({ ...e, marcadoHasta: C.suma(hoy(), -1) }); },
  fume() {
    abrir(`<h1>No pasa nada</h1><p style="margin-top:.5rem">Mucha gente necesita varios intentos. Lo que ya has conseguido no se borra.</p>
    <label for="ultimo">¿Qué día fumaste por última vez?</label><input id="ultimo" type="date" value="${C.pendientes(e, hoy()) ? C.suma(hoy(), -1) : hoy()}" min="${e.rachaDesde}" max="${hoy()}">
    <p class="error" role="alert" hidden></p>
    <div class="pila"><button data-ac="desliz">Fue un desliz, sigo sin fumar</button><button class="leve" data-ac="recaida">He vuelto a fumar</button><button class="leve" data-cerrar>Cancelar</button></div>`);
  },
  desliz() { registrar(false); }, recaida() { registrar(true); },
  editar() { abrir(pFicha(true)); },
  borrar() { abrir('<h1>¿Empezar de cero?</h1><p>Se borrarán tu racha y tus datos de este móvil. No se puede deshacer.</p><div class="pila"><button data-cerrar>No, dejarlo como está</button><button class="leve" data-ac="borrarSi">Sí, borrar todo</button></div>'); },
  borrarSi() { localStorage.removeItem(CLAVE); e = null; pantalla = 'hoy'; saltar = true; dialogo.close(); pintar(); },
};
function registrar(recaida) {
  const f = $('#ultimo').value;
  if (!f || f < e.rachaDesde || f > hoy()) return error(dialogo, 'Elige un día entre el inicio de tu racha y hoy.');
  if (recaida) e = { ...e, edad: Math.floor(perfil().edad), fichaEl: hoy() };
  dialogo.close(); guardar(C.fumar(e, f, hoy(), recaida));
}
function error(donde, t) { const p = donde.querySelector('.error'); p.textContent = t; p.hidden = false; }

document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if ('cerrar' in b.dataset) dialogo.close();
  else if (b.dataset.ir) { pantalla = b.dataset.ir; vista = null; pintar(); scrollTo(0, 0); }
  else if ('vista' in b.dataset) { vista = Number(b.dataset.vista) || null; pintar(); }
  else if (b.dataset.ac) acciones[b.dataset.ac]();
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'cuando') $('#desdeCaja').hidden = ev.target.value !== 'ya';
  if (ev.target.id === 'hora') guardar({ ...e, hora: Number(ev.target.value) });
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target, v = id => Number(f.querySelector('#' + id).value);
  const edad = v('edad'), anios = v('anios'), cigs = v('cigs');
  if (!(edad >= 12 && edad <= 110)) return error(f, 'Revisa tu edad.');
  if (!(anios > 0 && anios <= edad - 5)) return error(f, 'Revisa los años que has fumado: tienen que ser menos que tu edad.');
  if (!(cigs >= 1 && cigs <= 100)) return error(f, 'Pon cuántos cigarros al día, de 1 a 100.');
  const datos = { edad, anios, cigs, fichaEl: hoy() };
  if (e) { dialogo.close(); return guardar({ ...e, ...datos }); }
  const cuando = f.querySelector('#cuando').value, desde = f.querySelector('#desde').value;
  if (cuando === 'ya' && (!desde || desde > hoy() || desde < C.suma(hoy(), -Math.round((edad - 5) * 365)))) return error(f, 'Elige tu primer día sin fumar.');
  const ini = cuando === 'hoy' || desde === hoy();
  pantalla = 'pulmon';
  navigator.storage?.persist?.().catch(() => {});
  guardar({ hora: 21, mejor: 0, totalPrevio: 0, ...datos, ...(cuando === 'no' ? { rachaDesde: null, marcadoHasta: null, pulmonTs: null }
    : ini ? { rachaDesde: hoy(), marcadoHasta: null, pulmonTs: Date.now() }
    : { rachaDesde: desde, marcadoHasta: C.suma(hoy(), -1), pulmonTs: C.aDate(desde).getTime() }) });
  scrollTo(0, 0);
});
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); instalador = ev; if (!e && !saltar) pintar(); });
addEventListener('appinstalled', () => { instalador = null; });
// Al volver a la app otro día, se actualiza sola.
document.addEventListener('visibilitychange', () => { if (!document.hidden && e && !dialogo.open && ultimoDia !== hoy()) { ultimoDia = hoy(); pintar(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
pintar();
