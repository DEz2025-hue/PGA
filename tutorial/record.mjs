// Records the PGA tutorial videos against a throwaway local copy of the app.
//
//   node record.mjs              record all four videos
//   node record.mjs 03           record video 3 only (videos 1-2 still run first, unrecorded, to set up the data)
//   node record.mjs 01 04        record videos 1 and 4
//   --captions                   burn the voiceover into the video as subtitles
//   --headed                     show the browser while recording
import { chromium } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { accounts, org, platformOrg, backgroundVoters, TUTORIAL_DIR } from './lib/data.mjs';
import { startStack, seedPlatformAdmin, publicElections } from './lib/stack.mjs';
import { Director } from './lib/director.mjs';
import { loadNarration } from './lib/script-md.mjs';
import * as v1 from './videos/01-set-up-an-organization.mjs';
import * as v2 from './videos/02-create-and-launch-an-election.mjs';
import * as v3 from './videos/03-how-to-vote.mjs';
import * as v4 from './videos/04-count-verify-certify-publish.mjs';

const VIDEOS = [v1, v2, v3, v4];
const args = process.argv.slice(2);
const captions = args.includes('--captions');
const headed = args.includes('--headed');
const picked = args.filter((a) => /^0?[1-4]$/.test(a)).map((a) => Number(a) - 1);
const toRecord = new Set(picked.length ? picked : [0, 1, 2, 3]);
const lastNeeded = Math.max(...toRecord);

const OUT = path.join(TUTORIAL_DIR, 'out');
const log = (...m) => console.log(...m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const minuteCeil = (ms) => Math.ceil(ms / 60_000) * 60_000;

async function makeCandidatePhoto(browser) {
  const file = path.join(TUTORIAL_DIR, '.runtime', 'candidate-photo.png');
  const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
  await page.setContent(`<body style="margin:0"><svg width="400" height="400" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c7d8ee"/><stop offset="1" stop-color="#7fa3cf"/></linearGradient></defs>
    <rect width="400" height="400" fill="url(#g)"/>
    <circle cx="200" cy="160" r="78" fill="#6b4a3a"/>
    <path d="M70 400c8-92 62-142 130-142s122 50 130 142z" fill="#1d4f91"/>
    <path d="M150 262l50 56 50-56" fill="#f3f4f6"/>
    <path d="M118 150c0-60 38-96 82-96s84 34 84 94c-14-30-44-48-84-48s-68 20-82 50z" fill="#2b1d16"/></svg></body>`);
  await page.screenshot({ path: file });
  await page.close();
  return file;
}

/** PGA opens the election by itself within about a minute of its opening time. Wait for that, checking rarely. */
async function waitForOpen(opensAt) {
  const firstCheck = opensAt.getTime() + 20_000;
  if (Date.now() < firstCheck) {
    log(`  Voting opens by itself at ${opensAt.toISOString().slice(11, 16)} UTC. Waiting about ${Math.ceil((firstCheck - Date.now()) / 60_000)} min…`);
    await sleep(firstCheck - Date.now());
  }
  for (let i = 0; i < 12; i++) {
    const open = (await publicElections(org.slug)).find((e) => e.state === 'OPEN');
    if (open) return open;
    await sleep(20_000);
  }
  throw new Error('The election did not open within 4 minutes of its opening time.');
}

async function castBackgroundBallots(d, electionId) {
  for (const voter of backgroundVoters) {
    const page = await d.open({ name: `voter-${voter.memberId}`, record: false, deviceTag: `voter-${voter.memberId}` });
    await d.goto(`/vote?org=${encodeURIComponent(org.slug)}&election=${electionId}`);
    await page.getByLabel('Member ID').fill(voter.memberId);
    const before = await d.codeCount();
    await d.button('Send my code').click();
    await page.getByLabel('6-digit code').fill(await d.nextCode(before));
    await d.button('Continue to ballot').click();
    await page.locator('fieldset.ballot-position').first().waitFor();
    for (const pos of await page.locator('fieldset.ballot-position').all()) {
      const title = (await pos.locator('legend').innerText()).split('\n')[0].replace(/choose up to \d+/, '').trim();
      for (const c of voter.choices[title] ?? []) await pos.locator('label.choice').filter({ hasText: c }).click();
    }
    await d.button('Review ballot').click();
    await d.button('Submit ballot').click();
    await page.getByText('Your ballot was recorded').waitFor();
    await d.close();
    log(`  Ballot cast for ${voter.memberId}`);
  }
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  rmSync(path.join(OUT, '.tmp'), { recursive: true, force: true });
  const narration = loadNarration();
  const stack = await startStack({ logDir: path.join(OUT, 'logs'), log });
  let browser;
  let d;
  let current = '';
  try {
    await seedPlatformAdmin({ platformOrg, admin: accounts.platformAdmin });
    browser = await chromium.launch({ headless: !headed });
    const photoPath = await makeCandidatePhoto(browser);
    d = new Director({ browser, outDir: OUT, narration, captions, log });

    let opensAt;
    for (let i = 0; i <= lastNeeded; i++) {
      const v = VIDEOS[i];
      const record = toRecord.has(i);
      const ctx = { photoPath };
      if (v === v2) {
        // Opening time far enough ahead that the whole setup fits before it, then voting opens by itself.
        opensAt = new Date(minuteCeil(Date.now() + (record ? 7 : 2) * 60_000));
        ctx.opensAt = opensAt;
        ctx.closesAt = new Date(ctx.opensAt.getTime() + 3 * 60 * 60_000);
      }
      if (v === v3) {
        const open = await waitForOpen(opensAt);
        log('Casting background ballots (not recorded)…');
        await castBackgroundBallots(d, open.id);
      }
      current = v.name;
      log(`${record ? 'Recording' : 'Setting up (not recorded)'}: ${v.name}`);
      await d.open({ name: v.name, mobile: Boolean(v.mobile), record });
      await v.run(d, ctx);
      const file = await d.close();
      if (file) log(`  Saved ${path.relative(process.cwd(), file)}`);
    }
    log('Done.');
  } catch (err) {
    const shot = d?.page ? await d.failShot() : null;
    console.error(`\nFailed during ${current || 'setup'}: ${err instanceof Error ? err.message : err}`);
    if (shot) console.error(`Screenshot: ${shot}`);
    process.exitCode = 1;
  } finally {
    await browser?.close().catch(() => undefined);
    stack.stop();
  }
}

await main();
