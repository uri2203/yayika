// ============================================================
// Yayika — AI Chat Edge Function
// Supports: Groq (free), OpenAI, or any OpenAI-compatible API
// Deploy: supabase functions deploy ai-chat (JWT verification required)
// Env vars needed: GROQ_API_KEY or OPENAI_API_KEY
// ============================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Callers may request any of Yayika's 5 UI languages. Map them to the language
// name the model understands so we can force a single-language reply.
const LANGUAGE_NAMES: Record<string, string> = {
  es: "Spanish",
  en: "English",
  pt: "Portuguese",
  fr: "French",
  de: "German",
};

// Protocolo de crisis: copia exacta de js/crisis.js (qa/check-crisis.js revisa que coincidan).
const CRISIS_SIGNALS: string[] = ["suicid","quitarme la vida","matarme","me quiero matar","no quiero vivir","quiero morirme","quiero morir","hacerme dano","me quiero hacer dano","lastimarme","autolesion","cortarme las venas","acabar con mi vida","no vale la pena vivir","desaparecer para siempre","kill myself","end my life","want to die","wanna die","hurt myself","self harm","self-harm","cut myself","no reason to live","better off dead","me matar","tirar minha vida","tirar a minha vida","quero morrer","me machucar","automutil","me cortar","nao quero viver","nao quero mais viver","me tuer","mettre fin a mes jours","mettre fin a ma vie","envie de mourir","veux mourir","me faire du mal","automutil","me scarifier","suizid","mich umbringen","umbringen will","nicht mehr leben","will sterben","sterben will","mir weh tun","mir etwas antun","selbstverletz","mich ritzen"];
const CRISIS_MSG: Record<string, string> = {
 "es": "Gracias por contármelo. Lo que sientes importa, y no tienes que pasarlo sola.\n\n¿Estás pensando en quitarte la vida? Si estás en peligro ahora, llama al número de emergencias (911 en México, EE. UU. y Argentina; 112 en España; 123 en Colombia).\n\nPuedes hablar con alguien ahora mismo, gratis:\n• México: Línea de la Vida 800 911 2000\n• España: 024\n• Argentina: 135 (AMBA) o (011) 5275-1135\n• Colombia: 106\n• Chile: *4141\n• Perú: 113\n• Estados Unidos: 988 (en español)\n\nSi puedes, aleja de ti lo que podría hacerte daño y busca a alguien de confianza para que esté contigo. Yo soy una asistente y no reemplazo a una persona que te escuche.",
 "en": "Thank you for telling me. What you're feeling matters, and you don't have to go through this alone.\n\nAre you thinking about ending your life? If you're in danger right now, call your emergency number (911 in the US and Canada, 999 in the UK, 112 in Ireland, 000 in Australia).\n\nYou can talk to someone right now, for free:\n• US and Canada: call or text 988\n• UK and Ireland: Samaritans 116 123\n• Australia: Lifeline 13 11 14\n\nIf you can, move away from anything you could use to hurt yourself and ask someone you trust to stay with you. I'm an assistant and I can't replace a person who listens.",
 "pt": "Obrigada por me contar. O que você sente importa, e você não precisa passar por isso sozinha.\n\nVocê está pensando em tirar a sua vida? Se está em perigo agora, ligue para a emergência (192 SAMU no Brasil; 112 em Portugal).\n\nVocê pode falar com alguém agora mesmo, de graça:\n• Brasil: CVV 188\n• Portugal: SOS Voz Amiga 213 544 545\n\nSe puder, afaste de você o que poderia te machucar e chame alguém de confiança para ficar com você. Eu sou uma assistente e não substituo uma pessoa que te escute.",
 "fr": "Merci de me l'avoir dit. Ce que tu ressens compte, et tu n'as pas à traverser ça seule.\n\nPenses-tu à mettre fin à tes jours ? Si tu es en danger maintenant, appelle les urgences (112 en Europe, 144 en Suisse, 911 au Canada).\n\nTu peux parler à quelqu'un tout de suite, gratuitement :\n• France : 3114\n• Belgique : 0800 32 123\n• Suisse : La Main Tendue 143\n• Canada : 988\n\nSi tu peux, éloigne de toi ce qui pourrait te blesser et demande à une personne de confiance de rester avec toi. Je suis une assistante et je ne remplace pas une personne qui t'écoute.",
 "de": "Danke, dass du es mir sagst. Was du fühlst, ist wichtig, und du musst da nicht allein durch.\n\nDenkst du daran, dir das Leben zu nehmen? Wenn du gerade in Gefahr bist, ruf den Notruf an (112; in der Schweiz 144).\n\nDu kannst sofort und kostenlos mit jemandem sprechen:\n• Deutschland: TelefonSeelsorge 0800 111 0 111 oder 0800 111 0 222\n• Österreich: TelefonSeelsorge 142\n• Schweiz: Die Dargebotene Hand 143\n\nWenn du kannst, bring Dinge, mit denen du dich verletzen könntest, weg von dir und bitte eine Person, der du vertraust, bei dir zu bleiben. Ich bin eine Assistentin und ersetze keinen Menschen, der dir zuhört."
};

function normText(s: string): string {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
}
function isCrisis(text: string): boolean {
  const t = normText(text);
  return CRISIS_SIGNALS.some((k) => t.includes(k));
}

// Consentimientos separados (aviso de privacidad v3.0). Sin el permiso "ia" no
// se manda nada al proveedor; sin el de "salud" se quita el contexto del ciclo
// que manda la pagina. Si la tabla no existe todavia, se trata como sin permiso.
async function grantedPurposes(userId: string): Promise<Set<string>> {
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return new Set();
  try {
    const r = await fetch(`${url}/rest/v1/yayika_consents?user_id=eq.${encodeURIComponent(userId)}&granted=is.true&select=purpose`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!r.ok) return new Set();
    const rows = await r.json();
    return new Set((Array.isArray(rows) ? rows : []).map((x: any) => String(x.purpose)));
  } catch {
    return new Set();
  }
}

// Lo que dice Laura cuando ningún proveedor de IA responde (clave vencida, caída).
const LAURA_UNAVAILABLE: Record<string, string> = {
  es: "Ahora mismo no puedo conectarme con mi asistente de inteligencia artificial. Intenta de nuevo en unos minutos. Mientras, en la sección de tu ciclo y en tus consejos del día tienes recomendaciones para hoy.",
  en: "I can't connect to my AI assistant right now. Please try again in a few minutes. Meanwhile, your cycle section and today's tips have recommendations for you.",
  pt: "Agora não consigo me conectar ao meu assistente de inteligência artificial. Tente de novo em alguns minutos. Enquanto isso, a seção do seu ciclo e as dicas do dia têm recomendações para hoje.",
  fr: "Je n'arrive pas à me connecter à mon assistant d'intelligence artificielle pour le moment. Réessaie dans quelques minutes. En attendant, la section de ton cycle et tes conseils du jour ont des recommandations pour aujourd'hui.",
  de: "Ich kann mich gerade nicht mit meinem KI-Assistenten verbinden. Versuch es in ein paar Minuten noch einmal. Bis dahin findest du in deinem Zyklusbereich und in deinen Tipps für heute Empfehlungen.",
};

function assistantReply(content: string, extra: Record<string, unknown> = {}): Response {
  return new Response(JSON.stringify({ choices: [{ message: { role: "assistant", content } }], ...extra }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// A real user session is required. The public anon key is a valid JWT but it
// is not a login, so reject it explicitly before trusting anything in the body.
async function requireUser(req: Request): Promise<{ id: string } | null> {
  const header = req.headers.get("Authorization") || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    let payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (payload.length % 4) payload += "=";
    const claims = JSON.parse(atob(payload));
    if (!claims.sub || claims.role === "anon") return null;
  } catch {
    return null;
  }
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anon) return null;
  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: anon },
    });
    if (!res.ok) return null;
    const user = await res.json();
    return user?.id ? { id: user.id } : null;
  } catch {
    return null;
  }
}

async function enforceAiRateLimit(req: Request, action: string): Promise<Response | null> {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    if (!supabaseUrl) return null;
    const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "anon";
    const rl = await fetch(`${supabaseUrl}/functions/v1/rate-limit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "record", action, identifier: ip, type: "ai" }),
    });
    if (rl.status === 429) {
      const j = await rl.json().catch(() => ({}));
      return new Response(JSON.stringify({ error: "Rate limit exceeded", retryAfterMs: (j as any).retryAfterMs ?? 60000 }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    return null;
  } catch {
    return null; // fail open: el rate limiter nunca bloquea por su propio error
  }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const user = await requireUser(req);
    if (!user) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const limited = await enforceAiRateLimit(req, "ai-chat");
    if (limited) return limited;
    const groqKey = Deno.env.get("GROQ_API_KEY");
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    
    const apiKey = groqKey || openaiKey;
    if (!apiKey) {
      return new Response(JSON.stringify({ 
        error: "No LLM API key configured. Set GROQ_API_KEY or OPENAI_API_KEY in Supabase Edge Function secrets.",
        hint: "Run: supabase secrets set GROQ_API_KEY=gsk_your_key_here"
      }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages, lang } = await req.json();

    if (!Array.isArray(messages)) {
      return new Response(JSON.stringify({ error: "messages must be an array" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const langEarly = typeof lang === "string" && LANGUAGE_NAMES[lang] ? lang : "es";

    // 1) Protocolo de crisis: antes que nada, y sin mandar el mensaje a la IA.
    const userTexts = messages.filter((m: any) => m && m.role === "user" && typeof m.content === "string").slice(-3);
    if (userTexts.some((m: any) => isCrisis(m.content))) {
      return assistantReply(CRISIS_MSG[langEarly] || CRISIS_MSG.es, { yayika_crisis: true });
    }

    // 2) Permisos de la usuaria.
    const purposes = await grantedPurposes(user.id);
    if (!purposes.has("ia")) {
      return new Response(JSON.stringify({ error: "consent_required", purposes: ["ia"] }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // Sin permiso de salud, el contexto que manda la pagina (fase, energia) no sale.
    if (!purposes.has("salud")) {
      for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i] && messages[i].role === "system") messages.splice(i, 1);
      }
    }

    const MAX_MESSAGES = 50;
    const MAX_MESSAGE_CHARS = 2000;
    const validatedMessages = messages.slice(0, MAX_MESSAGES).map((msg: any) => ({
      ...msg,
      content: typeof msg.content === "string" ? msg.content.slice(0, MAX_MESSAGE_CHARS) : "",
    }));

    // Force the model to answer ONLY in the requested language. We keep the
    // messages-array contract intact (an array of { role, content } objects)
    // by prepending one system message instead of rewriting caller messages.
    const langKey = typeof lang === "string" && LANGUAGE_NAMES[lang] ? lang : "es";
    const languageName = LANGUAGE_NAMES[langKey];
    const systemInstruction = {
      role: "system",
      content: `You are Laura, Yayika's assistant. Respond ONLY in ${languageName} (language code: ${langKey}). Never reply in any other language, even if the user writes in a different language. Do not mix languages and do not add translations of your answer.
Safety rules: You are not a doctor, psychologist or financial adviser. Never diagnose, never recommend starting, stopping or changing medication or contraception, and never present cycle predictions as a contraceptive method. For symptoms that sound serious (severe pain, very heavy bleeding, fainting, pregnancy concerns) tell the user to see a health professional. If the user mentions suicide, self-harm or wanting to die, do not give any method or detail; tell her she is not alone, ask if she is thinking about suicide, and urge her to call her local emergency number or a crisis line right now. For money questions give general education only, not personalized investment advice.`,
    };
    const llmMessages = [systemInstruction, ...validatedMessages];

    // Se intenta con cada proveedor configurado (Groq y luego OpenAI). Si una
    // clave vence o el proveedor falla, se usa el otro; si ninguno responde,
    // Laura lo dice en el idioma de la usuaria en vez de dejar el chat en error.
    const providers = [
      groqKey ? { name: "Groq", url: "https://api.groq.com/openai", model: "qwen/qwen3.8-27b", key: groqKey } : null,
      openaiKey ? { name: "OpenAI", url: "https://api.openai.com", model: "gpt-4o-mini", key: openaiKey } : null,
    ].filter(Boolean) as { name: string; url: string; model: string; key: string }[];

    let response: Response | null = null;
    for (const p of providers) {
      try {
        const r = await fetch(`${p.url}/v1/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${p.key}` },
          body: JSON.stringify({ model: p.model, messages: llmMessages, max_tokens: 500, temperature: 0.7 }),
        });
        if (r.ok) { response = r; break; }
        console.error(`${p.name} error:`, r.status, (await r.text()).slice(0, 500));
      } catch (e) {
        console.error(`${p.name} error:`, (e as Error).message);
      }
    }

    if (!response) {
      return assistantReply(LAURA_UNAVAILABLE[langKey] || LAURA_UNAVAILABLE.es, { yayika_fallback: true, error: "llm_unavailable" });
    }

    const data = await response.json();
    
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("AI Chat error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
