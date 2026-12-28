#!/usr/bin/env node
/**
 * Prueba de la calculadora de fase (js/fase-calculadora.js)
 * Ejecutar: node qa/test-fase-calculadora.js
 * Sale con código 1 si algún caso falla.
 */
const assert = require('assert');
const path = require('path');
const F = require(path.join(__dirname, '..', 'js', 'fase-calculadora.js'));

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL ${name}\n       ${e.message}`);
  }
}

// Día del ciclo N (1-based) a partir de un inicio -> fecha de "hoy"
function dayN(startISO, n) {
  return F.toISODate(F.parseISODate(startISO) + (n - 1) * 86400000);
}
function calcDay(n, cycleLength, periodLength, start = '2026-12-01') {
  return F.calculate({ lastPeriodStart: start, today: dayN(start, n), cycleLength, periodLength });
}

console.log('== Calculadora de fase ==');

test('día 1 = menstrual, próxima regla a 28 días', () => {
  const r = F.calculate({ lastPeriodStart: '2026-12-01', today: '2026-12-01', cycleLength: 28, periodLength: 5 });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.cycleDay, 1);
  assert.strictEqual(r.phase, 'menstrual');
  assert.strictEqual(r.nextPeriod, '2026-12-29');
  assert.strictEqual(r.daysUntilNextPeriod, 28);
  assert.strictEqual(r.wrapped, false);
});

test('ciclo 28 / regla 5: límites de cada fase', () => {
  const expect = { 5: 'menstrual', 6: 'folicular', 12: 'folicular', 13: 'ovulatoria', 14: 'ovulatoria', 15: 'ovulatoria', 16: 'lutea', 28: 'lutea' };
  for (const [day, phase] of Object.entries(expect)) {
    const r = calcDay(+day, 28, 5);
    assert.strictEqual(r.cycleDay, +day, `día ${day}`);
    assert.strictEqual(r.phase, phase, `día ${day} debería ser ${phase}, salió ${r.phase}`);
  }
  assert.strictEqual(calcDay(1, 28, 5).ovulationDay, 14);
});

test('ciclo 28 / regla 5: reparto de días (5 / 7 / 3 / 13)', () => {
  const count = { menstrual: 0, folicular: 0, ovulatoria: 0, lutea: 0 };
  for (let d = 1; d <= 28; d++) count[F.phaseForDay(d, 28, 5)]++;
  assert.deepStrictEqual(count, { menstrual: 5, folicular: 7, ovulatoria: 3, lutea: 13 });
});

test('ciclo largo 35: ovulación ≈ día 21 (ventana 20–22)', () => {
  assert.strictEqual(calcDay(19, 35, 5).phase, 'folicular');
  assert.strictEqual(calcDay(20, 35, 5).phase, 'ovulatoria');
  assert.strictEqual(calcDay(22, 35, 5).phase, 'ovulatoria');
  assert.strictEqual(calcDay(23, 35, 5).phase, 'lutea');
  assert.strictEqual(calcDay(1, 35, 5).nextPeriod, '2027-01-05');
});

test('ciclo corto 21 / regla 5: sin folicular, sin traslape', () => {
  assert.strictEqual(calcDay(5, 21, 5).phase, 'menstrual');
  assert.strictEqual(calcDay(6, 21, 5).phase, 'ovulatoria');
  assert.strictEqual(calcDay(8, 21, 5).phase, 'ovulatoria');
  assert.strictEqual(calcDay(9, 21, 5).phase, 'lutea');
  assert.strictEqual(calcDay(1, 21, 5).overlap, false);
});

test('ciclo 21 / regla 7: la regla tapa la ventana -> overlap=true y gana menstrual', () => {
  const r = calcDay(7, 21, 7);
  assert.strictEqual(r.phase, 'menstrual');
  assert.strictEqual(r.overlap, true);
});

test('fecha de hace más de un ciclo: se proyecta con módulo', () => {
  const r = calcDay(29, 28, 5); // día 29 -> día 1 del siguiente ciclo estimado
  assert.strictEqual(r.cycleDay, 1);
  assert.strictEqual(r.phase, 'menstrual');
  assert.strictEqual(r.wrapped, true);
  assert.strictEqual(r.cyclesElapsed, 1);
  assert.strictEqual(r.nextPeriod, '2027-01-26');
  const r2 = F.calculate({ lastPeriodStart: '2026-06-01', today: '2026-12-28', cycleLength: 30, periodLength: 4 });
  // 210 días -> 7 ciclos completos -> día 1
  assert.strictEqual(r2.cycleDay, 1);
  assert.strictEqual(r2.cyclesElapsed, 7);
  assert.strictEqual(r2.nextPeriod, '2027-01-27');
});

test('cambio de mes y año bisiesto (2028-02-29)', () => {
  const r = F.calculate({ lastPeriodStart: '2028-02-27', today: '2028-03-01', cycleLength: 28, periodLength: 5 });
  assert.strictEqual(r.cycleDay, 4);
  assert.strictEqual(r.nextPeriod, '2028-03-26');
});

test('fecha en el futuro -> error future_date', () => {
  const r = F.calculate({ lastPeriodStart: '2027-01-10', today: '2026-12-28' });
  assert.deepStrictEqual(r, { ok: false, error: 'future_date' });
});

test('fechas inválidas -> invalid_date', () => {
  for (const bad of ['', 'abc', '2026-02-30', '2026-13-01', '28/12/2026', null, undefined]) {
    assert.strictEqual(F.calculate({ lastPeriodStart: bad, today: '2026-12-28' }).error, 'invalid_date', String(bad));
  }
});

test('duración de ciclo fuera de 21–45 o no entera -> invalid_cycle', () => {
  for (const bad of [20, 46, 28.5, 'x', -28]) {
    assert.strictEqual(F.calculate({ lastPeriodStart: '2026-12-01', today: '2026-12-10', cycleLength: bad }).error, 'invalid_cycle', String(bad));
  }
  assert.strictEqual(F.calculate({ lastPeriodStart: '2026-12-01', today: '2026-12-10', cycleLength: 21 }).ok, true);
  assert.strictEqual(F.calculate({ lastPeriodStart: '2026-12-01', today: '2026-12-10', cycleLength: '45' }).ok, true);
});

test('duración de regla fuera de 2–10 -> invalid_period', () => {
  for (const bad of [1, 11, 4.5, 'cinco']) {
    assert.strictEqual(F.calculate({ lastPeriodStart: '2026-12-01', today: '2026-12-10', periodLength: bad }).error, 'invalid_period', String(bad));
  }
});

test('valores vacíos usan los predeterminados (28 / 5)', () => {
  const r = F.calculate({ lastPeriodStart: '2026-12-01', today: '2026-12-06', cycleLength: '', periodLength: undefined });
  assert.strictEqual(r.cycleLength, 28);
  assert.strictEqual(r.periodLength, 5);
  assert.strictEqual(r.phase, 'folicular');
});

test('todayISO usa la fecha local del dispositivo', () => {
  assert.strictEqual(F.todayISO(new Date(2026, 11, 28, 23, 59)), '2026-12-28');
  assert.strictEqual(F.todayISO(new Date(2027, 0, 1, 0, 1)), '2027-01-01');
});

console.log(`\n${passed} ok, ${failed} fallidas`);
process.exit(failed ? 1 : 0);
