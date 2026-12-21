# PGA video tutorial

This folder records a four-part video tutorial of PGA from the real app:

1. **Set up an organization**: platform administrator.
2. **Create and launch an election**: organization owner.
3. **How to vote**: voter, recorded at phone size.
4. **Count, verify, certify, publish**: owner and two auditors.

The scenes and the full voiceover are in [SCRIPT.md](SCRIPT.md).

Playwright drives a browser through each video, clicking and typing at a watchable pace, and saves a screen recording. You add the voiceover afterwards. Because the recording is scripted, you can re-record everything with one command when the screens change. If a button the video relies on is renamed or removed, the recording stops with an error that names it.

## Before you start

- Node 22 and the repo's packages installed (`npm install` at the repo root).
- **Stop your own `npm run dev` first.** The recorder runs its own copy of the web app from `apps/web`, and two Next.js dev servers in the same folder conflict.
- Install the recorder once:

```powershell
npm --prefix tutorial install
```

```powershell
npm --prefix tutorial run setup
```

## Record

All four videos (about 25 minutes, mostly unattended):

```powershell
npm --prefix tutorial run record
```

One video:

```powershell
npm --prefix tutorial run record:03
```

Each video depends on the data the videos before it create, so recording video 3 on its own first replays videos 1 and 2 at full speed, without recording them.

Options, passed after `--`:

- `--captions`: burn the voiceover into the video as subtitles.
- `--headed`: show the browser while it records.

For example, `npm --prefix tutorial run record -- --captions`.

There's a wait of several minutes between videos 2 and 3. Video 2 schedules voting to open about 7 minutes after it starts. PGA then opens the election by itself, exactly as it would for real. The recorder waits for that, and also casts five ballots off camera so the results in video 4 have numbers.

## What you get

All output goes in `tutorial/out/`, which git ignores.

| File | What it is |
|---|---|
| `01-set-up-an-organization.webm` … `04-count-verify-certify-publish.webm` | The recordings. Desktop videos are 1600×900; video 3 is 390×844 (phone). |
| `01-….srt` … `04-….srt` | The voiceover from SCRIPT.md as timed captions. Use them as a guide when recording the voiceover, or as subtitles. |
| `downloads/` | Files the videos download on screen (CSV template, register export, results). |
| `logs/` | `api.log` and `web.log`. If a recording fails, `failed-<video>.png` shows the screen at that moment. |

Each scene stays on screen at least as long as its voiceover takes to read aloud at a calm pace (about 150 words a minute), so the voiceover fits without speeding up or cutting.

## Adding the voiceover

1. Open a `.webm` in a video editor; Clipchamp (built into Windows), DaVinci Resolve or CapCut all accept it.
2. Import the matching `.srt` as a subtitle track. Each caption sits where its sentence belongs.
3. Record the voiceover from SCRIPT.md, a scene at a time, lining each one up with its captions. Remove the subtitle track afterwards if you don't want captions.
4. Export as MP4.

## Changing the videos

- **Words**: edit the quoted voiceover in SCRIPT.md, then re-record. Scene length and captions follow automatically. Keep each scene heading's ID in backticks (for example `` `v2-details` ``); the recorder uses it to find the voiceover.
- **Actions**: each video is a short script in `videos/`. Helpers such as `d.click`, `d.type` and `d.scene` are in `lib/director.mjs`.
- **Example data** (organization, candidates, voters, accounts): `lib/data.mjs` and `fixtures/`. All names are made up.

## What the recorder does to stay safe

- It runs its own API and web app on ports 4100 and 3100.
- The API uses its **in-memory store**. It runs from an empty folder so it can't read the repo's `.env.local`, and every database, email and SMS setting is removed from its environment. If the API doesn't confirm the in-memory store at startup, the recorder refuses to continue.
- No real email or text messages are sent. Sign-in and voting codes stay inside the local server, which shows them on screen as "Test mode - your code is …". The recorder reads the code from there and hides that message, so viewers never see it. The voiceover says the code arrives by email.
- Also hidden on camera: the local server's "Dev OTP outbox active" warnings and the Next.js development badge.
- Still visible: the platform console says "In-memory store" in its sidebar, and "Storage: memory" under System status. On a real deployment these show the database.
- Everything is deleted when the recording ends.

## If something fails

The recorder prints the step that failed and saves a screenshot in `out/logs/`. Usually a label on screen changed. Update the matching line in `videos/` (and the voiceover in SCRIPT.md if needed), then re-record that video.
