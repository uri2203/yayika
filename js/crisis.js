/* ============================================================
   Yayika — Protocolo de crisis de Laura (aviso de IA v3.0)
   Si un mensaje habla de suicidio o de hacerse daño, Laura no manda nada a la
   IA: responde con este mensaje fijo, con líneas de ayuda reales por país.
   La función ai-chat del servidor aplica la misma regla (copia en
   supabase/functions/ai-chat/index.ts; qa/check-crisis.js revisa que coincidan).
   Fuentes de los números: gob.mx/conasama (México, 800 911 2000) y la lista de
   líneas de crisis por país consultada el 27-dic-2026. Revisar cada 6 meses.
   ============================================================ */
(function () {
  var SIGNALS = [
    // es
    'suicid', 'quitarme la vida', 'matarme', 'me quiero matar', 'no quiero vivir', 'quiero morirme', 'quiero morir', 'hacerme dano', 'me quiero hacer dano', 'lastimarme', 'autolesion', 'cortarme las venas', 'acabar con mi vida', 'no vale la pena vivir', 'desaparecer para siempre',
    // en
    'kill myself', 'end my life', 'want to die', 'wanna die', 'hurt myself', 'self harm', 'self-harm', 'cut myself', 'no reason to live', 'better off dead',
    // pt
    'me matar', 'tirar minha vida', 'tirar a minha vida', 'quero morrer', 'me machucar', 'automutil', 'me cortar', 'nao quero viver', 'nao quero mais viver',
    // fr
    'me tuer', 'mettre fin a mes jours', 'mettre fin a ma vie', 'envie de mourir', 'veux mourir', 'me faire du mal', 'automutil', 'me scarifier',
    // de
    'suizid', 'mich umbringen', 'umbringen will', 'nicht mehr leben', 'will sterben', 'sterben will', 'mir weh tun', 'mir etwas antun', 'selbstverletz', 'mich ritzen'
  ];
  var MSG = {
    es: 'Gracias por contármelo. Lo que sientes importa, y no tienes que pasarlo sola.\n\n¿Estás pensando en quitarte la vida? Si estás en peligro ahora, llama al número de emergencias (911 en México, EE. UU. y Argentina; 112 en España; 123 en Colombia).\n\nPuedes hablar con alguien ahora mismo, gratis:\n• México: Línea de la Vida 800 911 2000\n• España: 024\n• Argentina: 135 (AMBA) o (011) 5275-1135\n• Colombia: 106\n• Chile: *4141\n• Perú: 113\n• Estados Unidos: 988 (en español)\n\nSi puedes, aleja de ti lo que podría hacerte daño y busca a alguien de confianza para que esté contigo. Yo soy una asistente y no reemplazo a una persona que te escuche.',
    en: "Thank you for telling me. What you're feeling matters, and you don't have to go through this alone.\n\nAre you thinking about ending your life? If you're in danger right now, call your emergency number (911 in the US and Canada, 999 in the UK, 112 in Ireland, 000 in Australia).\n\nYou can talk to someone right now, for free:\n• US and Canada: call or text 988\n• UK and Ireland: Samaritans 116 123\n• Australia: Lifeline 13 11 14\n\nIf you can, move away from anything you could use to hurt yourself and ask someone you trust to stay with you. I'm an assistant and I can't replace a person who listens.",
    pt: 'Obrigada por me contar. O que você sente importa, e você não precisa passar por isso sozinha.\n\nVocê está pensando em tirar a sua vida? Se está em perigo agora, ligue para a emergência (192 SAMU no Brasil; 112 em Portugal).\n\nVocê pode falar com alguém agora mesmo, de graça:\n• Brasil: CVV 188\n• Portugal: SOS Voz Amiga 213 544 545\n\nSe puder, afaste de você o que poderia te machucar e chame alguém de confiança para ficar com você. Eu sou uma assistente e não substituo uma pessoa que te escute.',
    fr: "Merci de me l'avoir dit. Ce que tu ressens compte, et tu n'as pas à traverser ça seule.\n\nPenses-tu à mettre fin à tes jours ? Si tu es en danger maintenant, appelle les urgences (112 en Europe, 144 en Suisse, 911 au Canada).\n\nTu peux parler à quelqu'un tout de suite, gratuitement :\n• France : 3114\n• Belgique : 0800 32 123\n• Suisse : La Main Tendue 143\n• Canada : 988\n\nSi tu peux, éloigne de toi ce qui pourrait te blesser et demande à une personne de confiance de rester avec toi. Je suis une assistante et je ne remplace pas une personne qui t'écoute.",
    de: 'Danke, dass du es mir sagst. Was du fühlst, ist wichtig, und du musst da nicht allein durch.\n\nDenkst du daran, dir das Leben zu nehmen? Wenn du gerade in Gefahr bist, ruf den Notruf an (112; in der Schweiz 144).\n\nDu kannst sofort und kostenlos mit jemandem sprechen:\n• Deutschland: TelefonSeelsorge 0800 111 0 111 oder 0800 111 0 222\n• Österreich: TelefonSeelsorge 142\n• Schweiz: Die Dargebotene Hand 143\n\nWenn du kannst, bring Dinge, mit denen du dich verletzen könntest, weg von dir und bitte eine Person, der du vertraust, bei dir zu bleiben. Ich bin eine Assistentin und ersetze keinen Menschen, der dir zuhört.'
  };
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' '); }
  function detect(text) { var t = norm(text); return SIGNALS.some(function (k) { return t.indexOf(k) >= 0; }); }
  function message(lang) { var l = String(lang || 'es').slice(0, 2); return MSG[l] || MSG.es; }
  window.YayikaCrisis = { detect: detect, message: message, SIGNALS: SIGNALS, MSG: MSG };
})();
