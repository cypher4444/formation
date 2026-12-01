# Plan technique — Personnalisation événementielle ACME

**Branche** : `001-company-event-acme`
**Spec** : `work/001-company-event-acme/spec.md`
**Statut** : validé, non implémenté

---

## 1. Objectif

Remplacer l'identité HexGL de l'écran d'accueil par l'identité ACME (logo, message, palette, nom d'onglet), sans toucher au gameplay, au HUD en course ni à la logique de menu.

## 2. État actuel et architecture concernée

- **Écran d'accueil** : `index.html` `#step-1` contient `#global` (fond `bg.jpg`, animé), `#title` (vide, image `title.png` en CSS) et `#menu` (`#start`, `#s-controlType`, `#s-quality`, `#s-hud`, `#s-godmode`, `#s-credits`).
- **Styles** : `css/multi.css` porte les couleurs. L'orange `#f66439` / `#f8854b` est codé en dur sur `#menu div:hover` et `#start`.
- **Logique de menu** : `launch.coffee` / `launch.js` ne lisent que le texte et les classes ; aucune contrainte de branding.
- **Hors périmètre technique** : `bkcore/` (rendu, HUD, physique, `HexGL.js`), `#step-3` à `#step-5` (sauf lisibilité), tracks, textures du jeu.

## 3. Approche technique

1. **Une seule configuration** : `branding.js`, chargé dans `index.html` avant `launch.js`. Il contient un objet littéral (nom, message, chemin du logo, palette, titre d'onglet) et une fonction qui :
   - écrit le message et le nom dans le DOM ;
   - insère le logo dans `#title` ;
   - pose les couleurs en variables CSS sur `document.documentElement` ;
   - met à jour `document.title`.
2. **Variables CSS avec valeurs de repli** dans `multi.css` : `var(--brand-accent, #7628FF)`, etc. Sans `branding.js`, la page reste lisible avec la palette par défaut.
3. **Logo** : référencé à sa place, `formation/identite/logo.png`, sans copie. Affiché dans un panneau blanc arrondi (écho de la couverture de la charte), ce qui résout le fond blanc du logo.
4. **Titre HexGL** : `title.png` n'est plus affiché sur l'accueil ; `#title` reçoit le logo.
5. **Menu** : les états `hover` et `#start` passent sur la palette. Le cyan porte le texte ; le violet reste réservé aux accents et aux grands éléments (contraste, voir §7).
6. **Fond** : `bg.jpg` est conservé, avec un voile sombre par-dessus (décision prise, voir §9).

## 4. Fichiers et modules impactés

| Fichier | Changement |
|---|---|
| `branding.js` (nouveau) | Configuration unique et application au DOM |
| `index.html` | Une balise `<script>` pour `branding.js` avant `launch.js` ; `#title` reçoit un conteneur logo ; titre d'onglet et `og:title` pilotés par la configuration |
| `css/multi.css` | Variables de couleur ; `#title` et `#global` (logo, voile) ; `#menu` et `#start` |
| `formation/identite/logo.png` | Lecture seule |

Aucun changement dans `bkcore/`, `launch.coffee`, `launch.js`, les tracks, les textures du jeu ou les tests.

## 5. Structure des données de branding

```js
// branding.js — seul point de configuration de l'identité
window.BRANDING = {
  name: 'ACME',
  pageTitle: 'ACME Racing Challenge',
  welcome: 'Bienvenue au ACME Racing Challenge',
  logo: 'formation/identite/logo.png',
  logoBackground: '#FFFFFF',
  overlay: 'rgba(8, 9, 13, 0.6)',   // voile sombre sur bg.jpg
  palette: {
    background: '#08090D',  // noir profond
    accent:     '#7628FF',  // violet
    accentAlt:  '#315BFF',  // bleu électrique
    accentText: '#00C4E8',  // cyan
    text:       '#FFFFFF',
    surface:    '#E6E8EE'
  }
};
```

`og:image` et `favicon` pointent vers `hexgl.bkcore.com` (ressources externes, hors dépôt) : ils ne sont pas modifiés dans ce changement.

## 6. Décisions techniques principales

- **Configuration en JS plutôt qu'en CSS seul** : le message et le nom sont du texte ; une seule source évite de le répéter dans le HTML.
- **Pas de build, pas de module** : un `<script>` classique suffit, cohérent avec l'ordre de chargement existant.
- **Logo en place** : évite de dupliquer un binaire. Contrepartie : sans `formation/`, le logo manque ; le repli (texte « ACME ») couvre ce cas.
- **Pas de dépendance nouvelle** : ni police, ni framework.
- **Pas de modification du menu JS** : seul l'habillage bouge.
- **Titre d'onglet modifié** : c'est visible dans l'onglet du navigateur, donc inclus.
- **Voile sombre sur `bg.jpg`** plutôt que fond uni : conserve l'univers visuel du jeu tout en garantissant un fond sombre.

## 7. Risques et compatibilité

- **Contraste** : le violet `#7628FF` sur `#08090D` donne environ 3,3:1, insuffisant pour du texte de taille normale. Le cyan `#00C4E8` atteint un contraste élevé ; d'où le cyan pour le texte du menu.
- **Fond animé** : `bg.jpg` est animé (`animbg`). Le voile doit suffire à garantir un fond sombre ; à vérifier sur captures. Si ce n'est pas le cas, repli vers un fond uni de la palette via la configuration.
- **Poids du logo** : 2172×724 px. À mesurer avant décision ; aucune redimension hors dépôt sans outil disponible.
- **Écrans étroits** : `#title` utilise `top: 5%` et une image centrée. Le panneau logo doit être contraint en largeur (`max-width`), sans défilement horizontal.
- **Gameplay** : `branding.js` ne charge aucun code THREE et ne touche pas à `#step-3` à `#step-5`. Il respecte la contrainte de `CLAUDE.md` pour `formation/tests/index.html`.
- **Navigateurs anciens** : sans variables CSS, les valeurs de repli s'appliquent.
- **Chemin relatif du logo** : `branding.js` est servi depuis la racine ; si le jeu est déployé sans `formation/`, le repli s'applique.

## 8. Stratégie de tests et de vérification

**Tests automatisés (existants, sans nouveau test figeant le branding)**
- `bash formation/tests/ci-chrome.sh; echo rc=$?` doit retourner `0` (4 tests `bkcore.Utils` verts).

**Vérifications manuelles, sans Node.js**
- Serveur : `python3 -m http.server 8080` depuis `HexGL/`.
- Captures : Chrome/Chromium headless `--screenshot` sur `http://localhost:8080/index.html`, 1280×720 et 390×844. Couvre l'accueil, pas les interactions.
- Parcours complet (menu → aide → course → fin) : le driver `.claude/skills/run-hexgl/driver.mjs` utilise Node/Playwright ; il sert d'outil de développement, pas d'exigence. Alternative sans Node : parcours manuel avec une check-list écrite.
- Référence de non-régression : servir le commit `4047fac` depuis un `git worktree` temporaire sur un autre port, comparer les captures accueil et course. Aucun commit requis.
- Contrastes et luminance : vérifiés dans l'outil de développement du navigateur.

## 9. Plan d'implémentation en 3 étapes

**Étape 1 — Référence et garde-fous (aucun changement de code)**
- Servir `4047fac` depuis un worktree ; capturer accueil et course de référence.
- `ci-chrome.sh` doit être vert avant toute modification.
- Mesurer le poids du logo et la luminance de `bg.jpg`.
- Vérification : captures archivées hors dépôt, rc = 0.

**Étape 2 — Configuration et logo (écran d'accueil)**
- Créer `branding.js`, l'inclure dans `index.html`, poser les variables CSS, le voile et le panneau logo dans `#title`.
- Titre d'onglet et message pilotés par la configuration.
- Vérification : accueil conforme (logo complet, message, Start) ; `ci-chrome.sh` rc = 0 ; pas d'erreur console ; capture de course identique à la référence.

**Étape 3 — Menu, couleurs et lisibilité**
- États `hover` et `#start` sur la palette (cyan pour le texte) ; largeur du logo contrainte pour l'écran étroit.
- Vérifier aide, chargement, fin, crédits : pas de texte illisible, pas de désalignement.
- Vérification : captures 1280×720 et 390×844 ; contrastes validés ; parcours complet ; diff visuel limité à l'accueil.

**Règles d'exécution** : aucun commit pendant l'implémentation ; petits changements réversibles ; vérification après chaque étape.
