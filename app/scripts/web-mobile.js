const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');

// iPhone 16 Pro CSS viewport (402x874 pt); outer window adds OS --app frame chrome.
const VIEWPORT = { width: 402, height: 874 };
const FRAME_CHROME = {
  win32: { width: 16, height: 39 },
  darwin: { width: 0, height: 28 },
  linux: { width: 0, height: 36 },
};
const DEFAULT_PORT = 8081;
const PREVIEW_PORT_OFFSET = 1000;
const POLL_INTERVAL_MS = 300;
const READY_TIMEOUT_MS = 60_000;

function getWindowSize(platform = process.platform) {
  const chrome = FRAME_CHROME[platform] ?? FRAME_CHROME.linux;
  return {
    width: VIEWPORT.width + chrome.width,
    height: VIEWPORT.height + chrome.height,
  };
}

function parsePort(value) {
  const port = Number(value);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : null;
}

function parsePortArg(argv) {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--port' || arg === '-p') {
      return parsePort(argv[i + 1]);
    }
    if (arg.startsWith('--port=')) {
      return parsePort(arg.slice('--port='.length));
    }
    if (arg.startsWith('-p=')) {
      return parsePort(arg.slice('-p='.length));
    }
  }
  return null;
}

function isPortFreeOnHost(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.once('error', (err) => {
      resolve(err.code !== 'EADDRINUSE' && err.code !== 'EACCES');
    });
    const onListening = () => {
      server.close(() => resolve(true));
    };
    if (host) {
      server.listen(port, host, onListening);
    } else {
      server.listen(port, onListening);
    }
  });
}

async function findFreePort(startPort) {
  for (let port = startPort; port < startPort + 100 && port <= 65535; port++) {
    // Check sequentially so wildcard and loopback binds on the same port do not collide.
    let free = true;
    for (const host of [undefined, '0.0.0.0', '127.0.0.1']) {
      if (!(await isPortFreeOnHost(port, host))) {
        free = false;
        break;
      }
    }
    if (free) return port;
  }
  return startPort;
}

function findBrowser(platform = process.platform, env = process.env) {
  if (platform === 'win32') {
    const roots = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LocalAppData].filter(Boolean);
    const binaries = [
      'Google\\Chrome\\Application\\chrome.exe',
      'Microsoft\\Edge\\Application\\msedge.exe',
      'BraveSoftware\\Brave-Browser\\Application\\brave.exe',
    ];
    for (const bin of binaries) {
      for (const root of roots) {
        const candidate = path.join(root, bin);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
    return null;
  }

  if (platform === 'darwin') {
    const candidates = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ];
    return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
  }

  const dirs = (env.PATH ?? '').split(path.delimiter).filter(Boolean);
  const names = [
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    'microsoft-edge',
    'brave-browser',
  ];
  for (const name of names) {
    for (const dir of dirs) {
      const candidate = path.join(dir, name);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return null;
}

function resetWindowPlacement(profileDir) {
  // Clear saved bounds so Chrome/Edge honors --window-size on every launch while keeping session data.
  const prefsPath = path.join(profileDir, 'Default', 'Preferences');
  if (!fs.existsSync(prefsPath)) return;
  try {
    const prefs = JSON.parse(fs.readFileSync(prefsPath, 'utf8'));
    if (prefs && typeof prefs.browser === 'object' && prefs.browser !== null) {
      for (const key of Object.keys(prefs.browser)) {
        if (key.includes('window_placement')) delete prefs.browser[key];
      }
      fs.writeFileSync(prefsPath, JSON.stringify(prefs));
    }
  } catch {
    // Ignore malformed or locked Preferences file.
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readAppName(appRoot) {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));
    if (typeof pkg.name === 'string' && pkg.name.trim()) {
      return pkg.name.charAt(0).toUpperCase() + pkg.name.slice(1);
    }
  } catch {
    // Fall back to default title.
  }
  return 'Expo';
}

function renderPreviewHtml(expoUrl, appName) {
  const safeTitle = escapeHtml(`${appName} — iPhone 16 Pro`);
  const safeUrl = escapeHtml(expoUrl);
  const w = VIEWPORT.width;
  const h = VIEWPORT.height;

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <link rel="icon" type="image/png" href="${safeUrl}/favicon.png" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #0e1014;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .phone {
      box-sizing: content-box;
      width: ${w}px;
      height: ${h}px;
      border: 10px solid #1e2128;
      border-radius: 22px;
      overflow: hidden;
      background: #000;
      box-shadow: 0 24px 72px rgba(0, 0, 0, 0.55);
      transform-origin: center center;
      flex: none;
    }
    body.compact .phone {
      border: 0;
      border-radius: 0;
      box-shadow: none;
    }
    iframe {
      display: block;
      width: ${w}px;
      height: ${h}px;
      border: 0;
      background: #fff;
    }
  </style>
</head>
<body>
  <div class="phone" id="phone">
    <iframe
      src="${safeUrl}"
      title="${safeTitle}"
      allow="geolocation; clipboard-read; clipboard-write; camera; microphone"
    ></iframe>
  </div>
  <script>
    const W = ${w};
    const H = ${h};
    const BEZEL = 20;
    const phone = document.getElementById('phone');
    function fit() {
      const compact = window.innerWidth <= W + 24 && window.innerHeight <= H + 24;
      document.body.classList.toggle('compact', compact);
      const outerW = compact ? W : W + BEZEL;
      const outerH = compact ? H : H + BEZEL;
      const pad = compact ? 0 : 32;
      const scale = Math.min(1, (window.innerWidth - pad) / outerW, (window.innerHeight - pad) / outerH);
      phone.style.transform = scale < 1 ? 'scale(' + scale + ')' : 'none';
    }
    fit();
    window.addEventListener('resize', fit);
  </script>
</body>
</html>`;
}

function startPreviewServer(expoUrl, appName, port) {
  const html = renderPreviewHtml(expoUrl, appName);
  const server = http.createServer((_req, res) => {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(html);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, () => resolve(server));
  });
}

async function waitForServer(url, isAborted) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline && !isAborted()) {
    try {
      const res = await fetch(`${url}/status`, { signal: AbortSignal.timeout(1000) });
      if (res.status < 500) return true;
    } catch {
      // Server not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  return false;
}

function launchMobileBrowser(previewUrl, expoUrl, profileDir) {
  const browserPath = findBrowser();
  if (!browserPath) {
    console.warn(
      `[web:mobile] Browser Chromium (Chrome/Edge/Brave) tidak ditemukan. Buka manual: ${previewUrl}`,
    );
    return;
  }

  resetWindowPlacement(profileDir);
  const { width, height } = getWindowSize();
  process.stdout.write(
    `\n[web:mobile] Membuka ${previewUrl} ukuran iPhone 16 Pro (${VIEWPORT.width}x${VIEWPORT.height}) -> ${expoUrl}\n`,
  );

  // shortcut: iframe shell locks 402x874 viewport across resizes/fullscreen without DevTools touch emulation; add CDP emulation only if touch-specific bugs appear.
  const browser = spawn(
    browserPath,
    [
      `--app=${previewUrl}`,
      `--window-size=${width},${height}`,
      `--user-data-dir=${profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
    ],
    { detached: true, stdio: 'ignore' },
  );
  browser.unref();
}

async function main() {
  const appRoot = path.resolve(path.dirname(process.argv[1]), '..');
  const expoCli = require.resolve('expo/bin/cli', { paths: [appRoot] });
  const extraArgs = process.argv.slice(2);
  const isHelp = extraArgs.includes('--help') || extraArgs.includes('-h');

  if (isHelp) {
    const child = spawn(process.execPath, [expoCli, 'start', '--web', ...extraArgs], {
      cwd: appRoot,
      stdio: 'inherit',
    });
    child.once('exit', (code) => process.exit(code ?? 0));
    return;
  }

  const explicitPort = parsePortArg(extraArgs);
  const preferredPort = parsePort(process.env.RCT_METRO_PORT) ?? DEFAULT_PORT;
  const port = explicitPort ?? (await findFreePort(preferredPort));
  const hasWebFlag = extraArgs.includes('--web') || extraArgs.includes('-w');

  const expoArgs = [
    expoCli,
    'start',
    ...(hasWebFlag ? [] : ['--web']),
    ...(explicitPort ? [] : ['--port', String(port)]),
    ...extraArgs,
  ];

  // BROWSER=none stops Expo from opening a second full-sized default browser tab.
  const expo = spawn(process.execPath, expoArgs, {
    cwd: appRoot,
    stdio: 'inherit',
    env: { ...process.env, BROWSER: 'none' },
  });

  let previewServer = null;
  let expoExited = false;
  const cleanup = () => {
    if (previewServer) {
      previewServer.close();
      previewServer = null;
    }
  };

  expo.once('exit', (code, signal) => {
    expoExited = true;
    cleanup();
    process.exit(code ?? (signal ? 1 : 0));
  });
  expo.once('error', (err) => {
    expoExited = true;
    cleanup();
    console.error('[web:mobile] Gagal menjalankan Expo:', err.message);
    process.exit(1);
  });

  process.on('SIGINT', () => {
    cleanup();
    if (!expoExited) expo.kill('SIGINT');
  });
  process.on('SIGTERM', () => {
    cleanup();
    if (!expoExited) expo.kill('SIGTERM');
  });

  const expoUrl = `http://localhost:${port}`;
  const ready = await waitForServer(expoUrl, () => expoExited);
  if (expoExited) return;

  if (!ready) {
    console.warn(`[web:mobile] Server belum merespons di ${expoUrl} setelah 60 detik.`);
    return;
  }

  const appName = readAppName(appRoot);
  const previewPort = await findFreePort(port + PREVIEW_PORT_OFFSET);
  if (expoExited) return;
  previewServer = await startPreviewServer(expoUrl, appName, previewPort);
  const previewUrl = `http://localhost:${previewPort}`;
  const slug = appName.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  const profileDir = path.join(os.tmpdir(), `expo-web-mobile-${slug}`);
  launchMobileBrowser(previewUrl, expoUrl, profileDir);
}

module.exports = {
  VIEWPORT,
  findBrowser,
  findFreePort,
  getWindowSize,
  parsePortArg,
  renderPreviewHtml,
  resetWindowPlacement,
  startPreviewServer,
};

if (require.main === module) {
  main();
}
