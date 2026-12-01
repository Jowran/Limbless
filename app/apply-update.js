// Remplace app.asar APRÈS la fermeture de Limbless (Windows verrouille le fichier), puis relance le jeu.
// Lancé par updater.js en mode Node (ELECTRON_RUN_AS_NODE=1) : apply-update.js <pid> <nouveau asar> <app.asar> <exe>
// L'ancien app.asar est gardé en app.asar.bak et remis en place en cas d'échec.
const fs = require('original-fs');
const path = require('path');
const { spawn } = require('child_process');
const [, , ppid, src, dst, exe] = process.argv;
const logFile = path.join(path.dirname(process.argv[1]), 'update.log');
const log = m => { try { fs.appendFileSync(logFile, new Date().toISOString() + ' ' + m + '\n'); } catch (e) {} };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const alive = pid => { try { process.kill(Number(pid), 0); return true; } catch (e) { return e.code === 'EPERM'; } };
(async () => {
  log('mise à jour : ' + src + ' -> ' + dst);
  for (let i = 0; i < 60 && alive(ppid); i++) await sleep(500);
  let ok = false, data;
  try { data = fs.readFileSync(src); } catch (e) { log('lecture impossible : ' + e.message); }
  if (data) {
    const bak = dst + '.bak';
    for (let i = 0; i < 40 && !ok; i++) {
      try { if (fs.existsSync(dst)) fs.copyFileSync(dst, bak); fs.writeFileSync(dst, data); ok = true; }
      catch (e) { log('tentative ' + (i + 1) + ' : ' + e.message); await sleep(500); }
    }
    if (!ok && fs.existsSync(bak)) { try { fs.copyFileSync(bak, dst); log('ancienne version remise'); } catch (e) { log('remise impossible : ' + e.message); } }
  }
  log(ok ? 'mise à jour terminée' : 'mise à jour ÉCHOUÉE');
  try { fs.unlinkSync(src); } catch (e) {}
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  spawn(exe, [], { detached: true, stdio: 'ignore', env }).unref();
})();
