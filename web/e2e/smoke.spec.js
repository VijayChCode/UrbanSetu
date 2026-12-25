import { test, expect } from '@playwright/test';

const MOCK_LISTING = {
  _id: '676b11111111111111111111',
  name: 'Emerald Crown 3 BHK Penthouse',
  description: 'Luxury skyline penthouse near Collectorate Junction with balcony views.',
  address: 'Subedari Main Road, Warangal, Telangana',
  city: 'Warangal',
  district: 'Warangal',
  state: 'Telangana',
  type: 'rent',
  regularPrice: 27000,
  discountPrice: 25000,
  offer: true,
  bedrooms: 3,
  bathrooms: 3,
  parking: true,
  furnished: true,
  visibility: 'public',
  isVerified: true,
  imageUrls: ['https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800'],
};

const setupApiMocks = async (page) => {
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/verify')) {
      return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Not authenticated' }) });
    }
    if (url.includes('/api/listing/get')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([MOCK_LISTING]) });
    }
    if (url.includes('/api/analytics/property/')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { isLive: true, transitMetrics: { score: 85, grade: "Rider's Paradise" }, walkability: { score: 80, label: 'Very Walkable' }, transportData: { stations: [] }, amenities: {} } }),
      });
    }
    if (url.includes('/api/about')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) });
    }
    if (url.includes('/api/config')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, maintenanceMode: false }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [] }) });
  });
};

test.describe('UrbanSetu Web E2E Smoke Suite', () => {
  test('public home page renders UrbanSetu branding with zero uncaught page errors', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await setupApiMocks(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(page).toHaveTitle(/UrbanSetu/i);
    await expect(page.getByText(/UrbanSetu/i).first()).toBeVisible({ timeout: 15000 });
    expect(pageErrors).toEqual([]);
  });

  test('public search page renders search filters and mocked property results', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await setupApiMocks(page);
    await page.goto('/search', { waitUntil: 'domcontentloaded' });

    await expect(page.getByText('Emerald Crown 3 BHK Penthouse')).toBeVisible({ timeout: 15000 });
    expect(pageErrors).toEqual([]);
  });

  test('sign-in page renders email & password step, OTP toggle, and controls', async ({ page }) => {
    await setupApiMocks(page);
    await page.goto('/sign-in', { waitUntil: 'domcontentloaded' });

    await expect(page.getByRole('heading', { name: /Sign In/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: 'Password', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'OTP', exact: true })).toBeVisible();

    const emailInput = page.locator('#email');
    await expect(emailInput).toBeVisible();
    await emailInput.fill('smoke.tester@urbansetu.test');
    await expect(emailInput).toHaveValue('smoke.tester@urbansetu.test');
  });

  test('policy & guideline pages load headings cleanly and protected /user/compare requires auth', async ({ page }) => {
    await setupApiMocks(page);

    for (const path of ['/terms', '/privacy', '/community-guidelines']) {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 15000 });
    }

    await page.goto('/user/compare', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Property Comparison Hub/i })).toHaveCount(0);
  });
});
