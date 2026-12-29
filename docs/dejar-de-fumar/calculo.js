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
    const s = { ...e, mejor: Math.max(e.mejor || 0, n), totalPrevio: (e.totalPrevio || 0) + n };
    if (recaida) return { ...s, rachaDesde: null, marcadoHasta: null, pulmonTs: null };
    s.rachaDesde = suma(ultimo, 1);
    s.marcadoHasta = entre(ultimo, hoy) > 1 ? suma(hoy, -1) : null;
    return s;
  }
  // Los días sin marcar anteriores al último cigarro cuentan como limpios.
  const pendientesHasta = (e, ultimo) => pendientes(e, ultimo);

  const diasPulmon = (e, ahora) => e.pulmonTs ? Math.max(0, (ahora - e.pulmonTs) / DIA) : 0;

  function pulmon(p, dias) { // p: {edad, anios, cigs}
    const paquetes = p.anios * p.cigs / 20;
    const extra = extraFumando(p.cigs);
    const t = dias / 365.25;
    const edadExtra = (extra * p.anios + DEJA_ML * t) / EDAD_ML;
    const estado = paquetes < 5 ? 'Poco cargado' : paquetes < 20 ? 'Cargado' : paquetes < 40 ? 'Muy cargado' : 'Muy castigado';
    // Solo para el dibujo: de 0 (limpio) a 1 (oscuro). Nunca llega a limpio del todo.
    const inicial = Math.min(1, 0.25 + 0.75 * paquetes / 40);
    const avance = Math.min(1, Math.log1p(dias) / Math.log1p(3650));
    return {
      paquetes, estado, edadExtra: Math.round(edadExtra),
      edadPulmon: Math.round(p.edad + edadExtra),
      cigarros: Math.round(p.anios * 365 * p.cigs),
      en10: { sigue: Math.round((extra * (p.anios + 10)) / EDAD_ML), deja: Math.round((extra * p.anios + DEJA_ML * (t + 10)) / EDAD_ML) },
      oscuro: inicial * (1 - 0.8 * avance),
    };
  }
  const siguiente = dias => ETAPAS.find(x => dias < x.dias) || null;

  const api = { DIA, ETAPAS, fecha, aDate, entre, suma, racha, total, mejor, pendientes, marcado, fumar, diasPulmon, pulmon, siguiente };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Calculo = api;
})(this);
