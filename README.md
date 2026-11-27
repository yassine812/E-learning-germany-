# Deutschweg local

Deutschweg regroupe 182 leçons de la Préparation à A2.1. Les explications animées en français et en arabe accompagnent des exemples audio en allemand. Le parcours associe la vidéo guidée, les pages du cours, la pratique orale et les exercices.

## Lancer la copie sur Windows

Installe Node.js 22 ou plus récent. Place ce dépôt à côté de la copie existante `deutschweg-local`, puis double-clique sur **Ouvrir Deutschweg local.cmd**. Le site s’ouvre sur `http://127.0.0.1:8780/` et utilise le profil Deutschweg déjà configuré sur le PC.

Si la copie qui contient tes supports se trouve ailleurs, indique son emplacement dans PowerShell avant de démarrer le serveur.

```powershell
$env:DEUTSCHWEG_CONTENT_DIR = 'D:\Cours\deutschweg-local'
npm start
```

Pour lancer les deux copies en parallèle, utilise par exemple `npm start -- 8794` et ouvre `http://127.0.0.1:8794/`.

## Où se trouvent les fichiers

- `web/` contient l’interface, les guides animés, les exemples pertinents et les références aux vidéos de Deutsche Welle.
- `data/` contient la structure du parcours et les scripts pédagogiques.
- La copie locale indiquée par `DEUTSCHWEG_CONTENT_DIR` fournit le catalogue de cours, les supports PDF, les enregistrements, les sous-titres et les corrigés. Elle contient également les dépendances Python et le modèle Vosk utilisés par le micro.
- Le profil de connexion et les comptes restent dans le répertoire local d’application de Windows. Les progrès sont sauvegardés dans le navigateur pour chaque compte.
