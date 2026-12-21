// Video 2: the owner builds the election, imports voters, freezes the register and sends invitations.
import { accounts, org, election, positions, candidates, votersCsvPath } from '../lib/data.mjs';

export const name = '02-create-and-launch-an-election';

/** datetime-local value in UTC (the recording browser and API both run on Monrovia time, UTC+0). */
function localInput(date) {
  return date.toISOString().slice(0, 16);
}

export async function run(d, { photoPath, opensAt, closesAt }) {
  const page = d.page;

  await d.scene('v2-title');
  await d.card('Part 2: Create and launch an election', 'For organization owners');

  await d.scene('v2-signin');
  await d.signIn(accounts.owner);

  await d.scene('v2-overview');
  const guide = page.locator('section.guide');
  await d.hover(guide.getByRole('heading', { name: 'Get started' }), 1000);
  await d.hover(guide.locator('.guide-step').nth(1), 900);
  await d.hover(guide.locator('.guide-step').nth(6), 900);
  await d.hover(guide.locator('.guide-step').nth(5), 900);

  await d.scene('v2-org-context');
  await d.nav('Organization');
  await d.type(page.getByLabel('Existing organization slug'), org.slug);
  await d.click(d.button('Set organization context'));
  await d.hover(page.getByText('Voter code:'), 1000);

  await d.scene('v2-details');
  await d.nav('Election setup');
  await d.type(page.getByLabel('Vote title'), election.name);
  await d.hover(page.getByLabel('Vote type'), 500);
  await d.click(page.getByLabel('Voting opens'));
  await page.getByLabel('Voting opens').fill(localInput(opensAt));
  await d.beat(500);
  await d.click(page.getByLabel('Voting closes'));
  await page.getByLabel('Voting closes').fill(localInput(closesAt));
  await d.beat(500);
  await d.select(page.getByLabel('Results visibility'), 'Live counts');
  await d.hover(page.getByText('Start voting automatically'), 700);
  await d.hover(page.getByText('Close voting automatically'), 700);
  await d.click(d.button('Save & continue'));
  await d.toast();

  await d.scene('v2-positions');
  for (const p of positions) {
    await d.type(page.getByLabel('Position title'), p.title);
    await d.type(page.getByLabel('Seats'), String(p.seats), { delay: 80 });
    await d.type(page.getByLabel('Max choices per voter'), String(p.maxChoices), { delay: 80 });
    await d.click(d.button('Add position'));
    await d.toast({ hold: 500 });
  }

  await d.scene('v2-candidates');
  const photo = page.getByLabel('Photo (optional)');
  for (const [i, c] of candidates.entries()) {
    const fast = i >= 3; // The first few at a watchable pace, the rest quicker.
    await d.select(page.locator('#candidate-position'), c.position);
    await d.type(page.getByLabel('Candidate name'), c.name, { delay: fast ? 15 : 45 });
    await d.type(page.getByLabel('Statement (optional)'), c.statement, { delay: fast ? 6 : 22 });
    if (c.photo) {
      await d.hover(photo, 500);
      await photo.setInputFiles(photoPath);
      await d.beat(600);
    }
    await d.click(d.button('Add candidate'), { after: fast ? 150 : 450 });
    await d.toast({ hold: fast ? 300 : 700 });
    if (c.photo) await photo.setInputFiles([]);
  }

  await d.scene('v2-ballot-done');
  const ballotTable = page.locator('table.data').filter({ hasText: 'Candidates' });
  await d.scrollTo(ballotTable, 2500);
  await d.click(d.button('Save & continue'));
  await d.toast();

  await d.scene('v2-import');
  await d.click(d.button('Download template'), { after: 900 });
  const chooser = page.waitForEvent('filechooser');
  await d.click(page.locator('.dropzone'));
  await (await chooser).setFiles(votersCsvPath);
  await page.locator('.import-preview').waitFor();
  await d.scrollTo(page.locator('.import-preview'), 2200);
  await d.click(d.button('Import register'));
  await d.confirm();
  await d.toast();

  await d.scene('v2-import-result');
  await d.scrollTo(page.getByText('Import result'), 1500);

  await d.scene('v2-registrar');
  await d.nav('Voter registrar');
  const dupRow = page.getByRole('row').filter({ hasText: 'duplicate_unresolved' });
  await d.scrollTo(dupRow, 1500);
  await d.click(d.button('Ineligible', dupRow));
  await d.toast();

  await d.scene('v2-edit-voter');
  const editRow = page.getByRole('row').filter({ hasText: 'HTA-1002' });
  await d.click(d.button('Edit', editRow));
  const editDialog = page.getByRole('dialog');
  await d.type(editDialog.getByLabel('Phone'), '+231 88 000 1002');
  await d.click(d.button('Save changes', editDialog));
  await d.toast();
  await d.scrollTop();
  await d.click(d.button('Export with IDs (CSV)'), { after: 1000 });

  await d.scene('v2-freeze');
  await d.nav('Election setup');
  await d.click(page.locator('.wizard-step').filter({ hasText: 'Review & launch' }));
  await d.hover(page.locator('.stat-grid').first(), 1200);
  await d.hover(page.getByRole('heading', { name: 'Schedule' }), 1200);
  await d.click(d.button('Freeze register'));
  await d.confirm();
  await d.toast();
  await page.locator('.ps-topbar').getByText('READY', { exact: true }).waitFor();
  await d.hover(page.locator('.ps-topbar').getByText('READY', { exact: true }), 1000);

  await d.scene('v2-invite');
  const invitations = page.locator('.import-box').filter({ hasText: 'Voter invitations' });
  await d.scrollTo(invitations, 800);
  await d.click(d.button('Copy link', invitations), { after: 900 });
  await d.click(d.button('Send invitations to all eligible voters'));
  await d.confirm();
  await d.toast();
  await d.click(d.button('Refresh status'), { after: 1500 });
  await invitations.getByRole('cell', { name: 'Invitation' }).first().waitFor();

  await d.scene('v2-wrap');
  await d.click(d.button('Done - back to overview'));
  await d.hover(page.locator('section.guide'), 1200);
  await d.hover(page.locator('.guide-step.current'), 1500);
}
