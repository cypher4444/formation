# HexGL — consignes pour Claude

Jeu WebGL statique (aucun build, aucun `package.json`). Chemins relatifs à `HexGL/`
(la racine git est le dossier parent `cc-tp-hexgl/`). Architecture et dette : `docs/architecture.md`.

## Tests de non-régression (QUnit, sans Node)

```bash
bash formation/tests/ci-chrome.sh; echo rc=$?        # Linux
formation\tests\ci-chrome.bat                         # Windows
```

- `0` = `TESTS_REUSSIS`, `1` = `TESTS_ECHOUES`, `2` = `TESTS_IMPOSSIBLES` ; en cas d'échec, lire
  `formation/tests/rapport_erreur.html` (supprimé automatiquement quand tout passe).
- Tests : `formation/tests/browser-tests.js` ; scripts chargés : `formation/tests/index.html`.
- Couverture : `bkcore.Utils`, `bkcore.Timer`, `bkcore.ImageData`, `bkcore.threejs.RenderManager`,
  `bkcore.hexgl.Gameplay` (avec doublures), `HexGL.prototype.tweakShipControls`. Aucun test ne lance le jeu
  ni WebGL. Ces tests décrivent le comportement **actuel** (y compris ms sur 4 chiffres dans `msToTimeString`).
- N'ajouter dans `index.html` que des scripts qui n'exécutent pas `THREE` au chargement.
- Ne pas figer logo, couleurs, textes ou branding (ils seront modifiés).

## Lancer le jeu / captures de référence

Le jeu doit être servi en HTTP (en `file://`, le chargement des textures échoue). Procédure headless complète
(serveur, driver Playwright + Chrome SwiftShader, commandes) : `.claude/skills/run-hexgl/SKILL.md` (`/run-hexgl`).

Captures de référence (1280×720, qualité VERY HIGH par défaut) :
- `formation/tests/captures/01-ecran-accueil.png` — menu d'accueil
- `formation/tests/captures/02-jeu-en-cours.png` — course après ~4 s d'accélération

Pour les régénérer (serveur lancé sur le port 8080, voir le skill) :

```bash
node .claude/skills/run-hexgl/driver.mjs <<'EOF'
nav /index.html
wait #start
sleep 1500
ss 01-ecran-accueil
click #start
wait #step-2
click #step-2
waitjs window.hexGL && window.hexGL.gameplay && window.hexGL.gameplay.step >= 4
hold ArrowUp 4000
ss 02-jeu-en-cours
quit
EOF
cp .claude/skills/run-hexgl/shots/0{1-ecran-accueil,2-jeu-en-cours}.png formation/tests/captures/
```
