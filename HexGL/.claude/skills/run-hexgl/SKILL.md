---
name: run-hexgl
description: Run, start, play, screenshot and test HexGL (the static HTML5/WebGL racing game in HexGL/). Use when asked to launch the game, drive it headless (menu, countdown, racing with arrow keys), take screenshots of the UI or race, check a change works in the real game, or run the QUnit tests.
---

HexGL is a static site (no build, no npm deps): serve the directory over HTTP, then drive it with
`.claude/skills/run-hexgl/driver.mjs` — a Playwright script that launches **system Chrome headless with
SwiftShader WebGL** and reads one command per line on stdin.

All paths are relative to `HexGL/` (the git root is its parent, `cc-tp-hexgl/`).

## Prerequisites

Already present on this machine: `/usr/bin/google-chrome` (158), `python3`, Node 22 (nvm). No apt packages
were needed. The driver needs `playwright-core` (only the library — it uses system Chrome, no browser download):

```bash
(cd .claude/skills/run-hexgl && npm install)
```

(`node_modules/`, `package-lock.json` and `shots/` in the skill dir are gitignored.)

## Run (agent path)

1. Start the static server (from `HexGL/`) and wait for it:

```bash
(python3 -m http.server 8080 --bind 127.0.0.1 >/tmp/hexgl-http.log 2>&1 &)
timeout 10 bash -c 'until curl -sf http://127.0.0.1:8080/ >/dev/null; do sleep 0.5; done'
```

2. Pipe a script to the driver. This is the full menu → countdown → race flow (~22 s):

```bash
node .claude/skills/run-hexgl/driver.mjs <<'EOF'
nav /index.html
ss 01-title
click #s-quality
click #s-quality
eval document.getElementById('s-quality').innerText
click #start
wait #step-2
ss 02-controls-help
click #step-2
waitjs window.hexGL && window.hexGL.gameplay && window.hexGL.gameplay.step >= 1
ss 03-countdown
waitjs window.hexGL.gameplay.step >= 4
hold ArrowUp 4000
eval ({step: hexGL.gameplay.step, speed: hexGL.components.shipControls.speed})
ss 04-racing
console --errors
quit
EOF
```

Expected: `"QUALITY: MID"`, `{"step":4,"speed":4.7...}`, `console --errors` → `(none)`.
Screenshots land in `.claude/skills/run-hexgl/shots/<name>.png` (1280×720) — **open them and look**.

Driver commands: `nav <url>` (relative to `--url`, default `http://127.0.0.1:8080/`), `click <css>`,
`wait <css>`, `waitjs <js-expr>`, `hold <Key> <ms>`, `down <Key>`, `up <Key>`, `sleep <ms>`,
`eval <js-expr>`, `ss [name]`, `console [--errors]`, `quit`. Errors in a command are printed
(`ERROR: ...`) and the script continues. For step-by-step work, run `node .claude/skills/run-hexgl/driver.mjs`
in tmux and `send-keys` one command at a time.

Useful handles in the page: `window.hexGL` (created after clicking `#step-2`), `hexGL.gameplay.step`
(0–3 countdown, 4 = racing, 100 = finished), `hexGL.components.shipControls` (`speed`, `key.*`, `active`).
Menu DOM: `#start`, `#s-controlType`, `#s-quality`, `#s-hud`, `#s-godmode`, `#s-credits`; screens `#step-1`…`#step-5`.

3. Stop the server:

```bash
lsof -ti:8080 -sTCP:LISTEN | xargs -r kill
```

## Test (QUnit, no Node)

```bash
bash formation/tests/ci-chrome.sh; echo rc=$?
```

`STATUT=TESTS_REUSSIS CODE=0` on success; on failure (code 1/2) read `formation/tests/rapport_erreur.html`.
Uses `file://` + `--dump-dom`, no server needed (it only loads `bkcore.coffee/Utils.js`).

## Run (human path)

`python3 -m http.server 8080` then open `http://localhost:8080/` in a browser. Useless headless.

## Gotchas

- **Never load the game via `file://`.** The menu renders, but after START the loader fails with
  `Error loading hex.` / `spark.` / `cloud.` and `hexGL.gameplay` never exists. Always go through the HTTP server.
  (The QUnit page is the exception — it works over `file://`.)
- **Clicking `#start` does not start the race**: it shows the controls help (`#step-2`); you must click
  `#step-2` to load assets and begin. Then there is a ~4 s countdown during which input is ignored —
  `waitjs ...step >= 4` before holding keys.
- **Menu options cycle on click** and start at `VERY HIGH` quality: one click → `LOW`, two → `MID`.
- Keyboard controls are `keyCode` based (ArrowUp/Down/Left/Right, see `bkcore/hexgl/ShipControls.js`);
  `hold ArrowUp <ms>` is the reliable way to move — a single `press` is too short to gain speed.
- `--use-angle=swiftshader --enable-unsafe-swiftshader` keeps WebGL GPU-independent; software rendering is
  slow-ish but the race and HUD render fine at 1280×720.
- Edit the compiled `.js`, not `.coffee`: `index.html` loads `.js` only — `bkcore/hexgl/*`, `bkcore/threejs/*`,
  `launch.js`, plus `Timer.js`, `ImageData.js`, `Utils.js` and `controllers/*.js` from `bkcore.coffee/`.
  Check `index.html` to see which copy of a file is actually live.

## Troubleshooting

- `Error loading hex.` in `console` → you navigated to a `file://` URL; use `nav /index.html` with the server up.
- `waitjs` times out on `window.hexGL` → `#step-2` was not clicked, or the server is down (`curl -sI http://127.0.0.1:8080/index.html`).
- `Cannot find package 'playwright-core'` → run `(cd .claude/skills/run-hexgl && npm install)`.
