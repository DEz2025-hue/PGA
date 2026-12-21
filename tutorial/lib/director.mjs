// Recording helpers: a visible cursor, title cards, scene timing taken from SCRIPT.md,
// human-speed typing, and sign-in that reads the test-mode code without showing it.
import { mkdirSync, renameSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { readingMs, sentences } from './script-md.mjs';
import { WEB_URL } from './stack.mjs';

const DESKTOP = { viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1, video: { width: 1600, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, video: { width: 390, height: 844 } };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The recorder only writes frames when the screen repaints, so a still screen shortens the video and
// pulls the captions out of sync. A 1-pixel, near-invisible animation keeps frames coming.
const HEARTBEAT_CSS = `#pga-heartbeat { position: fixed; right: 0; bottom: 0; width: 2px; height: 2px; z-index: 2147483647;
  pointer-events: none; animation: pga-hb .2s steps(2) infinite; }
  @keyframes pga-hb { from { background: rgb(255 255 255 / .01); } to { background: rgb(0 0 0 / .01); } }`;

/** Runs in every page before the app: captures and hides test-mode codes, hides dev-only notices, draws the cursor. */
function pageSetup({ mobile, heartbeatCss }) {
  const HEARTBEAT_CSS = heartbeatCss;
  window.__pgaCodes = window.__pgaCodes || [];
  const CODE = /Test mode - your code is (\d{6})/;
  // Notices that only exist on a local test server; viewers of the tutorial never see them.
  const DEV_TITLES = ['Dev OTP outbox active', 'F-04 open'];
  const scan = () => {
    document.querySelectorAll('.alert:not([data-pga-seen])').forEach((el) => {
      const text = el.textContent || '';
      const m = text.match(CODE);
      const title = el.querySelector('.alert-title')?.textContent?.trim() ?? '';
      if (m) { el.dataset.pgaSeen = '1'; el.style.display = 'none'; window.__pgaCodes.push(m[1]); }
      else if (DEV_TITLES.includes(title)) { el.dataset.pgaSeen = '1'; el.style.display = 'none'; }
    });
  };
  new MutationObserver(scan).observe(document, { childList: true, subtree: true, characterData: true });

  const install = () => {
    if (document.getElementById('pga-tutorial-style')) return;
    const style = document.createElement('style');
    style.id = 'pga-tutorial-style';
    style.textContent = `
      nextjs-portal, [data-nextjs-toast], #__next-build-watcher { display: none !important; }
      #pga-cursor { position: fixed; left: 0; top: 0; z-index: 2147483647; pointer-events: none; width: 26px; height: 26px;
        transform: translate(-3px, -2px); filter: drop-shadow(0 2px 3px rgb(0 0 0 / .35)); }
      #pga-tap { position: fixed; z-index: 2147483647; pointer-events: none; width: 44px; height: 44px; margin: -22px 0 0 -22px;
        border-radius: 50%; background: rgb(37 99 235 / .28); border: 2px solid rgb(37 99 235 / .7); opacity: 0; transform: scale(.6);
        transition: opacity .15s, transform .15s; }
      #pga-tap.on { opacity: 1; transform: scale(1); }
      .pga-ripple { position: fixed; z-index: 2147483646; pointer-events: none; width: 40px; height: 40px; margin: -20px 0 0 -20px;
        border-radius: 50%; border: 3px solid rgb(37 99 235 / .8); animation: pga-ripple .5s ease-out forwards; }
      @keyframes pga-ripple { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.4); opacity: 0; } }
      #pga-caption { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 2147483645; pointer-events: none;
        max-width: min(880px, 92vw); padding: 10px 16px; border-radius: 10px; background: rgb(15 23 42 / .82); color: #fff;
        font: 500 17px/1.4 system-ui, sans-serif; text-align: center; }
      #pga-caption:empty { display: none; }
      ${HEARTBEAT_CSS}`;
    document.head.appendChild(style);
    const hb = document.createElement('div');
    hb.id = 'pga-heartbeat';
    document.body.appendChild(hb);
    const last = JSON.parse(sessionStorage.getItem('pga-cursor') || 'null') || { x: innerWidth * 0.6, y: innerHeight * 0.55 };
    let pointer;
    if (mobile) {
      pointer = document.createElement('div');
      pointer.id = 'pga-tap';
    } else {
      pointer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      pointer.id = 'pga-cursor';
      pointer.setAttribute('viewBox', '0 0 24 24');
      pointer.innerHTML = '<path d="M4 2.5v17.2l4.6-4.3 2.9 6.6 2.9-1.3-2.9-6.4h6.3z" fill="#fff" stroke="#111827" stroke-width="1.4" stroke-linejoin="round"/>';
    }
    document.body.appendChild(pointer);
    const place = (x, y) => {
      pointer.style.left = `${x}px`; pointer.style.top = `${y}px`;
      sessionStorage.setItem('pga-cursor', JSON.stringify({ x, y }));
    };
    place(last.x, last.y);
    addEventListener('mousemove', (e) => place(e.clientX, e.clientY), true);
    addEventListener('mousedown', (e) => {
      if (mobile) { pointer.classList.add('on'); return; }
      const r = document.createElement('div');
      r.className = 'pga-ripple'; r.style.left = `${e.clientX}px`; r.style.top = `${e.clientY}px`;
      document.body.appendChild(r); setTimeout(() => r.remove(), 600);
    }, true);
    addEventListener('mouseup', () => { if (mobile) setTimeout(() => pointer.classList.remove('on'), 180); }, true);
    const cap = document.createElement('div');
    cap.id = 'pga-caption';
    cap.textContent = sessionStorage.getItem('pga-caption') || '';
    document.body.appendChild(cap);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
}

function srtTime(ms) {
  const p = (n, w = 2) => String(Math.floor(n)).padStart(w, '0');
  return `${p(ms / 3600000)}:${p((ms / 60000) % 60)}:${p((ms / 1000) % 60)},${p(ms % 1000, 3)}`;
}

function cardHtml(title, subtitle) {
  return `<!doctype html><html><body style="margin:0;height:100vh;display:grid;place-items:center;background:#0f2a4a;color:#fff;
    font-family:system-ui,-apple-system,'Segoe UI',sans-serif;text-align:center"><style>${HEARTBEAT_CSS}</style><div id="pga-heartbeat"></div>
    <div style="padding:24px"><div style="font-size:15px;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin-bottom:14px">PGA tutorial</div>
    <div style="font-size:clamp(28px,5vw,52px);font-weight:700;line-height:1.15">${title}</div>
    ${subtitle ? `<div style="font-size:clamp(16px,2.2vw,22px);opacity:.85;margin-top:14px">${subtitle}</div>` : ''}</div></body></html>`;
}

export class Director {
  constructor({ browser, outDir, narration, captions = false, log = console.log }) {
    Object.assign(this, { browser, outDir, narration, captions, log });
  }

  /** Opens a browser window. With record=false everything runs at full speed and nothing is saved. */
  async open({ name, mobile = false, record = true, deviceTag = name }) {
    const profile = mobile ? PHONE : DESKTOP;
    this.name = name; this.mobile = mobile; this.record = record;
    this.cues = []; this.current = null; this.captionTimers = [];
    this.tmpVideoDir = path.join(this.outDir, '.tmp', name);
    if (!this.baseUA) {
      const p = await this.browser.newPage();
      this.baseUA = await p.evaluate(() => navigator.userAgent);
      await p.close();
    }
    const ua = mobile
      ? 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36'
      : this.baseUA.replace('HeadlessChrome', 'Chrome');
    this.context = await this.browser.newContext({
      viewport: profile.viewport,
      deviceScaleFactor: profile.deviceScaleFactor,
      isMobile: mobile, hasTouch: mobile,
      // The fraud checks fingerprint the browser. Each window gets its own fingerprint, like separate real devices.
      userAgent: `${ua} PGA-Tutorial/${deviceTag}`,
      timezoneId: 'Africa/Monrovia',
      locale: 'en-US',
      acceptDownloads: true,
      ...(record ? { recordVideo: { dir: this.tmpVideoDir, size: profile.video } } : {}),
    });
    await this.context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: WEB_URL });
    await this.context.addInitScript(pageSetup, { mobile, heartbeatCss: HEARTBEAT_CSS });
    this.page = await this.context.newPage();
    this.t0 = Date.now();
    this.page.on('download', (d) => {
      const dir = path.join(this.outDir, 'downloads');
      mkdirSync(dir, { recursive: true });
      void d.saveAs(path.join(dir, `${name}-${d.suggestedFilename()}`)).catch(() => undefined);
    });
    return this.page;
  }

  get elapsed() { return Date.now() - this.t0; }

  async beat(ms = 700) { if (this.record) await sleep(ms); }

  async goto(p) {
    await this.page.goto(WEB_URL + p, { waitUntil: 'networkidle' });
    await this.beat(500);
  }

  /** Starts a scene from SCRIPT.md. The previous scene stays on screen until its voiceover could be read. */
  async scene(id) {
    const n = this.narration.get(id);
    if (!n) throw new Error(`Scene "${id}" is not in SCRIPT.md`);
    await this.finishScene();
    this.log(`  ${this.record ? '●' : '○'} ${n.number} ${n.title}`);
    this.current = { id, start: this.elapsed, minMs: readingMs(n.text) + 700, text: n.text };
    this.cues.push(this.current);
    if (this.record && this.captions) this.runCaptions(this.current);
  }

  async finishScene() {
    const c = this.current;
    if (!c) return;
    if (this.record) {
      const wait = c.start + c.minMs - this.elapsed;
      if (wait > 0) await sleep(wait);
    }
    c.end = this.elapsed;
    this.current = null;
  }

  runCaptions(cue) {
    for (const t of this.captionTimers) clearTimeout(t);
    this.captionTimers = [];
    let at = 0;
    const show = (text) => this.page.evaluate((s) => {
      sessionStorage.setItem('pga-caption', s);
      const el = document.getElementById('pga-caption');
      if (el) el.textContent = s;
    }, text).catch(() => undefined);
    for (const s of sentences(cue.text)) {
      this.captionTimers.push(setTimeout(() => void show(s), at));
      at += readingMs(s) + 250;
    }
    this.captionTimers.push(setTimeout(() => void show(''), at));
  }

  /** A full-screen title card. */
  async card(title, subtitle) {
    if (!this.record) return;
    await this.page.setContent(cardHtml(title, subtitle));
  }

  async moveTo(locator) {
    await locator.scrollIntoViewIfNeeded();
    if (!this.record) return;
    const box = await locator.boundingBox();
    if (!box) return;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await this.page.mouse.move(x, y, { steps: this.mobile ? 2 : 22 });
    await sleep(180);
  }

  async click(locator, { after = 450 } = {}) {
    await locator.waitFor({ state: 'visible' });
    await this.moveTo(locator);
    await locator.click();
    await this.beat(after);
  }

  async hover(locator, ms = 900) {
    await this.moveTo(locator);
    await this.beat(ms);
  }

  async type(locator, text, { delay = 45 } = {}) {
    await this.click(locator, { after: 120 });
    await locator.fill('');
    if (this.record) await locator.pressSequentially(text, { delay });
    else await locator.fill(text);
    await this.beat(250);
  }

  /** Picks the option whose text contains `text`. */
  async select(locator, text) {
    await this.moveTo(locator);
    const value = await locator.evaluate((el, t) => {
      const o = [...el.options].find((x) => x.textContent.includes(t));
      return o ? o.value : null;
    }, text);
    if (value === null) throw new Error(`No option containing "${text}"`);
    await locator.selectOption(value);
    await this.beat(400);
  }

  async scrollTo(locator, ms = 600) {
    await locator.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await this.beat(ms);
  }

  async scrollTop() {
    await this.page.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }));
    await this.beat(500);
  }

  button(name, scope = this.page) { return scope.getByRole('button', { name, exact: true }); }

  /** Confirms the app's confirmation dialog. */
  async confirm() {
    const dialog = this.page.getByRole('alertdialog');
    await dialog.waitFor();
    await this.beat(700);
    await this.click(dialog.getByRole('button', { name: 'Confirm', exact: true }));
  }

  /** Waits for the app's result message, holds it briefly, then closes it. Fails on an error message. */
  async toast({ hold = 1400, timeout = 20_000 } = {}) {
    const card = this.page.locator('.toast-card');
    await card.waitFor({ timeout });
    const cls = (await card.getAttribute('class')) ?? '';
    const text = (await card.innerText()).replace(/\s+/g, ' ').trim();
    if (/\b(error|warning)\b/.test(cls)) throw new Error(`The app reported a problem: ${text}`);
    await this.beat(hold);
    // The message's own close button. (Escape would also close any drawer or dialog underneath.)
    await card.locator('.toast-close').evaluate((el) => el.click()).catch(() => undefined);
    await card.waitFor({ state: 'detached' });
    await this.beat(300);
    return text;
  }

  /** The sign-in code from the hidden "Test mode" notice (only on a local test server). */
  async nextCode(before) {
    await this.page.waitForFunction((n) => window.__pgaCodes.length > n, before, { timeout: 20_000 });
    return this.page.evaluate(() => window.__pgaCodes[window.__pgaCodes.length - 1]);
  }

  codeCount() { return this.page.evaluate(() => window.__pgaCodes.length); }

  /** Staff sign-in: email and password, then the emailed code. */
  async signIn(account, { portal = '/login', beforeCode } = {}) {
    if (!this.page.url().endsWith(portal)) await this.goto(portal);
    await this.page.getByLabel('Email').waitFor();
    await this.type(this.page.getByLabel('Email'), account.email, { delay: 30 });
    await this.type(this.page.getByLabel('Password'), account.password, { delay: 20 });
    const before = await this.codeCount();
    await this.click(this.button('Continue'));
    const code = await this.nextCode(before);
    if (beforeCode) await beforeCode();
    await this.type(this.page.getByLabel('Sign-in code'), code, { delay: 110 });
    await this.click(this.button('Sign in'));
    await this.page.locator('.ps-shell').waitFor({ timeout: 30_000 });
    await this.page.waitForLoadState('networkidle');
    await this.beat(800);
  }

  async signOut() {
    await this.click(this.page.locator('.ps-signout'));
    await this.page.waitForURL('**/login');
    await this.page.getByLabel('Email').waitFor();
    await this.beat(500);
  }

  async nav(label) {
    // Some sidebar items carry a count badge ("Organizations 2").
    const safe = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    await this.click(this.page.locator('.ps-nav').getByRole('button', { name: new RegExp(`^${safe}(\\s+\\d+)?$`) }));
    await this.page.waitForLoadState('networkidle');
  }

  /** Saves the video and its caption file. */
  async close() {
    await this.finishScene();
    for (const t of this.captionTimers) clearTimeout(t);
    const video = this.page.video();
    await this.context.close();
    if (!this.record || !video) return null;
    const file = path.join(this.outDir, `${this.name}.webm`);
    if (existsSync(file)) rmSync(file);
    renameSync(await video.path(), file);
    rmSync(this.tmpVideoDir, { recursive: true, force: true });
    const lines = [];
    let i = 1;
    for (const c of this.cues) {
      let at = c.start;
      for (const s of sentences(c.text)) {
        const end = Math.min(at + readingMs(s) + 250, c.end ?? at + readingMs(s));
        lines.push(String(i++), `${srtTime(at)} --> ${srtTime(end)}`, s, '');
        at = end;
      }
    }
    writeFileSync(path.join(this.outDir, `${this.name}.srt`), lines.join('\n'));
    return file;
  }

  async failShot() {
    try {
      const dir = path.join(this.outDir, 'logs');
      mkdirSync(dir, { recursive: true });
      const file = path.join(dir, `failed-${this.name}.png`);
      await this.page.screenshot({ path: file, fullPage: true });
      return file;
    } catch { return null; }
  }
}
