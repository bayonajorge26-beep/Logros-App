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
