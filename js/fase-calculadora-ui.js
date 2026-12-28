/* ============================================================
   Yayika — Calculadora de fase: interfaz (5 idiomas)
   Usa window.YayikaFase (js/fase-calculadora.js).
   No guarda nada (ni cookies ni localStorage) y no hace peticiones:
   todo se calcula en el dispositivo. La página además lo bloquea
   con CSP connect-src 'none' y form-action 'none'.
   ============================================================ */
(function () {
  'use strict';

  var TEXT = {
    es: {
      locale: 'es-MX',
      colon: ': ',
      phases: { menstrual: 'Menstrual', folicular: 'Folicular', ovulatoria: 'Ovulatoria', lutea: 'Lútea' },
      day: 'Hoy es el día {day} de tu ciclo (estimado).',
      phase: 'Fase estimada',
      next: 'Próxima regla estimada: {date} ({when}).',
      inDays: 'en {n} días', inOneDay: 'en 1 día',
      wrapped: 'Tu fecha es de hace más de un ciclo, así que proyectamos tus ciclos hacia adelante con la duración que indicaste. Es una estimación: si puedes, usa la fecha de tu última regla real.',
      overlap: 'Con un ciclo tan corto y una regla tan larga, este modelo aproximado es menos preciso.',
      tipsTitle: 'Ideas para esta fase',
      labels: ['Trabajo y energía', 'Dinero', 'Conversaciones y negociación'],
      tips: {
        menstrual: [
          'Baja el ritmo donde puedas: revisa, ordena y planea en vez de arrancar proyectos grandes.',
          'Buen momento para revisar los gastos del mes y cancelar lo que ya no usas, sin presión de decidir en grande.',
          'Si una conversación difícil puede esperar unos días, agéndala; hoy prepara tus puntos por escrito.'
        ],
        folicular: [
          'Muchas mujeres sienten que su energía va en aumento: arranca proyectos, aprende algo nuevo o haz lluvia de ideas.',
          'Arma el plan de esa meta de ahorro o de ese ingreso extra que quieres lograr.',
          'Prepara tu caso: rangos de sueldo, precios del mercado y tus logros recientes.'
        ],
        ovulatoria: [
          'Aprovecha para presentar, hacer networking y tener las reuniones donde necesitas convencer.',
          'Si tienes que cotizar o subir tus precios, practica cómo decirlo con seguridad y hazlo.',
          'Buen momento para pedir ese aumento, cerrar un trato o tener la conversación que vienes posponiendo.'
        ],
        lutea: [
          'Enfócate en terminar, cerrar pendientes y cuidar detalles; deja espacio libre en tu agenda.',
          'Ojo con las compras por impulso: antes de comprar algo que no tenías planeado, espera 24 horas.',
          'Pon límites claros y prepara tus respuestas para las conversaciones que ya sabes que vienen.'
        ]
      },
      errors: {
        invalid_date: 'Escribe una fecha válida para el primer día de tu última regla.',
        future_date: 'Esa fecha está en el futuro. Elige el primer día de tu última regla (hoy o antes).',
        invalid_cycle: 'La duración del ciclo debe ser un número entero entre 21 y 45 días.',
        invalid_period: 'La duración de la regla debe ser un número entero entre 2 y 10 días.',
        invalid_today: 'No pudimos leer la fecha de hoy de tu dispositivo.'
      }
    },
    en: {
      locale: 'en-US',
      colon: ': ',
      phases: { menstrual: 'Menstrual', folicular: 'Follicular', ovulatoria: 'Ovulatory', lutea: 'Luteal' },
      day: 'Today is day {day} of your cycle (estimated).',
      phase: 'Estimated phase',
      next: 'Estimated next period: {date} ({when}).',
      inDays: 'in {n} days', inOneDay: 'in 1 day',
      wrapped: 'Your date is more than one cycle ago, so we projected your cycles forward using the length you entered. It\'s an estimate: if you can, use the date of your most recent period.',
      overlap: 'With such a short cycle and such a long period, this approximate model is less accurate.',
      tipsTitle: 'Ideas for this phase',
      labels: ['Work and energy', 'Money', 'Conversations and negotiation'],
      tips: {
        menstrual: [
          'Slow down where you can: review, organize and plan instead of kicking off big projects.',
          'A good time to review this month\'s spending and cancel what you no longer use, with no pressure to make big decisions.',
          'If a difficult conversation can wait a few days, schedule it; today, write down your key points.'
        ],
        folicular: [
          'Many women feel their energy rising: start projects, learn something new or brainstorm.',
          'Map out the plan for that savings goal or extra income you want.',
          'Build your case: salary ranges, market rates and your recent wins.'
        ],
        ovulatoria: [
          'Make the most of it to present, network and hold the meetings where you need to persuade.',
          'If you need to send a quote or raise your prices, practice saying it with confidence, then do it.',
          'A good time to ask for that raise, close a deal or have the conversation you\'ve been putting off.'
        ],
        lutea: [
          'Focus on finishing, wrapping up loose ends and polishing details; leave some free space in your calendar.',
          'Watch out for impulse buys: before buying something you hadn\'t planned, wait 24 hours.',
          'Set clear boundaries and prepare your answers for the conversations you know are coming.'
        ]
      },
      errors: {
        invalid_date: 'Enter a valid date for the first day of your last period.',
        future_date: 'That date is in the future. Choose the first day of your last period (today or earlier).',
        invalid_cycle: 'Cycle length must be a whole number between 21 and 45 days.',
        invalid_period: 'Period length must be a whole number between 2 and 10 days.',
        invalid_today: 'We couldn\'t read today\'s date from your device.'
      }
    },
    pt: {
      locale: 'pt-BR',
      colon: ': ',
      phases: { menstrual: 'Menstrual', folicular: 'Folicular', ovulatoria: 'Ovulatória', lutea: 'Lútea' },
      day: 'Hoje é o dia {day} do seu ciclo (estimado).',
      phase: 'Fase estimada',
      next: 'Próxima menstruação estimada: {date} ({when}).',
      inDays: 'em {n} dias', inOneDay: 'em 1 dia',
      wrapped: 'Sua data é de mais de um ciclo atrás, então projetamos seus ciclos para frente com a duração que você informou. É uma estimativa: se puder, use a data da sua última menstruação real.',
      overlap: 'Com um ciclo tão curto e uma menstruação tão longa, este modelo aproximado é menos preciso.',
      tipsTitle: 'Ideias para esta fase',
      labels: ['Trabalho e energia', 'Dinheiro', 'Conversas e negociação'],
      tips: {
        menstrual: [
          'Desacelere onde puder: revise, organize e planeje em vez de começar projetos grandes.',
          'Bom momento para revisar os gastos do mês e cancelar o que você não usa mais, sem pressão para grandes decisões.',
          'Se uma conversa difícil puder esperar alguns dias, agende; hoje, anote seus pontos principais.'
        ],
        folicular: [
          'Muitas mulheres sentem a energia aumentar: comece projetos, aprenda algo novo ou faça um brainstorming.',
          'Monte o plano daquela meta de economia ou da renda extra que você quer.',
          'Prepare seus argumentos: faixas salariais, preços de mercado e suas conquistas recentes.'
        ],
        ovulatoria: [
          'Aproveite para apresentar, fazer networking e ter as reuniões em que você precisa convencer.',
          'Se precisa fazer um orçamento ou aumentar seus preços, treine como dizer isso com segurança e faça.',
          'Bom momento para pedir aquele aumento, fechar um negócio ou ter a conversa que você vem adiando.'
        ],
        lutea: [
          'Foque em terminar, fechar pendências e cuidar dos detalhes; deixe espaço livre na agenda.',
          'Cuidado com compras por impulso: antes de comprar algo que não estava planejado, espere 24 horas.',
          'Coloque limites claros e prepare suas respostas para as conversas que você já sabe que vêm por aí.'
        ]
      },
      errors: {
        invalid_date: 'Digite uma data válida para o primeiro dia da sua última menstruação.',
        future_date: 'Essa data está no futuro. Escolha o primeiro dia da sua última menstruação (hoje ou antes).',
        invalid_cycle: 'A duração do ciclo deve ser um número inteiro entre 21 e 45 dias.',
        invalid_period: 'A duração da menstruação deve ser um número inteiro entre 2 e 10 dias.',
        invalid_today: 'Não conseguimos ler a data de hoje do seu dispositivo.'
      }
    },
    fr: {
      locale: 'fr-FR',
      colon: ' : ',
      phases: { menstrual: 'Menstruelle', folicular: 'Folliculaire', ovulatoria: 'Ovulatoire', lutea: 'Lutéale' },
      day: 'Aujourd\'hui, vous êtes au jour {day} de votre cycle (estimation).',
      phase: 'Phase estimée',
      next: 'Prochaines règles estimées : {date} ({when}).',
      inDays: 'dans {n} jours', inOneDay: 'dans 1 jour',
      wrapped: 'Votre date remonte à plus d\'un cycle : nous avons donc projeté vos cycles avec la durée indiquée. C\'est une estimation : si possible, utilisez la date de vos dernières règles réelles.',
      overlap: 'Avec un cycle aussi court et des règles aussi longues, ce modèle approximatif est moins précis.',
      tipsTitle: 'Idées pour cette phase',
      labels: ['Travail et énergie', 'Argent', 'Conversations et négociation'],
      tips: {
        menstrual: [
          'Ralentissez quand c\'est possible : relisez, rangez et planifiez plutôt que de lancer de gros projets.',
          'Bon moment pour passer en revue les dépenses du mois et résilier ce que vous n\'utilisez plus, sans pression pour les grandes décisions.',
          'Si une conversation difficile peut attendre quelques jours, planifiez-la ; aujourd\'hui, notez vos arguments.'
        ],
        folicular: [
          'Beaucoup de femmes sentent leur énergie remonter : lancez des projets, apprenez quelque chose de nouveau ou faites un brainstorming.',
          'Construisez le plan de cet objectif d\'épargne ou de ce revenu supplémentaire que vous visez.',
          'Préparez votre dossier : fourchettes de salaire, prix du marché et vos réussites récentes.'
        ],
        ovulatoria: [
          'Profitez-en pour présenter, réseauter et tenir les réunions où vous devez convaincre.',
          'Si vous devez faire un devis ou augmenter vos tarifs, entraînez-vous à l\'annoncer avec assurance, puis lancez-vous.',
          'Bon moment pour demander cette augmentation, conclure un accord ou avoir la conversation que vous repoussez.'
        ],
        lutea: [
          'Concentrez-vous sur la finition, bouclez les tâches en cours et soignez les détails ; gardez de la marge dans votre agenda.',
          'Attention aux achats impulsifs : avant d\'acheter quelque chose d\'imprévu, attendez 24 heures.',
          'Posez des limites claires et préparez vos réponses pour les conversations que vous voyez venir.'
        ]
      },
      errors: {
        invalid_date: 'Saisissez une date valide pour le premier jour de vos dernières règles.',
        future_date: 'Cette date est dans le futur. Choisissez le premier jour de vos dernières règles (aujourd\'hui ou avant).',
        invalid_cycle: 'La durée du cycle doit être un nombre entier entre 21 et 45 jours.',
        invalid_period: 'La durée des règles doit être un nombre entier entre 2 et 10 jours.',
        invalid_today: 'Impossible de lire la date du jour sur votre appareil.'
      }
    },
    de: {
      locale: 'de-DE',
      colon: ': ',
      phases: { menstrual: 'Menstruation', folicular: 'Follikelphase', ovulatoria: 'Ovulationsphase', lutea: 'Lutealphase' },
      day: 'Heute ist Tag {day} deines Zyklus (geschätzt).',
      phase: 'Geschätzte Phase',
      next: 'Nächste Periode voraussichtlich: {date} ({when}).',
      inDays: 'in {n} Tagen', inOneDay: 'in 1 Tag',
      wrapped: 'Dein Datum liegt mehr als einen Zyklus zurück, deshalb haben wir deine Zyklen mit der angegebenen Länge hochgerechnet. Das ist eine Schätzung: Nimm wenn möglich das Datum deiner letzten tatsächlichen Periode.',
      overlap: 'Bei einem so kurzen Zyklus und einer so langen Periode ist dieses vereinfachte Modell weniger genau.',
      tipsTitle: 'Ideen für diese Phase',
      labels: ['Arbeit und Energie', 'Geld', 'Gespräche und Verhandeln'],
      tips: {
        menstrual: [
          'Fahr das Tempo runter, wo es geht: prüfen, ordnen und planen statt große Projekte starten.',
          'Ein guter Moment, die Ausgaben des Monats durchzugehen und zu kündigen, was du nicht mehr nutzt – ohne Druck, Großes zu entscheiden.',
          'Wenn ein schwieriges Gespräch ein paar Tage warten kann, plane es ein; heute notierst du deine wichtigsten Punkte.'
        ],
        folicular: [
          'Viele Frauen spüren, wie ihre Energie steigt: Starte Projekte, lerne etwas Neues oder sammle Ideen.',
          'Mach den Plan für dein Sparziel oder das Extra-Einkommen, das du erreichen willst.',
          'Bereite deine Argumente vor: Gehaltsspannen, Marktpreise und deine jüngsten Erfolge.'
        ],
        ovulatoria: [
          'Nutze die Tage für Präsentationen, Networking und Meetings, in denen du überzeugen willst.',
          'Wenn du ein Angebot schreiben oder deine Preise erhöhen musst, übe, es selbstbewusst zu sagen – und tu es.',
          'Ein guter Moment, um die Gehaltserhöhung anzusprechen, einen Deal abzuschließen oder das aufgeschobene Gespräch zu führen.'
        ],
        lutea: [
          'Konzentrier dich aufs Abschließen, Erledigen und Feinschliff; lass Luft in deinem Kalender.',
          'Vorsicht bei Spontankäufen: Bevor du etwas Ungeplantes kaufst, warte 24 Stunden.',
          'Setz klare Grenzen und bereite Antworten für die Gespräche vor, die du schon kommen siehst.'
        ]
      },
      errors: {
        invalid_date: 'Gib ein gültiges Datum für den ersten Tag deiner letzten Periode ein.',
        future_date: 'Dieses Datum liegt in der Zukunft. Wähle den ersten Tag deiner letzten Periode (heute oder früher).',
        invalid_cycle: 'Die Zykluslänge muss eine ganze Zahl zwischen 21 und 45 Tagen sein.',
        invalid_period: 'Die Periodenlänge muss eine ganze Zahl zwischen 2 und 10 Tagen sein.',
        invalid_today: 'Das heutige Datum deines Geräts konnte nicht gelesen werden.'
      }
    }
  };

  function fill(str, map) {
    return String(str).replace(/\{(\w+)\}/g, function (m, k) { return map[k] !== undefined ? map[k] : m; });
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function formatDate(iso, locale) {
    var ms = window.YayikaFase.parseISODate(iso);
    try {
      return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(ms));
    } catch (e) {
      return iso;
    }
  }

  function init() {
    var F = window.YayikaFase;
    var form = document.getElementById('fase-form');
    if (!F || !form) return;
    var lang = (document.documentElement.lang || 'es').slice(0, 2).toLowerCase();
    var L = TEXT[lang] || TEXT.es;
    var start = document.getElementById('fc-start');
    var cycle = document.getElementById('fc-cycle');
    var period = document.getElementById('fc-period');
    var out = document.getElementById('fc-result');
    var err = document.getElementById('fc-error');

    start.max = F.todayISO();

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      err.textContent = '';
      err.hidden = true;
      out.textContent = '';
      out.hidden = true;

      var r = F.calculate({
        lastPeriodStart: start.value,
        cycleLength: cycle.value,
        periodLength: period.value,
        today: F.todayISO()
      });

      if (!r.ok) {
        err.textContent = L.errors[r.error] || L.errors.invalid_date;
        err.hidden = false;
        var focusEl = r.error === 'invalid_cycle' ? cycle : r.error === 'invalid_period' ? period : start;
        focusEl.focus();
        return;
      }

      var card = el('div', 'fc-card fc-phase-' + r.phase);
      card.appendChild(el('p', 'fc-day', fill(L.day, { day: r.cycleDay })));
      var ph = el('p', 'fc-phase');
      ph.appendChild(el('span', 'fc-phase-label', L.phase + L.colon));
      ph.appendChild(el('strong', null, L.phases[r.phase]));
      card.appendChild(ph);
      var when = r.daysUntilNextPeriod === 1 ? L.inOneDay : fill(L.inDays, { n: r.daysUntilNextPeriod });
      card.appendChild(el('p', 'fc-next', fill(L.next, { date: formatDate(r.nextPeriod, L.locale), when: when })));
      if (r.wrapped) card.appendChild(el('p', 'fc-note', L.wrapped));
      if (r.overlap) card.appendChild(el('p', 'fc-note', L.overlap));

      card.appendChild(el('h3', 'fc-tips-title', L.tipsTitle));
      var ul = el('ul', 'fc-tips');
      L.tips[r.phase].forEach(function (tip, i) {
        var li = el('li');
        li.appendChild(el('strong', null, L.labels[i] + L.colon));
        li.appendChild(document.createTextNode(tip));
        ul.appendChild(li);
      });
      card.appendChild(ul);

      out.appendChild(card);
      out.hidden = false;
      out.focus();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
