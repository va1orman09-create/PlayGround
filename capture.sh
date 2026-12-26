#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to an evidence directory outside the source tree}"
mkdir -p "$CAPTURE_DIR"
export CAPTURE_URL CAPTURE_DIR

/usr/bin/time -p node <<'NODE'
const { createRequire } = require('node:module');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const runtime = join(process.env.HOME, '.local/share/omgithub-playwright');
const requireFromRuntime = createRequire(join(runtime, 'package.json'));
const { chromium } = requireFromRuntime('playwright');
const config = JSON.parse(readFileSync(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'));
if (process.platform === 'linux') {
  const displayFile = join(runtime, 'display');
  process.env.DISPLAY ||= ':' + readFileSync(displayFile, 'utf8').trim();
}
const output = process.env.CAPTURE_DIR;
const url = process.env.CAPTURE_URL;
let browser;
const seconds = start => ((Date.now() - start) / 1000).toFixed(2);
async function timed(label, task) {
  const start = Date.now();
  try { return await task(); }
  finally { console.log(`${label}: real ${seconds(start)}s`); }
}
function transient(error) {
  error.exitCode = 75;
  throw error;
}
(async () => {
  try {
    browser = await timed('browser launch', () => chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }).catch(transient));
    for (const [name, width, height] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
      const page = await timed(`${name} page creation`, () => browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 }).catch(transient));
      page.setDefaultTimeout(30000);
      const pageErrors = [];
      const badResponses = [];
      const origin = new URL(url).origin;
      page.on('pageerror', error => pageErrors.push(error.message));
      page.on('response', response => {
        if (response.status() >= 400 && new URL(response.url()).origin === origin) badResponses.push(`${response.status()} ${response.url()}`);
      });
      let response;
      try {
        response = await timed(`${name} navigation`, () => page.goto(url, { waitUntil: 'load', timeout: 45000 }));
      } catch (error) { transient(error); }
      if (!response || !response.ok()) {
        const status = response?.status();
        const error = new Error(`Preview returned HTTP ${status ?? 'no response'} at ${url}`);
        error.exitCode = !status || [408, 429, 500, 502, 503, 504].includes(status) ? 75 : 1;
        throw error;
      }
      await timed(`${name} render readiness`, async () => {
        await page.locator('#game').waitFor({ state: 'visible', timeout: 30000 });
        await page.waitForFunction(() => {
          const canvas = document.querySelector('#game');
          if (!canvas || canvas.width < 1 || canvas.height < 1) return false;
          const start = document.querySelector('#startScreen');
          return !!start && getComputedStyle(start).display !== 'none' && !!document.querySelector('#startBtn');
        }, { timeout: 30000 });
        await page.waitForTimeout(300);
      });
      if (pageErrors.length || badResponses.length) throw new Error(`${name} rendering errors: ${[...pageErrors, ...badResponses].join('; ')}`);
      // Deploy into the playable scene before saving evidence.
      await timed(`${name} deploy`, async () => {
        await page.locator('#startBtn').click({ timeout: 5000 });
        await page.locator('#startScreen').waitFor({ state: 'hidden', timeout: 10000 });
        await page.waitForTimeout(500);
      });
      await timed(`${name} screenshot`, () => page.screenshot({ path: join(output, `final-${name}.png`), fullPage: false, timeout: 30000 }).catch(error => {
        if (error.name === 'TimeoutError' || !browser?.isConnected()) transient(error);
        throw error;
      }));
      await timed(`${name} page close`, () => page.close());
      console.log(`Saved ${join(output, `final-${name}.png`)}`);
    }
  } catch (error) {
    console.error(error);
    process.exitCode = error.exitCode || 1;
  } finally {
    if (browser) {
      try { await timed('browser close', () => browser.close()); }
      catch (error) { console.error(error); process.exitCode ||= 75; }
    }
  }
})();
NODE
