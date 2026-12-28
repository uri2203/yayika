/* ============================================================
   Yayika — app.js
   Core: Supabase Auth + DB + XP system + Stripe + Analytics
   ============================================================ */

// --- Analytics Helper ---
function track(event, props = {}) {
  if (typeof plausible !== 'undefined') {
    plausible(event, { props });
  }
}

// AI Edge Functions require a real user session. Return the session token when
// available; the anon key is returned only so callers can keep their local
// fallback when the server rejects the request with 401.
async function yayikaUserToken() {
  try {
    if (typeof supabase === 'undefined' || !supabase?.auth?.getSession) {
      return typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : '';
    }
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || (typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : '');
  } catch (e) {
    return typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : '';
  }
}

// --- Global Error Logging ---
window.addEventListener('error', e => {
  track('JS Error', { message: e.message, file: e.filename || 'unknown' });
});

window.addEventListener('unhandledrejection', e => {
  track('JS Error', { message: 'Unhandled: ' + (e.reason?.message || e.reason || 'unknown'), file: 'promise' });
});

function appT(key) {
  try { if (typeof t === 'function') return t(key); } catch(e) {}
  const lang = (typeof currentLang !== 'undefined' ? currentLang : 'es') || 'es';
  const fallback = { 
    celebration_checkin_done: 'Check-in completado',
    celebration_day_start: '¡Hoy empieza bien',
    celebration_selfcare: 'Auto-cuidado registrado',
    celebration_streak_3: 'Racha de 3 días',
    celebration_streak_3_sub: 'Constancia',
    celebration_streak_7: 'Racha de 7 días',
    celebration_streak_7_sub: '¡Una semana completa!',
    celebration_streak_14: '14 días seguidos',
    celebration_streak_14_sub: 'Eres increíble',
    celebration_streak_30: '30 días de racha',
    celebration_streak_30_sub: 'Leyenda',
    celebration_challenge_done: 'Reto completado',
    celebration_challenge_sub: '¡Bien hecho!',
    celebration_reward: 'Recompensa sorpresa',
    celebration_unlock: 'Contenido desbloqueado',
    celebration_xp_gained: 'XP ganado',
    celebration_badge_unlocked: 'Badge desbloqueado',
    celebration_error_day: 'Error al completar día',
    challenge_no_screens: 'Descansa 20 min sin pantallas',
    challenge_new_project: 'Empieza un proyecto nuevo hoy',
    challenge_move_body: 'Muévete 15 minutos',
    challenge_hydrate: 'Bebe 2L de agua hoy',
    challenge_morning: 'Rutina matutina de 10 min',
    challenge_journal: 'Escribe en tu diario',
    challenge_social: 'Conecta con una amiga',
    challenge_financial: 'Revisa tu presupuesto',
    challenge_creative: 'Dedica 30 min a algo creativo',
    challenge_rest: 'Toma una siesta de 20 min',
    challenge_nature: 'Sal al aire libre 15 min',
    challenge_mindful: 'Medita 10 minutos',
    challenge_learn: 'Aprende algo nuevo hoy',
    challenge_gratitude: 'Escribe 3 cosas por las que estás agradecida',
    challenge_sleep: 'Duérmete antes de las 11pm',
    challenge_nourish: 'Cocina algo saludable',
    challenge_plan: 'Planifica tu semana',
    challenge_delegate: 'Delega una tarea',
    challenge_celebrate: 'Celebra un logro pequeño',
    challenge_invest: 'Investiga una opción de inversión',
    challenge_network: 'Asiste a un evento de networking',
    challenge_course: 'Avanza en tu curso Yayika',
    challenge_reflect: 'Reflexiona sobre tus metas',
    challenge_give: 'Regala algo sin esperar nada',
    challenge_boundary: 'Di que no a algo que no quieres',
    challenge_save: 'Ahorra un porcentaje de hoy',
    challenge_herbal_tea: 'Toma té caliente y respira 5 min',
    challenge_sleep_8h: 'Duerme al menos 8 horas esta noche',
    challenge_mirror_affirmation: 'Dite algo bonito al espejo',
    challenge_music_dance: 'Escoge tu música favorita y baila 3 min',
    challenge_walk_30min: 'Sal a caminar 30 min',
    challenge_try_new: 'Prueba algo que nunca has hecho',
    challenge_plan_week_goals: 'Planifica tus metas de la semana',
    challenge_reconnect: 'Conecta con alguien que no habías visto en rato',
    challenge_organize_workspace: 'Organiza tu espacio de trabajo',
    challenge_important_convo: 'Ten una conversación importante hoy',
    challenge_share_achievement: 'Comparte un logro en tu círculo',
    challenge_negotiate: 'Negocia algo esta semana',
    challenge_share_pride: 'Publica algo que te enorgullezca',
    challenge_make_presentation: 'Haz una presentación o pitch',
    challenge_invite_coffee: 'Invita a alguien a tomar café',
    challenge_declutter: 'Organiza tu espacio y deshazte de lo que no sirve',
    challenge_say_no: 'Di no a algo que no te sirve',
    challenge_healthy_meal: 'Prepara comida saludable para mañana',
    challenge_review_budget: 'Revisa tu presupuesto semanal',
    challenge_creative_15min: 'Haz una actividad creativa 15 min',
    log_completed_module: 'Completó Módulo',
    log_registered_phase: 'Registró fase',
    log_energy_mood: 'con energía',
    log_registered_cycle: 'Registró datos de ciclo',
    log_joined_circle: 'Se unió a un círculo',
    log_completed_challenge: 'Completó',
    log_reflection: 'Escribió reflexión',
    install_platform_iphone: 'Para iPhone/iPad',
    install_platform_android: 'Para Android',
    install_tip_iphone: '📱 Toca instalar para ver instrucciones',
    install_tip_android: '📱 Android: toca instalar y acepta',
    install_already: 'Ya la tienes ✨',
    install_already_sub: 'Tu app de bienestar para mujeres. Toca abrirla.',
    checkout_coming_soon: 'Pronto estarán disponibles los planes de membresía.',
    error_plan_invalid: 'Plan no válido',
    xp_label: 'XP',
    install_success: 'App instalada correctamente',
    error_product_unavailable: 'Producto no disponible',
    error_plan_unavailable: 'Plan no disponible',
  };
  return fallback[key] || key;
}

// --- Configuración ---
const SUPABASE_URL = 'https://odbhxiymteppgaqqdsoy.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9kYmh4aXltdGVwcGdhcXFkc295Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAwOTc1NjUsImV4cCI6MjA5NTY3MzU2NX0.-AMG1zoszc05NJjAkXmm7kCZJuN3RA2OIzZRs221gkc';

// Inicializar Supabase (cargado desde CDN en HTML)
// La libreria de la CDN (@supabase/supabase-js@2) ahora se declara como
// `var supabase` global; con `let supabase` aqui el navegador marcaba
// "Identifier 'supabase' has already been declared" y app.js no corria (sin
// initSupabase en modulos y portal). Se guarda la libreria y se usa una sola
// variable: primero la libreria, despues el cliente. El cliente conserva
// createClient para los scripts que crean su propio cliente con
// window.supabase.createClient.
var YAYIKA_SUPABASE_LIB = (typeof window !== 'undefined' && window.supabase && typeof window.supabase.createClient === 'function') ? window.supabase : null;
var supabase = null;
// El cliente se crea en cuanto carga app.js (antes se creaba en initSupabase),
// para que `if (!supabase)` y window.supabase.createClient sigan funcionando
// en todos los scripts.
if (YAYIKA_SUPABASE_LIB) {
  try {
    supabase = YAYIKA_SUPABASE_LIB.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    if (typeof supabase.createClient !== 'function') supabase.createClient = YAYIKA_SUPABASE_LIB.createClient.bind(YAYIKA_SUPABASE_LIB);
  } catch (e) { supabase = null; }
}
let currentUser = null;

function initSupabase() {
  if (supabase && supabase.auth) return true; // ya iniciado al cargar app.js
  const lib = YAYIKA_SUPABASE_LIB || ((window.supabase && typeof window.supabase.createClient === 'function') ? window.supabase : null);
  if (!lib) return false;
  YAYIKA_SUPABASE_LIB = lib;
  supabase = lib.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  if (typeof supabase.createClient !== 'function') supabase.createClient = lib.createClient.bind(lib);
  try { window.supabase = supabase; } catch (e) {}
  return true;
}

// ============================================================
// AUTH
// ============================================================

async function signUp(email, password, fullName) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } }
  });
  if (error) throw error;
  
  // Send welcome email (non-blocking). When email confirmation is enabled
  // there is no session yet; the function validates user_id + email against
  // the recently created account. With a session, it only sends to itself.
  if (data && data.user) {
    const token = data.session?.access_token || SUPABASE_ANON_KEY;
    fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'welcome',
        to: email,
        user_id: data.user.id,
        name: fullName || email.split('@')[0],
        lang: (typeof currentLang !== 'undefined' && currentLang) || 'es',
      }),
    }).catch(() => {});
  }

  // Analytics
  track('Signup', { method: 'email' });

  // Profile auto-created by trigger; show confirmation message
  if (data && !data.session) {
    return { ...data, message: typeof t === 'function' ? t('signup_confirm_email') : 'Te enviamos un correo de confirmación. Revisa tu bandeja de entrada.' };
  }
  return data;
}

async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });
  if (error) throw error;
  currentUser = data.user;
  // Load profile
  const { data: profile } = await supabase
    .from('yayika_profiles')
    .select('id, full_name')
    .eq('id', currentUser.id)
    .maybeSingle();
  if (profile) currentUser.profile = profile;
  track('Login', { method: 'email' });
  // Check subscription status (grace period, suspended, etc.)
  checkSubscriptionOnLogin().catch(() => {});
  return data;
}

async function signOut() {
  await supabase.auth.signOut();
  track('Logout');
  currentUser = null;
}

async function getSession() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    currentUser = session.user;
    const { data: profile } = await supabase
      .from('yayika_profiles')
      .select('id, full_name')
      .eq('id', currentUser.id)
      .maybeSingle();
    if (profile) currentUser.profile = profile;
  }
  // Check subscription status on session restore
  if (currentUser) checkSubscriptionOnLogin().catch(() => {});
  return session;
}

// ============================================================
// PROGRESS (XP, Level, Streak)
// ============================================================

async function getProgress() {
  const { data, error } = await supabase
    .from('yayika_progress')
    .select('*')
    .eq('user_id', currentUser.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function addXP(amount) {
  // Usar la función de DB para consistencia
  const { data, error } = await supabase.rpc('yayika_add_xp', {
    p_user_id: currentUser.id,
    p_xp: amount
  });
  if (error) throw error;
  return data;
}

async function updateStreak() {
  const { error } = await supabase.rpc('yayika_update_streak', {
    p_user_id: currentUser.id
  });

}

// ============================================================
// MODULES
// ============================================================

async function completeModule(moduleNumber, xpEarned) {
  // Insertar completación (ignore si ya existe)
  const { error } = await supabase
    .from('yayika_module_completions')
    .upsert({
      user_id: currentUser.id,
      module_number: moduleNumber,
      xp_earned: xpEarned,
      completed_at: new Date().toISOString()
    }, { onConflict: 'user_id,module_number' });

  if (error) throw error;

  // Actualizar módulo actual en progress
  await supabase
    .from('yayika_progress')
    .update({ current_module: Math.min(moduleNumber + 1, 5) })
    .eq('user_id', currentUser.id);

  // Agregar XP
  const newXP = await addXP(xpEarned);

  // Log de actividad
  await logActivity('module_complete', `${appT('log_completed_module')} ${moduleNumber}`, xpEarned);

  return newXP;
}

async function getModuleCompletions() {
  const { data, error } = await supabase
    .from('yayika_module_completions')
    .select('*')
    .eq('user_id', currentUser.id);
  if (error) throw error;
  return data;
}

// ============================================================
// DAILY CHECKS
// ============================================================

async function saveDailyCheck(phase, feeling, taskPlan, xpEarned) {
  const { error } = await supabase
    .from('yayika_daily_checks')
    .insert({
      user_id: currentUser.id,
      phase,
      feeling,
      task_plan: taskPlan,
      xp_earned: xpEarned
    });
  if (error) throw error;
  await addXP(xpEarned);
  await logActivity('daily_check', `${appT('log_registered_phase')} ${phase}`, xpEarned);
}

// ============================================================
// EXERCISES
// ============================================================

async function saveExercise(moduleNumber, exerciseType, response, xpEarned) {
  const { error } = await supabase
    .from('yayika_exercise_responses')
    .insert({
      user_id: currentUser.id,
      module_number: moduleNumber,
      exercise_type: exerciseType,
      response,
      xp_earned: xpEarned
    });
  if (error) throw error;
  await addXP(xpEarned);
}

// ============================================================
// SAVED IDEAS
// ============================================================

async function saveIdea(ideaName, moduleNumber) {
  const { error } = await supabase
    .from('yayika_saved_ideas')
    .insert({
      user_id: currentUser.id,
      idea_name: ideaName,
      module_number: moduleNumber
    });
  if (error) throw error;
  await addXP(20);
}

async function getSavedIdeas() {
  const { data, error } = await supabase
    .from('yayika_saved_ideas')
    .select('*')
    .eq('user_id', currentUser.id);
  if (error) throw error;
  return data;
}

// ============================================================
// ACTIVITY LOG
// ============================================================

async function logActivity(type, detail, xp) {
  try {
    if (!currentUser || !supabase) return;
    await supabase
      .from('yayika_activity_log')
      .insert({
        // Columnas reales: action, details (medido en produccion el 25-dic).
        user_id: currentUser.id,
        action: type,
        details: detail
      });
  } catch (e) {}
}

// Las dos consultas de abajo pedian el perfil anidado:
//
//     .select('*, yayika_profiles(full_name, initials, avatar_color)')
//
// y SIEMPRE devolvian 400, por dos motivos distintos, los dos medidos contra
// produccion el 23-dic-2026:
//
//   1. No hay relacion (foreign key) entre yayika_activity_log / yayika_progress
//      y yayika_profiles, asi que PostgREST contesta
//      "PGRST200 Could not find a relationship". El anidado no puede funcionar
//      aunque se quite la columna que falta.
//   2. La columna 'initials' NO existe en yayika_profiles
//      ("42703 column yayika_profiles.initials does not exist").
//
// Como las dos hacian 'throw error', cualquiera que las cablease se encontraba
// la pantalla rota. Nadie las llamaba todavia, asi que no habia sintoma visible.
//
// Se resuelve trayendo los perfiles en una segunda consulta y uniendolos aqui.
// Se conserva la clave 'yayika_profiles' en el resultado para que quien las use
// reciba la forma que esperaba.

// Saca las iniciales del nombre, ya que la columna 'initials' no existe.
function inicialesDe(nombre) {
  const partes = String(nombre || '').trim().split(/s+/).filter(Boolean);
  if (!partes.length) return '··';
  const letras = partes.length === 1
    ? partes[0].slice(0, 2)
    : partes[0][0] + partes[partes.length - 1][0];
  return letras.toUpperCase();
}

// Trae los perfiles de una lista de user_id, indexados por user_id.
// Si falla (por ejemplo sin sesion, porque desde la migracion 020 los perfiles
// solo se leen con sesion iniciada) NO se tira la consulta entera: se devuelven
// las filas sin perfil, que es mejor que una pantalla en blanco.
async function perfilesPorUsuario(userIds) {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  if (!ids.length) return {};
  const { data, error } = await supabase
    .from('yayika_profiles')
    .select('user_id, full_name, avatar_color')
    .in('user_id', ids);
  if (error) {
    console.warn('[yayika] no se pudieron cargar los perfiles:', error.message);
    return {};
  }
  const indice = {};
  for (const perfil of data || []) {
    indice[perfil.user_id] = {
      full_name: perfil.full_name,
      avatar_color: perfil.avatar_color,
      initials: inicialesDe(perfil.full_name),
    };
  }
  return indice;
}

async function unirPerfiles(filas) {
  const indice = await perfilesPorUsuario((filas || []).map(f => f.user_id));
  return (filas || []).map(f => ({ ...f, yayika_profiles: indice[f.user_id] || null }));
}

async function getRecentActivity(limit = 20) {
  const { data, error } = await supabase
    .from('yayika_activity_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  // Nombres que usa el portal sobre las columnas reales (action, details).
  const filas = (data || []).map(f => ({
    ...f,
    activity_type: f.action,
    activity_detail: typeof f.details === 'string' ? f.details : (f.details && f.details.detail) || null
  }));
  return unirPerfiles(filas);
}

// ============================================================
// RANKING
// ============================================================

async function getRanking() {
  const { data, error } = await supabase
    .from('yayika_progress')
    .select('xp_total, user_id')
    .order('xp_total', { ascending: false })
    .limit(20);
  if (error) throw error;
  return unirPerfiles(data);
}

// ============================================================
// STRIPE CHECKOUT
// ============================================================

// Attach the Supabase user id to Stripe Payment Links. The webhook uses it to
// associate the payment with the right account even if the Stripe email differs.
function yayikaWithClientReference(link) {
  try {
    var userId = (typeof currentUser !== 'undefined' && currentUser && currentUser.id) || null;
    if (!userId) {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key || key.indexOf('sb-') !== 0 || key.indexOf('-auth-token') === -1) continue;
        try {
          var session = JSON.parse(localStorage.getItem(key));
          if (session && session.user && session.user.id) {
            userId = session.user.id;
            break;
          }
        } catch (e) {}
      }
    }
    if (!userId) return link;
    var url = new URL(link);
    url.searchParams.set('client_reference_id', userId);
    return url.toString();
  } catch (e) {
    return link;
  }
}

const STRIPE_PLANS = {
  semilla: { priceId: 'price_1TcbvF7nIcYtQjcNrU0V34qU', name: 'Semilla', price: 5, link: 'https://buy.stripe.com/eVqdR34ix4Hw3VEaNN1oI02', taxCode: 'txcd_10103000' },
  guerrera: { priceId: 'price_1TcbzT7nIcYtQjcNNDitMOYD', name: 'Guerrera', price: 10, link: 'https://buy.stripe.com/28E28l02hfmadwe7BB1oI03', taxCode: 'txcd_10103000' },
  diamante: { priceId: 'price_1Tcc1M7nIcYtQjcNR1QKoOoM', name: 'Diamante', price: 18, link: 'https://buy.stripe.com/7sY7sFcP3ei677Q7BB1oI04', taxCode: 'txcd_10103000' }
};

// Product tax codes for Stripe Dashboard
const PRODUCT_TAX_CODES = {
  membership: 'txcd_10103000',  // SaaS - personal use
  planner: 'txcd_10302000',    // Digital documents
  course: 'txcd_20060158',     // On demand online courses
  ebook: 'txcd_10302000'       // Digital books
};

async function createCheckoutSession(planKey) {
  const plan = STRIPE_PLANS[planKey];
  if (!plan) throw new Error(appT('error_plan_invalid'));
  
  window.location.href = yayikaWithClientReference(plan.link);
}

// ============================================================
// BILLING PORTAL — card, invoices and self-service cancellation (Stripe)
// ============================================================
async function openBillingPortal(btn) {
  const lang = (typeof currentLang !== 'undefined' && currentLang) || 'es';
  const msg = {
    opening: { es: 'Abriendo…', en: 'Opening…', pt: 'Abrindo…', fr: 'Ouverture…', de: 'Wird geöffnet…' },
    login: { es: 'Inicia sesión para gestionar tu membresía.', en: 'Log in to manage your membership.', pt: 'Entre na sua conta para gerenciar sua assinatura.', fr: 'Connecte-toi pour gérer ton abonnement.', de: 'Melde dich an, um deine Mitgliedschaft zu verwalten.' },
    noCustomer: { es: 'No encontramos un pago con Stripe en tu cuenta. Escríbenos a hola@yayika.com y lo resolvemos.', en: 'We could not find a Stripe payment on your account. Write to hola@yayika.com and we will fix it.', pt: 'Não encontramos um pagamento Stripe na sua conta. Escreva para hola@yayika.com e resolvemos.', fr: 'Nous n\'avons trouvé aucun paiement Stripe sur ton compte. Écris à hola@yayika.com et on s\'en occupe.', de: 'Wir haben keine Stripe-Zahlung in deinem Konto gefunden. Schreib an hola@yayika.com und wir kümmern uns darum.' },
    error: { es: 'No pudimos abrir la gestión de tu membresía. Escríbenos a hola@yayika.com para cancelar o cambiar tu plan.', en: 'We could not open your membership settings. Write to hola@yayika.com to cancel or change your plan.', pt: 'Não conseguimos abrir o gerenciamento da sua assinatura. Escreva para hola@yayika.com para cancelar ou mudar seu plano.', fr: 'Impossible d\'ouvrir la gestion de ton abonnement. Écris à hola@yayika.com pour annuler ou changer de formule.', de: 'Die Mitgliedschaftsverwaltung konnte nicht geöffnet werden. Schreib an hola@yayika.com, um zu kündigen oder den Plan zu ändern.' }
  };
  const pick = (k) => msg[k][lang] || msg[k].es;
  const original = btn ? btn.textContent : '';
  try {
    if (!supabase) throw new Error('no client');
    const { data } = await supabase.auth.getSession();
    const token = data && data.session && data.session.access_token;
    if (!token) { alert(pick('login')); return; }
    if (btn) { btn.disabled = true; btn.textContent = pick('opening'); }
    const res = await fetch(SUPABASE_URL + '/functions/v1/billing-portal', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + token, 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ return_url: window.location.href })
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body && typeof body.url === 'string' && body.url.indexOf('https://billing.stripe.com/') === 0) {
      window.location.href = body.url;
      return;
    }
    alert(body && body.code === 'no_customer' ? pick('noCustomer') : pick('error'));
  } catch (e) {
    alert(pick('error'));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = original; }
  }
}
window.openBillingPortal = openBillingPortal;

async function getSubscription() {
  const { data, error } = await supabase
    .from('yayika_subscriptions')
    .select('*')
    .eq('user_id', currentUser.id)
    .in('status', ['active', 'trialing'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle(); // sin membresia no es error (antes daba 406 en cada carga)
  if (error && error.code !== 'PGRST116') throw error;
  if (data?.current_period_end) {
    const periodEnd = new Date(data.current_period_end).getTime();
    if (Number.isFinite(periodEnd) && periodEnd <= Date.now()) return null;
  }
  return data;
}

// ============================================================
// SUBSCRIPTION STATUS CHECK (with grace period support)
// ============================================================

async function getSubscriptionStatus() {
  if (!currentUser || !supabase) return { status: 'none' };

  const { data: sub, error } = await supabase
    .from('yayika_subscriptions')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !sub) return { status: 'none' };

  const plan = sub.plan || sub.plan_id;

  // Active (or in a Stripe trial) — require the paid period to still be valid.
  if (sub.status === 'active' || sub.status === 'trialing') {
    if (sub.current_period_end) {
      const periodEnd = new Date(sub.current_period_end).getTime();
      if (Number.isFinite(periodEnd) && periodEnd <= Date.now()) {
        return { status: 'suspended', plan, subscription: sub };
      }
    }
    return { status: 'active', plan, subscription: sub };
  }

  // Past due - check grace period
  if (sub.status === 'past_due') {
    const graceEnd = sub.grace_period_end ? new Date(sub.grace_period_end) : null;
    const now = new Date();

    if (graceEnd && now < graceEnd) {
      // Still in grace period
      const daysLeft = Math.ceil((graceEnd - now) / (1000 * 60 * 60 * 24));
      return {
        status: 'grace_period',
        plan,
        daysLeft: daysLeft,
        gracePeriodEnd: sub.grace_period_end,
        subscription: sub,
      };
    } else {
      // Grace period expired - suspended
      return { status: 'suspended', plan, subscription: sub };
    }
  }

  // Cancelled
  if (sub.status === 'cancelled') {
    return { status: 'cancelled', plan, subscription: sub };
  }

  return { status: sub.status, plan, subscription: sub };
}

function renderSuspensionNotice(statusData) {
  if (!statusData || statusData.status === 'active' || statusData.status === 'none') return '';

  const lang = currentLang || 'es';

  const i18n = {
    grace_title: {
      es: 'Tu pago está pendiente',
      en: 'Your payment is pending',
      pt: 'Seu pagamento está pendente',
      fr: 'Votre paiement est en attente',
      de: 'Ihre Zahlung steht aus',
    },
    grace_message: {
      es: 'Tu membresía {plan} tiene un pago pendiente. Tienes {days} días para actualizar tu método de pago antes de que se suspenda el acceso.',
      en: 'Your {plan} membership has a pending payment. You have {days} days to update your payment method before access is suspended.',
      pt: 'Sua assinatura {plan} tem um pagamento pendente. Você tem {days} dias para atualizar seu método de pagamento antes que o acesso seja suspenso.',
      fr: 'Votre adhésion {plan} a un paiement en attente. Vous avez {days} jours pour mettre à jour votre moyen de paiement avant la suspension.',
      de: 'Ihre {plan}-Mitgliedschaft hat eine ausstehende Zahlung. Sie haben {days} Tage, um Ihre Zahlungsmethode zu aktualisieren, bevor der Zugang gesperrt wird.',
    },
    grace_cta: {
      es: 'Actualizar método de pago',
      en: 'Update payment method',
      pt: 'Atualizar método de pagamento',
      fr: 'Mettre à jour le moyen de paiement',
      de: 'Zahlungsmethode aktualisieren',
    },
    suspended_title: {
      es: 'Membresía suspendida',
      en: 'Membership suspended',
      pt: 'Assinatura suspensa',
      fr: 'Adhésion suspendue',
      de: 'Mitgliedschaft suspendiert',
    },
    suspended_message: {
      es: 'Tu acceso ha sido suspendido por falta de pago. Reactiva tu membresía para recuperar el acceso completo.',
      en: 'Your access has been suspended due to non-payment. Reactivate your membership to restore full access.',
      pt: 'Seu acesso foi suspenso por falta de pagamento. Reative sua assinatura para restaurar o acesso completo.',
      fr: 'Votre accès a été suspendu pour non-paiement. Réactivez votre adhésion pour retrouver un accès complet.',
      de: 'Ihr Zugang wurde wegen Zahlungsausfall gesperrt. Reaktivieren Sie Ihre Mitgliedschaft für vollen Zugang.',
    },
    suspended_cta: {
      es: 'Reactivar membresía',
      en: 'Reactivate membership',
      pt: 'Reativar assinatura',
      fr: 'Réactiver l\'adhésion',
      de: 'Mitgliedschaft reaktivieren',
    },
    cancelled_title: {
      es: 'Membresía cancelada',
      en: 'Membership cancelled',
      pt: 'Assinatura cancelada',
      fr: 'Adhésion annulée',
      de: 'Mitgliedschaft gekündigt',
    },
    cancelled_message: {
      es: 'Tu membresía ha sido cancelada. Puedes reenrollarte en cualquier momento.',
      en: 'Your membership has been cancelled. You can re-enroll at any time.',
      pt: 'Sua assinatura foi cancelada. Você pode se reinscrever a qualquer momento.',
      fr: 'Votre adhésion a été annulée. Vous pouvez vous réinscrire à tout moment.',
      de: 'Ihre Mitgliedschaft wurde gekündigt. Sie können sich jederzeit erneut anmelden.',
    },
  };

  const t = (key) => (i18n[key] && i18n[key][lang]) || (i18n[key] && i18n[key]['es']) || key;
  const planNames = { semilla: 'Semilla', guerrera: 'Guerrera', diamante: 'Diamante' };
  const planName = planNames[statusData.plan] || statusData.plan || '';

  if (statusData.status === 'grace_period') {
    const msg = t('grace_message').replace('{plan}', planName).replace('{days}', statusData.daysLeft);
    return `
      <div style="background:linear-gradient(135deg,#FFF3CD,#FFEAA7);border:1px solid #F0C040;border-radius:14px;padding:20px;margin-bottom:20px">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
          <span style="font-size:24px">⚠️</span>
          <h3 style="font-family:'Cormorant Garamond',serif;font-size:18px;font-weight:700;color:#856404;margin:0">${t('grace_title')}</h3>
        </div>
        <p style="font-size:13px;color:#856404;margin:0 0 16px;line-height:1.5">${msg}</p>
        <button onclick="window.location.href='#membresia'" style="padding:10px 24px;border-radius:100px;background:#F0C040;color:#856404;border:none;font-size:13px;font-weight:600;cursor:pointer">${t('grace_cta')}</button>
      </div>
    `;
  }

  if (statusData.status === 'suspended') {
    return `
      <div style="background:linear-gradient(135deg,#F8D7DA,#F5C6CB);border:1px solid #E74C3C;border-radius:14px;padding:20px;margin-bottom:20px">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
          <span style="font-size:24px">🔒</span>
          <h3 style="font-family:'Cormorant Garamond',serif;font-size:18px;font-weight:700;color:#721C24;margin:0">${t('suspended_title')}</h3>
        </div>
        <p style="font-size:13px;color:#721C24;margin:0 0 16px;line-height:1.5">${t('suspended_message')}</p>
        <button onclick="window.location.href='#membresia'" style="padding:10px 24px;border-radius:100px;background:#E74C3C;color:white;border:none;font-size:13px;font-weight:600;cursor:pointer">${t('suspended_cta')}</button>
      </div>
    `;
  }

  if (statusData.status === 'cancelled') {
    return `
      <div style="background:linear-gradient(135deg,#E2E3E5,#D6D8DB);border:1px solid #95A5A6;border-radius:14px;padding:20px;margin-bottom:20px">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
          <span style="font-size:24px">📋</span>
          <h3 style="font-family:'Cormorant Garamond',serif;font-size:18px;font-weight:700;color:#383D41;margin:0">${t('cancelled_title')}</h3>
        </div>
        <p style="font-size:13px;color:#383D41;margin:0 0 16px;line-height:1.5">${t('cancelled_message')}</p>
        <button onclick="window.location.href='#membresia'" style="padding:10px 24px;border-radius:100px;background:#7B5EA7;color:white;border:none;font-size:13px;font-weight:600;cursor:pointer">${t('cancelled_title')}</button>
      </div>
    `;
  }

  return '';
}

// Global variable for subscription status (set on login)
let subscriptionStatus = null;

// Check subscription status on login
async function checkSubscriptionOnLogin() {
  subscriptionStatus = await getSubscriptionStatus();
  const noticeEl = document.getElementById('suspensionNotice');
  if (noticeEl) {
    noticeEl.innerHTML = renderSuspensionNotice(subscriptionStatus);
  }
}

// ============================================================
// UI HELPERS
// ============================================================

function showToast(msg) {
  const t = document.getElementById('xpToast');
  if (!t) return;
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => t.style.display = 'none', 2500);
}

function formatDate(dateStr) {
  const localeMap = { es: 'es-MX', en: 'en-US', pt: 'pt-BR', fr: 'fr-FR', de: 'de-DE' };
  const locale = localeMap[currentLang] || 'es-MX';
  const d = new Date(dateStr + 'T12:00:00');
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
}

function timeAgo(dateStr) {
  const now = new Date();
  const then = new Date(dateStr);
  const diff = Math.floor((now - then) / 1000);
  if (diff < 60) return t('time_just_now');
  if (diff < 3600) return t('time_min').replace('{n}', Math.floor(diff/60));
  if (diff < 86400) return t('time_hour').replace('{n}', Math.floor(diff/3600));
  return t('time_day').replace('{n}', Math.floor(diff/86400));
}

// ============================================================
// MODULE HELPERS (used by modulo1-5.html)
// ============================================================

function getModuleUser() {
  if (currentUser) {
    const email = currentUser.email || '';
    const name = currentUser.user_metadata?.full_name || email.split('@')[0];
    const initials = email.substring(0, 2).toUpperCase();
    return { name, initials, email };
  }
  return null;
}

function applyUserToModule() {
  const user = getModuleUser();
  if (!user) return;
  document.querySelectorAll('.nav-avatar').forEach(el => el.textContent = user.initials);
  document.querySelectorAll('.nav-name').forEach(el => el.textContent = user.name.split(' ')[0]);
}

async function moduleAddXP(pts, msg) {
  if (currentUser) {
    try { await addXP(pts); } catch(e) {}
  }
  showToast(msg || ('⭐ +' + pts + ' ' + appT('xp_label')));
}

async function moduleCompleteAndNavigate(moduleNumber, xpEarned, nextPage) {
  if (currentUser) {
    try { await completeModule(moduleNumber, xpEarned); } catch(e) {}
  }
  if (nextPage) {
    setTimeout(() => { window.location.href = nextPage; }, 600);
  }
}

// ============================================================
// INIT
// ============================================================

async function initApp() {
  if (!initSupabase()) {
    return null;
  }

  const session = await getSession();
  if (session) {
    await updateStreak();
    return session.user;
  }
  return null;
}

// ============================================================
// FASE 1: DAILY CHECK-IN (MOOD TRACKER)
// ============================================================

async function saveDailyMood(energyLevel, mood, cyclePhase, intention) {
  // Datos de salud: se guardan solo con el permiso aparte de la usuaria (aviso v3.0).
  if (window.YayikaConsent && !(await window.YayikaConsent.ensure(['salud'], true))) {
    const err = new Error(window.YayikaConsent.text('need_salud'));
    err.yayikaConsent = true;
    throw err;
  }
  // yayika_daily_mood en produccion: logged_date, mood, energy, notes. Un
  // registro por dia: si ya hay uno hoy se actualiza. La fase no tiene
  // columna (sale del ciclo) y la XP queda en yayika_xp_events via addXP.
  const xp = rollRandomXP();
  const today = new Date().toISOString().split('T')[0];
  const entry = { mood: mood, energy: energyLevel, notes: intention || null, logged_date: today };
  const { data: existing, error: findErr } = await supabase
    .from('yayika_daily_mood')
    .select('id')
    .eq('user_id', currentUser.id)
    .eq('logged_date', today)
    .limit(1);
  if (findErr) throw findErr;
  const { error } = existing && existing.length
    ? await supabase.from('yayika_daily_mood').update(entry).eq('id', existing[0].id)
    : await supabase.from('yayika_daily_mood').insert({ user_id: currentUser.id, ...entry });

  if (error) throw error;
  await addXP(xp);
  await logActivity('daily_check', `${mood} ${appT('log_energy_mood')} ${energyLevel}/5`, xp);
  return xp;
}

async function getTodayCheckin() {
  const today = new Date().toISOString().split('T')[0];
  const { data, error } = await supabase
    .from('yayika_daily_mood')
    .select('*, energy_level:energy, intention:notes, check_date:logged_date')
    .eq('user_id', currentUser.id)
    .eq('logged_date', today)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function getMoodHistory(days = 7) {
  const { data, error } = await supabase
    .from('yayika_daily_mood')
    .select('*, energy_level:energy, intention:notes, check_date:logged_date')
    .eq('user_id', currentUser.id)
    .order('logged_date', { ascending: false })
    .limit(days);
  if (error) throw error;
  return data;
}

async function getWeeklyMoodInsight() {
  const history = await getMoodHistory(7);
  if (!history || history.length === 0) return null;

  const avgEnergy = history.reduce((s, h) => s + h.energy_level, 0) / history.length;
  const moodCounts = {};
  history.forEach(h => { moodCounts[h.mood] = (moodCounts[h.mood] || 0) + 1; });
  const topMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0];

  const phases = history.map(h => h.cycle_phase).filter(Boolean);
  const dominantPhase = phases.length > 0
    ? phases.sort((a, b) => phases.filter(v => v === a).length - phases.filter(v => v === b).length).pop()
    : null;

  return {
    avgEnergy: avgEnergy.toFixed(1),
    topMood: topMood ? topMood[0] : null,
    daysLogged: history.length,
    dominantPhase,
    trend: history.length >= 2
      ? (history[0].energy_level > history[history.length - 1].energy_level ? 'subiendo' : 'bajando')
      : 'estable'
  };
}

// ============================================================
// FASE 2: CYCLE DIARY / TRACKER
// ============================================================

async function logCycleDay(data) {
  // Datos de salud: se guardan solo con el permiso aparte de la usuaria (aviso v3.0).
  if (window.YayikaConsent && !(await window.YayikaConsent.ensure(['salud'], true))) {
    const err = new Error(window.YayikaConsent.text('need_salud'));
    err.yayikaConsent = true;
    throw err;
  }
  // yayika_cycle_log en produccion es por fecha y hora (logged_at), no tiene
  // log_date ni indice unico para un upsert. Igual que la app: si ya hay un
  // registro de hoy se actualiza, si no se crea. Asi no se duplican dias.
  const today = new Date().toISOString().slice(0, 10);
  const entry = {
    cycle_day: data.cycleDay || null,
    symptoms: data.symptoms || [],
    mood: data.mood || null,
    energy: data.energy || null,
    notes: data.notes || null
  };
  // Campos extra (migracion 023). Solo se mandan si la usuaria los llena.
  if (data.flowIntensity != null) entry.flow_intensity = data.flowIntensity;
  if (data.sleepHours) entry.sleep_hours = data.sleepHours;
  if (data.exerciseMin) entry.exercise_min = data.exerciseMin;
  if (data.waterGlasses) entry.water_glasses = data.waterGlasses;

  const { data: existing, error: findErr } = await supabase
    .from('yayika_cycle_log')
    .select('id')
    .eq('user_id', currentUser.id)
    .gte('logged_at', `${today}T00:00:00Z`)
    .lt('logged_at', `${today}T23:59:59.999Z`)
    .order('logged_at', { ascending: false })
    .limit(1);
  if (findErr) throw findErr;

  const res = existing && existing.length
    ? await supabase.from('yayika_cycle_log').update(entry).eq('id', existing[0].id)
    : await supabase.from('yayika_cycle_log').insert({ user_id: currentUser.id, logged_at: new Date().toISOString(), ...entry });
  if (res.error) throw res.error;
  await addXP(10);
  await logActivity('cycle_log', appT('log_registered_cycle'), 10);
}

async function getCycleLog(days = 30) {
  const { data, error } = await supabase
    .from('yayika_cycle_log')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('logged_at', { ascending: false })
    .limit(days);
  if (error) throw error;
  return (data || []).map(r => ({ ...r, log_date: (r.logged_at || '').slice(0, 10) }));
}

async function getCycleInsights() {
  const { data, error } = await supabase
    .from('yayika_cycle_insights')
    .select('*')
    .eq('user_id', currentUser.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function getSymptomFrequency() {
  const logs = await getCycleLog(90);
  if (!logs || logs.length === 0) return [];

  const freq = {};
  logs.forEach(log => {
    if (log.symptoms && Array.isArray(log.symptoms)) {
      log.symptoms.forEach(s => { freq[s] = (freq[s] || 0) + 1; });
    }
  });

  return Object.entries(freq)
    .map(([symptom, count]) => ({ symptom, count, percentage: Math.round((count / logs.length) * 100) }))
    .sort((a, b) => b.count - a.count);
}

async function getEnergyByPhase() {
  const logs = await getCycleLog(90);
  if (!logs || logs.length === 0) return null;

  const phaseEnergy = {};
  const phaseCounts = {};

  logs.forEach(log => {
    if (log.mood && log.energy) {
      const phase = log.mood; // mood is used as phase indicator
      phaseEnergy[phase] = (phaseEnergy[phase] || 0) + log.energy;
      phaseCounts[phase] = (phaseCounts[phase] || 0) + 1;
    }
  });

  const result = {};
  Object.keys(phaseEnergy).forEach(phase => {
    result[phase] = (phaseEnergy[phase] / phaseCounts[phase]).toFixed(1);
  });

  return result;
}

async function getDominantPhase() {
  const logs = await getCycleLog(90);
  if (!logs || logs.length === 0) return 'folicular';
  const phases = {};
  logs.forEach(log => {
    if (log.mood) {
      phases[log.mood] = (phases[log.mood] || 0) + 1;
    }
  });
  let dominant = 'folicular';
  let maxCount = 0;
  Object.keys(phases).forEach(p => {
    if (phases[p] > maxCount) { dominant = p; maxCount = phases[p]; }
  });
  return dominant;
}

// ============================================================
// FASE 3: VARIABLE REWARDS SYSTEM
// ============================================================

function rollRandomXP() {
  const weights = [
    { value: 5,  weight: 30 },
    { value: 10, weight: 30 },
    { value: 15, weight: 20 },
    { value: 20, weight: 12 },
    { value: 25, weight: 5 },
    { value: 50, weight: 3 }
  ];
  const total = weights.reduce((s, w) => s + w.weight, 0);
  let r = Math.random() * total;
  for (const w of weights) {
    r -= w.weight;
    if (r <= 0) return w.value;
  }
  return 10;
}

function getStreakBonus(streakDays) {
  if (streakDays >= 30) return 50;
  if (streakDays >= 14) return 30;
  if (streakDays >= 7) return 15;
  if (streakDays >= 3) return 5;
  return 0;
}

function showCelebration(type) {
  const messages = {
    checkin: ['✨ ' + appT('celebration_checkin_done'), '🌟 ' + appT('celebration_day_start'), '💫 ' + appT('celebration_selfcare')],
    streak3: ['🔥 ' + appT('celebration_streak_3'), '💪 ' + appT('celebration_streak_3_sub')],
    streak7: ['🏆 ' + appT('celebration_streak_7'), '⚡ ' + appT('celebration_streak_7_sub')],
    streak14: ['👑 ' + appT('celebration_streak_14'), '🌟 ' + appT('celebration_streak_14_sub')],
    streak30: ['💎 ' + appT('celebration_streak_30'), '🏆 ' + appT('celebration_streak_30_sub')],
    challenge: ['🎯 ' + appT('celebration_challenge_done'), '⭐ ' + appT('celebration_challenge_sub')],
    surprise: ['🎁 ' + appT('celebration_reward'), '🌟 ' + appT('celebration_unlock')]
  };
  const pool = messages[type] || messages.checkin;
  const msg = pool[Math.floor(Math.random() * pool.length)];
  showToast(msg);
}

function checkStreakMilestone(streakDays) {
  if (streakDays === 3) showCelebration('streak3');
  else if (streakDays === 7) showCelebration('streak7');
  else if (streakDays === 14) showCelebration('streak14');
  else if (streakDays === 30) showCelebration('streak30');
}

// ============================================================
// FASE 4: WEEKLY CHALLENGES
// ============================================================

const CHALLENGES_BY_PHASE = {
  menstrual: [
    { text: appT('challenge_no_screens'), xp: 15, icon: '🛋️' },
    { text: appT('challenge_gratitude'), xp: 10, icon: '📝' },
    { text: appT('challenge_herbal_tea'), xp: 10, icon: '🍵' },
    { text: appT('challenge_sleep_8h'), xp: 20, icon: '😴' },
    { text: appT('challenge_mirror_affirmation'), xp: 10, icon: '🪞' },
    { text: appT('challenge_music_dance'), xp: 10, icon: '🎵' }
  ],
  follicular: [
    { text: appT('challenge_new_project'), xp: 25, icon: '🚀' },
    { text: appT('challenge_walk_30min'), xp: 20, icon: '🚶‍♀️' },
    { text: appT('challenge_try_new'), xp: 30, icon: '✨' },
    { text: appT('challenge_plan_week_goals'), xp: 15, icon: '📋' },
    { text: appT('challenge_reconnect'), xp: 15, icon: '💬' },
    { text: appT('challenge_organize_workspace'), xp: 15, icon: '🗂️' }
  ],
  ovulatory: [
    { text: appT('challenge_important_convo'), xp: 25, icon: '🗣️' },
    { text: appT('challenge_share_achievement'), xp: 20, icon: '👥' },
    { text: appT('challenge_negotiate'), xp: 30, icon: '💼' },
    { text: appT('challenge_share_pride'), xp: 15, icon: '📱' },
    { text: appT('challenge_make_presentation'), xp: 25, icon: '🎤' },
    { text: appT('challenge_invite_coffee'), xp: 15, icon: '☕' }
  ],
  luteal: [
    { text: appT('challenge_plan'), xp: 15, icon: '📅' },
    { text: appT('challenge_declutter'), xp: 20, icon: '🧹' },
    { text: appT('challenge_say_no'), xp: 25, icon: '🚫' },
    { text: appT('challenge_healthy_meal'), xp: 15, icon: '🥗' },
    { text: appT('challenge_review_budget'), xp: 15, icon: '💰' },
    { text: appT('challenge_creative_15min'), xp: 15, icon: '🎨' }
  ]
};

// Retos semanales por fase.
// En produccion yayika_weekly_challenges es el catalogo de retos que maneja el
// panel de admin (sin user_id), asi que aqui no se guarda el set de cada
// usuaria: se arma igual en cualquier dispositivo a partir de su id, la semana
// y su fase, y cada reto cumplido queda como un evento en yayika_xp_events
// (event_type 'weekly_challenge'), que si es por usuaria.
function weekStartISO(d) {
  const now = d ? new Date(d) : new Date();
  const dow = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (dow === 0 ? 6 : dow - 1));
  return monday.toISOString().split('T')[0];
}

function _seededShuffle(arr, seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  const rnd = () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

function _weeklySet(weekStart, phase) {
  const pool = CHALLENGES_BY_PHASE[phase] || CHALLENGES_BY_PHASE.follicular;
  const seed = (currentUser && currentUser.id || '') + '|' + weekStart + '|' + phase;
  return _seededShuffle(pool, seed).slice(0, 4).map((c, i) => ({ ...c, id: i, name: c.text, completed: false }));
}

function _wcPhaseKey(weekStart) { return 'yayika_wc_phase_' + weekStart; }

function generateWeeklyChallenges(currentPhase) {
  const phase = CHALLENGES_BY_PHASE[currentPhase] ? currentPhase : 'follicular';
  const weekStart = weekStartISO();
  try { localStorage.setItem(_wcPhaseKey(weekStart), phase); } catch (e) {}
  return _weeklySet(weekStart, phase);
}

// Se deja por compatibilidad: el set ya no se guarda, se reconstruye.
async function saveWeeklyChallenges() {}

async function getWeeklyChallenges() {
  const weekStart = weekStartISO();
  const { data: events, error } = await supabase
    .from('yayika_xp_events')
    .select('xp_amount, metadata')
    .eq('user_id', currentUser.id)
    .eq('event_type', 'weekly_challenge')
    .gte('created_at', `${weekStart}T00:00:00Z`);
  if (error) throw error;

  const mine = (events || []).filter(e => e.metadata && e.metadata.week_start === weekStart);
  let phase = null;
  try { phase = localStorage.getItem(_wcPhaseKey(weekStart)); } catch (e) {}
  if (!phase && mine.length) phase = mine[0].metadata.phase || null;
  if (!phase) return null;

  const done = new Set(mine.map(e => e.metadata.index));
  const challenges = _weeklySet(weekStart, phase).map((c, i) => ({ ...c, completed: done.has(i) }));
  return {
    id: weekStart,
    week_start: weekStart,
    phase,
    challenges,
    completed: challenges.map(c => c.completed),
    xp_earned: mine.reduce((sum, e) => sum + (e.xp_amount || 0), 0)
  };
}

async function completeChallenge(challengeId) {
  const data = await getWeeklyChallenges();
  if (!data) return;

  const challenge = data.challenges[challengeId];
  if (!challenge || challenge.completed) return;
  const xp = challenge.xp || 15;

  const { error } = await supabase.from('yayika_xp_events').insert({
    user_id: currentUser.id,
    event_type: 'weekly_challenge',
    xp_amount: xp,
    metadata: { week_start: data.week_start, index: challengeId, phase: data.phase }
  });
  if (error) throw error;

  await addXP(xp);
  await logActivity('challenge_complete', `${appT('log_completed_challenge')}: ${challenge.text}`, xp);
  showCelebration('challenge');
  return { xp };
}

// ============================================================
// FASE 5: SUPPORT CIRCLES
// ============================================================

async function createCircle(name, phaseFocus, description) {
  const { data, error } = await supabase
    .from('yayika_circles')
    .insert({
      name,
      description: description || '',
      phase_focus: phaseFocus || null,
      created_by: currentUser.id
    })
    .select()
    .single();

  if (error) throw error;

  // Auto-join as admin
  await supabase
    .from('yayika_circle_members')
    .insert({
      circle_id: data.id,
      user_id: currentUser.id,
      role: 'admin'
    });

  return data;
}

async function joinCircle(circleId) {
  const { error } = await supabase
    .from('yayika_circle_members')
    .insert({
      circle_id: circleId,
      user_id: currentUser.id,
      role: 'member'
    });

  if (error) throw error;
  await logActivity('circle_join', appT('log_joined_circle'), 20);
  await addXP(20);
}

async function leaveCircle(circleId) {
  const { error } = await supabase
    .from('yayika_circle_members')
    .delete()
    .eq('circle_id', circleId)
    .eq('user_id', currentUser.id);

  if (error) throw error;
}

async function getMyCircles() {
  const { data, error } = await supabase
    .from('yayika_circle_members')
    .select('circle_id, role, yayika_circles(*)')
    .eq('user_id', currentUser.id);

  if (error) throw error;
  return data;
}

async function getCircleMembers(circleId) {
  const { data, error } = await supabase
    .from('yayika_circle_members')
    .select('user_id, role')
    .eq('circle_id', circleId);

  if (error) throw error;
  // Mismo caso que getRanking: no hay relacion con yayika_profiles, el perfil
  // se trae aparte. Medido 23-dic-2026: el anidado daba 400 PGRST200.
  return unirPerfiles(data);
}

async function sendCircleMessage(circleId, message) {
  const { error } = await supabase
    .from('yayika_circle_messages')
    .insert({
      circle_id: circleId,
      user_id: currentUser.id,
      message
    });

  if (error) throw error;
}

async function getCircleMessages(circleId, limit = 20) {
  const { data, error } = await supabase
    .from('yayika_circle_messages')
    .select('*')
    .eq('circle_id', circleId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  // Mismo caso que getRanking: el perfil se trae aparte (400 PGRST200 si se anida).
  const conPerfil = await unirPerfiles(data);
  return conPerfil.reverse();
}

async function getAvailableCircles() {
  const { data, error } = await supabase
    .from('yayika_circles')
    .select('*, yayika_circle_members(circle_id)')
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) throw error;
  return data;
}

// ============================================================
// PWA INSTALL BANNER
// ============================================================
let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', function(e) {
  e.preventDefault();
  deferredInstallPrompt = e;
  var banner = document.getElementById('installBanner');
  if (banner && !localStorage.getItem('yayika_install_dismissed')) {
    banner.style.display = 'block';
  }
});

function dismissInstallBanner() {
  var b = document.getElementById('installBanner');
  if (b) b.style.display = 'none';
  try {
    localStorage.setItem('yayika_install_dismissed', '1');
    localStorage.setItem('yayika-ios-dismissed', '1');
    localStorage.setItem('yayika-install-never-show', '1');
  } catch(e) {}
}

function installApp() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then(function(choice) {
      if (choice.outcome === 'accepted') {
        dismissInstallBanner();
        showToast(appT('install_success'));
      }
      deferredInstallPrompt = null;
    });
  } else {
    var modal = document.getElementById('iosInstallModal');
    if (modal) modal.style.display = 'flex';
  }
}

function closeIOSModal() {
  var modal = document.getElementById('iosInstallModal');
  if (modal) modal.style.display = 'none';
}

// ============================================================
// PRODUCT BUY (Stripe Payment Links)
// ============================================================
function buyProduct(slug) {
  var links = {
    'ciclo-productiva': 'https://buy.stripe.com/eVq6oH8yWfsS248cX3gA80c',
    'dinero-sin-pena': 'https://buy.stripe.com/4gMbJ16qO5SidMQe17gA80d',
    'mujer-que-negocia': 'https://buy.stripe.com/8x2eVd5mK94uaAE8GNgA80e'
  };
  var link = links[slug];
  if (link) {
    window.location.href = yayikaWithClientReference(link);
  } else {
    showToast(appT('error_product_unavailable'));
  }
}

// ============================================================
// MEMBERSHIP CHECKOUT (Stripe Payment Links)
// ============================================================
function startCheckout(planKey) {
  var plans = {
    semilla: 'https://buy.stripe.com/00wcN502q0xY2481elgA80f',
    guerrera: 'https://buy.stripe.com/14A4gzeXk0xY4cg3mtgA80g',
    diamante: 'https://buy.stripe.com/cNi9ATdTgfsSbEI4qxgA80h'
  };
  var link = plans[planKey];
  if (link) {
    window.location.href = yayikaWithClientReference(link);
  } else {
    showToast(appT('error_plan_unavailable'));
  }
}
