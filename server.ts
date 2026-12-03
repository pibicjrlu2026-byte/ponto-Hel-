import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import bcrypt from "bcrypt";
import { createClient } from "@supabase/supabase-js";

// Parceiros e palavras seguras estáticas definidos conforme constants.ts
const STATIC_PARTNER_COMPANIES = [
  { id: 1, name: "Verus", safeWord: "AJUDA VERUS" },
  { id: 2, name: "CT Marquinhos Mota", safeWord: "TREINO FORTE" },
  { id: 3, name: "Escola Estadual Onélia Campelo", safeWord: "ESCOLA SEGURA" },
];

const STATIC_SAFE_WORDS: Record<string, string> = {
  "1": "AJUDA VERUS",
  "2": "TREINO FORTE",
  "3": "ESCOLA SEGURA"
};

function normalizeSupabaseUrl(url?: string): string {
  if (!url) return '';
  let clean = url.trim();
  if (!clean) return '';
  if (/^[a-z0-9]{15,30}$/i.test(clean)) {
    return `https://${clean}.supabase.co`;
  }
  if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
    clean = `https://${clean}`;
  }
  return clean.replace(/\/+$/, '');
}

function getSupabaseAdmin() {
  const rawUrl = process.env.VITE_SUPABASE_URL;
  const rawKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!rawUrl || !rawKey) return null;
  const cleanUrl = normalizeSupabaseUrl(rawUrl);
  if (!cleanUrl || cleanUrl.includes('placeholder.supabase.co')) return null;
  try {
    return createClient(cleanUrl, rawKey);
  } catch (err) {
    console.warn("Could not create Supabase admin client:", err);
    return null;
  }
}

async function withTimeout<T = any>(promise: PromiseLike<T> | any, timeoutMs = 2500): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('Supabase request timeout')), timeoutMs)
    )
  ]);
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function generateContentWithRetry(ai: GoogleGenAI, options: any, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await ai.models.generateContent(options);
    } catch (error: any) {
      if (error?.status === 503 || error?.message?.includes("503") || error?.message?.includes("UNAVAILABLE")) {
        console.warn(`Gemini API 503 error, retrying in ${1000 * Math.pow(2, i)}ms... (Attempt ${i + 1} of ${maxRetries})`);
        await delay(1000 * Math.pow(2, i));
        continue;
      }
      throw error;
    }
  }
  throw new Error("Failed to generate content after max retries due to 503 errors.");
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // API Routes

  // Partner Reviews (Gemini with Google Search Grounding)
  app.post("/api/partner-reviews", async (req, res) => {
    try {
      const { partner } = req.body;
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `Forneça um resumo curto das avaliações do Google Maps para o estabelecimento "${partner.name}" em "${partner.address}". Foque em aspectos de segurança e confiabilidade. Responda em português.`;
      
      const response = await generateContentWithRetry(ai, {
        model: 'gemini-1.5-flash',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }]
        }
      });
      res.json({ text: response.text });
    } catch (error) {
      console.error("Error fetching partner reviews:", error);
      res.json({ text: "Avaliações indisponíveis no momento." });
    }
  });

  // Disguise Code Endpoints
  app.post("/api/set-disguise-code", async (req, res) => {
    try {
      const { userId, code } = req.body;
      if (!userId || !code) return res.status(400).json({ error: "Missing parameters" });
      
      const supabaseAdmin = getSupabaseAdmin();
      if (!supabaseAdmin) {
        return res.status(503).json({ error: "Banco de dados não configurado no servidor" });
      }

      const hash = await bcrypt.hash(code, 10);
      
      const { error } = await withTimeout(supabaseAdmin.from('profiles').update({ disguise_code_hash: hash }).eq('id', userId), 2500);
      if (error) throw error;
      
      res.json({ success: true });
    } catch (e: any) {
      console.warn("Aviso ao salvar código de disfarce:", e.message || e);
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/verify-disguise-code", async (req, res) => {
    try {
      const { userId, code } = req.body;
      if (!userId || !code) return res.status(400).json({ error: "Missing parameters" });

      const supabaseAdmin = getSupabaseAdmin();
      if (!supabaseAdmin) {
        return res.json({ success: false });
      }

      const { data, error } = await withTimeout(supabaseAdmin.from('profiles').select('disguise_code_hash').eq('id', userId).single(), 2500);
      if (error || !data) return res.json({ success: false });

      if (!data.disguise_code_hash) return res.json({ success: false });

      const isMatch = await bcrypt.compare(code, data.disguise_code_hash);
      
      res.json({ success: isMatch });
    } catch (e: any) {
      console.warn("Aviso ao verificar código de disfarce:", e.message || e);
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/has-disguise-code/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const supabaseAdmin = getSupabaseAdmin();
      if (!supabaseAdmin) {
        return res.json({ hasCode: false });
      }
      const { data, error } = await withTimeout(supabaseAdmin.from('profiles').select('disguise_code_hash').eq('id', userId).single(), 2500);
      if (error || !data || !data.disguise_code_hash) {
        return res.json({ hasCode: false });
      }
      res.json({ hasCode: true });
    } catch (e: any) {
      console.warn("Aviso em has-disguise-code:", e.message || e);
      res.json({ hasCode: false });
    }
  });

  // Rate limiter em memória para a rota de palavra segura dos parceiros
  const safewordRateLimit = new Map<string, { count: number; resetTime: number }>();
  const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minuto
  const MAX_REQUESTS_PER_WINDOW = 10; // máximo de 10 tentativas por minuto por IP
  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function checkSafewordRateLimit(ip: string): boolean {
    const now = Date.now();
    const record = safewordRateLimit.get(ip);

    if (!record || now > record.resetTime) {
      safewordRateLimit.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
      if (safewordRateLimit.size > 1000) {
        for (const [key, val] of safewordRateLimit.entries()) {
          if (now > val.resetTime) safewordRateLimit.delete(key);
        }
      }
      return true;
    }

    if (record.count >= MAX_REQUESTS_PER_WINDOW) {
      return false;
    }

    record.count++;
    return true;
  }

  // Partner Safe Word Endpoint
  app.get("/api/partners/:id/safeword", async (req, res) => {
    try {
      const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0].trim() || req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkSafewordRateLimit(clientIp)) {
        return res.status(429).json({ error: "Muitas tentativas. Aguarde um minuto e tente novamente." });
      }

      const { id } = req.params;
      if (!id) {
        return res.status(404).json({ error: "Parceiro não encontrado" });
      }

      // 1. Aceitar parceiros com IDs numéricos (estáticos) definidos no constants.ts
      const staticPartner = STATIC_PARTNER_COMPANIES.find(p => String(p.id) === String(id));
      if (staticPartner) {
        const safeWord = STATIC_SAFE_WORDS[String(staticPartner.id)] || staticPartner.safeWord || `AJUDA ${staticPartner.name.toUpperCase()}`;
        return res.json({ safeWord });
      }

      // 2. Se não for ID estático, validar se é um UUID válido para consulta no Supabase
      if (!UUID_REGEX.test(id)) {
        return res.status(404).json({ error: "Parceiro não encontrado" });
      }

      // 3. Consulta ao Supabase com tratamento de timeout e erros
      const supabaseAdmin = getSupabaseAdmin();
      if (!supabaseAdmin) {
        return res.status(503).json({ error: "Banco de dados não configurado no servidor" });
      }

      const { data, error } = await withTimeout(
        supabaseAdmin
          .from('companies')
          .select('safe_word_hash')
          .eq('id', id)
          .single(),
        2500
      );

      if (error || !data || !data.safe_word_hash) {
        return res.status(404).json({ error: "Palavra segura do parceiro não encontrada" });
      }

      res.json({ safeWord: data.safe_word_hash });
    } catch (e: any) {
      console.warn("Aviso ao buscar safeword do parceiro:", e.message || e);
      res.status(500).json({ error: e.message || "Erro interno do servidor" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.use((req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
