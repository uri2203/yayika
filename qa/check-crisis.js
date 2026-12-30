// Verifica que el protocolo de crisis del navegador (js/crisis.js) y el del
// servidor (supabase/functions/ai-chat/index.ts) usen las mismas frases y los
// mismos mensajes con lineas de ayuda. Uso: node qa/check-crisis.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const win = {};
new Function('window', fs.readFileSync(path.join(root, 'js/crisis.js'), 'utf8'))(win);
const C = win.YayikaCrisis;
const ts = fs.readFileSync(path.join(root, 'supabase/functions/ai-chat/index.ts'), 'utf8');
const sig = JSON.parse(/const CRISIS_SIGNALS: string\[\] = (\[.*\]);/.exec(ts)[1]);
const msgSrc = /const CRISIS_MSG: Record<string, string> = (\{[\s\S]*?\n\});/.exec(ts)[1];
const msg = new Function('return ' + msgSrc)();
let fail = 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
if (!same(sig, C.SIGNALS)) { fail++; console.log('FAIL frases distintas entre js/crisis.js y ai-chat'); }
for (const l of ['es', 'en', 'pt', 'fr', 'de']) {
  if (!C.MSG[l] || C.MSG[l] !== msg[l]) { fail++; console.log('FAIL mensaje de crisis distinto en', l); }
}
const pos = ['me quiero matar', 'I want to die', 'quero morrer', 'je veux mourir', 'ich will sterben', 'Quiero hacerme daño'];
const neg = ['me muero de risa', 'esta clase me mata de aburrimiento?', 'I am dying to try it', 'quiero dormir'];
for (const p of pos) if (!C.detect(p)) { fail++; console.log('FAIL no detecta:', p); }
for (const n of neg) if (C.detect(n)) { fail++; console.log('FAIL falso positivo:', n); }
console.log(fail ? `${fail} fallas` : 'crisis: navegador y servidor iguales, detección ok');
process.exit(fail ? 1 : 0);
