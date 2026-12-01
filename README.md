# Limbless

Jeu Limbless pour Windows.

## Télécharger

Prends le fichier `Limbless-x.y.z-win64.zip` de la [dernière version](https://github.com/Jowran/Limbless/releases/latest), dézippe-le puis lance `Limbless.exe`.

## Mises à jour

Au lancement, le jeu regarde la dernière Release de ce dépôt. Si une version plus récente existe, il propose de l'installer : il télécharge `app.asar`, vérifie son empreinte SHA-256, remplace l'ancien (gardé en `app.asar.bak`) et se relance.

## Publier une version

```
bash tools/release.sh 1.0.1 "Ce qui change"
```

Le script change la version dans `app/package.json` et pousse sur main ; l'Action GitHub « Release » construit l'exe et publie la Release avec `app.asar` et le zip.

`app/index.html` est le jeu (copie de `Limbless.html`).
