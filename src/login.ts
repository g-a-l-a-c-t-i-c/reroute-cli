import http from 'node:http';
import crypto from 'node:crypto';
import os from 'node:os';
import { AUTH_BASE, setClaudeEnv, maskKey } from './config.js';

const CALLBACK_TIMEOUT_MS = 5 * 60 * 1000;

interface CallbackResult {
  session: string;
  userId: string;
}

export async function waitForCallback(homeOverride?: string): Promise<{
  url: string;
  result: Promise<CallbackResult>;
  close: () => void;
}> {
  const callbackPath = `/callback-${crypto.randomUUID().slice(0, 8)}`;
  let resolveFn: (v: CallbackResult) => void;
  let rejectFn: (e: Error) => void;
  const result = new Promise<CallbackResult>((res, rej) => {
    resolveFn = res;
    rejectFn = rej;
  });

  const server = http.createServer((req, res) => {
    if (!req.url) {
      res.writeHead(400);
      res.end();
      return;
    }
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname !== callbackPath) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
      return;
    }
    const session = url.searchParams.get('session');
    const userId = url.searchParams.get('userId') ?? '';
    if (!session) {
      res.writeHead(400, { 'content-type': 'text/html' });
      res.end('<html><body><h1>Missing session token</h1><p>Try again from the CLI.</p></body></html>');
      rejectFn(new Error('Callback missing session parameter'));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(
      '<html><body style="font-family:system-ui;max-width:480px;margin:80px auto;text-align:center"><h1>Sign-in complete</h1><p>You can close this tab and return to your terminal.</p></body></html>'
    );
    resolveFn({ session, userId });
  });

  await new Promise<void>((res, rej) => {
    server.once('error', rej);
    server.listen(0, '127.0.0.1', () => res());
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('Failed to bind local callback server');
  }
  const port = address.port;
  const callbackUrl = `http://127.0.0.1:${port}${callbackPath}`;
  const authUrl = `${AUTH_BASE}/auth/oauth/github?cli_callback=${encodeURIComponent(callbackUrl)}`;

  const timeout = setTimeout(() => {
    rejectFn(new Error('TIMEOUT'));
    server.close();
  }, CALLBACK_TIMEOUT_MS);

  const wrapped = result.finally(() => {
    clearTimeout(timeout);
    server.close();
  });

  return {
    url: authUrl,
    result: wrapped,
    close: () => {
      clearTimeout(timeout);
      server.close();
    },
  };
}

async function openBrowser(url: string): Promise<boolean> {
  try {
    const mod = await import('open');
    await mod.default(url);
    return true;
  } catch {
    return false;
  }
}

interface ApiKeyResponse {
  key: string;
  id: string;
  prefix: string;
}

async function createApiKey(session: string, name: string): Promise<ApiKeyResponse> {
  const res = await fetch(`${AUTH_BASE}/auth/api-keys`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${session}`,
    },
    body: JSON.stringify({ name }),
  });
  if (res.status === 401) {
    throw new Error('Session expired during OAuth. Try again.');
  }
  if (res.status >= 500) {
    throw new Error(
      'Reroute is having trouble right now. Check https://status.g-a-l-a-c-t-i-c.com or try again in a few minutes.'
    );
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Failed to create API key (HTTP ${res.status}): ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as ApiKeyResponse;
  if (!data.key) throw new Error('API key response missing `key`');
  return data;
}

export async function runLogin(): Promise<void> {
  console.log('Opening browser for sign-in...');
  const { url, result } = await waitForCallback();

  const opened = await openBrowser(url);
  if (!opened) {
    console.log('\nCouldn\'t auto-open the browser. Open this URL manually:\n');
    console.log(url + '\n');
  }

  let callback: CallbackResult;
  try {
    callback = await result;
  } catch (err: any) {
    if (err?.message === 'TIMEOUT') {
      throw new Error('Sign-in timed out. Try again or visit https://reroute.g-a-l-a-c-t-i-c.com/help');
    }
    throw err;
  }

  const keyName = `reroute-cli-${os.hostname()}`;
  const apiKey = await createApiKey(callback.session, keyName);
  const settingsLocation = await setClaudeEnv(apiKey.key);

  const displayUser = callback.userId || 'your account';
  console.log(`\n✓ Signed in as ${displayUser}`);
  console.log(`✓ Claude Code configured (${settingsLocation})`);
  console.log(`✓ Key: ${maskKey(apiKey.key)} (full key written to settings.json)\n`);
  console.log("You're ready. Open Claude Code and start coding at $9/mo.");
}
