// The game in its own window. The same page and the same small server as on the web, run from this folder.
const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('node:path');
const net = require('node:net');
const { pathToFileURL } = require('node:url');

// saves belong to the address the page comes from, so the port must not wander
const PORT = 47821;
// "Host for friends" starts with --lan: other computers may connect to this one
const LAN = process.argv.includes('--lan');

app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const free = () => new Promise((done) => { const s = net.createServer(); s.once('error', () => done(false)); s.listen(PORT, LAN ? '0.0.0.0' : '127.0.0.1', () => s.close(() => done(true))); });
let win = null;
async function start() {
  if (!(await free())) { dialog.showErrorBox('Borpse Bry Sisters', `Something else on this computer is using port ${PORT}. Close it and try again.`); app.quit(); return; }
  process.env.PORT = String(PORT);
  process.env.HOST = LAN ? '0.0.0.0' : '127.0.0.1';
  process.env.STATIC_DIR = path.join(__dirname, 'game');
  await import(pathToFileURL(path.join(__dirname, 'server.mjs')).href);
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({ width: 1600, height: 900, minWidth: 800, minHeight: 500, fullscreen: !process.env.BORPSE_WINDOWED, backgroundColor: '#14100c', title: 'Borpse Bry Sisters', icon: path.join(__dirname, 'icon.png'), webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
  const home = `http://127.0.0.1:${PORT}/`;
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(home)) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, k) => {
    if (k.type !== 'keyDown') return;
    if (k.key === 'F11' || (k.alt && k.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (k.key === 'F12') { win.webContents.toggleDevTools(); e.preventDefault(); }
  });
  await win.loadURL(home);
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(start).catch((e) => { dialog.showErrorBox('Borpse Bry Sisters', String(e)); app.quit(); });
  app.on('window-all-closed', () => app.quit());
}
