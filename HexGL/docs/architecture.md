# HexGL — Architecture (état actuel)

> Document descriptif de l'état du dépôt au commit `8731dce` (« Modifs V5 »).
> Chemins relatifs à `HexGL/` (la racine git est le dossier parent `cc-tp-hexgl/`).
> Ce document constate ; il ne propose aucune correction.

---

## 1. Stack et points d'entrée

| Élément | Valeur constatée |
|---|---|
| Type d'application | Site **100 % statique** : HTML + JavaScript navigateur (ES5), aucun build, aucun `package.json`, aucun serveur applicatif |
| Rendu 3D | WebGL via **Three.js r50dev** (`libs/Three.dev.js`, minifié, `THREE.REVISION = "50dev"`) |
| Post-traitement | `libs/ShaderExtras.js` + `libs/postprocessing/*` (EffectComposer, RenderPass, BloomPass, ShaderPass, MaskPass) |
| Langages sources | JavaScript écrit à la main (`bkcore/`) + **CoffeeScript compilé** (`bkcore.coffee/*.coffee` → `.js`, `launch.coffee` → `launch.js`) ; les `.js` générés sont versionnés |
| Compilateurs CoffeeScript | Versions mélangées dans les en-têtes générés : 1.4.0 (`Timer`, `ImageData`, `Particles`, `OrientationController`), 1.6.3 (`GamepadController`), 1.7.1 (`Utils`, `TouchController`, `launch.js`) |
| Audio | Web Audio API (`AudioContext`), repli sur `<audio>` HTML5 (`bkcore/Audio.js`) |
| Entrées | Clavier, tactile, manette (Gamepad API), Leap Motion (`libs/leap-0.4.1.min.js`), orientation de l'appareil |
| Organisation du code | Namespace global `window.bkcore` (`bkcore.hexgl`, `bkcore.threejs`, `bkcore.controllers`), aucun système de modules ; l'ordre des `<script>` dans `index.html` fait office de résolution de dépendances |
| Tests | QUnit 2.26.0 embarqué (`formation/tests/vendor/`), exécuté dans Chrome headless (`ci-chrome.sh` / `ci-chrome.bat`) |
| Service | N'importe quel serveur HTTP statique (README : `python -m SimpleHTTPServer` ; `python3 -m http.server` fonctionne) |

### Points d'entrée

| Fichier | Rôle |
|---|---|
| `index.html` | **Seul point d'entrée du jeu.** Contient le DOM des écrans (`#step-1` à `#step-5`, `#credits`), charge 33 scripts dans un ordre fixe (dont `branding.js` juste avant `launch.js`), termine par `launch.js` |
| `launch.js` (généré depuis `launch.coffee`) | Amorçage : menu, lecture des paramètres d'URL, détection WebGL, instanciation de `bkcore.hexgl.HexGL` |
| `formation/tests/index.html` | Page de tests QUnit (charge uniquement `bkcore.coffee/Utils.js`) |
| `bkcore.coffee/tests.html` | Ancienne page « CoffeeScript Tests » : charge `Timer.js`, `ImageData.js`, `Three.r53.js`, sans aucune assertion |
| `libs/Editor.html` | Outil annexe indépendant (éditeur à base de jQuery 1.8, Kinetic, Ace) non relié au jeu |
| `manifest.webapp` / `package.webapp` / `package.zip` / `cache.appcache` | Artefacts de distribution Firefox OS / AppCache (v1.0.1-ffos, 2013) |

---

## 2. Flux principal de lancement

```
index.html
  └─ <script> x33 (libs → bkcore.coffee → bkcore/threejs → Audio → bkcore/hexgl → tracks → HexGL → branding.js → launch.js)
       └─ bkcore/Audio.js s'exécute dès le chargement : bkcore.Audio.init() crée un AudioContext
       └─ branding.js applique `window.BRANDING` au chargement : variables CSS sur <html>, titre et og:title, nom, message, logo (#brand-*) ; si le logo échoue, son nom en texte prend le relais
launch.js
  1. Lit les paramètres d'URL controlType / quality / hud / godmode via bkcore.Utils.getURLParameter
     (défauts : controlType = 0 ou 1 si tactile, quality = 3, hud = 1, godmode = 0)
  2. Branche un onclick cyclique sur chaque option du menu (#s-controlType, #s-quality, #s-hud, #s-godmode)
  3. hasWebGL() : si absent → #start affiche "WebGL is not supported!" et redirige vers get.webgl.org
  4. Clic #start   → masque #step-1, affiche #step-2 (image css/help-<controlType>.png)
  5. Clic #step-2  → affiche #step-3 (barre de progression) puis init(...)
init(controlType, quality, hud, godmode)
  6. new bkcore.hexgl.HexGL({... track: 'Cityscape', difficulty: 0, gameover: #step-5 ...})
       └─ constructeur : initRenderer() → THREE.WebGLRenderer + bkcore.threejs.RenderManager
                         écouteur keydown Échap → reset()
  7. window.hexGL = hexGL (exposé globalement)
  8. hexGL.load() → Cityscape.load() → new bkcore.threejs.Loader → chargement asynchrone
       textures (textures/ si quality < 2, textures.full/ sinon), cube map skybox,
       géométries JSON (geometries/), analyseurs ImageData (collision.png, height.png),
       images HUD, sons (audio/*.ogg)
  9. onLoad : hexGL.init()
       ├─ initHUD()                (canvas 2D superposé dans #overlay)
       ├─ track.buildMaterials()   (matériaux selon la qualité)
       ├─ track.buildScenes()      (scène "sky" + scène "game", vaisseau, ShipControls,
       │                            ShipEffects, CameraChase, tweakShipControls())
       └─ initGameComposer()       (sky → game → [bloom si quality>2] → hexvignette | screen)
     masque #step-3, affiche #step-4, hexGL.start()
 10. start() : manager.setCurrent("game"), boucle requestAnimationFrame → update(), puis initGameplay()
 11. Gameplay : compte à rebours step 0→3 (startDelay 1000 ms + 3 × 1500 ms), step 4 = course
     (modes.timeattack : RaceData.tick, HUD temps, détection de checkpoint par couleur de pixel),
     3 tours → end(FINISH) ; bouclier à 0 → end(DESTROYED) ; step 100 → onFinish après 2 s
 12. onFinish → shipControls.terminate() → displayScore() : affiche #step-5 avec le temps total
 13. Clic #step-5 → window.location.reload()
```

Boucle par frame (`RenderManager.renderCurrent` → callback de la scène "game" dans `Cityscape.js`) :
`shipControls.update(dt)` → `shipEffects.update(dt)` → `cameraChase.update(dt, speedRatio)` →
`composers.game.render(dt)` → `hud.update(...)` → couleur de vignette rouge si bouclier < 20 %.
`dt = delta / 16.6` (normalisation sur 60 fps) ; un compteur `lowFPS` s'incrémente pour chaque frame > 25 ms.

---

## 3. Principaux modules, fichiers et assets

### 3.1 Code du jeu — `bkcore/hexgl/`

| Fichier | Lignes | Responsabilité |
|---|---|---|
| `HexGL.js` | 446 | Orchestrateur : options, renderer, composer, HUD, gameplay, écran de score, réglages de difficulté (`tweakShipControls`) |
| `Gameplay.js` | 230 | Machine à états de la course (compte à rebours, tours, fin), modes `timeattack` / `replay` / `survival` (ce dernier vaut `null`), détection de checkpoint |
| `ShipControls.js` | 806 | Physique du vaisseau : entrées (clavier + contrôleurs), vitesse, dérive, roulis, boost, collisions et hauteur lues sur des images, bouclier, destruction |
| `ShipEffects.js` | 186 | Particules et effets visuels du booster |
| `CameraChase.js` | — | Caméra de poursuite (modes, lerp) |
| `HUD.js` | 269 | HUD dessiné sur un canvas 2D : vitesse, bouclier, temps, tour, messages animés |
| `RaceData.js` | — | Enregistrement / relecture de la trajectoire (position + quaternion par tick) |
| `tracks/Cityscape.js` | 521 | Unique piste : liste d'assets par qualité, matériaux, scènes, lumières, câblage des composants, callback de rendu |
| `Ladder.js` | — | Classement en ligne (Hall of Fame) — **non chargé par `index.html`** |

### 3.2 Socle technique — `bkcore/threejs/`, `bkcore/Audio.js`, `bkcore.coffee/`

| Fichier | Responsabilité |
|---|---|
| `bkcore/threejs/RenderManager.js` | Registre de scènes nommées (`add/get/remove/setCurrent/renderCurrent`), polyfill `window.perfNow` |
| `bkcore/threejs/Loader.js` | Chargeur multi-ressources avec suivi de progression (`textures`, `texturesCube`, `geometries`, `analysers`, `images`, `sounds`) |
| `bkcore/threejs/Shaders.js` | Shaders GLSL maison (`normal`, `normalV`, `hexvignette`, …) |
| `bkcore/threejs/Particles.js` | Système de particules (version chargée par le jeu) |
| `bkcore/threejs/Preloader.js` | Non chargé par `index.html` |
| `bkcore/Audio.js` | Façade audio globale `bkcore.Audio` (`addSound/play/stop/volume/setListenerPos`) |
| `bkcore.coffee/Utils.js` | Utilitaires : `createNormalMaterial`, `projectOnScreen`, `getURLParameter`, `getOffsetTop`, `scrollTo`, `updateClass`, `request`, `isTouchDevice` |
| `bkcore.coffee/Timer.js` | Chronomètre (`start/pause/update/getElapsedTime`) + formatage statique (`msToTime`, `msToTimeString`, `zfill`) |
| `bkcore.coffee/ImageData.js` | Chargement d'image en pixels lisibles (`getPixel`, `getPixelBilinear`, `getPixelF`, …) — base des cartes de collision/hauteur/checkpoints |
| `bkcore.coffee/controllers/*` | `TouchController`, `OrientationController`, `GamepadController` (chacun avec `isCompatible()`) |
| `bkcore.coffee/threejs/Particles.js` | Variante CoffeeScript de `Particles` — **non chargée** (le jeu charge `bkcore/threejs/Particles.js`) |

### 3.3 Bibliothèques tierces — `libs/`

| Fichier | Statut |
|---|---|
| `Three.dev.js` (r50dev) | Utilisé par le jeu |
| `Three.r53.js` | Utilisé uniquement par `bkcore.coffee/tests.html` |
| `ShaderExtras.js`, `postprocessing/*` | Utilisés (seuls 5 des 9 passes sont chargés) |
| `leap-0.4.1.min.js` | Chargé ; utilisé si `controlType == 2` |
| `Detector.js`, `Stats.js`, `DAT.GUI.min.js` | Chargés par `index.html`, **aucune référence** dans `bkcore/` ni `launch.js` |
| `Editor.html` + `Editor_files/` | Outil séparé (jQuery 1.8, Kinetic, Ace, class.js…), hors du jeu |

### 3.4 Assets

| Dossier | Contenu | Volume |
|---|---|---|
| `textures/` | Textures « basse définition » (HUD, particules, vaisseau, piste, skybox) + `tracks/cityscape/collision.png`, `height.png` | 39 fichiers, 4,3 Mo |
| `textures.full/` | Mêmes noms en haute définition, utilisés si `quality >= 2` | 39 fichiers, 5,3 Mo |
| `geometries/` | Modèles Three.js au format JSON (vaisseau feisar, booster, piste, gratte-ciels, bannière, bonus) | 10 fichiers, 1,4 Mo |
| `audio/` | `bg`, `boost`, `crash`, `destroyed`, `wind` (`.ogg`) + `LICENSE` | 2,1 Mo |
| `replays/cityscape-casual/bkcore.replay.json` | Données de replay (non référencées par le code chargé) | 612 Ko |
| `css/` | `multi.css`, `fonts.css`, `touchcontroller.css`, police BebasNeue, `help-0..3.png`, images mobile, `title.png` (plus utilisé par l'accueil depuis le branding ACME), `bg.jpg` | — |
| `formation/identite/logo.png` | Logo ACME, chargé à l'exécution par `branding.js` (repli texte « ACME » si absent) | 363 Ko |
| `package.zip` | Archive Firefox OS (161 entrées) | 3,1 Mo |

Les cartes `collision.png` / `height.png` sont lues pixel par pixel : collisions = canal rouge, checkpoints = pixels `r=255, g=255, b<250` (la valeur de `b` est l'index du checkpoint), avec un ratio `2048 / 6000` entre coordonnées monde et pixels.

### 3.5 Formation et outillage

| Chemin | Contenu |
|---|---|
| `formation/tests/` | `index.html`, `browser-tests.js`, `vendor/qunit-2.26.0.*`, `ci-chrome.sh`, `ci-chrome.bat`, `README.md` |
| `formation/identite/` | Charte graphique ACME (PDF) et logo |
| `formation/tickets/company-event.md` | Ticket de formation |
| `work/001-company-event-acme/` | Spec et plan de la personnalisation ACME (le plan décrit l'état avant l'étape 2 : le code fait foi) |
| `.claude/skills/run-hexgl/` | Skill de lancement / pilotage headless (non versionné à ce jour) |

---

## 4. Dépendances et zones legacy à risque

### 4.1 Dépendances

- **Aucun gestionnaire de paquets** : toutes les bibliothèques sont copiées dans `libs/`, figées à des versions de 2012-2013.
- **Three.js r50dev** : API d'avant r60 (`multiplySelf`, `subSelf`, `addSelf`, `lerpSelf`, `slerpSelf`, `matrix.n14/n44`, `rotateByAxis`, `setRotationFromQuaternion`, `uniforms.x.texture`, `THREE.Sprite({...})`, `doubleSided`, `computeTangents`). Le code y est intimement couplé ; toute montée de version touche la quasi-totalité de `bkcore/`.
- **Couplage par ordre de chargement** : les scripts dépendent de globales définies par les précédents (`THREE`, `bkcore.*`). `bkcore/Audio.js` exécute du code (création d'`AudioContext`) dès son chargement.
- **Ressources externes** : Google Analytics `ga.js` (UA-26274524-4, protocole obsolète) injecté dans `<head>` ; favicon et `og:image` pointant vers `http://hexgl.bkcore.com`.
- **Leap Motion 0.4.1** : SDK et matériel abandonnés ; la connexion WebSocket au serveur Leap est tentée si `controlType == 2`.

### 4.2 Zones à risque

| Zone | Pourquoi |
|---|---|
| `ShipControls.js` (806 lignes) | Concentre entrées, physique, collisions, hauteur, boost, audio spatial ; mutation directe de vecteurs Three.js partagés ; dépend de `bkcore.Audio` global |
| `tracks/Cityscape.js` | Mélange données (listes d'assets dupliquées LOW/HIGH), construction de scène, câblage des composants et boucle de rendu ; objet singleton littéral (état `lib`, `materials`, `analyser` partagé) |
| `HexGL.js#displayScore` | Deux chemins : celui de `#step-5` (utilisé) et un chemin « site web » (`#finish`, ladder, localStorage, partages Twitter/Facebook) jamais atteint depuis `launch.js` et cassé (voir §6) |
| Double source CoffeeScript / JS | Le `.coffee` et le `.js` généré coexistent, rien ne garantit leur synchronisation ; `bkcore/` (JS pur) et `bkcore.coffee/` (généré) coexistent aussi, avec un doublon `Particles` |
| Qualité / plateforme | Les commentaires « desktop / mobile + qualité » ont été rabattus sur une échelle 0-3 ; la logique est dispersée en `if(quality > 2)`, `< 2`, `> 0` dans plusieurs fichiers |
| Détection de checkpoints et collisions par pixel | Dépend de la précision de PNG exacts (`collision.png`, `height.png`) et d'un ratio codé en dur à trois endroits |
| Distribution FFOS / AppCache | `cache.appcache`, `manifest.webapp`, `package.zip` décrivent une version figée de 2013 ; AppCache n'est plus supporté par les navigateurs actuels |
| Identité ACME (`branding.js`) | La palette existe en double : `window.BRANDING.palette` (JS) et `:root` de `css/multi.css` (repli si le JS ne charge pas). Les deux doivent être modifiés ensemble. |
| Menu d'accueil | `#start`, `#menu div:hover` et la couleur de base du menu restent en couleurs HexGL (orange, bleu) tant que l'étape 3 du plan ACME n'est pas faite. |
| Titre d'onglet et `og:title` | Posés par JavaScript : un crawler ou un partage ne voit que la valeur statique de `index.html` (« HexGL by BKcore »). |
| Accueil sur mobile (390×844) | Bande blanche d'environ 5 px en bas, observée en capture ; non résolue, probablement liée à l'animation `animbg` de `#global`. |
| Licence | `README.md` et `LICENSE` : MIT ; en-têtes de `bkcore/hexgl/*.js` : Creative Commons BY-NC 3.0 |

---

## 5. Fonctions et modules testables automatiquement

### 5.1 Dispositif existant (`formation/tests/`)

- `index.html` charge QUnit puis **uniquement** `../../bkcore.coffee/Utils.js` et `browser-tests.js`. Un script en tête ajoute `?hexgl_poc=ok` à l'URL s'il est absent.
- `browser-tests.js` : 4 tests sur `bkcore.Utils` — `updateClass` (ajout / retrait de classe), `getOffsetTop` (objets factices), `getURLParameter` (lecture de `hexgl_poc`).
- `QUnit.done` écrit `data-test-status="pass"` sur `<html>` seulement si **0 échec et au moins 4 tests**, plus `data-test-count` / `data-test-failures`.
- `ci-chrome.sh` : Chrome / Chromium / Edge headless, `file://`, `--dump-dom --virtual-time-budget=5000`, lit l'attribut de statut. Codes : 0 réussis, 1 échoués, 2 impossibles (rapport `rapport_erreur.html`). Exécuté avec succès dans cet environnement (`STATUT=TESTS_REUSSIS CODE=0`).
- Aucun workflow CI actif à la racine du dépôt : les fichiers `.github/workflows/*.yml` n'existent que dans les dossiers `etapes*/` de la formation.
- Les tests ne figent ni logo, ni couleurs, ni textes d'habillage (`CLAUDE.md`). La page d'accueil se capture en `file://` (sans textures) ; la course exige HTTP.

### 5.2 Candidats testables dans ce cadre (navigateur, sans WebGL)

| Module | Fonctions | Dépendances à satisfaire |
|---|---|---|
| `bkcore.Utils` | `getURLParameter` (cache, absence, valeurs multiples), `getOffsetTop`, `updateClass` (id inexistant), `isTouchDevice` | Aucune (déjà chargé) |
| `bkcore.Timer` | `msToTime`, `msToTimeString`, `zfill` (fonctions pures) ; `start/update/pause/getElapsedTime` avec `Date` contrôlé | Aucune |
| `bkcore.ImageData` | `getPixel` (bornes, hors limites → zéros), `getPixelBilinear`, `getPixelF` en injectant un objet `pixels` `{width, height, data}` ; chargement réel via une image locale ou data-URL | Aucune (canvas 2D) |
| `bkcore.threejs.RenderManager` | `add` (premier ajout = courant), `get`, `remove` (taille), `setCurrent` (id inconnu), `renderCurrent` (delta transmis) | `window.perfNow` (défini par le fichier lui-même) |
| `bkcore.hexgl.Gameplay` | Machine à états du compte à rebours, enchaînement des tours, `end(FINISH/DESTROYED)`, `checkPoint()` avec analyseur factice | `bkcore.Timer` + objets factices (`shipControls`, `track`, `hud`) |
| `bkcore.hexgl.RaceData` | `tick`, `export`, `import`, `reset`, `applyInterpolated` | `THREE.Vector3` / `Quaternion` (`Three.dev.js`, chargeable sans contexte WebGL) |
| `bkcore.threejs.Loader` | `updateState` (progression, déclenchement de `onLoad`), `get` (type / nom inconnus), `loaded` | `THREE.JSONLoader` instancié dans le constructeur |
| `bkcore.hexgl.HUD` | `updateTime`, `updateLap`, `resetTime`, `display` (état interne) | Canvas 2D |
| `bkcore.hexgl.HexGL.prototype.tweakShipControls` | Valeurs de physique selon `difficulty` et `godmode` (appel avec un `this` factice) | `THREE` pour charger `HexGL.js` |
| `bkcore.hexgl.ShipControls` | Getters (`getRealSpeed`, `getShieldRatio`, …), `collisionCheck` / `boosterCheck` avec carte factice | `THREE`, `bkcore.Audio`, un `ctx` factice — couplage fort |
| Contrôleurs | `TouchController.isCompatible`, `GamepadController.isCompatible`, `OrientationController.isCompatible` | Aucune |
| `launch.js` | Comportement du menu (cycle des options, écrans) | Page complète ; testé de bout en bout via `.claude/skills/run-hexgl/driver.mjs` (HTTP + Chrome headless SwiftShader) |

Difficilement testables unitairement : rendu WebGL et composer, shaders, `ShipEffects`/`Particles`, `CameraChase` (dépendances Three.js visuelles), `bkcore.Audio` (Web Audio + XHR), Leap Motion.

Contrainte constatée : le jeu ne se charge pas en `file://` (échec du chargement des textures `hex`, `spark`, `cloud`) ; la page QUnit, elle, fonctionne en `file://` tant qu'elle ne charge pas d'assets.

---

## 6. Bugs, dettes et anomalies remarquables

### 6.1 Bugs avérés à la lecture du code

| # | Emplacement | Constat |
|---|---|---|
| B1 | `launch.js` (lecture des paramètres d'URL) | `getURLParameter` renvoie des **chaînes**. Avec `?hud=1`, `hud === 1` est faux → HUD désactivé. Après un paramètre d'URL, le clic sur l'option calcule `(a[3] + 1) % n` par concaténation (`"2" + 1 = "21"`), le cycle du menu est faussé. `quality === 0` (HexGL.js) n'est jamais vrai pour `"0"` → pas de réduction de résolution en LOW via URL |
| B2 | `HexGL.js` constructeur | La touche Échap appelle `reset()` dès la création de l'objet ; pendant le chargement `manager.get('game')` et `gameplay` sont indéfinis → `TypeError` |
| B3 | `HexGL.js#displayScore` (chemin `#finish`) | `JSON.Stringify` (au lieu de `JSON.stringify`) → `TypeError` ; `bkcore.hexgl.Ladder` utilisé alors que `Ladder.js` n'est pas chargé ; clés `localStorage` construites avec l'objet piste (`'score-' + t` → `"score-[object Object]-casual"`). Chemin non atteint avec `launch.js` (qui fournit `gameover`) |
| B4 | `Gameplay.js` mode `replay` | `self.end(self.result.REPLAY)` lit `result` (un nombre) au lieu de `results` → `end(undefined)`, la fin de replay n'est jamais traitée |
| B5 | `RaceData.js#tick` | Incrémente `this.rate` au lieu de `this.rateState` : `rateState` reste à 1, chaque tick est enregistré et `rate` croît indéfiniment (sous-échantillonnage inopérant) |
| B6 | `RaceData.js#applyInterpolated` | Lit `data[seek]` avant le contrôle `seek < 0` ; quand `seek == last`, téléporte puis continue l'interpolation avec `data[seek + 1]` indéfini → `TypeError` |
| B7 | `Loader.js#loadSound` | Signature `(src, name, loop)` : le 4ᵉ argument `usePanner` passé par `load()` est ignoré → le panner audio n'est jamais branché |
| B8 | `Loader.js#updateState` | `onLoad` ne se déclenche que si `loaded == total` ; une ressource en erreur bloque l'écran de chargement sans message à l'utilisateur (erreur seulement en console) |
| B9 | `Ladder.js#load` | Écrit dans `bkcore.Ladder.global` au lieu de `bkcore.hexgl.Ladder.global` ; URL de requête `"nothing"` |
| B10 | `Utils.js#request` | `createXMLHTTPObject` renvoie `false` en échec, mais le test est `req == null` ; la boucle parcourt un indice au-delà du tableau ; en POST la query string est ré-ajoutée à l'URL à chaque paramètre |
| B11 | `ShipControls.js#control` | Faute de frappe `martixAutoUpdate` (propriété sans effet) |
| B12 | `Audio.js#setListenerPos` | `vec.normalize()` modifie en place le vecteur `movement` de `ShipControls` passé en argument |
| B13 | `Audio.js#play/stop/volume` | Accès à `sounds[id]` sans garde : appel avant fin de chargement ou avec un id inconnu → `TypeError` |

### 6.2 Code mort, doublons et incohérences

- `Ladder.js`, `Preloader.js`, `bkcore.coffee/threejs/Particles.js`, `Three.r53.js` présents mais non chargés par le jeu ; `Detector.js`, `Stats.js`, `DAT.GUI.min.js` chargés mais jamais utilisés.
- `HexGL.js` : `this.a = window.location.href` et un test commenté `//if(this.a[15] == "o")` devant `raf()` (vestige de verrou de domaine) ; bloc FXAA commenté ; `this.mobile` référencé dans un commentaire mais jamais défini ; `restart()` non appelé.
- `Gameplay.js` : mode `survival` déclaré à `null` (l'appeler lèverait une erreur) ; `simu()` (données de test codées en dur) non appelé ; `previousCheckPoint` initialisé à `-1` puis écrasé.
- `ShipControls` gère `controlType == 4` (orientation) alors que le menu ne propose que 0 à 3.
- `Timer.msToTime` : clé `ms` dupliquée dans l'objet retourné ; `msToTimeString` complète les millisecondes sur 4 chiffres.
- Ratio `2048.0 / 6000.0` répété (`Cityscape.pixelRatio`, `collisionPixelRatio`, `heightPixelRatio`).
- Listes d'assets dupliquées entre `textures/` et `textures.full/` dans `Cityscape.load` ; le README indique encore d'échanger les dossiers à la main alors que le code choisit selon `quality`.
- Traces de débogage laissées : `console.log('HIGH')` dans `Cityscape.load`, `console.log(this.data)` dans `RaceData.import`, `console.log` à chaque progression de chargement dans `launch.js`.
- `index.html` contient deux éléments `id="ctrl-help"` (dans `#step-2` et `#step-5`).
- `bkcore.coffee/tests.html` : page de test sans aucun test.

### 6.3 Artefacts de distribution obsolètes

- `cache.appcache` référence `bkcore/Timer.js`, `bkcore/ImageData.js`, `bkcore/Utils.js`, **inexistants** (déplacés dans `bkcore.coffee/`).
- `manifest.webapp` déclare `launch_path: "/index-mobile.html"`, **fichier absent**.
- `package.zip` (3,1 Mo) est un instantané figé, sans lien avec les sources actuelles.

### 6.4 Dette de dépôt / outillage

- `HexGL/.gitignore` contient `/HexGL/formation/tests/rapport_erreur.html` ; le motif étant relatif au dossier `HexGL/`, il ne correspond à aucun fichier (`git check-ignore` ne le reconnaît pas).
- Les `.js` générés et les `.coffee` sont tous deux versionnés, sans script de compilation ni version de compilateur unique.
- Aucun linter, aucun formatage commun (tabulations et espaces mélangés, `'use strict'` uniquement dans `HexGL.js`).
- Le dossier `HexGL/` est un sous-dossier d'un dépôt de formation ; le README décrit encore le clonage depuis `github.com/BKcore/HexGL`.
