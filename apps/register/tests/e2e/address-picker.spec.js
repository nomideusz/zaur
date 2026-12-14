const { test, expect } = require('@playwright/test');
const path = require('node:path');

// Exercise the actual shipped assets. Every request stays in the test,
// including when the Playwright project has a production base URL.
const domains = [{ id: 'a', name: 'one.test' }, { id: 'b', name: 'two.test' }];
async function openPicker(page, config = {}) {
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url());
    const file = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (['index.html', 'app.css', 'script.js', 'site.js'].includes(file)) {
      return route.fulfill({ path: path.join(__dirname, '../../public', file) });
    }
    if (pathname === '/api/config') return route.fulfill({ json: config });
    if (pathname === '/api/domains') return route.fulfill({ json: { domains } });
    if (pathname === '/api/captcha') return route.fulfill({ json: { question: '3 + 4' } });
    if (pathname === '/api/check-username') {
      const { username } = route.request().postDataJSON();
      const results = domains.map(({ id }) => ({ domainId: id, available: username !== 'taken' }));
      return route.fulfill({ json: { username, results } });
    }
    return route.abort();
  });
  await page.goto('https://register.test/');
}

test('changing the name removes stale choices and an all-taken check finishes', async ({ page }) => {
  await openPicker(page);
  const input = page.getByLabel('Username');
  await input.fill('anna');
  await page.getByRole('button', { name: /anna@one.test/ }).click();
  await expect(page.locator('#new-password')).toBeFocused();
  await page.getByRole('button', { name: 'Change' }).click();
  await expect(input).toBeFocused();
  await input.fill('taken');
  await expect(page.locator('.z-domain-option:enabled')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('All taken');
  await expect(page.locator('#register-form')).toBeHidden();
});

test('a late reply cannot restore results after clearing the field', async ({ page }) => {
  await openPicker(page);
  let reply;
  const delayed = new Promise((resolve) => { reply = resolve; });
  await page.route('**/api/check-username', async (route) => {
    await delayed;
    await route.fallback();
  });
  const input = page.getByLabel('Username');
  const sent = page.waitForRequest('**/api/check-username');
  await input.fill('anna');
  const request = await sent;
  const cancelled = page.waitForEvent('requestfailed', (r) => r === request);
  await input.clear();
  reply();
  await cancelled;
  await expect(page.getByRole('status')).toContainText('Type a name');
  await expect(page.locator('.z-domain-option')).toHaveCount(0);
});

test('an invite request uses the new address after a change', async ({ page }) => {
  await openPicker(page, { requiresInvitation: true, applicationsEnabled: true });
  const input = page.getByLabel('Username');
  await input.fill('anna');
  await page.getByRole('button', { name: /anna@one.test/ }).click();
  await page.getByRole('button', { name: 'Change' }).click();
  await input.fill('ola');
  await page.getByRole('button', { name: /ola@two.test/ }).click();
  await expect(page.locator('#selected-email-label')).toHaveText('ola@two.test');
  await page.getByLabel('Your name').fill('Ola');
  await page.getByLabel('Contact email').fill('ola@example.test');
  await page.locator('#apply-captcha-answer').fill('7');
  await page.route('**/api/apply', (route) => route.fulfill({ json: { requestedEmail: 'ola@two.test' } }));
  const posted = page.waitForRequest('**/api/apply');
  await page.getByRole('button', { name: 'Send application' }).click();
  expect((await posted).postDataJSON()).toMatchObject({ username: 'ola', domainId: 'b' });
  await expect(page.locator('#apply-success')).toBeVisible();
});

test('a failed availability check can be retried without retyping the name', async ({ page }) => {
  await openPicker(page);
  await page.route('**/api/check-username', (route) =>
    route.fulfill({ status: 502, json: { error: 'Check failed.' } }), { times: 1 });
  await page.getByLabel('Username').fill('anna');
  await expect(page.getByRole('alert')).toHaveText('Check failed.');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: /anna@one.test/ })).toBeEnabled();
});

test('closed applications still allow availability checks but never show the form', async ({ page }) => {
  await openPicker(page, { requiresInvitation: true, applicationsEnabled: false });
  await page.getByLabel('Username').fill('anna');
  await expect(page.getByRole('status')).toContainText('2 of 2 available');
  await expect(page.getByRole('button', { name: /anna@one.test/ })).toBeDisabled();
  await expect(page.locator('#apply-form')).toBeHidden();
});
