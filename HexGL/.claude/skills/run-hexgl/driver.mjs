#!/usr/bin/env node
// HexGL driver: headless system Chrome (SwiftShader WebGL) driven by line commands on stdin.
// Usage: node driver.mjs [--url http://127.0.0.1:8080/] < script.txt
//   or interactively under tmux: node driver.mjs   (then type commands)
// Commands (one per line, '#' = comment):
//   nav <url>               go to URL (relative paths resolved against --url)
//   click <css-selector>    click element (e.g. #start, #step-2, #s-quality)
//   wait <css-selector>     wait until element is visible (60s timeout)
//   waitjs <js-expr>        wait until expression is truthy (120s timeout)
//   hold <key> <ms>         keydown, wait, keyup (ArrowUp, ArrowLeft, Space, ...)
//   down <key> / up <key>   raw keydown / keyup
//   sleep <ms>              wait
//   eval <js-expr>          evaluate in page, print JSON result
//   ss [name]               screenshot -> shots/<name>.png (next to this script)
//   console [--errors]      print collected console messages
//   quit                    close browser and exit
import { chromium } from 'playwright-core';
import { createInterface } from 'node:readline';
import { mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const shots = join(here, 'shots');
mkdirSync(shots, { recursive: true });
const argUrl = process.argv.indexOf('--url');
const base = argUrl > 0 ? process.argv[argUrl + 1] : 'http://127.0.0.1:8080/';
const exe = process.env.CHROME_BIN ||
  ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);

const browser = await chromium.launch({
  executablePath: exe,
  headless: true,
  // Force SwiftShader software WebGL so rendering does not depend on a GPU / GPU blocklist.
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
         '--autoplay-policy=no-user-gesture-required'],
});
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const logs = [];
page.on('console', m => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', e => logs.push(`[pageerror] ${e.message}`));
let n = 0;

async function run(line) {
  const [cmd, ...rest] = line.trim().split(/\s+/);
  const arg = rest.join(' ');
  switch (cmd) {
    case 'nav': await page.goto(new URL(arg || '', base).href, { waitUntil: 'load' }); break;
    case 'click': await page.click(arg); break;
    case 'wait': await page.waitForSelector(arg, { state: 'visible', timeout: 60000 }); break;
    case 'waitjs': await page.waitForFunction(arg, null, { timeout: 120000, polling: 250 }); break;
    case 'hold': await page.keyboard.down(rest[0]); await page.waitForTimeout(+rest[1] || 500); await page.keyboard.up(rest[0]); break;
    case 'down': await page.keyboard.down(arg); break;
    case 'up': await page.keyboard.up(arg); break;
    case 'sleep': await page.waitForTimeout(+arg); break;
    case 'eval': console.log(JSON.stringify(await page.evaluate(arg))); break;
    case 'ss': {
      const f = join(shots, `${arg || String(++n).padStart(2, '0')}.png`);
      await page.screenshot({ path: f }); console.log(`saved ${f}`); break;
    }
    case 'console': {
      const out = rest[0] === '--errors' ? logs.filter(l => /^\[(error|pageerror)\]/.test(l)) : logs;
      console.log(out.join('\n') || '(none)'); break;
    }
    case 'quit': await browser.close(); process.exit(0);
    default: console.log(`unknown command: ${cmd}`);
  }
}

const rl = createInterface({ input: process.stdin, terminal: false });
for await (const line of rl) {
  if (!line.trim() || line.trim().startsWith('#')) continue;
  console.log(`> ${line.trim()}`);
  try { await run(line); } catch (e) { console.log(`ERROR: ${e.message.split('\n')[0]}`); }
}
await browser.close();
