import { runLogin } from './login.js';
import { runLogout } from './logout.js';
import { runWhoami } from './whoami.js';

const VERSION = '0.1.0';

const HELP = `reroute — Run Claude Code at DeepSeek prices.

Usage:
  npx reroute <command>

Commands:
  login       Sign in via GitHub and configure Claude Code
  logout      Clear local Claude Code config
  whoami      Show the currently configured API key prefix
  --version   Print version
  --help      Show this help

Docs: https://reroute.g-a-l-a-c-t-i-c.com
`;

async function main(argv: string[]): Promise<number> {
  const cmd = argv[2];
  switch (cmd) {
    case 'login':
      await runLogin();
      return 0;
    case 'logout':
      await runLogout();
      return 0;
    case 'whoami':
      await runWhoami();
      return 0;
    case '--version':
    case '-v':
    case 'version':
      console.log(VERSION);
      return 0;
    case undefined:
    case '--help':
    case '-h':
    case 'help':
      console.log(HELP);
      return cmd === undefined ? 1 : 0;
    default:
      console.error(`Unknown command: ${cmd}\n`);
      console.error(HELP);
      return 1;
  }
}

main(process.argv)
  .then((code) => process.exit(code))
  .catch((err) => {
    const msg = err instanceof Error ? err.message : String(err);
    // Detect common network issues
    if (msg.includes('ENOTFOUND') || msg.includes('ECONNREFUSED') || msg.includes('fetch failed')) {
      console.error(`Network error: ${msg}`);
      console.error('Check your internet connection and try again.');
    } else {
      console.error(`Error: ${msg}`);
    }
    process.exit(1);
  });
