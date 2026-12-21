# PGA video tutorial: script

A series of four short videos, one for each person who takes part in an election on PGA.

| # | Video | Who it's for | Screen | Length |
|---|---|---|---|---|
| 1 | Set up an organization | Platform administrator | Desktop | about 3 min |
| 2 | Create and launch an election | Organization owner | Desktop | about 6 min |
| 3 | How to vote | Voter | Phone | about 2 min |
| 4 | Count, verify, certify, publish | Owner and two auditors | Desktop | about 5 min |

The videos are recorded automatically from the real app (see [README.md](README.md)). This file is the source for both the recording and the voiceover:

- Each scene heading ends with a scene ID in backticks, such as `v1-signin`. The recorder uses it to mark where the scene starts.
- The quoted text under each scene is the **voiceover**. The recorder holds each scene on screen long enough to read it aloud at a calm pace, and writes it to a caption file (`.srt`) next to each video.
- If you change the voiceover here, re-record. The pacing and captions follow automatically.

**Example data used in every video.** All names are made up.

- Organization: **Harbor Teachers Association**, voter code `harbor-teachers`.
- Election: **2027 Executive Committee Election**.
  - President: 1 seat (Victoria Nyumah, Augustine Kerkula).
  - Treasurer: 1 seat (Felicia Wreh, Daniel Sumo).
  - Executive Members: 3 seats, voters choose up to 3 (Rebecca Zinnah, Thomas Gaye, Ruth Mulbah, Peter Saah, Esther Dolo).
- Staff: Grace Harris (owner), Samuel Cooper (auditor), Mary Johnson (auditor).
- Voters: 8 people with member IDs `HTA-1001` to `HTA-1008`, plus one duplicate entry.

---

## Video 1: Set up an organization

For platform administrators. Covers creating an organization, giving it an owner, and adding two auditors.

#### 1.1 · Title `v1-title`
- **On screen:** Title card, "Part 1: Set up an organization".

> Welcome to PGA, the election platform for organizations that need results their members can trust. This series has four short videos, one for each person who takes part in an election. In this first one, you're the platform administrator. You'll create an organization, give it an owner, and add two auditors.

#### 1.2 · Sign in to the platform console `v1-signin`
- **On screen:** `/platform`, "Sign in to the console". Email, Password, **Continue**. Then "Sign-in code", **Sign in**.

> Platform administrators sign in at slash platform. Enter your email and password, and choose Continue. PGA then emails you a six-digit code. Type it in and choose Sign in. Every staff account signs in this way, with a password and a fresh code each time.

#### 1.3 · Overview `v1-overview`
- **On screen:** Overview cards (Organizations, Elections, Unstaffed tenants, Audit outbox), "Needs attention", "Recent organizations".

> The Overview shows every organization on the platform, how many elections they run, and anything that needs your attention. An organization without an owner is listed under Needs attention, because nobody can run an election there yet.

#### 1.4 · New organization `v1-new-org`
- **On screen:** **New organization** drawer. Name, then the Slug filling in by itself and being shortened to `harbor-teachers`.

> To add an organization, choose New organization and type its name. The slug fills in by itself. It's the short code voters type to find their election, so it's worth shortening. Here, we'll use harbor-teachers.

#### 1.5 · First administrator `v1-first-admin`
- **On screen:** "First administrator": Admin email, Display name, Password, Role `organization_owner - runs the tenant`. **Create organization**.

> You can create the organization's first administrator at the same time. Enter their email, their name, and a temporary password of at least twelve characters. Choose the role organization owner. The owner runs the organization's elections. Then choose Create organization.

#### 1.6 · Organization created `v1-created`
- **On screen:** "Organization created" message, then **Done**. Harbor Teachers Association in the list, marked staffed.

> Done. The owner can now sign in at slash login, with that password and a code sent to their email.

#### 1.7 · Add the first auditor `v1-auditors`
- **On screen:** **Manage**, then **Provision staff**. Email, Display name, Password, Role `auditor - read-only oversight`, Election scope "Organization-wide". **Provision account**, **Confirm**.

> Elections also need auditors: independent people who approve and check the count. Open the organization, go to Provision staff, and create an account with the role auditor. Organization-wide means they can audit every election here. PGA keeps duties separate, so the same person can never be both the owner and an auditor.

#### 1.8 · Add the second auditor `v1-auditor-2`
- **On screen:** The same form again for the second auditor.

> Results need two separate auditors to approve the count, so add a second one the same way.

#### 1.9 · Check and finish `v1-wrap`
- **On screen:** **Roles** tab, then **Copy voter link**.

> The Roles tab confirms who holds which role. Copy voter link gives you the address voters will use for this organization. That's the platform side finished. In part two, the owner signs in and sets up an election.

---

## Video 2: Create and launch an election

For organization owners. Covers the four setup steps (details, ballot, voter register, review and launch) and sending invitations.

#### 2.1 · Title `v2-title`
- **On screen:** Title card, "Part 2: Create and launch an election".

> In this video you're the organization owner. You'll build an election from start to finish: the details, the ballot, the voter list, and the invitations.

#### 2.2 · Sign in `v2-signin`
- **On screen:** `/login`, "Welcome back". Email, Password, **Continue**, then the code, **Sign in**.

> Sign in at slash login with your email and password, then the six-digit code from your email.

#### 2.3 · The Get started checklist `v2-overview`
- **On screen:** Overview. **Get started** checklist, each step tagged Owner, Auditors or Automatic.

> This is your election console. The Get started checklist walks you through every step of an election, from creating it to publishing the results. Each step shows who does it: the owner, the auditors, or the system itself. Steps tick themselves off when they're done.

#### 2.4 · Organization voter code `v2-org-context`
- **On screen:** **Organization**. "Existing organization slug", **Set organization context**.

> First, tell the console your organization's voter code. That's the slug your platform administrator chose. Open Organization, type it under Existing organization slug, and choose Set organization context. The console can then show you the voting link to share with voters.

#### 2.5 · Step 1: Details `v2-details`
- **On screen:** **Election setup**, step **1 Details**. Vote title, Voting opens, Voting closes, Results visibility "Live counts". Both automatic switches on. **Save & continue**.

> Now open Election setup. Setup has four steps. In Details, give the vote a title, and set when voting opens and closes. Results visibility controls what staff can see while voting is open: live turnout, or nothing until results are published. Leave both automatic switches on, so voting opens and closes on schedule by itself. Then choose Save and continue.

#### 2.6 · Step 2: Positions `v2-positions`
- **On screen:** Position title, Seats, Max choices per voter, **Add position**, three times.

> Step two is the ballot. Add each position voters will choose for. President and Treasurer have one seat each. Executive Members has three seats, and each voter may choose up to three.

#### 2.7 · Step 2: Candidates `v2-candidates`
- **On screen:** Position, Candidate name, Statement (optional), Photo (optional), **Add candidate**, for each candidate.

> Then add the candidates. Pick the position, type the name, and add a short statement. A photo is optional, but it helps voters recognise who they're voting for. PGA crops and resizes it for you.

#### 2.8 · The finished ballot `v2-ballot-done`
- **On screen:** The ballot table with every position and candidate. **Save & continue**.

> The table shows the finished ballot. Voters can always leave a position blank if they don't want to vote for it. Choose Save and continue.

#### 2.9 · Step 3: Import voters `v2-import`
- **On screen:** Step **3 Voter register**. **Download template**, then the drop zone ("Drop your voter CSV here"), the preview, **Import register**, **Confirm**.

> Step three is the voter register. Download template gives you a spreadsheet with the right columns: member ID, full name, email and phone. Each voter needs an email or a phone number, so they can receive their invitation and codes. Drop your file in, or click to browse. PGA previews it before anything is saved. Then choose Import register, and confirm.

#### 2.10 · Import result `v2-import-result`
- **On screen:** "Import result: 8 eligible · 1 duplicates · 0 row errors".

> The result shows eight eligible voters and one duplicate. The same person was listed twice. PGA never quietly drops a duplicate. It asks you to decide.

#### 2.11 · Settle the duplicate `v2-registrar`
- **On screen:** **Voter registrar**. The voter table, the `duplicate_unresolved` row, **Ineligible**.

> Open Voter registrar to see everyone on the register. The duplicate is flagged. Mark it Ineligible, so that person can only vote once.

#### 2.12 · Edit a voter and export `v2-edit-voter`
- **On screen:** **Edit** on a voter, change the phone, **Save changes**. Then **Export with IDs (CSV)**.

> To correct a voter's name, email or phone, choose Edit. You can do this right up until voting closes. Export with IDs downloads the register with every voter's member ID, which is useful if you hand IDs out in person.

#### 2.13 · Step 4: Review and freeze `v2-freeze`
- **On screen:** Step **4 Review & launch**. Summary, Schedule panel, **Freeze register**, **Confirm**. The state becomes READY.

> Back in Election setup, open Review and launch. The summary lets you check everything before voting starts. The Schedule panel is where you can later extend the closing time. When the register is right, choose Freeze register. Freezing seals the voter list, and the election becomes Ready. It now opens by itself at the opening time.

#### 2.14 · Invite your voters `v2-invite`
- **On screen:** "Voter invitations". The general link and **Copy link**. **Send invitations to all eligible voters**, **Confirm**, then **Refresh status**.

> Now invite your voters. Copy link gives you a general voting link you can share anywhere. Or choose Send invitations to all eligible voters. Each voter receives their member ID and a personal link that signs them straight in. Reminders go out automatically ten minutes before voting opens, and again before it closes, to anyone who hasn't voted yet.

#### 2.15 · Back to the overview `v2-wrap`
- **On screen:** **Done - back to overview**. The checklist with the first steps ticked.

> Back on the Overview, the checklist shows how far you've come. Voting opens and closes on schedule, and the checklist always tells you what's next. In part three, we'll see what voting looks like for a voter.

---

## Video 3: How to vote

For voters. Recorded at phone size.

#### 3.1 · Title `v3-title`
- **On screen:** Title card, "Part 3: How to vote".

> In this video you're a voter. Voting takes about two minutes on any phone or computer, and your choices stay secret.

#### 3.2 · Find your election `v3-home`
- **On screen:** Home page, "Your Vote. Your Voice. Your Future." Then "Find your election": Organization code, **Continue to voter verification**.

> The quickest way in is the personal link in your invitation email or text message. It signs you in with no code. If you don't have it, open the PGA home page. Under Find your election, type your organization code, here harbor-teachers, and choose Continue to voter verification.

#### 3.3 · Choose the election `v3-choose`
- **On screen:** "Choose an election", **Vote**.

> You'll see the elections that are open right now. Choose Vote.

#### 3.4 · Confirm it's you `v3-confirm`
- **On screen:** "Confirm it's you". Member ID, **Send my code**, "6-digit code", **Continue to ballot**.

> Next, confirm it's you. Enter the member ID from your invitation, and choose Send my code. A six-digit code arrives by email or text message. Type it in, and choose Continue to ballot.

#### 3.5 · Fill in the ballot `v3-ballot`
- **On screen:** The ballot. One choice for President, three for Executive Members ("choose up to 3"), Treasurer left blank. **Review ballot**.

> Here's your ballot. For President, choose one candidate. For Executive Members, you may choose up to three. If you don't want to vote for a position, simply leave it blank. Here, we'll leave Treasurer blank. When you're ready, choose Review ballot.

#### 3.6 · Review and submit `v3-review`
- **On screen:** "Review before you submit", "This cannot be undone", Treasurer showing "Abstain". **Submit ballot**.

> Check your choices carefully. A position you left blank shows as Abstain. Once you submit, your ballot can't be changed, so if something's wrong, choose Edit. When it looks right, choose Submit ballot.

#### 3.7 · Ballot recorded `v3-done`
- **On screen:** "Your ballot was recorded", the confirmation reference, **Copy**.

> Your ballot was recorded. The confirmation reference proves your vote was accepted. It doesn't show how you voted, and nobody can use it to find out. Save it if you'd like a record.

#### 3.8 · Getting help `v3-help`
- **On screen:** The "How voting works" page.

> If you need help at any point, the How to vote page answers the common questions. In part four, the owner and the auditors count, check and publish the results.

---

## Video 4: Count, verify, certify, publish

For organization owners and auditors. The video switches between three accounts using **Sign out** and a fresh sign-in.

#### 4.1 · Title `v4-title`
- **On screen:** Title card, "Part 4: Count, verify, certify, publish".

> Voting has finished. In this last video, the owner and two auditors turn the ballots into official results. No single person can do this alone. Each step needs someone different to sign off.

#### 4.2 · Results and reports `v4-owner-results`
- **On screen:** Owner signs in. **Results and reports**: Eligible voters, Ballots cast, Turnout. The progress bar: Voting closed, Counted, Verified, Certified, Published.

> The owner signs in and opens Results and reports. The tiles show eligible voters, ballots cast, and turnout. Along the top, the progress bar shows the five stages: voting closed, counted, verified, certified, and published.

#### 4.3 · Close voting `v4-close`
- **On screen:** **Close voting now**, **Confirm**. The first stage ticks.

> Voting closes by itself at the closing time. To close early, choose Close voting now, and confirm.

#### 4.4 · First auditor approves the count `v4-auditor1-approve`
- **On screen:** Sign out. Auditor Samuel Cooper signs in, opens **Results and reports**, chooses **Approve the count**.

> Now the first auditor signs in, opens Results and reports, and chooses Approve the count.

#### 4.5 · Second auditor approves the count `v4-auditor2-approve`
- **On screen:** Auditor Mary Johnson does the same. "Auditor approvals (2 of 2)".

> The second auditor does the same. Two independent approvals are needed before anyone can count the votes.

#### 4.6 · Run the count `v4-tally`
- **On screen:** Owner signs in. "Run the count": "Both auditors have approved", Auditor 1 and Auditor 2 already filled in. **Run tally**.

> Back as the owner. Both auditors have approved, and their names are already filled in. Choose Run tally. The count runs on the sealed, encrypted ballots.

#### 4.7 · Verify the count `v4-verify`
- **On screen:** Auditor Samuel Cooper signs in. "Verify the count", **Verify tally**.

> An auditor then verifies the count. Verify tally recounts every stored ballot independently, and checks that the totals match.

#### 4.8 · Approve certification `v4-approve-cert`
- **On screen:** Auditor Mary Johnson signs in, chooses **Approve certification**.

> Next, an auditor approves certification. This time, it's the second auditor.

#### 4.9 · Certify `v4-certify`
- **On screen:** Owner signs in. "Certify the results": Second approver (auditor) already selected. **Certify results**.

> The owner now certifies the results. The auditor who approved is already selected as the second approver. Choose Certify results. This locks the official result.

#### 4.10 · Publish `v4-publish`
- **On screen:** **Publish results**. "Publish and email the results to voters", an announcement, **Publish**.

> Finally, choose Publish results. You can publish with an announcement, or also email the results to every voter. Add an announcement if you like, and choose Publish. Publishing can't be undone.

#### 4.11 · The official report `v4-report`
- **On screen:** "Official results": vote bars and **Elected** badges for each position. **Download CSV**.

> The official report shows each position, the votes for each candidate, and who was elected. If two candidates tie for the last seat, PGA marks it as a tie instead of guessing. Download CSV saves a copy for your records.

#### 4.12 · Security and audit `v4-audit`
- **On screen:** **Security and audit**, **Refresh audit**, "Activity log verified", the activity table.

> Under Security and audit, every action in the election is recorded in plain language: who did what, and when. Activity log verified means the record is intact. Each entry is chained to the one before it, so any change would be detected.

#### 4.13 · Fraud signals `v4-fraud`
- **On screen:** **Fraud signals**: Active blocks and Recent events.

> Fraud signals lists any suspicious activity PGA noticed, such as one device requesting codes for many voters, along with any blocks in force.

#### 4.14 · End `v4-end`
- **On screen:** End card, "That's PGA".

> That's a whole election, from an empty organization to certified, published results. Thanks for watching.

---

## Not covered, because PGA doesn't have it yet

Don't promise these in the voiceover or the video description:

- Billing, plans or payments.
- Branding (custom logo or colours) or a custom domain setting. The domain is set when PGA is deployed.
- PDF exports. Results and the register export as CSV only.
- A public results page, or a page where voters check their confirmation reference. Results are shown in the console and emailed to voters.
- Ranked-choice or weighted voting. Each position is "choose up to N".
- Pausing, cancelling or archiving an election from the screens.
