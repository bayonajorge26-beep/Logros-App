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
let paso = 0, ficha = {};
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
  menu.hidden = !e || ['verdad', 'riesgos'].includes(pantalla);
  menu.querySelectorAll('button').forEach(b => b.dataset.ir === pantalla ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  app.innerHTML = !e ? (!instalada() && !saltar && (iphone || android) ? pInstalar() : pBienvenida()) : { hoy: pHoy, pulmon: pPulmon, ajustes: pAjustes, verdad: pVerdad, riesgos: pRiesgos, rangos: pRangos }[pantalla]();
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
  { id: 'desde', q: '¿Cuál fue tu primer día sin fumar?' },
];
const limpio = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const entrada = (id, v) => id === 'nombre' ? `<input id="nombre" type="text" maxlength="30" autocomplete="given-name" value="${limpio(v ?? '')}"`
  : id === 'desde' ? `<input id="desde" type="date" max="${hoy()}" value="${v ?? ''}"`
  : `<input id="${id}" type="number" inputmode="numeric" value="${v ?? ''}"`;
function revisar(id, v, d) {
  const x = Number(v);
  if (id === 'nombre' && !v.trim()) return 'Escribe tu nombre.';
  if (id === 'edad' && !(x >= 16 && x <= 110)) return 'Revisa tu edad.';
  if (id === 'anios' && !(x > 0 && x <= d.edad - 5)) return 'Revisa los años: no cuadran con tu edad.';
  if (id === 'cigs' && !(x >= 1 && x <= 100)) return 'Pon un número de 1 a 100.';
  if (id === 'desde' && (!v || v > hoy() || v < C.suma(hoy(), -Math.round((d.edad - 5) * 365)))) return 'Elige un día que no sea futuro.';
}
function pBienvenida() {
  const x = PASOS[paso], v = ficha[x.id];
  return `<div class="barra" style="margin:0 0 2rem"><i style="width:${(paso + 1) / PASOS.length * 100}%"></i></div>
  ${paso ? '' : '<p class="nota" style="margin-bottom:.5rem">Unas preguntas y te digo la verdad. Tus respuestas no salen de este móvil.</p>'}
  <form id="paso" novalidate><h1>${x.op ? x.q : `<label for="${x.id}" style="margin:0">${x.q}</label>`}</h1>${x.nota ? `<p class="nota" style="margin-top:.5rem">${x.nota}</p>` : ''}
  ${x.op ? '' : `<div class="grande">${entrada(x.id, v)}></div>`}<p class="error" role="alert" hidden></p>
  <div class="pila">${x.op ? x.op.map(([k, t]) => `<button type="button" data-op="${k}">${t}</button>`).join('') : '<button>Seguir</button>'}${paso ? '<button type="button" class="leve" data-ac="atras">Atrás</button>' : ''}</div></form>`;
}
function responder(valor) {
  const x = PASOS[paso], mal = revisar(x.id, valor, ficha);
  if (mal) return error(app, mal);
  ficha[x.id] = ['edad', 'anios', 'cigs'].includes(x.id) ? Number(valor) : valor.trim();
  if (x.id === 'desde' || ficha.sigue === 'si' && x.id === 'sigue') return terminar();
  paso++; pintar(); app.querySelector('input')?.focus();
}
function terminar() {
  const { nombre, sexo, edad, deporte, anios, cigs, sigue, desde } = ficha;
  navigator.storage?.persist?.().catch(() => {});
  pantalla = 'verdad';
  guardar({ hora: 21, mejor: 0, totalPrevio: 0, nombre, sexo, edad, deporte: deporte === 'si', anios, cigs, fichaEl: hoy(), ...(sigue === 'si' ? { rachaDesde: null, marcadoHasta: null, pulmonTs: null }
    : desde === hoy() ? { rachaDesde: desde, marcadoHasta: null, pulmonTs: Date.now() }
    : { rachaDesde: desde, marcadoHasta: C.suma(hoy(), -1), pulmonTs: C.aDate(desde).getTime() }) });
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

function pVerdad() {
  const v = miVida(), p = C.pulmon(perfil(), 0), fuma = !e.pulmonTs, cada = `${v.porCigarro} minutos${e.cigs > 1 ? ' cada uno' : ''}`;
  return `<h1>${limpio(e.nombre)}, ${fuma ? 'te estás matando' : 'te estabas matando'}</h1>
  <p class="lead">${fuma ? 'Si sigues fumando a este ritmo, tu esperanza de vida es de unos' : 'Si hubieras seguido fumando a ese ritmo, tu esperanza de vida sería de unos'}</p>
  <div class="condena"><b>${n(v.sigue)}</b><span>años</span></div>
  <p>En España, a tu edad, la media es llegar a los ${n(v.media)}. El tabaco ${fuma ? 'te quita' : 'te quitaba'} unos <b>${tiempo(v.pierde)}</b>.</p>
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
  const fila = (t, d, x, mejor) => `<li><b class="pc">${pc(x.sigue)}</b><strong>${t}</strong><span>${d}</span>
    <div class="barra"><i style="width:${x.sigue}%"></i></div>${n(x.deja) !== n(x.sigue) ? `<em>${mejor}: ${pc(x.deja)}</em>` : ''}</li>`;
  const ya = fuma ? 'Si lo dejas hoy' : 'Tras dejarlo';
  return `<h1>${fuma ? 'Lo que te espera si no paras' : 'De lo que te estás librando'}</h1>
  <p class="lead">Probabilidad de enfermar de quienes ${fuma ? 'siguen fumando' : 'no lo dejaron'}, con datos parecidos a los tuyos:</p>
  <ul class="golpes riesgos">
    ${fila('Cáncer de pulmón', 'antes de los 75 años', r.cancer, ya)}
    ${fila('EPOC', 'Ahogarte al andar o al subir escaleras. Se cuenta en 25 años.', r.epoc, ya)}
    ${fila('Infarto, ictus o fallo del corazón', 'a lo largo de la vida', r.corazon, 'Quien no fuma')}
  </ul>
  <p>Y el tabaco mata hasta a la mitad de quienes no lo dejan.</p>
  <div class="panel salida"><h2>${fuma ? 'Está en tu mano' : 'Sigue así'}</h2><p>${fuma ? 'Dejar de fumar es lo que más baja estos números, a cualquier edad.' : 'Un cigarro es el primer paso para volver a esos números.'}</p>
    <p>${e.deporte ? 'El deporte ya te ayuda, y está contado aquí. Pero no compensa fumar.' : 'Y muévete: caminar a buen paso varias veces por semana los baja aún más.'}</p></div>
  <div class="pila">${fuma ? '<button data-ac="empezar">Lo dejo hoy</button><button class="leve" data-ir="hoy">Todavía no</button>' : '<button data-ir="hoy">Ver mi racha</button>'}</div>
  <p class="nota" style="margin-top:1rem">Es un cálculo aproximado con medias de estudios, no un diagnóstico. Tu médico puede valorar tu caso.</p>`;
}

const FRASES = v => [
  `Un cigarro son ${v.porCigarro} minutos menos de vida. Hoy no se los regales.`,
  'El tabaco mata hasta a la mitad de quienes no lo dejan. No vuelvas a ese grupo.',
  '«Solo uno» es como empezó todo.',
  `Fumando perdías ${dias(v.diasAnio)} de vida al año. Este año son tuyos.`,
  'Las ganas se pasan en unos minutos. El daño, no.',
  'Tu familia te quiere aquí, no en un hospital.',
];
// Anillo: cuánto falta para el siguiente rango.
function anillo(r) {
  const i = C.rango(r), s = C.RANGOS[i + 1], base = i >= 0 ? C.RANGOS[i].dias : 0, x = s ? (r - base) / (s.dias - base) : 1, L = 578;
  return `<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="an" x2="1" y2="1"><stop stop-color="#8a6bff"/><stop offset=".55" stop-color="#5f42e6"/><stop offset="1" stop-color="#3fd9cd"/></linearGradient><linearGradient id="fo" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#c9f2f0" stop-opacity=".45"/></linearGradient></defs>
  <circle cx="100" cy="100" r="99" fill="url(#fo)" stroke="#fff"/><circle cx="100" cy="100" r="92" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="11"/>
  ${x > 0 ? `<circle cx="100" cy="100" r="92" fill="none" stroke="url(#an)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${(x * L).toFixed(1)} ${L}" transform="rotate(-90 100 100)"/>` : ''}</svg>`;
}
function pHoy() {
  if (!e.pulmonTs) return pVerdad();
  const r = C.racha(e), falta = C.pendientes(e, hoy()), v = miVida();
  const d = C.diasPulmon(e, Date.now()), s = C.siguiente(d), hecho = C.marcado(e, hoy()), manana = C.entre(hoy(), e.rachaDesde) > 0;
  const frases = FRASES(v), frase = frases[Math.abs(C.entre('2026-01-01', hoy())) % frases.length];
  return `<div class="racha">${anillo(r)}<b${r > 999 ? ' class="largo"' : ''}>${n(r)}</b><span>${r === 1 ? 'día' : 'días'} sin fumar</span></div>
  ${chapa(r)}
  ${falta ? `<div class="panel" style="margin-top:0"><h2>${falta === 1 ? 'Ayer no marcaste' : `Llevas ${falta} días sin marcar`}</h2><p>${limpio(e.nombre)}, la verdad: ¿has fumado?</p>
    <div class="pila"><button data-ac="ponerAlDia">No, ni uno</button><button class="leve" data-ac="fume">Sí, fumé</button></div></div>`
  : manana ? `<p class="frase">Hoy has vuelto a cero. Mañana es tu día 1, ${limpio(e.nombre)}. Sin excusas.</p>`
  : `<p class="frase">${frase}</p><div class="pila">${hecho ? '<button class="hecho" disabled>Hoy ya está marcado ✓</button>' : '<button data-ac="marcar">Hoy no he fumado</button>'}<button class="leve" data-ac="fume">He fumado</button></div>`}
  ${s ? `<div class="panel"><h2>${s.titulo}</h2><div class="barra"><i style="width:${Math.max(3, d / s.dias * 100)}%"></i></div><p>${faltan(s, d)}</p></div>` : ''}
  ${C.total(e) ? `<div class="cifras"><div><b>${n(C.mejor(e))}</b>mejor racha</div><div><b>${rato(C.total(e) * v.minDia)}</b>de vida salvados</div></div>` : ''}
  <div class="pila"><button class="leve" data-ir="verdad">Qué pasa si vuelvo a fumar</button></div>`;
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
function chapa(r) {
  const i = C.rango(r);
  return `<button class="chapa" data-ir="rangos">${i >= 0 ? emblema(i, 'mini') : ''}<span><b>${i >= 0 ? C.RANGOS[i].nombre : 'Sin rango'}</b>${paraSubir(r)}</span></button>`;
}
function pRangos() {
  const r = C.racha(e), i = C.rango(r), s = C.RANGOS[i + 1], base = i >= 0 ? C.RANGOS[i].dias : 0;
  return `<h1>Tu rango</h1>
  <div class="podio">${i >= 0 ? emblema(i, 'gran') : emblema(0, 'gran apagado')}<h2>${i >= 0 ? C.RANGOS[i].nombre : 'Sin rango'}</h2>
    ${s ? `<div class="barra"><i style="width:${Math.max(3, (r - base) / (s.dias - base) * 100)}%"></i></div>` : ''}<p>${paraSubir(r)}</p></div>
  <p class="aviso">Fuma un solo día y lo pierdes todo: racha, rango y logros.</p>
  <ol class="rangos">${C.RANGOS.map((x, j) => `<li class="${j <= i ? 'ganado' : ''}"${j === i ? ' aria-current="true"' : ''}>${emblema(j, 'lista' + (j <= i ? '' : ' apagado'))}<div><b>${x.nombre}</b><small>${x.dias === 365 ? '1 año' : dias(x.dias)} sin fumar</small></div>${j <= i ? '<strong role="img" aria-label="Logrado">✓</strong>' : ''}</li>`).join('')}</ol>`;
}
function celebrar() {
  const i = C.rango(C.racha(e));
  if (i <= (e.rangoVisto ?? -1) || dialogo.open) return;
  e = { ...e, rangoVisto: i };
  try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch {}
  const x = C.RANGOS[i], papel = Array.from({ length: 36 }, (_, j) => `<i style="left:${(j * 37) % 100}%;background:${['#8a6bff', '#f7a8dc', '#3fd9cd', '#f4c542'][j % 4]};animation-delay:${(j * 7 % 12) / 10}s"></i>`).join('');
  abrir(`<div class="fiesta"><div class="confeti" aria-hidden="true">${papel}</div>${emblema(i, 'gran sube')}<p>Subes de rango</p><h1>${x.nombre}</h1>
    <p>Enhorabuena, ${limpio(e.nombre)}. ${x.frase}</p></div><div class="pila"><button data-cerrar>A por el siguiente</button></div>`);
  navigator.vibrate?.([80, 60, 160]);
}

const TIEMPOS = [['Hoy', null], ['14 días', 14], ['90 días', 90], ['1 año', 365], ['10 años', 3650]];
function pPulmon() {
  const p0 = perfil(), d = C.diasPulmon(e, Date.now()), p = C.pulmon(p0, d);
  const ver = C.pulmon(p0, Math.max(d, vista || 0));
  const act = C.siguiente(d);
  return `<h1>Tus pulmones</h1>${dibujo(ver.oscuro)}
  <div class="tiempos" role="group" aria-label="Ver los pulmones con el tiempo">${TIEMPOS.map(([t, v]) => `<button data-vista="${v || ''}" aria-pressed="${v === vista}">${t}</button>`).join('')}</div>
  <p class="nota" style="margin-top:.6rem;text-align:center">${vista ? (d >= vista ? 'Esto ya lo has superado.' : `Así irían tras ${vista === 3650 ? '10 años' : vista === 365 ? '1 año' : dias(vista)} sin fumar.`) : 'Dibujo orientativo, no es una radiografía.'}</p>
  <div class="panel"><h2>${p.estado}</h2>
    <p>Han tragado el humo de unos ${n(p.cigarros)} cigarros. Por término medio, eso los deja como los de alguien de unos <b>${p.edadPulmon} años</b>${p.edadExtra ? `, ${p.edadExtra} más de los que tienes` : ''}.</p>
    <p class="nota">Es una estimación. Solo una espirometría, que se pide en el centro de salud, dice cómo están de verdad.</p></div>
  <h2>Cómo van mejorando</h2>
  <ol class="etapas">${C.ETAPAS.map(x => { const si = d >= x.dias, ah = e.pulmonTs && x === act; return `<li class="${si ? 'si' : ah ? 'ahora' : ''}"><i>${si ? '✓' : ''}</i><div><small class="plazo">${plazo(x.dias)}${si ? ', conseguido' : e.pulmonTs ? `. ${faltan(x, d)}` : ''}</small><b>${x.titulo}</b><small>${x.texto}</small></div></li>`; }).join('')}</ol>
  <div class="panel" style="margin-top:0"><h2>Dentro de 10 años</h2><p>Años de más que tendrían tus pulmones:</p>
    <div class="duelo"><div>Sin fumar<b>unos ${p.en10.deja}</b></div><div>Fumando<b style="color:var(--rojo)">unos ${p.en10.sigue}</b></div></div>
    <p class="nota">Parte de lo perdido no vuelve nunca. Pero si lo dejas, el desgaste se frena casi al ritmo normal de la edad.</p></div>`;
}
const plazo = d => d < 365 ? (d === 1 ? 'Día 1' : `Día ${d}`) : `Día ${n(d)} (${d / 365} años)`;

function pAjustes() {
  return `<h1>Ajustes</h1>
  <div class="panel"><h2>Aviso diario</h2><p>Tu calendario te recordará cada día que marques.</p>
    <label for="hora">Hora</label><select id="hora">${Array.from({ length: 16 }, (_, i) => i + 8).map(h => `<option value="${h}"${h === (e.hora || 21) ? ' selected' : ''}>${h}:00</option>`).join('')}</select>
    <div class="pila">${avisos()}</div>
    <p class="nota" style="margin-top:.8rem">${iphone ? 'Se abrirá el calendario: pulsa Añadir.' : 'Se abrirá Google Calendar: elige la notificación a la hora del evento y pulsa Guardar.'} Si cambias la hora, borra antes el aviso anterior.</p></div>
  <div class="panel"><h2>Ayuda para dejarlo</h2><p>Con apoyo es más fácil. Tu médico puede ayudarte con tratamiento, y la Asociación Española Contra el Cáncer atiende gratis.</p>
    <div class="pila"><a class="boton leve" href="tel:900100036">Llamar al 900 100 036</a></div></div>
  <div class="pila"><button class="leve" data-ac="editar">Cambiar mis datos</button><button class="leve" data-ac="borrar">Empezar de cero</button></div>
  <details><summary>De dónde salen los datos</summary>
    <p>Los plazos son de la <a href="https://www.who.int/news-room/q-a-detail/health-benefits-of-smoking-cessation" target="_blank" rel="noopener">OMS</a>, los <a href="https://www.cdc.gov/tobacco/about/benefits-of-quitting.html" target="_blank" rel="noopener">CDC</a> y la <a href="https://www.cancer.org/healthy/stay-away-from-tobacco/benefits-of-quitting-smoking-over-time.html" target="_blank" rel="noopener">American Cancer Society</a>. Cada persona lleva su ritmo.</p>
    <p>La edad de los pulmones usa la pérdida media de capacidad por año de <a href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3017006/" target="_blank" rel="noopener">una revisión de estudios</a>. Dos personas que han fumado lo mismo pueden estar muy distintas.</p>
    <p>La esperanza de vida es la de España por edad y sexo (INE, 2024). Lo que quita el tabaco y lo que se recupera al dejarlo viene de <a href="https://www.elsevier.com/about/press-releases/attention-seniors-its-never-too-late-to-stop-smoking" target="_blank" rel="noopener">un estudio de Estados Unidos</a>, y los minutos por cigarro, de <a href="https://pubmed.ncbi.nlm.nih.gov/39734064/" target="_blank" rel="noopener">otro británico</a>. Son medias, no el destino de nadie.</p>
    <p>Los riesgos de enfermar combinan estudios sobre <a href="https://pubmed.ncbi.nlm.nih.gov/10926586/" target="_blank" rel="noopener">cáncer de pulmón</a>, <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC2409903" target="_blank" rel="noopener">cigarros al día</a>, <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC2121175" target="_blank" rel="noopener">EPOC</a>, <a href="https://www.eurekalert.org/news-releases/934948" target="_blank" rel="noopener">corazón</a> y ejercicio (<a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6349707/" target="_blank" rel="noopener">pulmón</a>, <a href="https://www.eurekalert.org/news-releases/709936" target="_blank" rel="noopener">EPOC</a> y <a href="https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3315253/" target="_blank" rel="noopener">corazón</a>). Ajustarlos a tus años, tus cigarros y tu deporte es una aproximación de esta app.</p>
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
function abrir(html) { dialogo.innerHTML = html; if (!dialogo.open) dialogo.showModal(); dialogo.scrollTop = 0; }
const acciones = {
  saltar() { saltar = true; pintar(); },
  async instalar() { const i = instalador; instalador = null; await i.prompt(); pintar(); },
  atras() { paso--; pintar(); },
  empezar() { pantalla = 'hoy'; scrollTo(0, 0); guardar({ ...e, anios: Math.round(perfil().anios * 10) / 10, edad: Math.floor(perfil().edad), fichaEl: hoy(), rachaDesde: hoy(), marcadoHasta: null, pulmonTs: Date.now() }); },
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
  if (f.id === 'paso') { const i = f.querySelector('input'); if (i) responder(i.value); return; }
  const d = { nombre: v('nombre').trim(), edad: Number(v('edad')), anios: Number(v('anios')), cigs: Number(v('cigs')), sexo: v('sexo'), deporte: v('deporte') === 'si', fichaEl: hoy() };
  const mal = ['nombre', 'edad', 'anios', 'cigs'].map(id => revisar(id, v(id), d)).find(Boolean);
  if (mal) return error(f, mal);
  dialogo.close(); guardar({ ...e, ...d });
});
addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); instalador = ev; if (!e && !saltar) pintar(); });
addEventListener('appinstalled', () => { instalador = null; });
// Al volver a la app otro día, se actualiza sola.
document.addEventListener('visibilitychange', () => { if (!document.hidden && e && !dialogo.open && ultimoDia !== hoy()) { ultimoDia = hoy(); pintar(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
pintar();
