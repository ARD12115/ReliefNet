import { test, expect } from '@playwright/test';

test.describe('ReliefNet Frontend Visual Tests', () => {
  test('homepage loads without blank page', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/ReliefNet/);

    // Check that the app mounted (root has children)
    const rootInnerHTML = await page.locator('#root').innerHTML();
    expect(rootInnerHTML.length).toBeGreaterThan(100);

    // Check for visible content
    await expect(page.locator('body')).not.toBeEmpty();
  });

  test('no console errors on homepage', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Filter out known benign errors (e.g., favicon)
    const realErrors = errors.filter(
      (e) => !e.includes('favicon') && !e.includes('404')
    );
    expect(realErrors).toHaveLength(0);
  });

  test('all main routes load without blank page', async ({ page }) => {
    const routes = ['/login', '/camps', '/requests', '/transfers', '/admin', '/coordinator', '/dispatcher'];

    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');

      const title = await page.title();
      expect(title).not.toBe('');

      const rootInnerHTML = await page.locator('#root').innerHTML();
      expect(rootInnerHTML.length).toBeGreaterThan(100, `Route ${route} has empty root`);

      // Take screenshot for visual record
      await page.screenshot({ fullPage: true });
    }
  });

  test('login page has form elements', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test('assets load without 404', async ({ page }) => {
    const failedRequests: string[] = [];
    page.on('requestfailed', (request) => {
      failedRequests.push(`${request.method()} ${request.url()}`);
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const assetFailures = failedRequests.filter(
      (r) => r.includes('.js') || r.includes('.css')
    );
    expect(assetFailures).toHaveLength(0);
  });
});
