import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { waitForCallback } from '../src/login.js';
import { readSettings, writeSettings, setClaudeEnv, clearClaudeEnv, maskKey } from '../src/config.js';

let tmpHome: string;

beforeEach(async () => {
  tmpHome = await fs.mkdtemp(path.join(os.tmpdir(), 'reroute-test-'));
  vi.spyOn(os, 'homedir').mockReturnValue(tmpHome);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(tmpHome, { recursive: true, force: true });
});

describe('config', () => {
  it('returns empty object when settings.json is missing', async () => {
    const s = await readSettings();
    expect(s).toEqual({});
  });

  it('writes ANTHROPIC_API_KEY and BASE_URL to settings.json', async () => {
    const settingsFile = await setClaudeEnv('sk_live_abc123def456');
    const raw = await fs.readFile(settingsFile, 'utf8');
    const parsed = JSON.parse(raw);
    expect(parsed.env.ANTHROPIC_API_KEY).toBe('sk_live_abc123def456');
    expect(parsed.env.ANTHROPIC_BASE_URL).toMatch(/^https:\/\//);
  });

  it('preserves existing keys in settings.json', async () => {
    await writeSettings({ env: { OTHER: 'x' }, customField: 42 });
    await setClaudeEnv('sk_live_new');
    const s = await readSettings();
    expect(s.env?.OTHER).toBe('x');
    expect(s.env?.ANTHROPIC_API_KEY).toBe('sk_live_new');
    expect(s.customField).toBe(42);
  });

  it('clears Anthropic env on logout but keeps others', async () => {
    await setClaudeEnv('sk_live_xyz');
    await writeSettings({ ...(await readSettings()), env: { ...(await readSettings()).env, KEEP: '1' } });
    await clearClaudeEnv();
    const s = await readSettings();
    expect(s.env?.ANTHROPIC_API_KEY).toBeUndefined();
    expect(s.env?.ANTHROPIC_BASE_URL).toBeUndefined();
    expect(s.env?.KEEP).toBe('1');
  });

  it('maskKey shows prefix + last 4', () => {
    expect(maskKey('sk_live_abcdefghijklmnop1234')).toBe('sk_live_abcd...1234');
  });
});

describe('login callback flow', () => {
  it('captures session token from local callback and writes settings.json', async () => {
    // Mock fetch for /auth/api-keys
    const fetchMock = vi.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ key: 'sk_live_TESTKEY12345678', id: 'key_1', prefix: 'sk_live_TESTKEY' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );

    const { url, result } = await waitForCallback();
    // Parse URL to find the local callback URL embedded
    const authUrl = new URL(url);
    const cliCallback = authUrl.searchParams.get('cli_callback')!;
    expect(cliCallback).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/callback-/);

    // Simulate the OAuth provider hitting our callback
    await new Promise<void>((resolve, reject) => {
      const hit = new URL(cliCallback);
      hit.searchParams.set('session', 'sess_test_token');
      hit.searchParams.set('userId', 'user_42');
      const req = http.get(hit.toString(), (res) => {
        res.on('data', () => {});
        res.on('end', () => resolve());
      });
      req.on('error', reject);
    });

    const callback = await result;
    expect(callback.session).toBe('sess_test_token');
    expect(callback.userId).toBe('user_42');

    // Now exercise the API key write path manually (mirroring runLogin)
    const res = await fetch('https://auth.g-a-l-a-c-t-i-c.com/auth/api-keys', {
      method: 'POST',
      headers: { authorization: `Bearer ${callback.session}` },
      body: JSON.stringify({ name: 'test' }),
    });
    const data = (await res.json()) as { key: string };
    await setClaudeEnv(data.key);

    const settings = await readSettings();
    expect(settings.env?.ANTHROPIC_API_KEY).toBe('sk_live_TESTKEY12345678');
    expect(settings.env?.ANTHROPIC_BASE_URL).toBeTruthy();

    fetchMock.mockRestore();
  });
});
