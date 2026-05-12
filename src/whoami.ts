import { readSettings } from './config.js';

export async function runWhoami(): Promise<void> {
  const settings = await readSettings();
  const key = settings.env?.ANTHROPIC_API_KEY;
  if (!key) {
    console.log('Not signed in. Run `reroute login`.');
    return;
  }
  const prefix = key.slice(0, 12);
  console.log(`${prefix}...`);
}
