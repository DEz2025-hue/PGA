// Video 3: a voter finds the election, confirms their identity and casts a ballot. Phone screen.
import { org, cameraVoter } from '../lib/data.mjs';

export const name = '03-how-to-vote';
export const mobile = true;

export async function run(d) {
  const page = d.page;

  await d.scene('v3-title');
  await d.card('Part 3: How to vote', 'For voters');

  await d.scene('v3-home');
  await d.goto('/');
  await d.hover(page.getByRole('heading', { level: 1 }), 2500);
  const access = page.locator('.access-card');
  await d.scrollTo(access, 1200);
  await d.type(access.getByLabel('Organization code'), org.slug, { delay: 70 });
  await d.click(d.button('Continue to voter verification', access));

  await d.scene('v3-choose');
  const choose = page.locator('.card').filter({ hasText: 'Choose an election' });
  await choose.getByRole('button', { name: 'Vote' }).waitFor();
  await d.scrollTo(choose, 1000);
  await d.click(d.button('Vote', choose));

  await d.scene('v3-confirm');
  // Vote reloads the page; typing before it has finished loading would be lost.
  await page.waitForURL(/[?&]election=/);
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Member ID').waitFor();
  await d.scrollTo(page.getByLabel('Member ID'), 600);
  await d.type(page.getByLabel('Member ID'), cameraVoter.memberId, { delay: 90 });
  const before = await d.codeCount();
  await d.click(d.button('Send my code'));
  const code = await d.nextCode(before);
  await d.beat(1500);
  await d.type(page.getByLabel('6-digit code'), code, { delay: 130 });
  await d.click(d.button('Continue to ballot'));

  await d.scene('v3-ballot');
  await page.locator('fieldset.ballot-position').first().waitFor();
  for (const pos of await page.locator('fieldset.ballot-position').all()) {
    const title = (await pos.locator('legend').innerText()).split('\n')[0].replace(/choose up to \d+/, '').trim();
    await d.scrollTo(pos, 700);
    for (const candidate of cameraVoter.choices[title] ?? []) {
      await d.click(pos.locator('label.choice').filter({ hasText: candidate }), { after: 500 });
    }
    if (!cameraVoter.choices[title]) await d.hover(pos.getByText('Leave blank to abstain'), 1500);
  }
  await d.click(d.button('Review ballot'));

  await d.scene('v3-review');
  await page.getByText('This cannot be undone').waitFor();
  await d.scrollTop();
  await d.hover(page.getByText('This cannot be undone'), 1500);
  await d.scrollTo(page.getByText('Abstain', { exact: true }), 1800);
  await d.click(d.button('Submit ballot'));

  await d.scene('v3-done');
  await page.getByText('Your ballot was recorded').waitFor();
  await d.scrollTo(page.getByText('Your ballot was recorded'), 1200);
  await d.click(d.button('Copy'), { after: 1500 });

  await d.scene('v3-help');
  await d.goto('/help');
  await d.beat(1500);
  await page.mouse.wheel(0, 500);
  await d.beat(1500);
}
