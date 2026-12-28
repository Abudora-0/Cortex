import fs from "fs";
import path from "path";
import "../../../extension/engine.js";
import type { LmsSnapshot } from "./types";

// Local sync: reuses the session saved by `npm run lms:connect`. The login has a
// reCAPTCHA, but the data behind an existing session is plain JSON-RPC.

const BASE = (process.env.LMS_BASE_URL || "https://lms.uet.edu.pk").replace(/\/$/, "");
const SESSION_FILE = path.join(process.cwd(), ".lms-session.json");

interface StoredCookie {
  name: string;
  value: string;
  domain: string;
}

export function hasSession(): boolean {
  return fs.existsSync(SESSION_FILE);
}

function cookieHeader(): string {
  const raw = JSON.parse(fs.readFileSync(SESSION_FILE, "utf8")) as { cookies?: StoredCookie[] };
  const host = new URL(BASE).host;
  return (raw.cookies ?? [])
    .filter((c) => host.endsWith(c.domain.replace(/^\./, "")))
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
}

export function fetchSnapshot(): Promise<LmsSnapshot> {
  const client = CortexEngine.createClient(BASE, { headers: { Cookie: cookieHeader() } });
  return CortexEngine.collect(client);
}
