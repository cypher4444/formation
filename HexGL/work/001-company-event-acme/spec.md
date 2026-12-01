# Spécification : Personnalisation événementielle ACME

**Branche** : `001-company-event-acme`
**Sources** : `formation/tickets/company-event.md` (besoin, source de vérité), `formation/identite/charte_graphique_acme.pdf` (contraintes d'identité), `formation/identite/logo.png` (logo officiel), `docs/architecture.md` (existant).
**Statut** : Brouillon

---

## 1. Contexte et objectif

ACME souhaite utiliser HexGL lors d'un événement d'entreprise. Le jeu doit porter l'identité visuelle d'ACME dès son écran d'accueil, sans que la course elle-même change.

**Objectif** : un participant doit reconnaître l'événement ACME dès l'ouverture du jeu, et jouer exactement la même course qu'avant la personnalisation.

**Existant pertinent** (constaté dans `docs/architecture.md`) : le jeu est une page statique unique. L'écran d'accueil affiche une image de fond, une image de titre HexGL, et un menu (Start, Controls, Quality, HUD, Credits) dont les accents sont orange. Les écrans secondaires (aide des contrôles, chargement, fin de course, crédits) suivent le menu.

---

## 2. Exigences fonctionnelles

**EF-01 — Logo.** L'écran d'accueil affiche le logo ACME officiel (`formation/identite/logo.png`) complet, sans déformation, sans recoloration, avec une zone de respiration autour de lui.

**EF-02 — Message d'accueil.** L'écran d'accueil affiche le message « Bienvenue au ACME Racing Challenge » comme message principal.

**EF-03 — Palette.** L'écran d'accueil utilise un fond sombre et des accents violet, bleu électrique et cyan, issus de la charte. Aucune couleur hors palette n'apparaît sur cet écran (états du menu compris).

**EF-04 — Nom d'entreprise.** Le nom « ACME » est l'identité principale de l'écran d'accueil. Le titre HexGL n'en est plus l'élément dominant.

**EF-05 — Démarrage.** Le menu d'accueil reste utilisable : l'option Start lance le parcours existant (aide des contrôles, chargement, course) sans changement de déroulement.

**EF-06 — Écrans secondaires.** Aide, chargement, fin de course et crédits restent fonctionnels et lisibles avec la nouvelle identité. Leur contenu et leur navigation ne changent pas.

---

## 3. Comportements attendus

- **À l'ouverture** : le participant voit le logo ACME, le message d'accueil et le menu, dans le même écran, sans défilement.
- **Au démarrage d'une course** : contrôles, physique du vaisseau, règles de course, compte à rebours, tours, HUD en course, fin de course et score sont identiques à la version d'avant personnalisation.
- **Au retour sur l'accueil** (après une course ou les crédits) : l'identité ACME s'affiche à l'identique du premier lancement.
- **Sur écran étroit** (téléphone, tablette) : logo, message et menu restent entièrement visibles, sans défilement horizontal.
- **Lisibilité** : le logo est posé sur une zone claire qui le sépare du fond sombre. La charte interdit de le placer sur un fond illisible ; il ne doit pas être détouré, ombré ni contouré.

---

## 4. Contraintes

- **Charte** : fond sombre ou très clair, jamais gris moyen dominant ; accents violet `#7628FF`, bleu électrique `#315BFF`, cyan `#00C4E8` ; dégradé événementiel `#7628FF → #315BFF` autorisé pour les éléments événementiels.
- **Logo** : fichier fourni sans déformation, sans étirement ni compression, sans ombre ni contour. La version fournie a un fond blanc ; la charte demande la version claire sur fond sombre si elle existe, ce qui n'est pas le cas ici.
- **Typographie** : conserver la typographie existante ; aucune police distante n'est ajoutée pour le rebranding.
- **Gameplay intouchable** : pas de modification des contrôles, de la physique, des règles, du HUD en course, ni des paramètres de difficulté.
- **Sobriété** : pas d'effet visuel complexe supplémentaire (charte, §3).
- **Pas de dépendance nouvelle** : aucune ressource externe, aucun service, aucune étape de construction.
- **Jeu servi en HTTP** : le jeu ne fonctionne pas en `file://` ; ce n'est pas une nouveauté introduite par la personnalisation.

---

## 5. Décisions de conception déjà imposées

Ces points sont tranchés par le ticket ou la charte ; ils ne sont pas à rediscuter lors de la planification.

- **Nom et message** : « ACME » et « Bienvenue au ACME Racing Challenge », tels quels.
- **Logo** : le fichier `logo.png` fourni, sans recréation.
- **Palette** : uniquement les couleurs de la charte. Les accents orange actuels du menu sont remplacés par des couleurs de la palette ; ils ne peuvent pas être conservés sur l'écran d'accueil.
- **Portée visuelle** : seul l'écran d'accueil reçoit l'identité ACME complète. Les autres écrans ne reçoivent qu'un ajustement minimal de lisibilité si nécessaire.
- **Gameplay** : aucune modification du comportement de jeu, ce qui fixe la référence de non-régression à la version actuelle.
- **Bouton** : l'option « Start » est conservée. Le libellé « DÉMARRER LA COURSE » de la maquette de la charte est indicatif.

---

## 6. Cas limites et gestion des erreurs

| Cas | Comportement attendu |
|---|---|
| Logo impossible à charger | Le message d'accueil et le menu restent affichés et utilisables ; l'écran n'est pas bloqué. |
| Image de fond impossible à charger | Le fond reste sombre (couleur de la palette) ; le contenu reste lisible. |
| Écran étroit ou très large | Logo, message et menu restent visibles, sans défilement horizontal. |
| Retour à l'accueil après une course | Identité ACME identique au premier lancement. |
| Ressource de personnalisation absente | Le jeu démarre quand même ; seule l'identité est dégradée. Le gameplay n'est pas affecté. |
| Ouverture sans WebGL | Le message existant d'absence de WebGL reste affiché, sans nouvelle dépendance. |

Ces comportements sont des exigences : l'absence d'une ressource d'habillage ne doit jamais bloquer le démarrage ni la course.

---

## 7. Hors périmètre

- Changement de gameplay, de contrôles, de physique, de HUD en course ou de règles.
- Habillage complet des écrans secondaires (aide, chargement, fin de course, crédits) au-delà de la lisibilité.
- Déclinaisons multiples de la marque (plusieurs logos, plusieurs chartes, mode sombre/clair commutable).
- Nouveau classement en ligne, nouvelle fonctionnalité de partage, nouveau contenu de course.
- Sécurisation ou mise à jour des bibliothèques existantes, correction des anomalies listées dans `docs/architecture.md` §6.
- Localisation du jeu (le message reste en français, texte de la charte).
- Adaptation des captures de référence du dépôt : elles devront être régénérées après la personnalisation, ce n'est pas une exigence du besoin.

---

## 8. Critères d'acceptation

**Identité (écran d'accueil)**

- [ ] Le logo ACME est visible, complet, sans déformation, sur une zone claire qui le sépare du fond.
- [ ] Le message « Bienvenue au ACME Racing Challenge » est lisible et est le message principal.
- [ ] Les couleurs visibles sont celles de la charte (fond sombre, violet, bleu électrique, cyan) ; aucun orange ni gris moyen dominant.
- [ ] Le titre HexGL n'est plus l'identité principale de l'écran.

**Non-régression (gameplay)**

- [ ] Une course de référence jouée avant et après personnalisation produit les mêmes contrôles, le même HUD en course, le même compte à rebours, les mêmes tours et la même fin de course.
- [ ] Les réglages du menu (contrôles, qualité, HUD) fonctionnent comme avant.

**Lisibilité et robustesse**

- [ ] L'écran d'accueil est entièrement utilisable sur un écran étroit, sans défilement horizontal.
- [ ] Aide, chargement, fin de course et crédits restent fonctionnels et lisibles.
- [ ] Un logo ou un fond absent n'empêche pas de démarrer une course.

**Validation**

- [ ] Vérification visuelle de l'écran d'accueil par comparaison avec la charte et le logo officiel, consignée avec une capture.
- [ ] Vérification de non-régression par une partie jouée de bout en bout, avant et après.
- [ ] Les tests automatisés existants restent verts ; aucun nouveau test ne fige le logo, les couleurs ou les textes d'habillage, qui sont destinés à changer.
