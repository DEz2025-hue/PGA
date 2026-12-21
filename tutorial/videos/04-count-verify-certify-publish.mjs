// Video 4: owner and two auditors close voting, count, verify, certify and publish.
import { accounts, election } from '../lib/data.mjs';

export const name = '04-count-verify-certify-publish';

async function openResults(d) {
  const page = d.page;
  await d.nav('Results and reports');
  const picker = page.locator('#res-election');
  await picker.locator('option', { hasText: election.name }).waitFor({ state: 'attached' });
  if (!(await picker.inputValue())) await d.select(picker, election.name);
  await page.locator('ol.lifecycle[aria-label="Results progress"]').waitFor();
  await page.waitForLoadState('networkidle');
  await d.beat(600);
}

async function switchTo(d, account) {
  await d.signOut();
  await d.signIn(account);
  await openResults(d);
}

export async function run(d) {
  const page = d.page;

  await d.scene('v4-title');
  await d.card('Part 4: Count, verify, certify, publish', 'For organization owners and auditors');

  await d.scene('v4-owner-results');
  await d.signIn(accounts.owner);
  await openResults(d);
  await d.hover(page.locator('.stat-grid').first(), 1500);
  await d.hover(page.locator('ol.lifecycle[aria-label="Results progress"]'), 1500);

  await d.scene('v4-close');
  await d.click(d.button('Close voting now'));
  await d.confirm();
  await d.toast();
  await page.getByRole('heading', { name: 'Auditor approvals for the count' }).waitFor();

  await d.scene('v4-auditor1-approve');
  await switchTo(d, accounts.auditor1);
  await d.scrollTo(page.getByRole('heading', { name: 'Auditor approvals for the count' }), 600);
  await d.click(d.button('Approve the count'));
  await d.toast();

  await d.scene('v4-auditor2-approve');
  await switchTo(d, accounts.auditor2);
  await d.scrollTo(page.getByRole('heading', { name: 'Auditor approvals for the count' }), 600);
  await d.click(d.button('Approve the count'));
  await d.toast();
  await d.hover(page.getByText('Auditor approvals (2 of 2)').first(), 1200);

  await d.scene('v4-tally');
  await switchTo(d, accounts.owner);
  await page.getByText('Both auditors have approved', { exact: true }).waitFor();
  await d.scrollTo(page.getByRole('heading', { name: 'Run the count' }), 1500);
  await d.hover(page.getByLabel('Auditor 2'), 800);
  await d.click(d.button('Run tally'));
  await d.toast();

  await d.scene('v4-verify');
  await switchTo(d, accounts.auditor1);
  await d.scrollTo(page.getByRole('heading', { name: 'Verify the count' }), 1000);
  await d.click(d.button('Verify tally'));
  await d.toast();

  await d.scene('v4-approve-cert');
  await switchTo(d, accounts.auditor2);
  await d.scrollTo(page.getByRole('heading', { name: 'Sign-off for certification' }), 800);
  await d.click(d.button('Approve certification'));
  await d.toast();

  await d.scene('v4-certify');
  await switchTo(d, accounts.owner);
  await d.scrollTo(page.getByRole('heading', { name: 'Certify the results' }), 1200);
  await d.hover(page.getByLabel('Second approver (auditor)'), 1000);
  await d.click(d.button('Certify results'));
  await d.toast();

  await d.scene('v4-publish');
  await d.click(d.button('Publish results'));
  const dialog = page.getByRole('dialog');
  await d.click(dialog.getByText('Publish and email the results to voters'));
  await d.type(dialog.getByLabel('Announcement (optional)'), election.announcement, { delay: 18 });
  await d.click(d.button('Publish', dialog));
  await d.toast({ hold: 2200 });

  await d.scene('v4-report');
  await page.getByRole('heading', { name: 'Official results' }).waitFor();
  await d.scrollTo(page.getByRole('heading', { name: 'Official results' }), 1500);
  for (const block of await page.locator('.result-block .result-row').filter({ has: page.locator('.cand-result') }).all()) {
    await d.scrollTo(block, 1300);
  }
  await d.scrollTo(page.getByRole('heading', { name: 'Official results' }), 600);
  await d.click(d.button('Download CSV'), { after: 1000 });

  await d.scene('v4-audit');
  await d.nav('Security and audit');
  await d.click(d.button('Refresh audit'));
  await d.toast({ hold: 600 });
  await d.hover(page.getByText('Activity log verified', { exact: true }), 1500);
  await page.mouse.wheel(0, 400);
  await d.beat(1500);

  await d.scene('v4-fraud');
  await d.nav('Fraud signals');
  await d.hover(page.getByRole('heading', { name: 'Active blocks', exact: true }), 1200);
  await d.hover(page.getByRole('heading', { name: /^Recent events/ }), 1200);

  await d.scene('v4-end');
  await d.card("That's PGA", 'From an empty organization to certified, published results');
}
