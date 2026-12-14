// npm run dev: serve the site on http://localhost:8000 and open it in the default browser once it is up.
// Works on Windows, macOS and Linux. Set NO_OPEN=1 to skip opening the browser.
import { spawn } from 'node:child_process';
import http from 'node:http';

const PORT = process.env.PORT || 8000;
const URL = `http://localhost:${PORT}`;
const win = process.platform === 'win32';

const server = spawn('npx', ['--yes', 'serve@14', '-l', String(PORT), '.'], { stdio: 'inherit', shell: win });
server.on('exit', code => process.exit(code ?? 0));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => server.kill(sig));

function openBrowser() {
  if (process.env.NO_OPEN) return;
  const [cmd, args] = win ? ['cmd', ['/c', 'start', '""', URL]]
    : process.platform === 'darwin' ? ['open', [URL]] : ['xdg-open', [URL]];
  spawn(cmd, args, { stdio: 'ignore', detached: true, windowsVerbatimArguments: win }).on('error', () => {
    console.log(`Open ${URL} in your browser.`);
  }).unref();
}

// wait until the server answers (the first run downloads `serve`, which can take a while)
const started = Date.now();
(function poll() {
  http.get(URL, res => { res.resume(); openBrowser(); })
    .on('error', () => { if (Date.now() - started < 120000) setTimeout(poll, 400); });
})();
