/*
 * Identité visuelle de l'événement : seul point de configuration du branding.
 * Chargé dans index.html avant launch.js. Sans ce fichier, les valeurs de repli
 * de css/multi.css (:root) s'appliquent et la page reste utilisable.
 */
window.BRANDING = {
  name: 'ACME',
  pageTitle: 'ACME Racing Challenge',
  welcome: 'Bienvenue au ACME Racing Challenge',
  logo: 'formation/identite/logo.png',
  logoBackground: '#FFFFFF',
  overlay: 'rgba(8, 9, 13, 0.85)',
  palette: {
    background: '#08090D', // noir profond
    accent:     '#7628FF', // violet
    accentAlt:  '#315BFF', // bleu électrique
    accentText: '#00C4E8', // cyan
    text:       '#FFFFFF',
    surface:    '#E6E8EE'
  }
};

(function (brand) {
  var root = document.documentElement;
  var palette = brand.palette;
  var vars = {
    '--brand-background':  palette.background,
    '--brand-accent':      palette.accent,
    '--brand-accent-alt':  palette.accentAlt,
    '--brand-accent-text': palette.accentText,
    '--brand-text':        palette.text,
    '--brand-surface':     palette.surface,
    '--brand-logo-bg':     brand.logoBackground,
    '--brand-overlay':     brand.overlay
  };
  for (var key in vars) {
    root.style.setProperty(key, vars[key]);
  }

  document.title = brand.pageTitle;
  document.querySelector('meta[property="og:title"]').setAttribute('content', brand.pageTitle);

  var nameEl = document.getElementById('brand-name');
  nameEl.textContent = brand.name;

  document.getElementById('brand-welcome').textContent = brand.welcome;

  // Si le logo ne se charge pas, son nom en texte prend le relais (le message reste affiché).
  var logoEl = document.getElementById('brand-logo-img');
  logoEl.alt = brand.name;
  logoEl.onerror = function () {
    logoEl.style.display = 'none';
    nameEl.style.display = 'block';
  };
  logoEl.src = brand.logo;
})(window.BRANDING);

