import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import { z } from "zod";
const schema = z.object({
 NODE_ENV:z.enum(["development","test","production"]).default("development"),
 PORT:z.coerce.number().int().positive().default(4000),
 DASHBOARD_ORIGIN:z.string().url().default("http://localhost:5173"),
 AI_PROVIDER:z.enum(["disabled","ollama"]).default("ollama"),
 OLLAMA_BASE_URL:z.string().url().default("http://127.0.0.1:11434"),
 OLLAMA_MODEL:z.string().default("llama3.2")
});
export const config=schema.parse(process.env);
