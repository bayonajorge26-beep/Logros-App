// Cuentas de la app, sin tocar la pantalla. Se prueban con: node --test pruebas/*.test.js
(function (raiz) {
  const DIA = 86400000;
  // Pérdida de capacidad pulmonar (FEV1) que se suma a la de la edad, en ml/año.
  // Lee y Fry 2010, metaanálisis (PMC3017006): nunca fumador 29,2; quien lo deja, 2,4 más;
  // quien sigue, 10,8 más, con 0,33 por cada cigarro diario de diferencia.
  const EDAD_ML = 29.2, DEJA_ML = 2.4;
  const extraFumando = cigs => Math.min(20, Math.max(6, 10.8 + 0.33 * (cigs - 20)));

  // Días contados según los plazos publicados por OMS, CDC y American Cancer Society.
  const ETAPAS = [
    { dias: 1, titulo: 'La nicotina sale de la sangre', texto: 'El corazón ya late más tranquilo desde los primeros minutos.' },
    { dias: 3, titulo: 'La sangre lleva mejor el oxígeno', texto: 'El monóxido de carbono del humo ha bajado al nivel de quien no fuma.' },
    { dias: 14, titulo: 'El pulmón empieza a mejorar', texto: 'Entre las 2 y las 12 semanas mejoran la circulación y la función pulmonar.' },
    { dias: 90, titulo: 'Circulación y pulmones, a mejor', texto: 'A estas alturas la función pulmonar ya suele haber mejorado.' },
    { dias: 270, titulo: 'Menos tos y menos ahogo', texto: 'La tos y la falta de aire van bajando entre el primer mes y el año.' },
    { dias: 730, titulo: 'El corazón, mucho más protegido', texto: 'El riesgo de infarto cae con fuerza entre el primer y el segundo año.' },
    { dias: 1825, titulo: 'Baja el riesgo de ictus', texto: 'Sigue bajando entre los 5 y los 10 años, igual que el de cáncer de boca y garganta.' },
    { dias: 3650, titulo: 'Mitad de riesgo de cáncer de pulmón', texto: 'El riesgo añadido baja a la mitad entre los 10 y los 15 años.' },
  ];

  const dosc = n => String(n).padStart(2, '0');
  const fecha = d => `${d.getFullYear()}-${dosc(d.getMonth() + 1)}-${dosc(d.getDate())}`;
  const aDate = f => { const [a, m, d] = f.split('-').map(Number); return new Date(a, m - 1, d); };
  const num = f => { const [a, m, d] = f.split('-').map(Number); return Date.UTC(a, m - 1, d) / DIA; };
  const entre = (a, b) => num(b) - num(a);
  const suma = (f, n) => { const d = aDate(f); d.setDate(d.getDate() + n); return fecha(d); };

  // Resta días, semanas, meses o años a una fecha.
  function resta(f, k, u) {
    if (u === 'd' || u === 's') return suma(f, -k * (u === 's' ? 7 : 1));
    const d = aDate(f), dia = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() - k * (u === 'a' ? 12 : 1));
    d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return fecha(d);
  }

  const racha = e => e.rachaDesde && e.marcadoHasta ? Math.max(0, entre(e.rachaDesde, e.marcadoHasta) + 1) : 0;
  const total = e => (e.totalPrevio || 0) + racha(e);
  const mejor = e => Math.max(e.mejor || 0, racha(e));
  // Días anteriores a hoy que quedaron sin marcar.
  const pendientes = (e, hoy) => {
    if (!e.rachaDesde) return 0;
    const desde = e.marcadoHasta ? suma(e.marcadoHasta, 1) : e.rachaDesde;
    return Math.max(0, entre(desde, hoy));
  };
  const marcado = (e, hoy) => !!e.marcadoHasta && entre(hoy, e.marcadoHasta) >= 0;

  // ultimo = fecha del último cigarro. Un desliz reinicia la racha, pero no el pulmón.
  function fumar(e, ultimo, hoy, recaida) {
    const antes = { ...e };
    if (e.rachaDesde && e.marcadoHasta && entre(ultimo, e.marcadoHasta) >= 0) antes.marcadoHasta = suma(ultimo, -1);
    const limpios = pendientesHasta(antes, ultimo);
    const n = racha(antes) + limpios;
    const s = { ...e, rangoVisto: -1, mejor: Math.max(e.mejor || 0, n), totalPrevio: (e.totalPrevio || 0) + n };
    if (recaida) return { ...s, rachaDesde: null, marcadoHasta: null, pulmonTs: null };
    s.rachaDesde = suma(ultimo, 1);
    s.marcadoHasta = entre(ultimo, hoy) > 1 ? suma(hoy, -1) : null;
    return s;
  }
  // Los días sin marcar anteriores al último cigarro cuentan como limpios.
  const pendientesHasta = (e, ultimo) => pendientes(e, ultimo);

  // Dinero: lo que no se ha gastado en los días sin fumar, también los de antes de un desliz.
  const ahorro = e => total(e) * (e.gasto || 0) / 7;
  const gastado = (gasto, anios) => gasto * anios * 365.25 / 7;

  // Lee una copia de seguridad. Solo deja pasar campos conocidos y con valores posibles.
  function leerCopia(texto, hoy) {
    let d; try { const c = JSON.parse(texto); if (c.app !== 'sin-humo') return null; d = c.datos; } catch { return null; }
    if (!d || typeof d !== 'object') return null;
    const nu = (x, a, b) => typeof x === 'number' && x >= a && x <= b, tx = (x, k) => typeof x === 'string' && x.trim() && x.length <= k;
    const fe = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && fecha(aDate(x)) === x;
    if (!tx(d.nombre, 30) || !['h', 'm'].includes(d.sexo) || !nu(d.edad, 16, 110) || !nu(d.anios, 0, 110) || !nu(d.cigs, 1, 100) || !fe(d.fichaEl) || entre(d.fichaEl, hoy) < 0) return null;
    const s = { nombre: d.nombre, sexo: d.sexo, edad: d.edad, deporte: d.deporte === true, anios: d.anios, cigs: d.cigs, fichaEl: d.fichaEl, rachaDesde: null, marcadoHasta: null, pulmonTs: null };
    if (d.rachaDesde) {
      // Tras un desliz hoy, la racha empieza mañana.
      if (!fe(d.rachaDesde) || entre(d.rachaDesde, hoy) < -1 || !nu(d.pulmonTs, 0, aDate(suma(hoy, 1)).getTime())) return null;
      s.rachaDesde = d.rachaDesde; s.pulmonTs = d.pulmonTs;
      if (d.marcadoHasta) { if (!fe(d.marcadoHasta) || entre(d.marcadoHasta, hoy) < 0) return null; s.marcadoHasta = d.marcadoHasta; }
    }
    s.hora = nu(d.hora, 8, 23) ? Math.round(d.hora) : 21;
    for (const k of ['mejor', 'totalPrevio', 'vencidas']) s[k] = nu(d[k], 0, 1e6) ? Math.round(d[k]) : 0;
    s.rangoVisto = nu(d.rangoVisto, -1, RANGOS.length - 1) ? Math.round(d.rangoVisto) : -1;
    if (tx(d.motivo, 200)) s.motivo = d.motivo;
    if (nu(d.gasto, 0, 1000)) s.gasto = d.gasto;
    if (d.meta && tx(d.meta.que, 40) && nu(d.meta.cuesta, 0.01, 100000)) s.meta = { que: d.meta.que, cuesta: d.meta.cuesta };
    return s;
  }

  const diasPulmon = (e, ahora) => e.pulmonTs ? Math.max(0, (ahora - e.pulmonTs) / DIA) : 0;

  function pulmon(p, dias) { // p: {edad, anios, cigs}
    const paquetes = p.anios * p.cigs / 20;
    const extra = extraFumando(p.cigs);
    const t = dias / 365.25;
    const edadExtra = (extra * p.anios + DEJA_ML * t) / EDAD_ML;
    const estado = paquetes < 5 ? 'Están tocados' : paquetes < 20 ? 'Están castigados' : paquetes < 40 ? 'Están muy castigados' : 'Están machacados';
    // Solo para el dibujo: de 0 (limpio) a 1 (oscuro). Nunca llega a limpio: parte de la mancha se queda.
    const inicial = Math.min(1, 0.25 + 0.75 * paquetes / 40);
    const avance = Math.min(1, Math.log1p(dias) / Math.log1p(3650));
    return {
      paquetes, estado, edadExtra: Math.round(edadExtra),
      edadPulmon: Math.round(p.edad + edadExtra),
      cigarros: Math.round(p.anios * 365 * p.cigs),
      en10: { sigue: Math.round((extra * (p.anios + 10)) / EDAD_ML), deja: Math.round((extra * p.anios + DEJA_ML * (t + 10)) / EDAD_ML) },
      oscuro: inicial * (1 - 0.55 * avance),
    };
  }
  // Años que quedan de media en España según la edad. INE, tabla de vida 2024.
  const VIDA_EDAD = [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90];
  const VIDA = {
    h: [61.8, 56.9, 52, 47.2, 42.3, 37.5, 32.8, 28.3, 23.9, 19.9, 16.1, 12.5, 9.3, 6.5, 4.4],
    m: [66.9, 61.9, 57, 52.1, 47.1, 42.3, 37.4, 32.7, 28.1, 23.6, 19.3, 15.1, 11.2, 7.8, 5.2],
  };
  // Años que pierde quien sigue fumando y años que recupera si lo deja a esa edad.
  // Le, Mendez y Warner, American Journal of Preventive Medicine, 2024.
  const EDADES = [35, 45, 55, 65, 75], PIERDE = [9.1, 8.3, 7.3, 5.9, 4.4], GANA = [8, 5.6, 3.4, 1.7, 0.7];
  // Minutos de vida por cigarro. Jackson y otros, Addiction, 2024.
  const MINUTOS = { h: 17, m: 22 };
  function tabla(xs, ys, x) {
    if (x <= xs[0]) return ys[0];
    for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
    return ys[ys.length - 1];
  }
  function vida(edad, sexo, cigs) {
    const queda = edad < 20 ? VIDA[sexo][0] + 20 - edad : tabla(VIDA_EDAD, VIDA[sexo], edad);
    // El estudio llega a los 75: a partir de ahí se reduce en proporción a lo que queda por vivir.
    const f = edad > 75 ? queda / tabla(VIDA_EDAD, VIDA[sexo], 75) : 1;
    const pierde = tabla(EDADES, PIERDE, edad) * f, gana = tabla(EDADES, GANA, edad) * f, min = MINUTOS[sexo] * cigs;
    return { edad, media: edad + queda, sigue: edad + queda - pierde, deja: edad + queda - pierde + gana, pierde, gana, porCigarro: MINUTOS[sexo], minDia: min, diasAnio: min * 365 / 1440 };
  }
  // Cáncer de pulmón antes de los 75 si se fuma toda la vida: 16 % hombres y 10 % mujeres (Peto, BMJ 2000).
  // Qué parte de ese riesgo queda según los años fumados: sale de quienes lo dejaron a los 30, 40, 50 y 60
  // (2, 3, 6 y 10 %), suponiendo que empezaron hacia los 18.
  const CANCER = { h: 16, m: 10 }, ANIOS_F = [0, 12, 22, 32, 42, 57], PARTE = [0, 0.125, 0.19, 0.375, 0.63, 1];
  // Según los cigarros al día, respecto a la media (Brennan, 2006: menos de 5, 2 %; todos, 14 %; más de 25, 23 %).
  const CIGS_F = [3, 20, 30], DOSIS = [0.15, 1, 1.55];
  // EPOC moderada o grave en 25 años: 25 % si se sigue; 8 %, media de hombres y mujeres, si se deja pronto (Løkke, 2006).
  // Infarto, ictus e insuficiencia cardiaca a lo largo de la vida: fumadores y no fumadores (Khan, JAHA 2021).
  // Quien nunca ha fumado: cáncer, sobre un 0,5 % (Brennan); EPOC, 4 %, media de hombres y mujeres (Løkke).
  const NUNCA = { cancer: 0.5, epoc: 4 };
  const CORAZON = { h: [46, 35.8], m: [34.7, 24.8] };
  // Cuánto baja cada riesgo con ejercicio (Zhong 2019 entre fumadores; Garcia-Aymerich 2007; Li y Siegrist 2012).
  const EJERCICIO = { cancer: 0.9, epoc: 0.79, h: 0.76, m: 0.73 };
  // Devuelve en % lo que toca si se sigue fumando y si no.
  function riesgos({ edad, anios, cigs, sexo, deporte }) {
    const k = x => deporte ? x : 1;
    const cancer = a => Math.max(NUNCA.cancer, Math.min(30, CANCER[sexo] * tabla(CIGS_F, DOSIS, cigs) * tabla(ANIOS_F, PARTE, a) * k(EJERCICIO.cancer)));
    return {
      cancer: { sigue: cancer(anios + Math.max(0, 75 - edad)), deja: cancer(anios), nunca: NUNCA.cancer },
      epoc: { sigue: 25 * k(EJERCICIO.epoc), deja: 8 * k(EJERCICIO.epoc), nunca: NUNCA.epoc * k(EJERCICIO.epoc) },
      corazon: { sigue: CORAZON[sexo][0] * k(EJERCICIO[sexo]), nunca: CORAZON[sexo][1] * k(EJERCICIO[sexo]) },
    };
  }
  // Rangos por días seguidos sin fumar.
  const RANGOS = [
    { dias: 3, nombre: 'Hierro', color: ['#8c8f94', '#4d5157'], frase: 'Tres días. La nicotina ya no manda en tu sangre. Mandas tú.' },
    { dias: 10, nombre: 'Bronce', color: ['#d58f55', '#7d4520'], frase: 'Diez días. Los peores nervios ya van quedando atrás.' },
    { dias: 30, nombre: 'Plata', color: ['#c9d3da', '#74848f'], frase: 'Un mes limpio. Esto ya no es suerte.' },
    { dias: 60, nombre: 'Oro', color: ['#f4c542', '#a87208'], frase: 'Dos meses. Quien fumaba ya no eres tú.' },
    { dias: 120, nombre: 'Platino', color: ['#58c9c4', '#15706f'], frase: 'Cuatro meses. Tu circulación y tus pulmones ya van a mejor.' },
    { dias: 180, nombre: 'Esmeralda', color: ['#43c57d', '#0d6b3b'], frase: 'Medio año. Da ejemplo a quien aún fuma.' },
    { dias: 365, nombre: 'Diamante', color: ['#74b8f7', '#2450a8'], frase: 'Un año entero. Le has ganado vida al tabaco.' },
    { dias: 730, nombre: 'Maestro', color: ['#b78af0', '#5a2a9c'], frase: 'Dos años. Tu riesgo de infarto ya ha caído con fuerza.' },
    { dias: 1825, nombre: 'Leyenda', color: ['#ff8a5c', '#a92a1d'], frase: 'Cinco años. Ya no eres alguien que lo dejó: eres alguien que no fuma.' },
  ];
  // Posición en RANGOS, o -1 si aún no hay rango.
  const rango = dias => RANGOS.filter(x => dias >= x.dias).length - 1;
  const siguiente = dias => ETAPAS.find(x => dias < x.dias) || null;

  const api = { DIA, ETAPAS, fecha, aDate, entre, suma, resta, racha, total, mejor, pendientes, marcado, fumar, ahorro, gastado, leerCopia, diasPulmon, pulmon, vida, riesgos, RANGOS, rango, siguiente };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Calculo = api;
})(this);
