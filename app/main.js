const { app, BrowserWindow, protocol, net, Menu, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
const MIME = { '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.js': 'text/javascript', '.png': 'image/png', '.mp3': 'audio/mpeg' };
function serve(rel) {
  const p = path.join(__dirname, rel);
  if (!p.startsWith(__dirname) || !fs.existsSync(p)) return new Response('404', { status: 404 });
  return new Response(fs.readFileSync(p), { headers: { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' } });
}
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('app', req => serve(decodeURIComponent(new URL(req.url).pathname)));
  protocol.handle('https', req => {
    const u = new URL(req.url);
    if (u.hostname === 'fonts.googleapis.com') return serve('fonts/fonts.css');
    return net.fetch(req, { bypassCustomProtocolHandlers: true });
  });
  const win = new BrowserWindow({ width: 1280, height: 720, fullscreen: true, backgroundColor: '#000', autoHideMenuBar: true, webPreferences: { contextIsolation: true, preload: path.join(__dirname, 'preload.js') } });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  // Menu du jeu : quitter + résolution de la fenêtre
  ipcMain.on('quit', () => app.quit());
  ipcMain.on('res', (e, w, h) => {
    if (!w) { win.setFullScreen(true); return; }
    const size = () => { win.setContentSize(w, h); win.center(); };
    if (win.isFullScreen()) { win.once('leave-full-screen', () => setTimeout(size, 50)); win.setFullScreen(false); } else size();
  });
  // Mises à jour (Releases GitHub) : vérif auto au lancement + bouton du menu
  const upd = require('./updater.js');
  ipcMain.handle('update:check', () => upd.check(win, true));
  win.webContents.once('did-finish-load', () => setTimeout(() => upd.check(win, false), 3000));
  win.loadURL('app://limbless/index.html');
});
app.on('window-all-closed', () => app.quit());
