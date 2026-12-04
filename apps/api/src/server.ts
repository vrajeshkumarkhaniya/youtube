import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { config } from "./config.js";

const app = express();
app.disable("x-powered-by");
app.use(helmet());
const allowedOrigin = (origin: string | undefined) => {
  if (!origin) return true;
  if (origin === config.DASHBOARD_ORIGIN || origin === "http://localhost:5173" || origin === "http://127.0.0.1:5173") return true;
  // Development-only LAN access for the Vite dashboard. Production must use an exact origin.
  if (config.NODE_ENV === "development" && /^http:\/\/192\.168\.\d{1,3}\.\d{1,3}:5173$/.test(origin)) return true;
  return false;
};
app.use(cors({ origin: (origin, callback) => callback(allowedOrigin(origin) ? null : new Error("Origin not allowed"), allowedOrigin(origin)), methods: ["GET", "POST", "PATCH", "DELETE"] }));
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: "draft-8", legacyHeaders: false }));

async function ollamaTags() {
  const response = await fetch(`${config.OLLAMA_BASE_URL}/api/tags`, { signal: AbortSignal.timeout(2500) });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
  return await response.json() as { models?: Array<{ name: string }> };
}

app.get("/health", (_req, res) => res.json({ status: "ok", service: "kathaworld-api", phase: 2 }));
app.get("/api/v1/system", (_req, res) => res.json({ name: "KathaWorld HQ", phase: 2, capabilities: { supabaseAuth: true, workspaceCrud: true, localOllama: true, voiceMeetings: false, youtubePublishing: false } }));
app.get("/api/v1/ollama/status", async (_req, res) => {
  try {
    const data = await ollamaTags();
    const models = data.models || [];
    const selected = models.find(m => m.name === config.OLLAMA_MODEL || m.name.startsWith(`${config.OLLAMA_MODEL}:`)) || models[0];
    res.json({ available: models.length > 0, model: selected?.name || config.OLLAMA_MODEL, models: models.map(m => m.name) });
  } catch {
    res.json({ available: false, model: config.OLLAMA_MODEL, models: [], hint: "Install/start Ollama and pull a model first." });
  }
});
const chatSchema = z.object({ prompt: z.string().trim().min(1).max(12_000) });
app.post("/api/v1/ollama/chat", async (req, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Prompt must contain 1–12000 characters." });
  try {
    const response = await fetch(`${config.OLLAMA_BASE_URL}/api/generate`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: config.OLLAMA_MODEL, prompt: parsed.data.prompt, stream: false }),
      signal: AbortSignal.timeout(180_000),
    });
    const data = await response.json() as { response?: string; error?: string };
    if (!response.ok) return res.status(502).json({ error: data.error || `Ollama returned ${response.status}` });
    return res.json({ response: data.response || "", model: config.OLLAMA_MODEL });
  } catch (error) {
    return res.status(503).json({ error: error instanceof Error ? error.message : "Local Ollama is unavailable." });
  }
});

app.listen(config.PORT, () => console.log(`KathaWorld API listening on ${config.PORT}`));
