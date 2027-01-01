const C = Calculo, CLAVE = 'sin-humo', $ = s => document.querySelector(s);
const app = $('#app'), menu = $('#menu'), rueda = $('#rueda'), dialogo = $('#dialogo');
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const android = /Android/.test(navigator.userAgent);
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const n = x => Math.round(x).toLocaleString('es-ES', { useGrouping: 'always' });
const dias = x => `${n(x)} ${x === 1 ? 'día' : 'días'}`;
const hoy = () => C.fecha(new Date());

let e = null, pantalla = 'hoy', vista = null, instalador = null, saltar = false, ultimoDia = hoy();
try { e = JSON.parse(localStorage.getItem(CLAVE)); } catch {}
let paso = 0, ficha = {}, reloj = 0;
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
  const suelta = !e || ['verdad', 'riesgos', 'ganas', 'ajustes', 'mejora'].includes(pantalla);
  menu.hidden = suelta; rueda.hidden = suelta;
  if (pantalla !== 'ganas') clearTimeout(reloj);
  menu.querySelectorAll('button').forEach(b => b.dataset.ir === pantalla ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  app.innerHTML = !e ? (!instalada() && !saltar && (iphone || android) ? pInstalar() : pBienvenida()) : { hoy: pHoy, pulmon: pPulmon, ajustes: pAjustes, verdad: pVerdad, riesgos: pRiesgos, rangos: pRangos, mejora: pMejora, calma: pCalma, ganas: pGanas }[pantalla]();
  if (e && pantalla === 'hoy') celebrar();
}

function pInstalar() {
  const pasos = iphone
    ? ['Abre esta página en <b>Safari</b>.', 'Pulsa el botón <b>Compartir</b> (el cuadrado con la flecha hacia arriba). Si no lo ves, pulsa antes los tres puntos <b>···</b>.', 'Baja y elige <b>Añadir a pantalla de inicio</b>.', 'Pulsa <b>Añadir</b> y abre la app desde su icono nuevo.']
    : ['Abre esta página en <b>Chrome</b>.', 'Pulsa los tres puntos de arriba a la derecha.', 'Elige <b>Añadir a pantalla de inicio</b> y luego <b>Instalar</b>.', 'Abre la app desde su icono nuevo.'];
  return `<h1>Primero, ponla en tu móvil</h1><p class="nota" style="margin-top:.5rem">Se instala desde aquí, sin tienda de aplicaciones.</p>
  <div class="panel"><ol class="pasos">${pasos.map(p => `<li>${p}</li>`).join('')}</ol></div>
  <div class="pila">${instalador ? '<button data-ac="instalar">Instalar ahora</button>' : ''}<button class="leve" data-ac="saltar">Seguir sin instalar</button></div>`;
}

/* Bienvenida: una pregunta por pantalla. */
const PASOS = [
  { id: 'nombre', q: '¿Cómo te llamas?' },
  { id: 'sexo', q: '¿Eres hombre o mujer?', nota: 'Cambia la esperanza de vida y lo que te quita cada cigarro.', op: [['h', 'Hombre'], ['m', 'Mujer']] },
  { id: 'edad', q: '¿Cuántos años tienes?' },
  { id: 'deporte', q: '¿Haces deporte?', nota: 'Cuenta caminar a buen paso varias veces por semana.', op: [['si', 'Sí'], ['no', 'No']] },
  { id: 'anios', q: '¿Cuántos años llevas fumando?', nota: 'Más o menos. Si ya lo has dejado, los que fumaste.' },
  { id: 'cigs', q: '¿Cuántos cigarros fumas al día, de media?', nota: 'Sé sincero contigo: nadie más lo va a ver.' },
  { id: 'sigue', q: '¿Sigues fumando?', op: [['si', 'Sí, sigo fumando'], ['no', 'No, ya lo he dejado']] },
  { id: 'tiempo', q: '¿Cuánto llevas sin fumar?' },
];
const limpio = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const entrada = (id, v) => id === 'nombre' ? `<input id="nombre" type="text" maxlength="30" autocomplete="given-name" value="${limpio(v ?? '')}"`
  : `<input id="${id}" type="number" inputmode="numeric" value="${v ?? ''}"`;
function revisar(id, v, d) {
  const x = Number(v);
  if (id === 'nombre' && !v.trim()) return 'Escribe tu nombre.';
  if (id === 'edad' && !(x >= 16 && x <= 110)) return 'Revisa tu edad.';
  if (id === 'anios' && !(x > 0 && x <= d.edad - 5)) return 'Revisa los años: no cuadran con tu edad.';
  if (id === 'cigs' && !(x >= 1 && x <= 100)) return 'Pon un número de 1 a 100.';
}
// Cuánto lleva sin fumar: un número y su unidad.
const campoTiempo = () => `<div class="grande dos"><input id="cuanto" type="number" inputmode="numeric" min="1" aria-label="Cantidad"><select id="unidad" aria-label="Unidad"><option value="d">días</option><option value="s">semanas</option><option value="m">meses</option><option value="a">años</option></select></div>`;
function leerTiempo(f, edad) {
  const k = Number(f.querySelector('#cuanto').value), desde = k >= 1 && k <= 40000 && Number.isInteger(k) ? C.resta(hoy(), k, f.querySelector('#unidad').value) : null;
  if (!desde || C.entre(desde, hoy()) > (edad - 5) * 365) { error(f, 'Pon un número entero que cuadre con tu edad.'); return null; }
  return desde;
}
const llevaDesde = desde => ({ rachaDesde: desde, marcadoHasta: C.suma(hoy(), -1), pulmonTs: C.aDate(desde).getTime() });
function pBienvenida() {
  const x = PASOS[paso], v = ficha[x.id];
  return `<div class="barra" style="margin:0 0 2rem"><i style="width:${(paso + 1) / PASOS.length * 100}%"></i></div>
  ${paso ? '' : '<p class="nota" style="margin-bottom:.5rem">Unas preguntas y te digo la verdad. Tus respuestas no salen de este móvil.</p>'}
  <form id="paso" novalidate><h1>${x.op || x.id === 'tiempo' ? x.q : `<label for="${x.id}" style="margin:0">${x.q}</label>`}</h1>${x.nota ? `<p class="nota" style="margin-top:.5rem">${x.nota}</p>` : ''}
  ${x.op ? '' : x.id === 'tiempo' ? campoTiempo() : `<div class="grande">${entrada(x.id, v)}></div>`}<p class="error" role="alert" hidden></p>
  <div class="pila">${x.op ? x.op.map(([k, t]) => `<button type="button" data-op="${k}">${t}</button>`).join('') : '<button>Seguir</button>'}${paso ? '<button type="button" class="leve" data-ac="atras">Atrás</button>' : ''}</div></form>`;
}
function responder(valor) {
  const x = PASOS[paso], mal = revisar(x.id, valor, ficha);
  if (mal) return error(app, mal);
  ficha[x.id] = ['edad', 'anios', 'cigs'].includes(x.id) ? Number(valor) : valor.trim();
  if (ficha.sigue === 'si' && x.id === 'sigue') return terminar();
  paso++; pintar(); app.querySelector('input')?.focus();
}
function terminar(desde) {
  const { nombre, sexo, edad, deporte, anios, cigs } = ficha;
  navigator.storage?.persist?.().catch(() => {});
  pantalla = 'verdad';
  guardar({ hora: 21, mejor: 0, totalPrevio: 0, nombre, sexo, edad, deporte: deporte === 'si', anios, cigs, fichaEl: hoy(), ...(desde ? llevaDesde(desde) : { rachaDesde: null, marcadoHasta: null, pulmonTs: null }) });
  scrollTo(0, 0);
}
const pEditar = () => `<h1>Tus datos</h1><form id="editar" novalidate>
  ${[['nombre', 'Nombre'], ['edad', 'Edad'], ['anios', 'Años fumando'], ['cigs', 'Cigarros al día, de media']].map(([id, t]) => `<label for="${id}">${t}</label>${entrada(id, id === 'edad' ? Math.floor(perfil().edad) : id === 'anios' ? Math.round(perfil().anios) : e[id])}>`).join('')}
  <label for="sexo">Sexo</label><select id="sexo"><option value="h">Hombre</option><option value="m"${e.sexo === 'm' ? ' selected' : ''}>Mujer</option></select>
  <label for="deporte">¿Haces deporte?</label><select id="deporte"><option value="si">Sí</option><option value="no"${e.deporte ? '' : ' selected'}>No</option></select>
  <p class="error" role="alert" hidden></p><div class="pila"><button>Guardar</button><button type="button" class="leve" data-cerrar>Cancelar</button></div></form>`;

/* ---------- La verdad ---------- */
const miVida = () => {
  // Para quien ya lo dejó cuenta la edad que tenía ese día.
  const p = perfil(); return C.vida(p.edad - C.diasPulmon(e, Date.now()) / 365.25, e.sexo, e.cigs);
};
const rato = m => { const h = Math.floor(m / 60), r = Math.round(m % 60); return m >= 2880 ? dias(m / 1440) : h ? `${h} h${r && h < 24 ? ` ${r} min` : ''}` : `${r} min`; };
const tiempo = a => a >= 1.5 ? `${a.toLocaleString('es-ES', { maximumFractionDigits: 1 })} años` : `${Math.max(1, Math.round(a * 12))} meses`;
const veces = x => x === 1 ? '1 cigarro' : `${n(x)} cigarros`;

// Barras con el mismo cero y su valor escrito al lado: [nombre, valor, clase, detalle].
const barras = (filas, tope, txt) => `<dl class="barras">${filas.map(([t, x, c, d]) => `<div class="${c}"><dt>${t}</dt><dd><b>${txt(x)}</b>${d ? ` ${d}` : ''}</dd><i style="width:${Math.max(1, x / tope * 100)}%"></i></div>`).join('')}</dl>`;

function pVerdad() {
  const v = miVida(), p = C.pulmon(perfil(), 0), fuma = !e.pulmonTs, cada = `${v.porCigarro} minutos${e.cigs > 1 ? ' cada uno' : ''}`;
  return `<h1>${limpio(e.nombre)}, ${fuma ? 'te estás matando' : 'te estabas matando'}</h1>
  <p class="lead">${fuma ? 'Si sigues fumando a este ritmo, tu esperanza de vida es de unos' : 'Si hubieras seguido fumando a ese ritmo, tu esperanza de vida sería de unos'}</p>
  <div class="condena"><b>${n(v.sigue)}</b><span>años</span></div>
  <div class="panel"><h2>${fuma ? 'Los años que te quedan, de media' : 'Los años que te quedaban al dejarlo, de media'}</h2>
    ${barras([['Media en España', v.media - v.edad, 'normal', `hasta los ${n(v.media)}`], [fuma ? 'Si lo dejas hoy' : 'Tú, sin fumar', v.deja - v.edad, 'deja', `hasta los ${n(v.deja)}`], [fuma ? 'Si sigues fumando' : 'Si hubieras seguido', v.sigue - v.edad, 'sigue', `hasta los ${n(v.sigue)}`]], v.media - v.edad, x => `${n(x)} años`)}
    <p>El tabaco ${fuma ? 'te quita' : 'te quitaba'} unos <b>${tiempo(v.pierde)}</b>.</p></div>
  <ul class="golpes">
    <li><b>${rato(v.minDia)}</b> de vida perdidos cada día. ${veces(e.cigs)}, ${cada}.</li>
    <li><b>${dias(v.diasAnio)}</b> de vida perdidos cada año.</li>
    <li><b>${p.edadPulmon} años</b> es la edad que podrían tener tus pulmones.</li>
  </ul>
  <div class="panel salida"><h2>Nunca es tarde</h2>
    <p>${fuma ? 'Si lo dejas hoy, recuperas' : 'Al dejarlo has recuperado'}, de media, unos <b>${tiempo(v.gana)}</b> de vida${n(v.deja) !== n(v.sigue) ? ` y tu esperanza sube a unos <b>${n(v.deja)}</b>` : ''}. ${fuma ? 'Cuanto antes, más años.' : 'No los devuelvas.'}</p>
    <p>${fuma ? 'Tu cuerpo empieza a notarlo en minutos. Los pulmones, en unas semanas.' : 'Cada día sin fumar cuenta.'}</p></div>
  <div class="pila">${pantalla === 'verdad' ? '<button data-ir="riesgos">Ver mi riesgo de enfermar</button>'
    : '<button data-ac="empezar">Lo dejo hoy</button><button class="leve" data-ir="riesgos">Mi riesgo de enfermar</button><a class="boton leve" href="tel:900100036">Pedir ayuda gratis: 900 100 036</a>'}</div>
  <p class="nota" style="margin-top:1rem">Son medias de estudios, no una predicción sobre ti.</p>`;
}

function pRiesgos() {
  const fuma = !e.pulmonTs, r = C.riesgos({ ...perfil(), sexo: e.sexo, deporte: e.deporte });
  const pc = x => x < 1 ? 'menos del 1 %' : `${n(x)} %`;
  const fila = (t, d, x, nota) => `<li><h2>${t}</h2><p class="nota">${d}</p>${barras([['Si sigues fumando', x.sigue, 'sigue'], ...(x.deja === undefined ? [] : [[fuma ? 'Si lo dejas hoy' : 'Tras dejarlo', x.deja, 'deja']]), ['Quien no ha fumado', x.nunca, 'normal']], 50, pc)}${nota ? `<p class="nota">${nota}</p>` : ''}</li>`;
  return `<h1>${fuma ? 'Lo que te espera si no paras' : 'De lo que te estás librando'}</h1>
  <p class="lead">Probabilidad de enfermar de gente con datos parecidos a los tuyos:</p>
  <ul class="golpes">
    ${fila('Cáncer de pulmón', 'Antes de los 75 años', r.cancer)}
    ${fila('EPOC', 'Ahogarte al andar o al subir escaleras. Se cuenta en 25 años.', r.epoc)}
    ${fila('Infarto, ictus o fallo del corazón', 'A lo largo de la vida', r.corazon, 'Si lo dejas, en unos 15 años tu riesgo se acerca al de quien no fuma.')}
  </ul>
  <p>Y el tabaco mata hasta a la mitad de quienes no lo dejan.</p>
  <div class="panel salida"><h2>${fuma ? 'Está en tu mano' : 'Sigue así'}</h2><p>${fuma ? 'Dejar de fumar es lo que más baja estos números, a cualquier edad.' : 'Un cigarro es el primer paso para volver a esos números.'}</p>
    <p>${e.deporte ? 'El deporte ya te ayuda, y está contado aquí. Pero no compensa fumar.' : 'Y muévete: caminar a buen paso varias veces por semana los baja aún más.'}</p></div>
  <div class="pila">${fuma ? '<button data-ac="empezar">Lo dejo hoy</button><button class="leve" data-ir="hoy">Todavía no</button>' : '<button data-ir="hoy">Ver mi racha</button>'}</div>
  <p class="nota" style="margin-top:1rem">Es un cálculo aproximado con medias de estudios, no un diagnóstico. Tu médico puede valorar tu caso.</p>`;
}

// Anillo: cuánto falta para el siguiente rango.
function anillo(r) {
  const i = C.rango(r), s = C.RANGOS[i + 1], base = i >= 0 ? C.RANGOS[i].dias : 0, x = s ? (r - base) / (s.dias - base) : 1, L = 578;
  return `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="an" x2="1" y2="1"><stop stop-color="var(--acento2)"/><stop offset=".55" stop-color="var(--acento)"/><stop offset="1" stop-color="var(--vivo)"/></linearGradient><linearGradient id="fo" x2="1" y2="1"><stop stop-color="#4b403a"/><stop offset=".55" stop-color="#211a17"/><stop offset="1" stop-color="#8a3a14"/></linearGradient></defs>
  <circle cx="100" cy="100" r="99" fill="url(#fo)" stroke="#fff"/><circle cx="100" cy="100" r="92" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="11"/>
  ${x > 0 ? `<circle cx="100" cy="100" r="92" fill="none" stroke="url(#an)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${(x * L).toFixed(1)} ${L}" transform="rotate(-90 100 100)"/>` : ''}</svg>`;
}
function pHoy() {
  if (!e.pulmonTs) return pVerdad();
  const r = C.racha(e), falta = C.pendientes(e, hoy()), manana = C.entre(hoy(), e.rachaDesde) > 0;
  const oscuro = C.pulmon(perfil(), C.diasPulmon(e, Date.now())).oscuro;
  return `<h1>Hola, ${limpio(e.nombre)}</h1>
  <div class="racha">${anillo(r)}<b${r > 999 ? ' class="largo"' : ''}>${n(r)}</b><span>${r === 1 ? 'día' : 'días'} sin fumar</span></div>
  ${falta ? `<div class="panel" style="margin-top:0"><h2>${falta === 1 ? 'Ayer no marcaste' : `Llevas ${falta} días sin marcar`}</h2><p>La verdad: ¿has fumado?</p>
    <div class="pila"><button data-ac="ponerAlDia">No, ni uno</button><button class="leve" data-ac="fume">Sí, fumé</button></div></div>`
  : manana ? '<p class="frase">Hoy has vuelto a cero. Mañana es tu día 1. Sin excusas.</p>'
  : `${C.marcado(e, hoy()) ? '<button class="hecho" disabled>Hoy ya está marcado ✓</button>' : '<button data-ac="marcar">Hoy no he fumado</button>'}<button class="texto" data-ac="fume">He fumado</button>`}
  <section class="panel negro hoy"><h2>Tus pulmones hoy</h2>${dibujo(oscuro)}
    <div class="par"><button class="leve" data-ir="mejora">Cómo vas a ir mejorando</button><button class="leve" data-ir="pulmon">Evolución de tus pulmones</button></div></section>`;
}
const faltan = (s, d) => { const x = Math.ceil(s.dias - d); return `Falta${x === 1 ? '' : 'n'} ${dias(x)}`; };

/* ---------- Rangos ---------- */
function emblema(i, cls = '') {
  const x = C.RANGOS[i], id = `r${i}${cls.replaceAll(' ', '')}`;
  // Una marca por escalón dentro de cada tramo de tres: galones, estrellas y corona.
  const k = i % 3 + 1, tramo = Math.floor(i / 3);
  const marcas = Array.from({ length: k }, (_, j) => {
    if (!tramo) return `<path d="M32 ${50 + (j - (k - 1) / 2) * 13}l18 11 18-11" fill="none" stroke-width="6"/>`;
    const cx = 50 + (j - (k - 1) / 2) * 20, R = tramo === 1 ? 10 : 9;
    return `<path stroke="none" fill="#fff" d="M${Array.from({ length: 10 }, (_, q) => { const a = Math.PI * q / 5 - Math.PI / 2, z = q % 2 ? R * .45 : R; return `${(cx + z * Math.cos(a)).toFixed(1)} ${((tramo === 1 ? 56 : 68) + z * Math.sin(a)).toFixed(1)}`; }).join('L')}Z"/>`;
  }).join('');
  const corona = tramo === 2 ? '<path stroke="none" fill="#fff" d="M30 52V30l11 9 9-14 9 14 11-9v22Z"/>' : '';
  return `<svg class="emblema ${cls}" viewBox="0 0 100 116" aria-hidden="true"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${x.color[0]}"/><stop offset="1" stop-color="${x.color[1]}"/></linearGradient></defs>
  <path d="M50 3L94 18V62C94 88 74 104 50 113C26 104 6 88 6 62V18Z" fill="url(#${id})"/><path d="M50 12L86 24V62C86 83 70 96 50 104C30 96 14 83 14 62V24Z" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2.5"/>
  <g stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${marcas}${corona}</g></svg>`;
}
const paraSubir = r => { const s = C.RANGOS[C.rango(r) + 1]; return s ? `${dias(s.dias - r)} para ${s.nombre}` : 'Has llegado a lo más alto'; };
function pRangos() {
  const r = C.racha(e), i = C.rango(r), s = C.RANGOS[i + 1], base = i >= 0 ? C.RANGOS[i].dias : 0;
  return `<h1>Tu rango</h1>
  <div class="podio">${i >= 0 ? emblema(i, 'gran') : emblema(0, 'gran apagado')}<h2>${i >= 0 ? C.RANGOS[i].nombre : 'Sin rango'}</h2>
    ${s ? `<div class="barra"><i style="width:${Math.max(3, (r - base) / (s.dias - base) * 100)}%"></i></div>` : ''}<p>${paraSubir(r)}</p></div>
  ${C.total(e) ? `<div class="cifras"><div><b>${n(C.mejor(e))}</b>mejor racha</div><div><b>${rato(C.total(e) * miVida().minDia)}</b>de vida salvados</div></div>` : ''}
  <p class="aviso">Fuma un solo día y lo pierdes todo: racha, rango y logros.</p>
  <ol class="rangos">${C.RANGOS.map((x, j) => `<li class="${j <= i ? 'ganado' : ''}"${j === i ? ' aria-current="true"' : ''}>${emblema(j, 'lista' + (j <= i ? '' : ' apagado'))}<div><b>${x.nombre}</b><small>${x.dias < 365 ? dias(x.dias) : x.dias === 365 ? '1 año' : `${x.dias / 365} años`} sin fumar</small></div>${j <= i ? '<strong role="img" aria-label="Logrado">✓</strong>' : ''}</li>`).join('')}</ol>`;
}
function celebrar() {
  const i = C.rango(C.racha(e));
  // Si los rangos se endurecen, el ya celebrado no puede quedar por encima del actual.
  if ((e.rangoVisto ?? -1) > i) e.rangoVisto = i;
  if (i <= (e.rangoVisto ?? -1) || dialogo.open || entrando) return;
  e = { ...e, rangoVisto: i };
  try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch {}
  const x = C.RANGOS[i], papel = Array.from({ length: 36 }, (_, j) => `<i style="left:${(j * 37) % 100}%;background:${['var(--acento2)', 'var(--dulce)', 'var(--vivo)', '#1d1613'][j % 4]};animation-delay:${(j * 7 % 12) / 10}s"></i>`).join('');
  abrir(`<div class="fiesta"><div class="confeti" aria-hidden="true">${papel}</div>${emblema(i, 'gran sube')}<p>Subes de rango</p><h1>${x.nombre}</h1>
    <p>Enhorabuena, ${limpio(e.nombre)}. ${x.frase}</p></div><div class="pila"><button data-cerrar>A por el siguiente</button></div>`);
  navigator.vibrate?.([80, 60, 160]);
}

const TIEMPOS = [['Hoy', null], ['14 días', 14], ['90 días', 90], ['1 año', 365], ['10 años', 3650]];
function pPulmon() {
  const p0 = perfil(), d = C.diasPulmon(e, Date.now()), p = C.pulmon(p0, d);
  const ver = C.pulmon(p0, Math.max(d, vista || 0));
  return `<h1>Tus pulmones</h1><section class="panel negro">${dibujo(ver.oscuro)}
  <div class="tiempos" role="group" aria-label="Ver los pulmones con el tiempo">${TIEMPOS.map(([t, v]) => `<button data-vista="${v || ''}" aria-pressed="${v === vista}">${t}</button>`).join('')}</div>
  <p class="nota" style="margin-top:.6rem;text-align:center">${vista ? (d >= vista ? 'Esto ya lo has superado.' : `Así irían tras ${vista === 3650 ? '10 años' : vista === 365 ? '1 año' : dias(vista)} sin fumar.`) : 'Dibujo orientativo, no es una radiografía.'}</p></section>
  <div class="panel"><h2>${p.estado}</h2>
    <p>Han tragado el humo de unos ${n(p.cigarros)} cigarros. Por término medio, eso los deja como los de alguien de unos <b>${p.edadPulmon} años</b>${p.edadExtra ? `, ${p.edadExtra} más de los que tienes` : ''}.</p>
    <p class="nota">Es una estimación. Solo una espirometría, que se pide en el centro de salud, dice cómo están de verdad.</p></div>
  <div class="panel"><h2>Dentro de 10 años</h2><p>Años de más que tendrían tus pulmones:</p>
    ${barras([['Sin fumar', p.en10.deja, 'deja'], ['Fumando', p.en10.sigue, 'sigue']], p.en10.sigue, x => `unos ${x}`)}
    <p class="nota">Parte de lo perdido no vuelve nunca. Pero si lo dejas, el desgaste se frena casi al ritmo normal de la edad.</p></div>
  <div class="pila"><button class="leve" data-ir="mejora">Cómo vas a ir mejorando</button></div>`;
}
const volver = '<button class="volver" data-ir="hoy">Volver</button>';
function pMejora() {
  const d = C.diasPulmon(e, Date.now()), act = C.siguiente(d);
  return `${volver}<h1>Cómo vas a ir mejorando</h1>
  <ol class="etapas">${C.ETAPAS.map(x => { const si = d >= x.dias, ah = e.pulmonTs && x === act; return `<li class="${si ? 'si' : ah ? 'ahora' : ''}"><i>${si ? '✓' : ''}</i><div><small class="plazo">${plazo(x.dias)}${si ? ', conseguido' : e.pulmonTs ? `. ${faltan(x, d)}` : ''}</small><b>${x.titulo}</b><small>${x.texto}</small></div></li>`; }).join('')}</ol>`;
}
const plazo = d => d < 365 ? (d === 1 ? 'Día 1' : `Día ${d}`) : `Día ${n(d)} (${d / 365} años)`;

function pAjustes() {
  return `${volver}<h1>Ajustes</h1>
  <div class="panel"><h2>Aviso diario</h2><p>Tu calendario te recordará cada día que marques.</p>
    <label for="hora">Hora</label><select id="hora">${Array.from({ length: 16 }, (_, i) => i + 8).map(h => `<option value="${h}"${h === (e.hora || 21) ? ' selected' : ''}>${h}:00</option>`).join('')}</select>
    <div class="pila">${avisos()}</div>
    <p class="nota" style="margin-top:.8rem">${iphone ? 'Se abrirá el calendario: pulsa Añadir.' : 'Se abrirá Google Calendar: elige la notificación a la hora del evento y pulsa Guardar.'} Si cambias la hora, borra antes el aviso anterior.</p></div>
  <div class="pila"><button class="leve" data-ac="editar">Cambiar mis datos</button><button class="leve" data-ac="borrar">Empezar de cero</button></div>
  <details><summary>De dónde salen los datos</summary>
    <p>Los plazos son de la <a href="https://www.who.int/news-room/q-a-detail/health-benefits-of-smoking-cessation" target="_blank" rel="noopener">OMS</a>, los <a href="https://www.cdc.gov/tobacco/about/benefits-of-quitting.html" target="_blank" rel="noopener">CDC</a> y la <a href="https://www.cancer.org/healthy/stay-away-from-tobacco/benefits-of-quitting-smoking-over-time.html" target="_blank" rel="noopener">American Cancer Society</a>. Cada persona lleva su ritmo.</p>
    <p>La edad de los pulmones usa la pérdida media de capacidad por año de <a href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3017006/" target="_blank" rel="noopener">una revisión de estudios</a>. Dos personas que han fumado lo mismo pueden estar muy distintas.</p>
    <p>La esperanza de vida es la de España por edad y sexo (INE, 2024). Lo que quita el tabaco y lo que se recupera al dejarlo viene de <a href="https://www.elsevier.com/about/press-releases/attention-seniors-its-never-too-late-to-stop-smoking" target="_blank" rel="noopener">un estudio de Estados Unidos</a>, y los minutos por cigarro, de <a href="https://pubmed.ncbi.nlm.nih.gov/39734064/" target="_blank" rel="noopener">otro británico</a>. Son medias, no el destino de nadie.</p>
    <p>Los riesgos de enfermar combinan estudios sobre <a href="https://pubmed.ncbi.nlm.nih.gov/10926586/" target="_blank" rel="noopener">cáncer de pulmón</a>, <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC2409903" target="_blank" rel="noopener">cigarros al día</a>, <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC2121175" target="_blank" rel="noopener">EPOC</a>, <a href="https://www.eurekalert.org/news-releases/934948" target="_blank" rel="noopener">corazón</a> y ejercicio (<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6349707/" target="_blank" rel="noopener">pulmón</a>, <a href="https://www.eurekalert.org/news-releases/709936" target="_blank" rel="noopener">EPOC</a> y <a href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3315253/" target="_blank" rel="noopener">corazón</a>). Ajustarlos a tus años, tus cigarros y tu deporte es una aproximación de esta app.</p>
    <p>Los consejos contra la ansiedad salen del <a href="https://www.cancer.gov/about-cancer/causes-prevention/risk/tobacco/withdrawal-fact-sheet" target="_blank" rel="noopener">Instituto Nacional del Cáncer de Estados Unidos</a>, de <a href="https://smokefree.gov/challenges-when-quitting/cravings-triggers/how-manage-cravings" target="_blank" rel="noopener">Smokefree</a>, de <a href="https://pubmed.ncbi.nlm.nih.gov/22861822/" target="_blank" rel="noopener">un análisis de 17 estudios sobre ejercicio</a> y de las revisiones Cochrane sobre <a href="https://www.cochrane.org/evidence/CD013522_does-stopping-smoking-improve-mental-health" target="_blank" rel="noopener">salud mental</a> y <a href="https://www.cochrane.org/evidence/CD015226_how-effective-are-medications-and-e-cigarettes-quitting-smoking-and-what-works-best" target="_blank" rel="noopener">tratamientos</a>.</p>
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

/* ---------- Ansiedad ---------- */
const TRUCOS = [
  ['Muévete', 'Camina a buen paso o sube escaleras. Es de lo que más pruebas tiene: quita ganas en el momento.'],
  ['Ocupa la boca', 'Bebe agua, mastica chicle o toma un caramelo sin azúcar.'],
  ['Cambia de sitio', 'Sal de donde estás y ponte con otra cosa, mejor donde no se pueda fumar.'],
  ['Habla con alguien', 'Llama o escribe a una persona de confianza y dile que tienes ganas.'],
  ['Respira despacio', 'Coge aire por la nariz y suéltalo por la boca, unas 10 veces.'],
];
const MOMENTOS = [
  ['El café', 'No hace falta dejarlo, pero tómalo en otro sitio o en otra taza y ten las manos ocupadas. Si estás de los nervios, baja la cafeína.'],
  ['Después de comer', 'Levántate enseguida: lávate los dientes, friega los platos a mano o sal a andar.'],
  ['El alcohol', 'Da ganas de fumar y baja la guardia. Las primeras semanas, mejor poco o nada.'],
  ['Los nervios', 'Resérvate un rato tranquilo por la mañana y otro por la noche. Un paseo, un baño caliente o respirar hondo ayudan.'],
];
const FASES = [[1, 'Primer día', 'Empiezan las ganas y los nervios.'], [3, 'Hasta el día 3', 'La ansiedad suele ir a más.'], [7, 'Primera semana', 'El mal humor llega a lo más alto.'], [28, 'De 2 a 4 semanas', 'Va aflojando. La ansiedad puede durar algo más.'], [1e9, 'Después', 'Ganas sueltas, cada vez menos.']];
const plegable = ([t, x]) => `<details class="panel"><summary>${t}</summary><p>${x}</p></details>`;
function pCalma() {
  const d = C.diasPulmon(e, Date.now()), ahora = e.pulmonTs ? FASES.findIndex(f => d < f[0]) : -1, k = e.vencidas || 0;
  return `<h1>Que no te gane la ansiedad</h1>
  <div class="panel salida"><h2>¿Tienes ganas ahora?</h2><p>Se pasan en unos minutos, fumes o no. Aguántalas conmigo.</p>
    <div class="pila"><button data-ir="ganas">Ayúdame a aguantar</button></div>${k ? `<p style="margin-top:.9rem"><b>${k === 1 ? '1 vez' : `${n(k)} veces`}</b> les has ganado ya.</p>` : ''}</div>
  <h2>Trucos que funcionan</h2><div class="lista">${TRUCOS.map(plegable).join('')}</div>
  <h2>Los momentos más difíciles</h2><div class="lista">${MOMENTOS.map(plegable).join('')}</div>
  <h2>Cuánto dura</h2>
  <ol class="etapas">${FASES.map(([, t, x], i) => `<li class="${i < ahora ? 'si' : i === ahora ? 'ahora' : ''}"><i>${i < ahora ? '✓' : ''}</i><div><b>${t}${i === ahora ? '. Estás aquí' : ''}</b><small>${x}</small></div></li>`).join('')}</ol>
  <div class="panel" style="margin-top:0"><h2>Fumar no te calma</h2><p>Calma las ganas que da el propio tabaco. En los estudios, quienes lo dejan acaban con menos ansiedad y menos estrés que quienes siguen.</p>
    <div class="pila"><button class="leve" data-ir="verdad">Qué pasa si vuelvo a fumar</button></div></div>
  <div class="panel"><h2>No lo hagas a pelo</h2><p>De cada 100 personas que intentan dejarlo, lo consiguen:</p>
    ${barras([['Sin tratamiento', 6, 'normal'], ['Solo con parches', 8, 'deja'], ['Con vareniclina', 14, 'deja', '(de 12 a 16)'], ['Con citisina', 14, 'deja', '(de 10 a 18)']], 20, n)}
    <p>Parches y chicles a la vez van parecido a las pastillas. Pregunta a tu médico o en la farmacia: las pastillas necesitan receta.</p>
    <div class="pila"><a class="boton leve" href="tel:900100036">Ayuda gratis: 900 100 036</a></div>
    <p class="nota" style="margin-top:.8rem">Es el teléfono de la Asociación Española Contra el Cáncer.</p></div>
  <p class="nota" style="margin-top:1.25rem">Si la ansiedad te supera, habla con tu médico. Si piensas en hacerte daño, llama al 024, gratis y a cualquier hora, o al 112.</p>`;
}
// Diez respiraciones guiadas. Cada una: 4 segundos dentro y 6 fuera.
function pGanas() {
  return `<button class="volver" data-ir="calma">Volver</button><h1>Aguanta. Esto se pasa.</h1>
  <p class="lead">Un cigarro te quita ${miVida().porCigarro} minutos de vida. Las ganas duran menos.</p>
  <div class="aire" id="aire"><span><b id="orden">10 veces</b><small id="cuenta">Nariz dentro, boca fuera</small></span></div>
  <div class="pila" id="tras"><button data-ac="respirar">Empezar a respirar</button></div>
  <p class="frase">${TRUCOS[new Date().getMinutes() % 4][1]}</p>`;
}
function respirar(i) {
  const o = $('#orden'); if (!o) return;
  $('#tras').innerHTML = `<button data-ac="vencida">Ya se me ha pasado</button>${i < 10 ? '' : '<button class="leve" data-ac="respirar">Otras 10 veces</button>'}`;
  const a = $('#aire'); a.className = 'aire';
  if (i >= 10) { o.textContent = '¿Mejor?'; $('#cuenta').textContent = 'Si siguen las ganas, muévete y repite'; return; }
  $('#cuenta').textContent = `${i + 1} de 10`; o.textContent = 'Coge aire'; a.classList.add('dentro');
  clearTimeout(reloj);
  reloj = setTimeout(() => { if (!$('#orden')) return; o.textContent = 'Suéltalo'; a.className = 'aire'; reloj = setTimeout(() => respirar(i + 1), 6000); }, 4000);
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
function abrir(html) { dialogo.innerHTML = html; if (!dialogo.open) dialogo.showModal(); dialogo.scrollTop = 0; }
const acciones = {
  saltar() { saltar = true; pintar(); },
  async instalar() { const i = instalador; instalador = null; await i.prompt(); pintar(); },
  atras() { paso--; pintar(); },
  empezar() { abrir('<h1>¿Empiezas hoy o ya llevas tiempo?</h1><div class="pila"><button data-ac="empezarHoy">Empiezo hoy</button><button class="leve" data-ac="llevoTiempo">Ya llevo tiempo sin fumar</button><button class="leve" data-cerrar>Cancelar</button></div>'); },
  empezarHoy() { dialogo.close(); arrancar({ rachaDesde: hoy(), marcadoHasta: null, pulmonTs: Date.now() }); },
  llevoTiempo() { abrir(`<h1>¿Cuánto llevas sin fumar?</h1><form id="llevo" novalidate>${campoTiempo()}<p class="error" role="alert" hidden></p><div class="pila"><button>Guardar</button><button type="button" class="leve" data-ac="empezar">Atrás</button></div></form>`); dialogo.querySelector('input').focus(); },
  respirar() { respirar(0); },
  vencida() { pantalla = 'calma'; scrollTo(0, 0); guardar({ ...e, vencidas: (e.vencidas || 0) + 1 }); },
  marcar() { guardar({ ...e, marcadoHasta: hoy() }); },
  ponerAlDia() { guardar({ ...e, marcadoHasta: C.suma(hoy(), -1) }); },
  fume() {
    const m = miVida().porCigarro;
    const i = C.rango(C.racha(e));
    abrir(`<h1>Cada cigarro te cuesta ${m} minutos de vida</h1><p style="margin-top:.5rem">${i >= 0 ? `Pierdes tu racha, el rango ${C.RANGOS[i].nombre} y todos tus logros.` : 'Tu racha vuelve a cero.'} Tus pulmones no empiezan de cero: aún estás a tiempo si no hay otro.</p>
    <label for="ultimo">¿Qué día fumaste por última vez?</label><input id="ultimo" type="date" value="${C.pendientes(e, hoy()) ? C.suma(hoy(), -1) : hoy()}" min="${e.rachaDesde}" max="${hoy()}">
    <p class="error" role="alert" hidden></p>
    <div class="pila"><button data-ac="desliz">Fue un desliz, sigo sin fumar</button><button class="leve" data-ac="recaida">He vuelto a fumar</button><button class="leve" data-cerrar>Cancelar</button></div>`);
  },
  desliz() { registrar(false); }, recaida() { registrar(true); },
  editar() { abrir(pEditar()); },
  borrar() { abrir('<h1>¿Empezar de cero?</h1><p>Se borrarán tu racha y tus datos de este móvil. No se puede deshacer.</p><div class="pila"><button data-cerrar>No, dejarlo como está</button><button class="leve" data-ac="borrarSi">Sí, borrar todo</button></div>'); },
  borrarSi() { localStorage.removeItem(CLAVE); e = null; pantalla = 'hoy'; saltar = true; paso = 0; ficha = {}; dialogo.close(); pintar(); },
};
function arrancar(cuando) {
  const p = perfil(); pantalla = 'hoy'; scrollTo(0, 0);
  guardar({ ...e, anios: Math.round(p.anios * 10) / 10, edad: Math.floor(p.edad), fichaEl: hoy(), ...cuando });
}
function registrar(recaida) {
  const f = $('#ultimo').value;
  if (!f || f < e.rachaDesde || f > hoy()) return error(dialogo, 'Elige un día entre el inicio de tu racha y hoy.');
  if (recaida) e = { ...e, edad: Math.floor(perfil().edad), fichaEl: hoy() };
  dialogo.close(); guardar(C.fumar(e, f, hoy(), recaida));
}
function error(donde, t) { const p = donde.querySelector('.error'); p.textContent = t; p.hidden = false; }

document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.op) responder(b.dataset.op);
  else if ('cerrar' in b.dataset) dialogo.close();
  else if (b.dataset.ir) { pantalla = b.dataset.ir; vista = null; pintar(); scrollTo(0, 0); }
  else if ('vista' in b.dataset) { vista = Number(b.dataset.vista) || null; pintar(); }
  else if (b.dataset.ac) acciones[b.dataset.ac]();
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'hora') guardar({ ...e, hora: Number(ev.target.value) });
});
document.addEventListener('submit', ev => {
  ev.preventDefault();
  const f = ev.target, v = id => f.querySelector('#' + id).value;
  if (f.id === 'paso') { if (PASOS[paso].id === 'tiempo') { const t = leerTiempo(f, ficha.edad); if (t) terminar(t); return; } const i = f.querySelector('input'); if (i) responder(i.value); return; }
  if (f.id === 'llevo') { const t = leerTiempo(f, perfil().edad); if (t) { dialogo.close(); arrancar(llevaDesde(t)); } return; }
  const d = { nombre: v('nombre').trim(), edad: Number(v('edad')), anios: Number(v('anios')), cigs: Number(v('cigs')), sexo: v('sexo'), deporte: v('deporte') === 'si', fichaEl: hoy() };
  const mal = ['nombre', 'edad', 'anios', 'cigs'].map(id => revisar(id, v(id), d)).find(Boolean);
  if (mal) return error(f, mal);
  dialogo.close(); guardar({ ...e, ...d });
});
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); instalador = ev; if (!e && !saltar) pintar(); });
// La felicitación espera a que acabe la entrada.
addEventListener('entrada-lista', () => { if (e && pantalla === 'hoy' && !dialogo.open) celebrar(); });
addEventListener('appinstalled', () => { instalador = null; });
// Al volver a la app otro día, se actualiza sola.
document.addEventListener('visibilitychange', () => { if (!document.hidden && e && !dialogo.open && ultimoDia !== hoy()) { ultimoDia = hoy(); pintar(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
pintar();
