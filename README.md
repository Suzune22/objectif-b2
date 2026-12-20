# Objectif B2 – anglais professionnel des mines, du pétrole et de l'énergie

Application web progressive (PWA) pour passer de l'anglais **A2 au niveau B2** en **1 h par jour, 6 jours sur 7**, sur 31 semaines, pour un ingénieur ou technicien en **mines, pétrole et énergie** qui veut travailler en anglais : réunions, sécurité, rapports, propositions techniques, exposés oraux et entretiens d'embauche dans des entreprises internationales.

C'est la **même application « Objectif B2 »** (même fichier `objectif-b2.html`, même présentation, mêmes modules, même base de données : vos progrès et vos sauvegardes sont conservés), **sans le Japon ni le japonais**, adaptée aux mines, au pétrole et à l'énergie, avec en plus la partie **Exposés** (un exposé du jour en bonus dans la séance, à la place du japonais, et une page Exposés dans la barre du bas).

- Interface en français, contenus en anglais avec traduction française à la demande.
- Fonctionne **hors ligne**, s'installe sur Android comme une application.
- **Aucun compte, aucun serveur** : vos données restent sur votre appareil (IndexedDB).
- Module IA **facultatif** pour corriger vos écrits et analyser vos réponses d'entretien.

---

## 0. Version HTML (sans rien installer)

Trois façons d'utiliser l'application, du plus simple au plus technique :

| Version | Comment | Sauvegarde des progrès | IA | Micro |
|---|---|---|---|---|
| **Page en ligne sur claude.ai** | Ouvrir le lien de l'artifact (téléphone ou ordinateur, connecté à votre compte Claude) | Dans votre compte Claude, synchronisée entre téléphone et ordinateur | Incluse, **sans clé** (utilise votre compte) | Dictée de claude.ai (Chrome, application de bureau) |
| **Fichier `objectif-b2.html`** | Double-cliquer sur le fichier (fonctionne hors ligne) | Dans le navigateur de cet appareil ; exportez régulièrement | Avec une clé API (Paramètres) | Reconnaissance vocale de Chrome |
| **Site web (PWA)** | Déployer sur Vercel / Netlify (sections 1 à 3) | Dans le navigateur, installable sur l'écran d'accueil | Avec une clé API | Reconnaissance vocale de Chrome |

Le fichier `objectif-b2.html` contient **toute** l'application (code, styles, 2 425 mots, textes, exercices) : copiez-le sur une clé USB, envoyez-le-vous par e-mail ou sur Google Drive, ouvrez-le dans **Chrome**. Sur Android, si le navigateur refuse d'enregistrer les progrès d'un fichier ouvert depuis le gestionnaire de fichiers, un bandeau jaune le signale : utilisez alors la page en ligne, ou exportez votre sauvegarde avant de fermer.

Pour passer d'une version à l'autre (ou changer d'appareil) : **Paramètres › Sauvegarde › Exporter**, puis **Importer** dans l'autre version.

Régénérer les fichiers HTML après une modification :

```bash
npm run build:html
```

Résultat : `objectif-b2.html` (fichier unique, aussi copié à la racine du projet) et `dist-artifact/` (page à publier sur claude.ai : `index.artifact.html` + dossier `assets/`, liste dans `files.json`).

Dans la page claude.ai, l'application utilise les capacités de la plateforme : stockage privé par personne (`db` + `user`, dossier `data/users/<id>/`), IA (`sample`), dictée (`dictation`), voix Claude en secours (`tts`) et enregistrement de fichiers (`downloads`). Les notifications et le fichier agenda `.ics` n'y sont pas disponibles : créez une alarme récurrente sur votre téléphone.

---

## 1. Installer et lancer sur votre ordinateur

Prérequis : **Node.js 22** (ou 20.19+). Téléchargez-le sur <https://nodejs.org> (version LTS).

```bash
npm install
```

```bash
npm run dev
```

Ouvrez l'adresse affichée (en général <http://localhost:5173>). Pour tester sur votre téléphone sur le même Wi-Fi :

```bash
npm run dev -- --host
```

puis ouvrez `http://<adresse-IP-de-votre-ordinateur>:5173` sur le téléphone.

> Le micro (reconnaissance vocale) et l'installation PWA exigent **HTTPS** sur téléphone. En local, ils ne fonctionnent que sur `localhost`. Une fois l'application déployée (étape 3), tout fonctionne.

### Autres commandes

| Commande | Rôle |
|---|---|
| `npm run build` | Construit la version site web (PWA) dans `dist/` |
| `npm run build:html` | Construit le fichier unique `objectif-b2.html` et la page claude.ai (`dist-artifact/`) |
| `npm run preview` | Sert la version construite (pour tester le hors-ligne) |
| `npm test` | Lance les tests automatiques (SM-2, plan, niveau, sauvegarde, IA…) |
| `npm run data:check` | Vérifie la cohérence de tout le contenu pédagogique JSON |
| `npm run data:build` | Régénère les banques de vocabulaire à partir de `scripts/vocab-src/*.txt` |

---

## 2. Installer l'application sur Android

1. Ouvrez l'adresse de votre site déployé dans **Chrome**.
2. Menu ⋮ → **« Installer l'application »** (ou « Ajouter à l'écran d'accueil »).
3. L'icône **B2** (Objectif B2) apparaît sur votre écran d'accueil. L'application fonctionne ensuite sans connexion (sauf le module IA).

Conseil : dans Paramètres Android → Synthèse vocale, installez les voix **anglaises** de Google pour une meilleure écoute.

---

## 3. Déployer gratuitement

Mettez d'abord le code sur GitHub (compte gratuit) :

```bash
git init
```

```bash
git add . && git commit -m "Objectif B2"
```

Créez un dépôt vide sur github.com, puis suivez les deux commandes `git remote add origin …` et `git push -u origin main` que GitHub affiche.

### Option A – Vercel

1. Connectez-vous sur <https://vercel.com> avec GitHub.
2. **Add New → Project**, choisissez le dépôt.
3. Vercel détecte Vite automatiquement (`vercel.json` est fourni) → **Deploy**.
4. Votre application est en ligne sur `https://<nom>.vercel.app`. Chaque `git push` la met à jour.

### Option B – Netlify

1. Connectez-vous sur <https://app.netlify.com> avec GitHub.
2. **Add new site → Import an existing project**, choisissez le dépôt.
3. Les réglages sont lus dans `netlify.toml` (commande `npm run build`, dossier `dist`) → **Deploy**.

Alternative sans GitHub : lancez `npm run build`, puis glissez-déposez le dossier `dist/` sur <https://app.netlify.com/drop>.

L'application utilise des adresses avec `#` (ex. `/#/seance`) : aucune règle de réécriture n'est nécessaire.

---

### Sauvegarde en ligne automatique et correction par IA (site Vercel)

- **Sauvegarde** : à la première ouverture, chaque appareil reçoit automatiquement son espace en ligne (aucun compte, aucun code). La progression y est envoyée en continu. Pour la retrouver sur un autre appareil : Paramètres → Sauvegarde en ligne → **Ajouter un autre appareil** (QR code ou lien à ouvrir une fois).
- **Correction par IA** : réservée aux personnes qui ont un code d'accès (Paramètres → Correction par l'IA).

À régler une seule fois sur vercel.com, dans le projet :

1. **Storage** → **Upstash for Redis** (gratuit) → *Connect* au projet : active la sauvegarde en ligne.
2. **Settings → Environment Variables** (pour l'IA) : `ACCESS_CODES` (codes séparés par des virgules) et `ANTHROPIC_API_KEY` (clé de l'API Claude).
3. **Deployments** → ⋯ → **Redeploy**.

Sans stockage, le site fonctionne comme avant : progression enregistrée sur l'appareil seulement.

## 4. Fonctionnalités

| Module | Contenu |
|---|---|
| **Test de niveau** | 30 questions (6 par niveau A1→C1 : grammaire, vocabulaire, compréhension). Estime le niveau CECR et **adapte le plan** : nouveaux mots/jour (12 à 30), vitesse de la voix, difficulté des textes, avance de la grammaire. À refaire à la fin de chaque phase. |
| **Plan de progression** | 31 semaines (21 déc. 2026 → fin juillet 2027) en 4 phases : bases A2→B1 · B1 technique · B1+ → B2 (format IELTS) · carrière : projet technique, exposés et entretien d'embauche. Date de début et date d'objectif modifiables. |
| **Séance du jour (60 min)** | 15 min vocabulaire (SM-2) · 15 min écoute (synthèse vocale + questions) · 15 min lecture + grammaire de la semaine · 15 min expression (écrit ou oral au micro). Le temps passé est enregistré automatiquement. |
| **Vocabulaire** | 8 banques, **2 425 mots** (≥ 300 chacune) avec définition simple, exemple, traduction : anglais général, géologie, hydrogéologie et eau, environnement et climat, mines et orpaillage, pétrole et raffinage, anglais académique, **énergie et électricité** (réseau, centrales, solaire, éolien, batteries, maintenance électrique, transition énergétique). Répétition espacée **SM-2**. Dans les textes, touchez un mot souligné pour voir sa définition et l'ajouter à vos cartes. |
| **Atelier d'écriture** | 6 sujets IELTS Task 1 (avec graphiques), 10 sujets Task 2, chronomètre, brouillons enregistrés automatiquement, module guidé **Projet technique** en 5 sections (contexte, problème et objectifs, méthode, résultats attendus, coût et bénéfices), modèle d'**e-mail de candidature**. Avec clé API : note IELTS estimée, critères officiels, corrections expliquées en français, version améliorée. |
| **Simulateur d'entretien d'embauche** | 30 questions typiques (présentation, motivation, compétences techniques, sécurité et mises en situation, carrière, personnalité et équipe) lues à voix haute, réponse au micro avec transcription et enregistrement, réponse modèle, auto-évaluation, entretien complet de 8 questions. Avec clé API : retour sur le contenu, la grammaire et la fluidité, réponse modèle et question de relance. |
| **Exposés** | 8 exposés modèles : se présenter, une mine à ciel ouvert, la formation du pétrole, la raffinerie, une causerie sécurité, l'énergie dans mon pays, mon projet d'amélioration, « Pourquoi ce poste ? ». Écoute phrase par phrase avec surlignage, traduction, défi mémoire (anglais masqué), présentation au micro, part des idées clés reprises, retour IA et historique de vos versions. |
| **Tableau de bord** | Série de jours (le dimanche ne la casse pas), heures cumulées, mots maîtrisés (intervalle ≥ 21 jours), niveau estimé, courbes de progression, compte à rebours jusqu'à votre objectif (25 juillet 2027 par défaut, modifiable). |
| **Rappels** | Notification quotidienne à l'heure choisie + fichier agenda `.ics` (lun.–sam.) avec alarme. |
| **Sauvegarde** | Export / import de toutes les données en JSON (la clé API est exclue par défaut). |

### Module IA (facultatif)

1. Créez une clé sur <https://console.anthropic.com> (paiement à l'usage ; une correction coûte quelques centimes).
2. Dans l'application : **Plus → Paramètres → Module IA**, collez la clé, **Enregistrer**, puis **Tester**.
3. Modèle par défaut : Claude Opus 5.5 (meilleure qualité). Claude Sonnet 5.5 ou Haiku 5.5 coûtent moins cher.

La clé est stockée uniquement dans le navigateur de votre appareil et n'est envoyée qu'à `api.anthropic.com`. N'utilisez pas cette fonction sur un ordinateur partagé.

---

### Phonétique

Chaque mot du vocabulaire (2 425) a sa phonétique en API, prononciation britannique : sur les cartes, dans les listes et quand on touche un mot dans un texte. Un guide « Comment lire la phonétique » (page Vocabulaire) explique chaque symbole pour un francophone, avec un exemple à écouter.

Sources : [Britfone](https://github.com/JoseLlarena/Britfone) (anglais britannique), [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) (converti en britannique) et transcriptions manuelles pour les termes techniques et noms propres (`scripts/phonetics/manual.json`). Pour régénérer : `python3 scripts/phonetics/build-ipa.py <dossier des dictionnaires>` puis `npm run data:build`.

## 5. Architecture

**Stack** : React 19 + Vite + TypeScript, Tailwind CSS 4, Dexie (IndexedDB, avec repli en mémoire via fake-indexeddb), vite-plugin-pwa (Workbox), Web Speech API, SDK officiel `@anthropic-ai/sdk` (chargé uniquement lors d'un appel IA avec clé), capacités `window.claude` dans la page claude.ai, Vitest.

```
objectif-b2-energie/
├── index.html                  Page d'entrée (thème sombre appliqué avant affichage)
├── vite.config.ts              Vite + Tailwind + PWA (manifeste, cache hors ligne) + tests
├── netlify.toml / vercel.json  Déploiement gratuit
├── public/                     Icônes de l'application (favicon, 192 px, 512 px)
├── scripts/
│   ├── vocab-src/*.txt         Sources des banques : mot|nature|définition|exemple|traduction
│   ├── build-vocab.mjs         Convertit les .txt en JSON (détecte doublons et erreurs)
│   ├── build-html.mjs          Produit le fichier HTML unique et la page claude.ai
│   └── check-data.mjs          Valide tout le contenu (réponses, identifiants, plan…)
└── src/
    ├── main.tsx, App.tsx       Démarrage (stockage, capacités, synchronisation), routes, thème
    ├── index.css               Styles Tailwind et composants (.card, .btn…), mode sombre
    ├── data/                   ★ TOUT le contenu pédagogique (JSON)
    │   ├── plan.json             31 semaines, 4 phases, objectifs
    │   ├── grammar.json          31 leçons expliquées en français + 186 exercices
    │   ├── placement.json        30 questions du test de niveau
    │   ├── listening.json        24 textes d'écoute + traduction + questions
    │   ├── reading.json          24 textes de lecture (format IELTS en phase 3)
    │   ├── writing.json          30 sujets quotidiens, IELTS Task 1/2, guide Projet technique, e-mail de candidature
    │   ├── interview.json        30 questions d'entretien d'embauche + conseils + réponses modèles
    │   ├── exposes.json          8 exposés modèles (anglais + français)
    │   └── vocab/*.json          8 banques de vocabulaire (générées)
    ├── db/db.ts                Schéma IndexedDB (cartes, temps, tests, textes, entretiens et exposés, réglages)
    ├── lib/
    │   ├── srs.ts                Algorithme SM-2
    │   ├── level.ts              Estimation CECR, équivalences IELTS
    │   ├── plan.ts               Semaine/phase courante, adaptation au niveau
    │   ├── session.ts            Génération de la séance du jour
    │   ├── vocab.ts              File de cartes (révisions dues + nouveaux mots)
    │   ├── stats.ts              Série, heures, mots maîtrisés, courbes
    │   ├── backup.ts             Export / import JSON
    │   ├── speech.ts             Synthèse vocale, reconnaissance vocale, enregistrement
    │   ├── ai.ts                 Correction d'écrits et retour d'entretien (clé API ou IA de claude.ai)
    │   ├── platform.ts           Détection de claude.ai et accès aux capacités (window.claude.use)
    │   ├── cloud.ts              Sauvegarde/synchronisation dans le compte Claude (documents ≤ 150 Ko)
    │   ├── router.tsx            Routeur par ancre (#seance, #vocabulaire…)
    │   ├── reminders.ts          Notifications et fichier agenda .ics
    │   ├── settings.ts           Réglages et progression du jour
    │   ├── content.ts / dates.ts Accès typé au contenu, dates locales
    │   └── *.test.ts             Tests automatiques
    ├── components/             Quiz, cartes mémoire, texte « touchable », graphiques SVG,
    │                           saisie vocale, retours IA, navigation
    └── pages/                  Dashboard, Today (séance), Placement, Plan, Vocabulary,
                                Writing, Interview, Exposes, Settings
```

### Modifier ou ajouter du contenu

- **Vocabulaire** : ajoutez une ligne `mot|nature|définition|exemple|traduction` dans `scripts/vocab-src/<thème>.txt`, puis `npm run data:build`. Vos progrès sont conservés (l'identifiant d'un mot = thème + mot).
- **Textes, exercices, questions** : éditez les fichiers de `src/data/`. `answer` est l'index (à partir de 0) de la bonne réponse dans `options` ; l'ordre est mélangé à l'affichage.
- Lancez toujours `npm run data:check` après une modification.

---

## 6. Limites connues (à lire)

- **Notifications** : sans serveur, une PWA ne peut pas réveiller le téléphone. La notification s'affiche si l'application est ouverte ou récemment utilisée. Pour un rappel **garanti**, utilisez le bouton « Ajouter à mon agenda (.ics) » dans les Paramètres.
- **Reconnaissance vocale** : fonctionne dans **Chrome** (Android et ordinateur) et Edge, nécessite Internet (service de Google) et HTTPS. Sur Firefox, enregistrez votre voix et tapez la réponse.
- **Voix** : la qualité dépend des voix installées sur l'appareil.
- **Données** : effacer les données du navigateur efface vos progrès → **exportez une sauvegarde chaque semaine**.
- **Niveau estimé** : le test de 30 questions donne une estimation, pas un score officiel. Pour un CV, passez un vrai test (IELTS, TOEIC, Linguaskill…).
- **Contenu** : le cas historique de Minamata (pollution au mercure) est cité dans quelques textes, car il est essentiel pour comprendre l'orpaillage au mercure.

Bon courage et bonne carrière ! Keep going!
