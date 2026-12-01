// Mises à jour de Limbless via les Releases GitHub (repo public, sans token).
// Chaque Release : tag « vX.Y.Z » > version de package.json, avec un fichier « app.asar » attaché.
const { app, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn } = require('child_process');

const REPO = process.env.LIMBLESS_UPDATE_REPO || 'Jowran/Limbless';
const parts = v => String(v || '').replace(/^v/i, '').split(/[.-]/).slice(0, 3).map(n => parseInt(n, 10) || 0);
const newer = (a, b) => { const x = parts(a), y = parts(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const target = () => path.join(process.resourcesPath, 'app.asar');

async function gh(url, accept) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Limbless-updater', Accept: accept || 'application/vnd.github+json' }, signal: AbortSignal.timeout(60000) });
  if (r.status === 404) throw new Error('aucune version publiée');
  if (r.status === 403 || r.status === 429) throw new Error('GitHub limite les requêtes, réessaie plus tard');
  if (!r.ok) throw new Error('GitHub a répondu ' + r.status);
  return r;
}

// vérifie qu'un fichier est bien un app.asar de Limbless
function checkAsar(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const head = Buffer.alloc(16); fs.readSync(fd, head, 0, 16, 0);
    if (head.readUInt32LE(0) !== 4) throw new Error("ce n'est pas un fichier asar");
    const len = head.readUInt32LE(12);
    if (len < 2 || len > 50 * 1024 * 1024) throw new Error('en-tête asar invalide');
    const json = Buffer.alloc(len); fs.readSync(fd, json, 0, len, 16);
    const files = JSON.parse(json.toString('utf8')).files || {};
    for (const f of ['main.js', 'index.html', 'preload.js', 'package.json', 'updater.js']) if (!files[f]) throw new Error('fichier incomplet (' + f + ' manquant)');
  } finally { fs.closeSync(fd); }
}

async function install(rel, asset) {
  const ofs = require('original-fs');   // écrit un .asar sans la « magie asar » d'Electron
  const dir = path.join(app.getPath('userData'), 'update');
  ofs.mkdirSync(dir, { recursive: true });
  const buf = Buffer.from(await (await gh(asset.browser_download_url, 'application/octet-stream')).arrayBuffer());
  if (asset.size && buf.length !== asset.size) throw new Error('téléchargement incomplet');
  const want = /^sha256:([0-9a-f]{64})$/i.exec(asset.digest || '');
  if (want && crypto.createHash('sha256').update(buf).digest('hex') !== want[1].toLowerCase()) throw new Error('fichier corrompu (empreinte SHA-256 différente)');
  const file = path.join(dir, 'app-' + String(rel.tag_name).replace(/[^\w.-]/g, '') + '.bin');
  ofs.writeFileSync(file, buf);
  checkAsar(file);
  // app.asar est verrouillé tant que le jeu tourne : un petit script le remplace après la fermeture puis relance
  const script = path.join(dir, 'apply-update.js');
  ofs.writeFileSync(script, fs.readFileSync(path.join(__dirname, 'apply-update.js')));
  spawn(process.execPath, [script, String(process.pid), file, target(), process.execPath], {
    detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
  }).unref();
  setTimeout(() => app.quit(), 300);
}

let busy = false;
// manual = true : vient du bouton du menu (on affiche aussi « à jour » et les erreurs)
async function check(win, manual) {
  if (busy) return { ok: false, error: 'déjà en cours' };
  busy = true;
  try {
    const rel = await (await gh((process.env.LIMBLESS_UPDATE_API || `https://api.github.com/repos/${REPO}/releases/latest`))).json();
    const cur = app.getVersion(), latest = String(rel.tag_name || '').replace(/^v/i, '');
    if (!newer(latest, cur)) {
      if (manual) await dialog.showMessageBox(win, { type: 'info', title: 'Limbless', message: 'Limbless est à jour', detail: 'Version ' + cur + '.', noLink: true });
      return { ok: true, available: false, current: cur, latest };
    }
    const asset = (rel.assets || []).find(a => a.name === 'app.asar');
    const auto = !!asset && app.isPackaged;
    const r = await dialog.showMessageBox(win, {
      type: 'info', title: 'Limbless', noLink: true, defaultId: 0, cancelId: 1,
      buttons: auto ? ['Installer et relancer', 'Plus tard'] : ['Ouvrir la page', 'Plus tard'],
      message: 'Nouvelle version ' + latest + ' disponible',
      detail: 'Version actuelle : ' + cur + '.' + (rel.body ? '\n\n' + String(rel.body).slice(0, 800) : '')
    });
    if (r.response !== 0) return { ok: true, available: true, current: cur, latest };
    if (!auto) { if (/^https:\/\/github\.com\//.test(rel.html_url)) shell.openExternal(rel.html_url); return { ok: true, available: true }; }
    await install(rel, asset);
    return { ok: true, installing: true };
  } catch (e) {
    if (manual) dialog.showMessageBox(win, { type: 'warning', title: 'Limbless', message: 'Recherche de mise à jour impossible', detail: e.message, noLink: true });
    return { ok: false, error: e.message };
  } finally { busy = false; }
}
module.exports = { check };
