import { expect, test } from '@playwright/test';

test.describe('deck', () => {
  test('boots on the cover with deployment metadata and no page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('.slide.active')).toHaveAttribute('data-title', 'Portada');
    await expect(page.locator('.statusline .env')).toBeVisible();
    await expect(page.locator('#status-slide')).toHaveText(/^1\/\d+$/);
    expect(errors).toEqual([]);
  });

  test('keyboard navigation walks fragments before changing slide', async ({ page }) => {
    await page.goto('./#/5');
    await expect(page.locator('.slide.active')).toHaveAttribute('data-title', 'OIDC: cero secretos');
    await page.keyboard.press('ArrowRight');
    await expect(page).toHaveURL(/#\/5\/1$/);
    await expect(page.locator('.slide.active .code-stepper.stepping')).toHaveCount(1);
    await page.keyboard.press('End');
    await expect(page.locator('.slide.active')).toHaveAttribute('data-title', 'exit 0');
    await page.keyboard.press('Home');
    await expect(page.locator('.slide.active')).toHaveAttribute('data-title', 'Portada');
  });

  test('fast key presses never skip slides', async ({ page }) => {
    await page.goto('./#/3');
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight']) await page.keyboard.press(key);
    await expect(page).toHaveURL(/#\/3$/);
  });

  test('pipeline bar marks previous jobs as done', async ({ page }) => {
    await page.goto('./#/8');
    await expect(page.locator('.pipeline-bar .node[data-job="boot"]')).toHaveAttribute('data-state', 'done');
    await expect(page.locator('.pipeline-bar .node[data-job="cicd"]')).toHaveAttribute('data-state', 'done');
    await expect(page.locator('.pipeline-bar .node[data-job="exit"]')).toHaveAttribute('data-state', 'queued');
  });

  test('overview lists every slide and navigates', async ({ page }) => {
    await page.goto('./');
    const total = await page.locator('.slide').count();
    await page.keyboard.press('o');
    await expect(page.locator('.overview')).toBeVisible();
    await expect(page.locator('.overview [data-goto]')).toHaveCount(total);
    await page.locator('.overview [data-goto]', { hasText: 'Test de empatía' }).click();
    await expect(page.locator('.overview')).toBeHidden();
    await expect(page.locator('.slide.active')).toHaveAttribute('data-title', 'Test de empatía para workflows');
  });

  test('event playground highlights the workflows of an event', async ({ page }) => {
    await page.goto('./#/3');
    await page.getByRole('button', { name: 'issue_comment' }).click();
    await expect(page.locator('[data-workflow="chatops"]')).toHaveClass(/hit/);
    await expect(page.locator('[data-workflow="audience-commands"]')).toHaveClass(/hit/);
    await expect(page.locator('[data-workflow="ci"]')).not.toHaveClass(/hit/);
  });

  test('live wall renders simulated audience events', async ({ page }) => {
    await page.goto('./?livewall=demo#/4');
    await expect(page.locator('.slide.active [data-lw="people"]')).not.toHaveText('0', { timeout: 10_000 });
    await expect(page.locator('.slide.active [data-lw="feed"] li').first()).toContainText('@');
  });

  test('konami code triggers the cheat mode even with an extra arrow up', async ({ page }) => {
    await page.goto('./#/3');
    const keys = ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'B', 'a'];
    for (const key of keys) await page.keyboard.press(key);
    await expect(page.locator('.replicante-dock .replicante')).toHaveAttribute('data-state', 'dance');
    await expect(page.locator('.konami-toast')).toBeVisible();
    await expect(page.locator('.slide.active')).toHaveAttribute('data-title', 'Todo es un evento');
  });
});


