import { clearClaudeEnv } from './config.js';

export async function runLogout(): Promise<void> {
  await clearClaudeEnv();
  console.log('Signed out locally. Revoke fully at https://auth.g-a-l-a-c-t-i-c.com/dashboard');
}
