// Video 1: the platform administrator creates the organization, its owner and two auditors.
import { accounts, org } from '../lib/data.mjs';

export const name = '01-set-up-an-organization';

export async function run(d) {
  const page = d.page;

  await d.scene('v1-title');
  await d.card('Part 1: Set up an organization', 'For platform administrators');

  await d.scene('v1-signin');
  await d.signIn(accounts.platformAdmin, { portal: '/platform' });

  await d.scene('v1-overview');
  await d.hover(page.locator('.ps-kpis'), 1200);
  await d.hover(page.getByRole('heading', { name: 'Needs attention' }), 1200);
  await d.hover(page.getByRole('heading', { name: 'Recent organizations' }), 800);

  await d.scene('v1-new-org');
  await d.click(d.button('New organization').first());
  const drawer = page.getByRole('dialog');
  await d.type(drawer.locator('#org-name'), org.name);
  await d.hover(drawer.locator('#org-slug'), 1200);
  await d.type(drawer.locator('#org-slug'), org.slug, { delay: 60 });

  await d.scene('v1-first-admin');
  await d.type(drawer.getByLabel('Admin email'), accounts.owner.email, { delay: 30 });
  await d.type(drawer.getByLabel('Display name'), accounts.owner.displayName);
  await d.type(drawer.getByLabel('Password'), accounts.owner.password, { delay: 20 });
  await d.select(drawer.getByLabel('Role'), 'organization_owner');
  await d.click(d.button('Create organization', drawer));
  await d.toast();

  await d.scene('v1-created');
  await d.hover(drawer.getByText('Organization created'), 1500);
  await d.click(d.button('Done', drawer));

  await d.scene('v1-auditors');
  await d.nav('Organizations');
  const row = page.getByRole('row').filter({ hasText: org.name });
  await d.click(d.button('Manage', row));
  await page.getByRole('heading', { name: org.name }).waitFor();
  await d.click(page.getByRole('tab', { name: 'Provision staff' }));
  await provision(d, accounts.auditor1);

  await d.scene('v1-auditor-2');
  await provision(d, accounts.auditor2);

  await d.scene('v1-wrap');
  await d.click(page.getByRole('tab', { name: /^Roles/ }));
  await d.beat(1500);
  await d.click(d.button('Copy voter link'));
  await d.toast({ hold: 2500 });
}

async function provision(d, account) {
  const page = d.page;
  await d.type(page.locator('#prov-email'), account.email, { delay: 30 });
  await d.type(page.getByLabel('Display name'), account.displayName);
  await d.type(page.getByLabel('Password'), account.password, { delay: 20 });
  await d.select(page.locator('#prov-role'), 'auditor');
  await d.hover(page.getByLabel('Election scope'), 600);
  await d.click(d.button('Provision account'));
  await d.confirm();
  await page.getByText('Account provisioned').waitFor();
  await d.toast();
}
