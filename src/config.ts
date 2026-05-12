import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export const AUTH_BASE = process.env.REROUTE_AUTH_BASE ?? 'https://auth.g-a-l-a-c-t-i-c.com';
export const PROXY_BASE = process.env.REROUTE_PROXY_BASE ?? 'https://claude-proxy.g-a-l-a-c-t-i-c.com';

export interface ClaudeSettings {
  env?: Record<string, string>;
  [key: string]: unknown;
}

export function settingsPath(home: string = os.homedir()): string {
  return path.join(home, '.claude', 'settings.json');
}

export async function readSettings(home?: string): Promise<ClaudeSettings> {
  const p = settingsPath(home);
  try {
    const raw = await fs.readFile(p, 'utf8');
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null ? (parsed as ClaudeSettings) : {};
  } catch (err: any) {
    if (err && err.code === 'ENOENT') return {};
    throw err;
  }
}

export async function writeSettings(settings: ClaudeSettings, home?: string): Promise<void> {
  const p = settingsPath(home);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, JSON.stringify(settings, null, 2) + '\n', 'utf8');
}

export async function setClaudeEnv(apiKey: string, home?: string): Promise<string> {
  const settings = await readSettings(home);
  const env = { ...(settings.env ?? {}) };
  env.ANTHROPIC_BASE_URL = PROXY_BASE;
  env.ANTHROPIC_API_KEY = apiKey;
  settings.env = env;
  await writeSettings(settings, home);
  return settingsPath(home);
}

export async function clearClaudeEnv(home?: string): Promise<void> {
  const settings = await readSettings(home);
  if (settings.env) {
    delete settings.env.ANTHROPIC_BASE_URL;
    delete settings.env.ANTHROPIC_API_KEY;
  }
  await writeSettings(settings, home);
}

export function maskKey(key: string): string {
  if (!key) return '';
  if (key.length <= 16) return key.slice(0, 4) + '...';
  return `${key.slice(0, 12)}...${key.slice(-4)}`;
}
