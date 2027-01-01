const t = require('node:test'), a = require('node:assert'), C = require('../docs/dejar-de-fumar/calculo.js');
const b = { edad: 60, anios: 35, cigs: 20, mejor: 0, totalPrevio: 0, rachaDesde: '2026-12-20', marcadoHasta: '2026-12-28', pulmonTs: 1 };
t('racha y días pendientes', () => {
  a.equal(C.racha(b), 9); a.equal(C.pendientes(b, '2026-12-29'), 0); a.equal(C.pendientes(b, '2026-12-31'), 2);
  a.equal(C.marcado(b, '2026-12-28'), true); a.equal(C.marcado(b, '2026-12-29'), false);
  const nuevo = { ...b, rachaDesde: '2026-12-29', marcadoHasta: null };
  a.equal(C.racha(nuevo), 0); a.equal(C.pendientes(nuevo, '2026-12-29'), 0); a.equal(C.pendientes(nuevo, '2026-12-30'), 1);
});
t('los cambios de hora no rompen la cuenta', () => { a.equal(C.entre('2027-03-27', '2027-03-29'), 2); a.equal(C.suma('2027-10-30', 2), '2027-11-01'); });
t('desliz hoy: guarda la mejor racha y el pulmón sigue', () => {
  const s = C.fumar(b, '2026-12-29', '2026-12-29', false);
  a.equal(C.racha(s), 0); a.equal(C.mejor(s), 9); a.equal(C.total(s), 9); a.equal(s.rachaDesde, '2026-12-30'); a.equal(s.pulmonTs, 1);
  a.equal(C.pendientes(s, '2026-12-30'), 0);
});
t('desliz el mismo día ya marcado', () => { const s = C.fumar({ ...b, marcadoHasta: '2026-12-29' }, '2026-12-29', '2026-12-29', false); a.equal(C.total(s), 9); });
t('desliz hace días: los de después cuentan', () => {
  const s = C.fumar(b, '2026-12-25', '2026-12-29', false);
  a.equal(C.mejor(s), 5); a.equal(C.racha(s), 3); a.equal(C.total(s), 8);
});
t('desliz ayer', () => { const s = C.fumar(b, '2026-12-28', '2026-12-29', false); a.equal(s.rachaDesde, '2026-12-29'); a.equal(C.racha(s), 0); a.equal(C.pendientes(s, '2026-12-29'), 0); });
t('desliz con días sin marcar antes', () => { const s = C.fumar(b, '2026-12-31', '2027-01-01', false); a.equal(C.mejor(s), 11); });
t('recaída: vuelve a fumar', () => { const s = C.fumar(b, '2026-12-29', '2026-12-29', true); a.equal(s.pulmonTs, null); a.equal(C.total(s), 9); });
t('pulmón: estimación y mejora', () => {
  const p = C.pulmon(b, 0); a.equal(p.paquetes, 35); a.equal(p.edadPulmon, 73); a.ok(p.en10.deja < p.en10.sigue);
  let ant = 2; for (const d of [0, 1, 14, 90, 365, 3650, 9999]) { const o = C.pulmon(b, d).oscuro; a.ok(o <= ant && o > 0); ant = o; }
  a.equal(C.siguiente(0).dias, 1); a.equal(C.siguiente(14).dias, 90); a.equal(C.siguiente(4000), null);
});
t('esperanza de vida: seguir quita, dejarlo devuelve, a cualquier edad', () => {
  const v = C.vida(60, 'h', 20);
  a.equal(Math.round(v.media), 84); a.equal(Math.round(v.sigue), 77); a.equal(Math.round(v.deja), 80);
  a.equal(v.minDia, 340); a.equal(Math.round(v.diasAnio), 86);
  for (const s of ['h', 'm']) for (let x = 16; x <= 110; x++) { const y = C.vida(x, s, 10); a.ok(x < y.sigue && y.sigue < y.deja && y.deja < y.media, s + x); }
});
t('riesgos: dejarlo y hacer deporte bajan, fumar más sube', () => {
  const p = { edad: 60, anios: 42, cigs: 20, sexo: 'h', deporte: false }, x = C.riesgos(p);
  a.equal(Math.round(x.cancer.sigue), 16); a.equal(Math.round(x.cancer.deja), 10); a.equal(Math.round(x.corazon.sigue), 46);
  a.ok(C.riesgos({ ...p, cigs: 5 }).cancer.sigue < x.cancer.sigue);
  for (const sexo of ['h', 'm']) for (const edad of [18, 40, 75, 95]) for (const cigs of [1, 20, 100]) {
    const y = C.riesgos({ ...p, sexo, edad, cigs, anios: edad - 15 }), z = C.riesgos({ ...p, sexo, edad, cigs, anios: edad - 15, deporte: true });
    for (const k in y) { a.ok((y[k].deja ?? 0) <= y[k].sigue && y[k].sigue < 60); a.ok(z[k].sigue < y[k].sigue); }
  }
});
t('rangos: suben con la racha y fumar un día los borra', () => {
  a.equal(C.rango(0), -1); a.equal(C.rango(2), -1); a.equal(C.rango(3), 0); a.equal(C.rango(29), 1); a.equal(C.rango(30), 2); a.equal(C.rango(9999), C.RANGOS.length - 1);
  const s = C.fumar({ ...b, rangoVisto: 2 }, '2026-12-29', '2026-12-29', false);
  a.equal(C.rango(C.racha(s)), -1); a.equal(s.rangoVisto, -1);
});
t('restar tiempo sin fumar', () => {
  a.equal(C.resta('2027-03-31', 1, 'm'), '2027-02-28'); a.equal(C.resta('2027-01-15', 2, 's'), '2027-01-01');
  a.equal(C.resta('2028-02-29', 1, 'a'), '2027-02-28'); a.equal(C.resta('2027-01-01', 3, 'd'), '2026-12-29');
});
t('riesgos: quien no ha fumado siempre es el más bajo', () => {
  for (const sexo of ['h', 'm']) for (const cigs of [1, 20]) for (const anios of [1, 30]) { const y = C.riesgos({ edad: 60, anios, cigs, sexo, deporte: true }); a.ok(y.cancer.nunca <= y.cancer.deja && y.epoc.nunca < y.epoc.deja && y.corazon.nunca < y.corazon.sigue); }
});
t('ahorro: cuenta los días limpios, también los de antes de un desliz', () => {
  a.equal(C.ahorro({ ...b, gasto: 35 }), 45); a.equal(C.ahorro({ ...b, gasto: 35, totalPrevio: 7 }), 80); a.equal(C.ahorro(b), 0);
  a.equal(Math.round(C.gastado(35, 10)), 18263);
});
t('copia: ida y vuelta, y rechaza lo que no cuadra', () => {
  const d = { ...b, nombre: 'Ana', sexo: 'm', deporte: false, fichaEl: '2026-12-20', hora: 21, vencidas: 2, rangoVisto: 0, motivo: 'Mis nietos', gasto: 35.5, meta: { que: 'Un viaje', cuesta: 600 } };
  const lee = (x, app = 'sin-humo') => C.leerCopia(JSON.stringify({ app, datos: x }), '2026-12-29');
  a.deepEqual(lee(d), d);
  a.equal(lee({ ...d, sobra: 1 }).sobra, undefined);
  a.equal(lee({ ...d, rachaDesde: null }).pulmonTs, null);
  a.ok(lee({ ...d, rachaDesde: '2026-12-30', marcadoHasta: null }));
  for (const mal of [{ edad: '<b>' }, { rachaDesde: '2027-02-01' }, { marcadoHasta: '2026-12-30' }, { fichaEl: '2026-13-40' }, { cigs: 0 }, { nombre: '' }, { pulmonTs: 'x' }]) a.equal(lee({ ...d, ...mal }), null, JSON.stringify(mal));
  a.equal(lee(d, 'otra'), null); a.equal(C.leerCopia('hola', '2026-12-29'), null); a.equal(C.leerCopia('null', '2026-12-29'), null);
});
