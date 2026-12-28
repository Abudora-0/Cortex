<div align="center">

# Cortex

**Pour les étudiants de l'UET Lahore : notes du LMS, emploi du temps et GPA au même endroit.**

[Application en ligne](https://cortexlms.vercel.app/)

[English](../../README.md) · [اردو](README.ur.md) · [हिन्दी](README.hi.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · Français · [العربية](README.ar.md)

</div>

## Ce que ça fait

- Affiche vos résultats OBE officiels, le GPA de chaque semestre, votre CGPA et l'avancement du diplôme.
- GPA Lab : essayez des notes sur les cours pas encore notés, ou ajoutez des cours à venir pour voir où irait votre CGPA.
- Calculatrice : calcule le GPA sur plusieurs semestres, ajoute de nouveaux cours à votre dossier et indique ce qu'il faut pour atteindre un CGPA visé.
- La lecture des données a été vérifiée avec un vrai compte LMS. La fenêtre de l'extension n'a pas encore été essayée dans Chrome.
- Devoirs, tâches, notes de cours et annuaire des enseignants. Si Google Classroom est activé sur le site, vos devoirs arrivent ici, mais le rendu se fait toujours dans Classroom.
- Présence : les décomptes arrivent avec la synchronisation du LMS, ou vous saisissez les séances. Cortex indique votre taux par rapport au seuil de 75 % et le nombre d'absences encore possibles.
- Drive : parcourez votre dossier universitaire Google Drive, en lecture seule.
- Six couleurs de thème, mode clair et sombre, mise en page pour mobile et ajout à l'écran d'accueil.

## Connecter votre LMS

La page de connexion du LMS comporte la vérification « I'm not a robot » : un serveur ne peut donc pas se connecter à votre place. Cortex lit les données depuis votre propre navigateur, une fois connecté. Il ne voit ni n'enregistre jamais votre mot de passe LMS.

### Extension de navigateur (ordinateur)

1. Dans Cortex, ouvrez Settings, cliquez sur Download Cortex Connect et décompressez le fichier.
2. Ouvrez `chrome://extensions` (ou `edge://extensions`), activez le mode développeur, cliquez sur Load unpacked et choisissez le dossier `cortex-connect`.
3. Rechargez Settings et cliquez sur Connect LMS.

Une petite fenêtre du LMS s'ouvre. Connectez-vous et cochez le captcha. La synchronisation démarre seule et la fenêtre se ferme à la fin.

### Bookmarklet (téléphone, ou sans rien installer)

Copiez le favori Cortex Sync depuis Settings. Connectez-vous au LMS puis lancez-le. Il charge le script de synchronisation depuis Cortex, les corrections arrivent donc sans avoir à le recréer.

### Ce qui est synchronisé

Profil, résultats avec notes et enseignants, programmes des cours, cours du semestre en cours, présence et emploi du temps hebdomadaire. Les notes sont conservées telles que l'université les a attribuées, car l'UET note de façon relative et un même pourcentage peut donner des lettres différentes.

La synchronisation ne remplace que les données du LMS. Ce que vous avez ajouté à la main reste en place, et un programme que vous avez modifié n'est pas écrasé.

Limites à connaître :

- La présence apparaît quand les enseignants commencent à la saisir. Ensuite, la synchronisation remplace les décomptes que vous avez saisis pour ce cours.
- L'emploi du temps suppose que la première heure commence à 8 h 00 et que chaque séance dure une heure, sauf si le LMS donne les horaires.
- L'extension et l'import de l'emploi du temps ont été testés avec des données fictives, pas encore avec un vrai compte LMS.

## Emploi du temps depuis le PDF du département

Sur la page Schedule, choisissez le PDF d'emploi du temps du département puis votre section. Cortex n'ajoute que les cours de votre section, avec salle et enseignant, et garde ceux que vous avez saisis. Le fichier est lu sur votre appareil, et cela marche aussi sur téléphone. Le lecteur est conçu pour la mise en page de l'emploi du temps départemental de l'UET.

## Lancer en local

```bash
npm install
cp .env.example .env
npm run dev        # http://localhost:3001
```

Renseignez `AUTH_SECRET` dans `.env` (`npx auth secret` en génère un). La base de données est un fichier SQLite local. Avec `npm run dev`, une adresse e-mail suffit pour se connecter. La connexion Google, Drive, le mode à faible mémoire et le déploiement sont décrits dans le [README anglais](../../README.md#running-it-locally).

## Licence

© 2026 Muhammad Abdullah. Tous droits réservés. Vous pouvez lire le code et l'exécuter pour votre usage personnel. Le publier ou le vendre demande une autorisation écrite. Voir [LICENSE](../../LICENSE).
