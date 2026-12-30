/* ============================================================
   Yayika — Consentimientos separados (aviso de privacidad v3.0)
   Cuatro permisos independientes que la usuaria da o retira cuando quiera:
     salud      guardar su ciclo, síntomas y ánimo
     ia         mandar sus mensajes y su contexto a la IA (Groq u OpenAI)
     finanzas   usar sus movimientos para los consejos de dinero con IA
     marketing  recibir correos y avisos de promociones
   Se guardan en yayika_consents (una fila por permiso, solo la dueña la ve).
   Las funciones del servidor vuelven a revisar el permiso: esto es la cara
   visible, no la única barrera.
   ============================================================ */
(function () {
  var VERSION = '3.0';
  var PURPOSES = ['salud', 'ia', 'finanzas', 'marketing'];
  var T = {
    es: {
      title: 'Tus permisos', intro: 'Tú decides qué hace Yayika con tus datos. Puedes cambiarlo cuando quieras en Mis datos.',
      salud_t: 'Datos de salud', salud_d: 'Guardar tu ciclo, síntomas y estado de ánimo para darte tu calendario y tus fases.',
      ia_t: 'Asistente con IA', ia_d: 'Mandar tus mensajes y, si diste el permiso de salud, tu fase del ciclo a nuestro proveedor de IA (Groq u OpenAI) para responderte. No se usan para entrenar modelos.',
      finanzas_t: 'Finanzas con IA', finanzas_d: 'Usar tus ingresos y gastos para los consejos de dinero personalizados.',
      marketing_t: 'Promociones', marketing_d: 'Recibir correos y avisos con novedades y ofertas.',
      accept: 'Guardar', cancel: 'Ahora no', more: 'Más detalles', saved: 'Permisos guardados', error: 'No pude guardar tus permisos. Intenta de nuevo.',
      need_ia: 'Para hablar con Laura con IA necesito tu permiso de "Asistente con IA". Mientras, te respondo con consejos generales.',
      need_salud: 'Para guardar tu ciclo y tu ánimo necesito tu permiso de "Datos de salud".',
      login: 'Inicia sesión para elegir tus permisos.'
    },
    en: {
      title: 'Your permissions', intro: 'You decide what Yayika does with your data. You can change this anytime in My data.',
      salud_t: 'Health data', salud_d: 'Store your cycle, symptoms and mood to build your calendar and phases.',
      ia_t: 'AI assistant', ia_d: 'Send your messages and, if you allowed health data, your cycle phase to our AI provider (Groq or OpenAI) to answer you. They are not used to train models.',
      finanzas_t: 'AI finance', finanzas_d: 'Use your income and expenses for personalized money tips.',
      marketing_t: 'Promotions', marketing_d: 'Receive emails and notices with news and offers.',
      accept: 'Save', cancel: 'Not now', more: 'More details', saved: 'Permissions saved', error: "I couldn't save your permissions. Please try again.",
      need_ia: 'To chat with Laura using AI I need your "AI assistant" permission. Meanwhile, here are some general tips.',
      need_salud: 'To save your cycle and mood I need your "Health data" permission.',
      login: 'Sign in to choose your permissions.'
    },
    pt: {
      title: 'Suas permissões', intro: 'Você decide o que a Yayika faz com seus dados. Pode mudar quando quiser em Meus dados.',
      salud_t: 'Dados de saúde', salud_d: 'Guardar seu ciclo, sintomas e humor para montar seu calendário e suas fases.',
      ia_t: 'Assistente com IA', ia_d: 'Enviar suas mensagens e, se você permitiu os dados de saúde, sua fase do ciclo ao nosso provedor de IA (Groq ou OpenAI) para te responder. Não são usados para treinar modelos.',
      finanzas_t: 'Finanças com IA', finanzas_d: 'Usar suas receitas e despesas para dicas de dinheiro personalizadas.',
      marketing_t: 'Promoções', marketing_d: 'Receber e-mails e avisos com novidades e ofertas.',
      accept: 'Salvar', cancel: 'Agora não', more: 'Mais detalhes', saved: 'Permissões salvas', error: 'Não consegui salvar suas permissões. Tente de novo.',
      need_ia: 'Para conversar com a Laura usando IA, preciso da sua permissão de "Assistente com IA". Enquanto isso, aqui vão dicas gerais.',
      need_salud: 'Para guardar seu ciclo e seu humor, preciso da sua permissão de "Dados de saúde".',
      login: 'Entre na sua conta para escolher suas permissões.'
    },
    fr: {
      title: 'Tes autorisations', intro: 'Tu décides de ce que Yayika fait de tes données. Tu peux changer d\'avis à tout moment dans Mes données.',
      salud_t: 'Données de santé', salud_d: 'Enregistrer ton cycle, tes symptômes et ton humeur pour ton calendrier et tes phases.',
      ia_t: 'Assistante IA', ia_d: 'Envoyer tes messages et, si tu as autorisé les données de santé, ta phase du cycle à notre fournisseur d\'IA (Groq ou OpenAI) pour te répondre. Ils ne servent pas à entraîner des modèles.',
      finanzas_t: 'Finances avec IA', finanzas_d: 'Utiliser tes revenus et dépenses pour des conseils d\'argent personnalisés.',
      marketing_t: 'Promotions', marketing_d: 'Recevoir des e-mails et des avis avec nouveautés et offres.',
      accept: 'Enregistrer', cancel: 'Pas maintenant', more: 'Plus de détails', saved: 'Autorisations enregistrées', error: 'Je n\'ai pas pu enregistrer tes autorisations. Réessaie.',
      need_ia: 'Pour parler avec Laura grâce à l\'IA, j\'ai besoin de ton autorisation « Assistante IA ». En attendant, voici des conseils généraux.',
      need_salud: 'Pour enregistrer ton cycle et ton humeur, j\'ai besoin de ton autorisation « Données de santé ».',
      login: 'Connecte-toi pour choisir tes autorisations.'
    },
    de: {
      title: 'Deine Einwilligungen', intro: 'Du entscheidest, was Yayika mit deinen Daten macht. Du kannst das jederzeit unter Meine Daten ändern.',
      salud_t: 'Gesundheitsdaten', salud_d: 'Deinen Zyklus, Symptome und deine Stimmung speichern, um deinen Kalender und deine Phasen zu erstellen.',
      ia_t: 'KI-Assistentin', ia_d: 'Deine Nachrichten und, wenn du Gesundheitsdaten erlaubt hast, deine Zyklusphase an unseren KI-Anbieter (Groq oder OpenAI) senden, um dir zu antworten. Sie werden nicht zum Training von Modellen genutzt.',
      finanzas_t: 'Finanzen mit KI', finanzas_d: 'Deine Einnahmen und Ausgaben für persönliche Geldtipps nutzen.',
      marketing_t: 'Werbung', marketing_d: 'E-Mails und Hinweise mit Neuigkeiten und Angeboten erhalten.',
      accept: 'Speichern', cancel: 'Jetzt nicht', more: 'Mehr Details', saved: 'Einwilligungen gespeichert', error: 'Ich konnte deine Einwilligungen nicht speichern. Bitte versuch es noch einmal.',
      need_ia: 'Um mit Laura per KI zu chatten, brauche ich deine Einwilligung „KI-Assistentin“. Bis dahin hier allgemeine Tipps.',
      need_salud: 'Um deinen Zyklus und deine Stimmung zu speichern, brauche ich deine Einwilligung „Gesundheitsdaten“.',
      login: 'Melde dich an, um deine Einwilligungen zu wählen.'
    }
  };
  var CONSENT_PAGE = { es: '/consentimiento.html', en: '/consentimiento-en.html', pt: '/consentimiento-pt.html', fr: '/consentimiento-fr.html', de: '/consentimiento-de.html' };

  var state = { loaded: false, granted: {}, userId: null, loading: null };

  function lang() { var l = (typeof currentLang !== 'undefined' && currentLang) || document.documentElement.lang || 'es'; l = String(l).slice(0, 2); return T[l] ? l : 'es'; }
  function tr(k) { return T[lang()][k] || T.es[k] || k; }
  function client() { return (typeof supabase !== 'undefined' && supabase && supabase.from) ? supabase : null; }
  function uid() { return (typeof currentUser !== 'undefined' && currentUser && currentUser.id) || null; }

  function load(force) {
    var c = client(), u = uid();
    if (!c || !u) return Promise.resolve(false);
    if (state.loaded && !force && state.userId === u) return Promise.resolve(true);
    if (state.loading && !force) return state.loading;
    state.loading = c.from('yayika_consents').select('purpose, granted').eq('user_id', u).then(function (res) {
      state.loading = null;
      if (res.error) { console.warn('[consent] no pude leer permisos:', res.error.message); return false; }
      state.granted = {}; (res.data || []).forEach(function (r) { state.granted[r.purpose] = !!r.granted; });
      state.loaded = true; state.userId = u; return true;
    });
    return state.loading;
  }

  function has(p) { return state.userId === uid() && state.granted[p] === true; }

  function set(changes) {
    var c = client(), u = uid();
    if (!c || !u) return Promise.resolve(false);
    var now = new Date().toISOString();
    var rows = Object.keys(changes).filter(function (p) { return PURPOSES.indexOf(p) >= 0; }).map(function (p) {
      return { user_id: u, purpose: p, granted: !!changes[p], version: VERSION, source: 'web', updated_at: now };
    });
    if (!rows.length) return Promise.resolve(true);
    return c.from('yayika_consents').upsert(rows, { onConflict: 'user_id,purpose' }).then(function (res) {
      if (res.error) { console.warn('[consent] no pude guardar:', res.error.message); return false; }
      rows.forEach(function (r) { state.granted[r.purpose] = r.granted; }); state.userId = u; state.loaded = true;
      try { document.dispatchEvent(new CustomEvent('yayika:consent', { detail: Object.assign({}, state.granted) })); } catch (e) {}
      return true;
    });
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }

  // Ventana para pedir permisos. Las casillas empiezan SIN marcar: el permiso
  // tiene que ser un acto claro de la usuaria (RGPD art. 7 y 9, LGPD art. 11).
  function ask(purposes) {
    return new Promise(function (resolve) {
      if (!uid()) { alert(tr('login')); resolve(false); return; }
      var old = document.getElementById('yk-consent-modal'); if (old) old.remove();
      var wrap = document.createElement('div');
      wrap.id = 'yk-consent-modal';
      wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'yk-consent-title');
      wrap.style.cssText = 'position:fixed;inset:0;background:rgba(20,12,35,.55);display:flex;align-items:center;justify-content:center;z-index:100000;padding:16px';
      var rows = purposes.map(function (p) {
        return '<label style="display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-bottom:1px solid rgba(124,92,191,.15);cursor:pointer">' +
          '<input type="checkbox" data-purpose="' + p + '"' + (has(p) ? ' checked' : '') + ' style="margin-top:3px;width:18px;height:18px;flex-shrink:0">' +
          '<span><strong style="display:block;font-size:14px">' + esc(tr(p + '_t')) + '</strong><span style="font-size:13px;opacity:.8">' + esc(tr(p + '_d')) + '</span></span></label>';
      }).join('');
      wrap.innerHTML = '<div style="background:var(--card,#fff);color:var(--texto,#2C2240);max-width:440px;width:100%;border-radius:16px;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.25);font-family:inherit">' +
        '<h2 id="yk-consent-title" style="font-size:19px;margin:0 0 6px">' + esc(tr('title')) + '</h2>' +
        '<p style="font-size:13px;opacity:.8;margin:0 0 8px">' + esc(tr('intro')) + '</p>' + rows +
        '<p style="font-size:12px;margin:10px 0 0"><a href="' + CONSENT_PAGE[lang()] + '" target="_blank" rel="noopener" style="color:inherit">' + esc(tr('more')) + '</a></p>' +
        '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px">' +
        '<button type="button" data-act="cancel" style="background:transparent;border:1px solid rgba(124,92,191,.4);color:inherit;padding:9px 18px;border-radius:999px;cursor:pointer">' + esc(tr('cancel')) + '</button>' +
        '<button type="button" data-act="ok" style="background:#7C5CBF;color:#fff;border:none;padding:9px 20px;border-radius:999px;cursor:pointer">' + esc(tr('accept')) + '</button></div></div>';
      document.body.appendChild(wrap);
      function close(v) { wrap.remove(); document.removeEventListener('keydown', onKey); resolve(v); }
      function onKey(e) { if (e.key === 'Escape') close(false); }
      document.addEventListener('keydown', onKey);
      wrap.addEventListener('click', function (e) {
        var act = e.target && e.target.getAttribute && e.target.getAttribute('data-act');
        if (e.target === wrap || act === 'cancel') { close(false); return; }
        if (act === 'ok') {
          var changes = {};
          wrap.querySelectorAll('input[data-purpose]').forEach(function (i) { changes[i.getAttribute('data-purpose')] = i.checked; });
          set(changes).then(function (ok) {
            // Si no se pudo guardar, se avisa y se cierra (no se queda la ventana
            // abierta bloqueando a Laura o al registro): cuenta como 'no'.
            if (!ok) { alert(tr('error')); close(false); return; }
            close(purposes.every(function (p) { return changes[p]; }));
          });
        }
      });
      var first = wrap.querySelector('input'); if (first) first.focus();
    });
  }

  // ensure: devuelve true si ya están todos los permisos. Si interactive, los
  // pide en una ventana; si no, solo responde (para llamadas automáticas).
  function ensure(purposes, interactive) {
    return load().then(function () {
      if (purposes.every(has)) return true;
      if (!interactive) return false;
      return ask(purposes.filter(function (p) { return !has(p); }));
    });
  }

  // Panel para Mis datos: una casilla por permiso, se guarda al cambiar.
  function renderSettings(el) {
    if (!el) return;
    load(true).then(function () {
      el.innerHTML = '<p style="font-size:13px;opacity:.8;margin:0 0 6px">' + esc(tr('intro')) + '</p>' + PURPOSES.map(function (p) {
        return '<label style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;cursor:pointer"><input type="checkbox" data-purpose="' + p + '"' + (has(p) ? ' checked' : '') +
          ' style="margin-top:3px;width:18px;height:18px"><span><strong style="display:block;font-size:14px">' + esc(tr(p + '_t')) + '</strong><span style="font-size:12px;opacity:.75">' + esc(tr(p + '_d')) + '</span></span></label>';
      }).join('') + '<p style="font-size:12px;margin:6px 0 0"><a href="' + CONSENT_PAGE[lang()] + '" target="_blank" rel="noopener" style="color:inherit">' + esc(tr('more')) + '</a></p>';
      el.querySelectorAll('input[data-purpose]').forEach(function (i) {
        i.addEventListener('change', function () {
          var ch = {}; ch[i.getAttribute('data-purpose')] = i.checked;
          set(ch).then(function (ok) { if (!ok) { i.checked = !i.checked; alert(tr('error')); } else if (typeof showToast === 'function') { showToast(tr('saved')); } });
        });
      });
    });
  }

  window.YayikaConsent = { load: load, has: has, set: set, ask: ask, ensure: ensure, renderSettings: renderSettings, text: tr, PURPOSES: PURPOSES, VERSION: VERSION };
})();
