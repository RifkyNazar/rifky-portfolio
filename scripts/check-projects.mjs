// Run against next start. PLAYWRIGHT_CORE may point to an external index.mjs file URL.
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
const all = ['jws', 'drawing', 'water', 'digits', 'plant', 'finance', 'medicare'];
const groups = [all, ['drawing', 'digits', 'plant'], ['water', 'medicare'], ['jws'], ['finance']];
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => sessionStorage.setItem('rifky-intro', 'seen'));
  await page.goto(process.argv[2] || 'http://127.0.0.1:3105', { waitUntil: 'networkidle' });
  const buttons = page.locator('.project-options button');
  const cards = page.locator('#projects article');
  const check = async index => {
    await page.waitForFunction(n => document.querySelectorAll('#projects article').length === n &&
      !document.querySelector('.project-list > [inert]'), groups[index].length, { timeout: 5000 });
    assert.deepEqual(await cards.evaluateAll(nodes => nodes.map(n => n.classList[1].slice(8))), groups[index]);
    assert.equal(await buttons.nth(index).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.project-options [aria-pressed=true]').count(), 1);
  };
  await check(0);
  assert.deepEqual(await page.locator('.project-count').allTextContents(), groups.map(g => String(g.length)));
  assert.equal(await page.locator('script[src*="/insights/script"]').count(), 1);
  for (const width of [320, 375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: width === 375 ? 'reduce' : 'no-preference' });
    await page.evaluate(theme => document.documentElement.dataset.theme = theme, width % 3 ? 'dark' : 'light');
    await page.locator('.project-selector').evaluate(n => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
    for (const i of [1, 2, 3, 4, 0]) {
      await buttons.nth(i).click();
      await check(i);
      await page.waitForTimeout(450);
      assert.ok(await buttons.nth(i).evaluate(button => {
        const b = button.getBoundingClientRect(), rail = button.parentElement.getBoundingClientRect();
        return b.left >= rail.left - 1 && b.right <= rail.right + 1 && button.scrollWidth <= button.clientWidth;
      }), 'selected button at ' + width + ' option ' + i);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll('#projects article')].every(card => {
          const r = card.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth + 1 && r.height > 100;
        })), 'layout at ' + width);
    }
    await page.locator('.project-selector').screenshot({ path: join(tmpdir(), 'selector-' + width + '.png') });
    console.log('PASS', width);
  }
  await buttons.nth(3).focus();
  await page.keyboard.press('Enter');
  await check(3);
  const details = cards.getByRole('button', { name: 'Behind the project' });
  await details.click();
  assert.equal(await details.getAttribute('aria-expanded'), 'true');
  for (const i of [1, 4, 2, 0, 3, 1]) {
    await buttons.nth(i).evaluate(button => button.click());
    await page.waitForTimeout(65);
  }
  await check(1);
  await page.waitForTimeout(450);
  assert.ok(await cards.evaluateAll(nodes => nodes.every(n => n.parentElement.parentElement.clientHeight >= n.clientHeight)));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
