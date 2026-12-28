/* ============================================================
   Yayika — Calculadora de fase del ciclo (lógica pura)
   - 100% en el navegador: no guarda nada, no envía nada.
   - Modelo aproximado (estimación, no consejo médico):
       menstrual  = días 1..duracionRegla
       ovulación  ≈ duracionCiclo − 14
       ovulatoria = ovulación−1 .. ovulación+1
       folicular  = entre la regla y la ventana ovulatoria
       lútea      = después de la ventana ovulatoria
   - Sin DOM aquí: la usa js/fase-calculadora-ui.js y la prueba
     qa/test-fase-calculadora.js con node.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.YayikaFase = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MS_DAY = 86400000;
  var LIMITS = {
    cycle: { min: 21, max: 45, def: 28 },
    period: { min: 2, max: 10, def: 5 }
  };
  var PHASES = ['menstrual', 'folicular', 'ovulatoria', 'lutea'];

  // 'YYYY-MM-DD' -> ms UTC a medianoche, o null si no es una fecha real.
  function parseISODate(str) {
    if (typeof str !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (y < 1900 || y > 2999 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var ms = Date.UTC(y, mo - 1, d);
    var back = new Date(ms);
    if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
    return ms;
  }

  function toISODate(ms) {
    var d = new Date(ms);
    var mm = String(d.getUTCMonth() + 1);
    var dd = String(d.getUTCDate());
    return d.getUTCFullYear() + '-' + (mm.length < 2 ? '0' + mm : mm) + '-' + (dd.length < 2 ? '0' + dd : dd);
  }

  // Fecha local de hoy (la del dispositivo) como 'YYYY-MM-DD'.
  function todayISO(now) {
    var d = now instanceof Date ? now : new Date();
    var mm = String(d.getMonth() + 1);
    var dd = String(d.getDate());
    return d.getFullYear() + '-' + (mm.length < 2 ? '0' + mm : mm) + '-' + (dd.length < 2 ? '0' + dd : dd);
  }

  // Entero dentro de [min,max]; vacío -> valor por defecto; otra cosa -> NaN.
  function readInt(value, limits) {
    if (value === undefined || value === null || value === '') return limits.def;
    var n = typeof value === 'number' ? value : Number(String(value).trim());
    if (!isFinite(n) || Math.floor(n) !== n) return NaN;
    return n;
  }

  function phaseForDay(day, cycleLength, periodLength) {
    var ovulation = cycleLength - 14;
    if (day <= periodLength) return 'menstrual';
    if (day >= ovulation - 1 && day <= ovulation + 1) return 'ovulatoria';
    if (day < ovulation - 1) return 'folicular';
    return 'lutea';
  }

  /**
   * calculate({ lastPeriodStart:'YYYY-MM-DD', cycleLength, periodLength, today:'YYYY-MM-DD' })
   * -> { ok:true, cycleDay, phase, nextPeriod, daysUntilNextPeriod, ovulationDay,
   *      wrapped, cyclesElapsed, overlap, cycleLength, periodLength }
   * -> { ok:false, error:'invalid_date'|'future_date'|'invalid_cycle'|'invalid_period'|'invalid_today' }
   */
  function calculate(input) {
    input = input || {};
    var start = parseISODate(input.lastPeriodStart);
    if (start === null) return { ok: false, error: 'invalid_date' };
    var today = parseISODate(input.today || todayISO());
    if (today === null) return { ok: false, error: 'invalid_today' };

    var cycleLength = readInt(input.cycleLength, LIMITS.cycle);
    if (!(cycleLength >= LIMITS.cycle.min && cycleLength <= LIMITS.cycle.max)) return { ok: false, error: 'invalid_cycle' };
    var periodLength = readInt(input.periodLength, LIMITS.period);
    if (!(periodLength >= LIMITS.period.min && periodLength <= LIMITS.period.max)) return { ok: false, error: 'invalid_period' };

    var daysSince = Math.round((today - start) / MS_DAY);
    if (daysSince < 0) return { ok: false, error: 'future_date' };

    var cyclesElapsed = Math.floor(daysSince / cycleLength);
    var cycleDay = (daysSince % cycleLength) + 1;
    var nextPeriodMs = start + (cyclesElapsed + 1) * cycleLength * MS_DAY;
    var ovulationDay = cycleLength - 14;

    return {
      ok: true,
      cycleDay: cycleDay,
      phase: phaseForDay(cycleDay, cycleLength, periodLength),
      nextPeriod: toISODate(nextPeriodMs),
      daysUntilNextPeriod: Math.round((nextPeriodMs - today) / MS_DAY),
      ovulationDay: ovulationDay,
      // La fecha es de hace más de un ciclo: se proyecta con módulo (menos fiable).
      wrapped: cyclesElapsed > 0,
      cyclesElapsed: cyclesElapsed,
      // Regla larga + ciclo corto: la regla tapa la ventana ovulatoria del modelo.
      overlap: periodLength >= ovulationDay - 1,
      cycleLength: cycleLength,
      periodLength: periodLength
    };
  }

  return {
    LIMITS: LIMITS,
    PHASES: PHASES,
    parseISODate: parseISODate,
    toISODate: toISODate,
    todayISO: todayISO,
    phaseForDay: phaseForDay,
    calculate: calculate
  };
});
