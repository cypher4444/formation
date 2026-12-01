/* Tests du code existant HexGL, sans Node.js. QUnit est chargé localement. */
(function () {
  "use strict";
  if (typeof QUnit === "undefined") {
    document.documentElement.dataset.testStatus = "fail";
    document.documentElement.dataset.testCount = "0";
    document.documentElement.dataset.testFailures = "1";
    document.body.insertAdjacentHTML("afterbegin", "<p style='color:red'>QUnit introuvable : vérifiez le fichier vendor/qunit-2.26.0.js</p>");
    return;
  }

  // Compatible avec le script Chrome headless existant : état mesurable dans le DOM.
  QUnit.done(function (result) {
    const count = result.total;
    const failed = result.failed;
    const root = document.documentElement;
    root.setAttribute("data-test-count", String(count));
    root.setAttribute("data-test-failures", String(failed));
    root.setAttribute("data-test-status", failed === 0 && count >= 4 ? "pass" : "fail");
    let summary = document.getElementById("summary");
    if (!summary) {
      summary = document.createElement("p");
      summary.id = "summary";
      document.body.appendChild(summary);
    }
    summary.textContent = count + " test(s) : " + (count - failed) + " réussi(s), " + failed + " échec(s).";
  });

  const U = window.bkcore && window.bkcore.Utils;
  QUnit.module("HexGL — bkcore.Utils", function () {
    QUnit.test("updateClass ajoute une classe", function (assert) {
      assert.ok(U, "Utils.js chargé");
      const e = document.createElement("div");
      e.id = "test-hexgl-add";
      document.getElementById("qunit-fixture").appendChild(e);
      U.updateClass(e.id, "active", true);
      assert.true(e.classList.contains("active"));
    });
    QUnit.test("updateClass supprime une classe", function (assert) {
      assert.ok(U, "Utils.js chargé");
      const e = document.createElement("div");
      e.id = "test-hexgl-remove";
      e.className = "active";
      document.getElementById("qunit-fixture").appendChild(e);
      U.updateClass(e.id, "active", false);
      assert.false(e.classList.contains("active"));
    });
    QUnit.test("getOffsetTop additionne les décalages parent/enfant", function (assert) {
      const parent = {
        offsetTop: 37,
        offsetParent: null
      };
      const enfant = {
        offsetTop: 13,
        offsetParent: parent
      };
      assert.strictEqual(U.getOffsetTop(enfant), 50);
    });
    QUnit.test("getURLParameter lit les paramètres d'URL", function (assert) {
      assert.ok(U, "Utils.js chargé");
      U.URLParameters = null;
      const url = new URL(window.location.href);
      url.searchParams.set("hexgl_poc", "ok");
      // Le lanceur fournit hexgl_poc=ok ; en ouverture directe, on teste l'absence ou la présence.
      const expected = window.location.search.includes("hexgl_poc=ok") ? "ok" : null;
      assert.strictEqual(U.getURLParameter("hexgl_poc"), expected);
    });
    QUnit.test("updateClass ignore un id inexistant sans lever d'erreur", function (assert) {
      U.updateClass("id-qui-n-existe-pas", "active", true);
      assert.ok(true, "aucune exception");
    });
    QUnit.test("getURLParameter renvoie undefined pour un paramètre absent", function (assert) {
      U.URLParameters = null;
      assert.strictEqual(U.getURLParameter("parametre_absent_hexgl"), undefined);
    });
  });

  // ---------------------------------------------------------------------------
  // Non-régression ajoutée avant refactoring (fonctions pures ou à état simple,
  // sans WebGL, sans lancer le jeu). Ces tests décrivent le comportement ACTUEL.
  // ---------------------------------------------------------------------------

  const T = window.bkcore && window.bkcore.Timer;

  // Remplace temporairement Date pour piloter bkcore.Timer ((new Date).getTime()).
  function withFakeNow(fn) {
    const RealDate = window.Date;
    const clock = { now: 0 };
    function FakeDate() {}
    FakeDate.prototype.getTime = function () { return clock.now; };
    window.Date = FakeDate;
    try { fn(clock); } finally { window.Date = RealDate; }
  }

  QUnit.module("HexGL — bkcore.Timer", function () {
    QUnit.test("msToTime découpe des millisecondes en h/m/s/ms", function (assert) {
      assert.ok(T, "Timer.js chargé");
      const t = T.msToTime(1 * 3600000 + 2 * 60000 + 3 * 1000 + 456);
      assert.deepEqual({ h: t.h, m: t.m, s: t.s, ms: t.ms }, { h: 1, m: 2, s: 3, ms: 456 });
    });
    QUnit.test("msToTime : minutes et secondes bouclent à 60", function (assert) {
      const t = T.msToTime(61 * 60000 + 61 * 1000);
      assert.strictEqual(t.h, 1);
      assert.strictEqual(t.m, 2);
      assert.strictEqual(t.s, 1);
    });
    QUnit.test("zfill complète avec des zéros sans tronquer", function (assert) {
      assert.strictEqual(T.zfill(7, 3), "007");
      assert.strictEqual(T.zfill(42, 2), "42");
      assert.strictEqual(T.zfill(1234, 2), "1234");
    });
    QUnit.test("msToTimeString formate h/m/s sur 2 chiffres et ms sur 4", function (assert) {
      const t = T.msToTimeString(65432);
      assert.deepEqual({ h: t.h, m: t.m, s: t.s, ms: t.ms }, { h: "00", m: "01", s: "05", ms: "0432" });
    });
    QUnit.test("un Timer neuf est inactif et à zéro", function (assert) {
      const timer = new T();
      assert.false(timer.active);
      assert.strictEqual(timer.time.elapsed, 0);
    });
    QUnit.test("start/update calculent elapsed et delta ; pause gèle le temps", function (assert) {
      withFakeNow(function (clock) {
        const timer = new T();
        clock.now = 1000;
        timer.start();
        assert.true(timer.active);
        clock.now = 1250;
        timer.update();
        assert.strictEqual(timer.time.elapsed, 250);
        assert.strictEqual(timer.time.delta, 250);
        clock.now = 1300;
        timer.update();
        assert.strictEqual(timer.time.elapsed, 300);
        assert.strictEqual(timer.time.delta, 50);
        timer.pause(true);
        clock.now = 5000;
        timer.update();
        assert.strictEqual(timer.time.elapsed, 300, "pas de mise à jour en pause");
        timer.start();
        assert.strictEqual(timer.time.elapsed, 0, "start() remet à zéro");
      });
    });
    QUnit.test("getElapsedTime renvoie elapsed au format msToTime", function (assert) {
      const timer = new T();
      timer.time.elapsed = 62500;
      const t = timer.getElapsedTime();
      assert.deepEqual({ m: t.m, s: t.s, ms: t.ms }, { m: 1, s: 2, ms: 500 });
    });
  });

  const ImageData = window.bkcore && window.bkcore.ImageData;

  // ImageData sans chargement d'image : on injecte directement les pixels (format canvas RGBA).
  function fakeImageData(width, height, rgbaList) {
    const img = Object.create(ImageData.prototype);
    const data = new Uint8ClampedArray(width * height * 4);
    rgbaList.forEach(function (c, i) { data.set(c, i * 4); });
    img.pixels = { width: width, height: height, data: data };
    img.loaded = true;
    return img;
  }

  QUnit.module("HexGL — bkcore.ImageData (cartes collision / hauteur / checkpoints)", function () {
    QUnit.test("getPixel lit le RGBA à (x, y)", function (assert) {
      assert.ok(ImageData, "ImageData.js chargé");
      const img = fakeImageData(2, 2, [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]]);
      assert.deepEqual(img.getPixel(0, 0), { r: 1, g: 2, b: 3, a: 4 });
      assert.deepEqual(img.getPixel(1, 0), { r: 5, g: 6, b: 7, a: 8 });
      assert.deepEqual(img.getPixel(0, 1), { r: 9, g: 10, b: 11, a: 12 });
    });
    QUnit.test("getPixel hors limites ou sans pixels renvoie du noir transparent", function (assert) {
      const zero = { r: 0, g: 0, b: 0, a: 0 };
      const img = fakeImageData(2, 2, [[255, 255, 255, 255]]);
      assert.deepEqual(img.getPixel(-1, 0), zero);
      assert.deepEqual(img.getPixel(0, -1), zero);
      assert.deepEqual(img.getPixel(2, 0), zero);
      assert.deepEqual(img.getPixel(0, 2), zero);
      img.pixels = null;
      assert.deepEqual(img.getPixel(0, 0), zero);
    });
    QUnit.test("getPixelBilinear au centre d'un pixel renvoie ce pixel", function (assert) {
      const img = fakeImageData(2, 1, [[200, 100, 50, 255], [0, 0, 0, 255]]);
      assert.deepEqual(img.getPixelBilinear(0.5, 0.5), { r: 200, g: 100, b: 50, a: 255 });
    });
    QUnit.test("getPixelBilinear interpole entre deux pixels voisins", function (assert) {
      const img = fakeImageData(2, 1, [[200, 0, 0, 255], [0, 0, 0, 255]]);
      // À mi-chemin des deux centres (x = 1.0), le canal rouge vaut la moyenne.
      assert.strictEqual(img.getPixelBilinear(1.0, 0.5).r, 100);
    });
    QUnit.test("getPixelF encode RGB en entier r + g*255 + b*255*255", function (assert) {
      const img = fakeImageData(1, 1, [[3, 2, 1, 255]]);
      assert.strictEqual(img.getPixelF(0, 0), 3 + 2 * 255 + 1 * 255 * 255);
    });
    QUnit.test("le constructeur charge une image et appelle le callback", function (assert) {
      const done = assert.async();
      const c = document.createElement("canvas");
      c.width = 2; c.height = 1;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "rgb(255,0,0)"; ctx.fillRect(0, 0, 1, 1);
      ctx.fillStyle = "rgb(0,0,255)"; ctx.fillRect(1, 0, 1, 1);
      const img = new ImageData(c.toDataURL("image/png"), function () {
        assert.true(this.loaded);
        assert.strictEqual(this.pixels.width, 2);
        assert.deepEqual(this.getPixel(0, 0), { r: 255, g: 0, b: 0, a: 255 });
        assert.deepEqual(this.getPixel(1, 0), { r: 0, g: 0, b: 255, a: 255 });
        assert.strictEqual(this.image, null, "l'image source est libérée");
        done();
      });
      assert.false(img.loaded, "non chargée avant le callback");
    });
  });

  const RM = window.bkcore && window.bkcore.threejs && window.bkcore.threejs.RenderManager;

  QUnit.module("HexGL — bkcore.threejs.RenderManager", function () {
    QUnit.test("perfNow est exposé et renvoie un nombre", function (assert) {
      assert.strictEqual(typeof window.perfNow, "function");
      assert.strictEqual(typeof window.perfNow(), "number");
    });
    QUnit.test("le premier rendu ajouté devient le rendu courant", function (assert) {
      assert.ok(RM, "RenderManager.js chargé");
      const rm = new RM({});
      rm.add("sky", "sceneSky", "camSky");
      rm.add("game", "sceneGame", "camGame");
      assert.strictEqual(rm.size, 2);
      assert.strictEqual(rm.current.id, "sky");
      assert.strictEqual(rm.get("game").scene, "sceneGame");
      assert.deepEqual(rm.get("game").objects, {}, "objects vaut {} par défaut");
    });
    QUnit.test("setCurrent bascule ; un id inconnu conserve le rendu courant", function (assert) {
      const rm = new RM({});
      rm.add("sky", null, null);
      rm.add("game", null, null);
      rm.setCurrent("game");
      assert.strictEqual(rm.current.id, "game");
      rm.setCurrent("inconnu");
      assert.strictEqual(rm.current.id, "game");
    });
    QUnit.test("remove retire un rendu et ignore un id inconnu", function (assert) {
      const rm = new RM({});
      rm.add("a", null, null);
      rm.add("b", null, null);
      rm.remove("a");
      rm.remove("inconnu");
      assert.strictEqual(rm.size, 1);
      assert.strictEqual(rm.get("a"), undefined);
    });
    QUnit.test("renderCurrent appelle le rendu courant avec (delta, renderer) et this = setup", function (assert) {
      const renderer = { nom: "renderer factice" };
      const rm = new RM(renderer);
      const calls = [];
      rm.add("game", "scene", "camera", function (delta, r) {
        calls.push({ self: this, delta: delta, r: r });
      }, { compteur: 1 });
      rm.renderCurrent();
      assert.strictEqual(calls.length, 1);
      assert.strictEqual(calls[0].r, renderer);
      assert.strictEqual(calls[0].self.objects.compteur, 1);
      assert.strictEqual(typeof calls[0].delta, "number");
      assert.true(calls[0].delta >= 0);
    });
  });

  const Gameplay = window.bkcore && window.bkcore.hexgl && window.bkcore.hexgl.Gameplay;

  // Gameplay instancié avec des doublures : aucune scène, aucun THREE.
  function makeGameplay(opts) {
    const hudCalls = [];
    const hud = opts && opts.noHud ? null : {
      display: function (msg) { hudCalls.push(msg); },
      updateLap: function () {},
      updateTime: function () {}
    };
    const ship = { active: false, destroyed: false, dummy: { position: { x: 0, z: 0 } } };
    const gp = new Gameplay({
      hud: hud,
      mode: opts && opts.mode,
      shipControls: ship,
      track: { checkpoints: { start: 0, last: 2 } },
      analyser: opts && opts.analyser,
      pixelRatio: opts && opts.pixelRatio,
      onFinish: opts && opts.onFinish
    });
    return { gp: gp, ship: ship, hudCalls: hudCalls };
  }

  // Timer factice : elapsed contrôlé par le test.
  function fakeTimer() {
    return {
      time: { elapsed: 0 }, started: 0,
      update: function () {},
      start: function () { this.started++; },
      getElapsedTime: function () { return bkcore.Timer.msToTime(this.time.elapsed); }
    };
  }

  QUnit.module("HexGL — bkcore.hexgl.Gameplay (règles de course, sans rendu)", function () {
    QUnit.test("valeurs par défaut : 3 tours, timeattack, résultat NONE", function (assert) {
      assert.ok(Gameplay, "Gameplay.js chargé");
      const gp = makeGameplay().gp;
      assert.strictEqual(gp.maxLaps, 3);
      assert.strictEqual(gp.mode, "timeattack");
      assert.strictEqual(gp.result, gp.results.NONE);
      assert.strictEqual(gp.step, 0);
      assert.false(gp.active);
    });
    QUnit.test("un mode inconnu retombe sur timeattack", function (assert) {
      assert.strictEqual(makeGameplay({ mode: "inconnu" }).gp.mode, "timeattack");
      assert.strictEqual(makeGameplay({ mode: "replay" }).gp.mode, "replay");
    });
    QUnit.test("délais du compte à rebours selon la présence du HUD", function (assert) {
      const avecHud = makeGameplay().gp;
      assert.strictEqual(avecHud.startDelay, 1000);
      assert.strictEqual(avecHud.countDownDelay, 1500);
      const sansHud = makeGameplay({ noHud: true }).gp;
      assert.strictEqual(sansHud.startDelay, 0);
      assert.strictEqual(sansHud.countDownDelay, 1000);
    });
    QUnit.test("update enchaîne le compte à rebours puis active le vaisseau (step 4)", function (assert) {
      const g = makeGameplay();
      const gp = g.gp;
      gp.timer = fakeTimer();
      gp.active = true;
      const steps = [[2499, 0], [2500, 1], [4000, 2], [5500, 3]];
      steps.forEach(function (s) {
        gp.timer.time.elapsed = s[0];
        gp.update();
        assert.strictEqual(gp.step, s[1], "elapsed " + s[0] + " ms → step " + s[1]);
      });
      assert.false(g.ship.active, "vaisseau inactif pendant le compte à rebours");
      gp.timer.time.elapsed = 7000;
      gp.update();
      assert.strictEqual(gp.step, 4);
      assert.true(g.ship.active, "vaisseau activé au départ");
      assert.strictEqual(gp.timer.started, 1, "le chrono de course redémarre au départ");
      assert.strictEqual(g.hudCalls.length, 4, "un message HUD par étape (3, 2, 1, départ)");
    });
    QUnit.test("update ne fait rien si le gameplay est inactif", function (assert) {
      const gp = makeGameplay().gp;
      gp.timer = fakeTimer();
      gp.timer.time.elapsed = 99999;
      gp.update();
      assert.strictEqual(gp.step, 0);
    });
    QUnit.test("end(FINISH) et end(DESTROYED) passent en step 100 et coupent le vaisseau", function (assert) {
      [1, 2].forEach(function (code) {
        const g = makeGameplay();
        g.gp.timer = fakeTimer();
        g.ship.active = true;
        g.gp.timer.time.elapsed = 12345;
        g.gp.end(code);
        assert.strictEqual(g.gp.result, code);
        assert.strictEqual(g.gp.step, 100);
        assert.strictEqual(g.gp.finishTime, 12345);
        assert.strictEqual(g.gp.score.s, 12, "score = temps formaté");
        assert.false(g.ship.active);
      });
    });
    QUnit.test("onFinish est appelé 2 s après la fin, avec this = gameplay", function (assert) {
      let ctx = null;
      const g = makeGameplay({ onFinish: function () { ctx = this; } });
      const gp = g.gp;
      gp.timer = fakeTimer();
      gp.active = true;
      gp.step = 100;
      gp.timer.time.elapsed = 1999;
      gp.update();
      assert.strictEqual(ctx, null, "pas encore à 1999 ms");
      gp.timer.time.elapsed = 2000;
      gp.update();
      assert.strictEqual(ctx, gp);
      assert.false(gp.active);
    });
    QUnit.test("checkPoint lit l'index dans le bleu des pixels jaunes (255,255,b<250)", function (assert) {
      // Carte 5x5 : centre = checkpoint 2, pixel à droite = piste (blanc), reste = noir.
      const pixels = [];
      for (let i = 0; i < 25; i++) pixels.push([0, 0, 0, 255]);
      pixels[2 * 5 + 2] = [255, 255, 2, 255];
      pixels[2 * 5 + 3] = [255, 255, 255, 255];
      const analyser = fakeImageData(5, 5, pixels);
      const g = makeGameplay({ analyser: analyser, pixelRatio: 0.5 });
      // Pixel = round(width/2 + x * pixelRatio) : avec width = 5 et ratio 0.5, x = -1 → round(2.0) = 2 (centre).
      g.ship.dummy.position = { x: -1, z: -1 };
      assert.strictEqual(g.gp.checkPoint(), 2);
      g.ship.dummy.position = { x: 1, z: -1 }; // pixel (3,2) : blanc → b = 255 ≥ 250
      assert.strictEqual(g.gp.checkPoint(), -1);
      g.ship.dummy.position = { x: 100, z: 100 }; // hors carte
      assert.strictEqual(g.gp.checkPoint(), -1);
    });
  });

  const HexGLProto = window.bkcore && window.bkcore.hexgl && window.bkcore.hexgl.HexGL && window.bkcore.hexgl.HexGL.prototype;

  QUnit.module("HexGL — réglages de difficulté (HexGL.prototype.tweakShipControls)", function () {
    function tweak(difficulty, godmode) {
      const ship = {};
      HexGLProto.tweakShipControls.call({ difficulty: difficulty, godmode: godmode, components: { shipControls: ship } });
      return ship;
    }
    QUnit.test("difficulté 0 (casual) : physique de référence", function (assert) {
      assert.ok(HexGLProto, "HexGL.js chargé");
      const c = tweak(0, false);
      assert.strictEqual(c.maxSpeed, 7.0);
      assert.strictEqual(c.thrust, 0.02);
      assert.strictEqual(c.boosterSpeed, 3.5);
      assert.strictEqual(c.shieldDamage, 0.06);
      assert.strictEqual(c.angularSpeed, 0.0125);
    });
    QUnit.test("difficulté 1 (hard) : plus rapide, moins de dégâts au bouclier", function (assert) {
      const c = tweak(1, false);
      assert.strictEqual(c.maxSpeed, 9.6);
      assert.strictEqual(c.thrust, 0.035);
      assert.strictEqual(c.boosterSpeed, 9.6 * 0.35);
      assert.strictEqual(c.shieldDamage, 0.03);
    });
    QUnit.test("godmode annule les dégâts au bouclier", function (assert) {
      assert.strictEqual(tweak(0, true).shieldDamage, 0);
      assert.strictEqual(tweak(1, true).shieldDamage, 0);
    });
  });
})();
