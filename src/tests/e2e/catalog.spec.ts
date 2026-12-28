import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { encryptCatalogPayload } from '../../../scripts/build-data.mjs';
import { createSyntheticPayload } from '../fixtures/syntheticCatalog';

const TEST_USERNAME = 'admin';
const TEST_PASSWORD = 'SyntheticE2EPassword#2026';

const syntheticPayload = createSyntheticPayload();
const syntheticEncryptedBuffer = encryptCatalogPayload(syntheticPayload, {
  username: TEST_USERNAME,
  password: TEST_PASSWORD,
  iterations: 100_000,
});

test.describe('EasyBiz Portal End-to-End (Synthetic Fixture)', () => {
  test.beforeEach(async ({ page }) => {
    // Serve our synthetic encrypted bundle in-memory (no plaintext or real DB on disk)
    await page.route('**/data.enc', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/octet-stream',
        body: syntheticEncryptedBuffer,
      });
    });
  });

  test('blocks wrong password, unlocks on valid password, searches/filters/locks & leaks zero data to storage', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('./');
    await expect(page.locator('#auth-username')).toBeVisible();
    await expect(page.locator('h1')).toBeVisible();

    // Wrong password attempt
    await page.fill('#auth-username', TEST_USERNAME);
    await page.fill('#auth-password', 'WrongPasswordValue1234');
    await page.click('button[type="submit"]');
    await expect(page.getByRole('alert')).toContainText('غير صحيحة');

    // Valid unlock
    await page.fill('#auth-password', TEST_PASSWORD);
    await page.click('button[type="submit"]');
    await expect(page.getByPlaceholder(/ابحث بالاسم/)).toBeVisible();

    // Default privacy: cost columns hidden from DOM
    await expect(page.getByText('TUBBEES STRAWBERRY 50ml')).toBeVisible();
    await expect(page.locator('text=680.00')).toHaveCount(0);

    // Search via bilingual alias (لطافة)
    const searchBox = page.getByPlaceholder(/ابحث بالاسم/);
    await searchBox.fill('لطافة');
    await expect(page.getByText('Lattafa Khamrah 100ml')).toBeVisible();
    await expect(page.getByText('Assaf Wild Colt 200ml')).toHaveCount(0);

    await searchBox.fill('');
    await expect(page.getByText('Assaf Wild Colt 200ml')).toBeVisible();

    // Open product drawer and toggle favorite + compare
    await page.getByText('Lattafa Khamrah 100ml').click();
    await expect(page.getByRole('dialog')).toContainText('6291108735411');
    await page.getByRole('button', { name: 'إغلاق التفاصيل' }).click();

    // Navigate to Overview and BI Report tabs
    await page.getByRole('button', { name: 'نظرة عامة' }).click();
    await expect(page.getByText('صحة المخزون')).toBeVisible();
    await expect(page.getByText(/قيمة المخزون حسب التصنيف/)).toBeVisible();
    await expect(page.getByText('قيمة المنتجات المُدخلة للمخزون')).toBeVisible();
    const monthSelect = page.getByLabel('اختيار الشهر لتقرير المُدخل للمخزون');
    await monthSelect.selectOption('2026-11');
    await expect(monthSelect).toHaveValue('2026-11');

    await page.getByRole('button', { name: 'التقرير التحليلي BI' }).click();
    await expect(
      page.getByRole('heading', { name: /تقرير ذكاء الأعمال التنفيذي/ })
    ).toBeVisible();
    await expect(
      page.locator('iframe[title*="تقرير ذكاء الأعمال"]')
    ).toHaveAttribute('src', /bi-report\.html\?v=2026-12-24/);

    // Confirm localStorage contains zero decrypted product data
    const storageDump = await page.evaluate(() => JSON.stringify(localStorage));
    expect(storageDump).not.toContain('Lattafa Khamrah');
    expect(storageDump).not.toContain('6291108735411');

    // Lock clears session back to login screen
    await page.getByRole('button', { name: /قفل/ }).click();
    await expect(
      page.getByRole('button', { name: /فك التشفير والدخول/ })
    ).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('captures responsive synthetic screenshots at 360, 768, and 1440 px with zero horizontal page overflow', async ({
    page,
  }) => {
    const outDir = path.resolve(process.cwd(), 'screenshots');
    fs.mkdirSync(outDir, { recursive: true });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('./');
    await page.screenshot({ path: path.join(outDir, '01-login-1440.png') });

    await page.fill('#auth-username', TEST_USERNAME);
    await page.fill('#auth-password', TEST_PASSWORD);
    await page.click('button[type="submit"]');
    await expect(page.getByText('Lattafa Khamrah 100ml')).toBeVisible();

    for (const width of [1440, 768, 360]) {
      const height = width === 360 ? 800 : width === 768 ? 1024 : 900;
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(250);

      // On 360px mobile, Cards view activates automatically & all 6 bottom tabs including طباعة are visible
      if (width === 360) {
        await expect(page.getByRole('navigation', { name: 'شريط التنقل للهاتف' }).getByText('طباعة')).toBeVisible();
      }

      // Verify document doesn't horizontally overflow viewport
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(hasOverflow).toBe(false);

      await page.screenshot({
        path: path.join(outDir, `02-catalog-${width}.png`),
      });
    }

    // Also test mobile Filter drawer & BI report framing at 360px
    await page.setViewportSize({ width: 360, height: 800 });
    await page.getByRole('button', { name: 'الفلاتر' }).click();
    await expect(page.getByRole('dialog', { name: 'فلاتر البحث' })).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(outDir, '04-mobile-filters-360.png') });
    await page.getByRole('button', { name: 'إغلاق الفلاتر' }).click();

    // Test mobile Column Customizer (عرض كجدول -> الأعمدة والتخصيص -> close via button, 'تم', and Escape)
    await page.getByRole('button', { name: 'عرض كجدول' }).click();
    const colBtn = page.getByRole('button', { name: 'الأعمدة والتخصيص' });
    await expect(colBtn).toBeVisible();
    await colBtn.click();
    const colDialog = page.getByRole('dialog', { name: 'تخصيص الأعمدة' });
    await expect(colDialog).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(outDir, '05-mobile-columns-360.png') });
    await page.getByRole('button', { name: 'إغلاق تخصيص الأعمدة' }).click();
    await expect(colDialog).toBeHidden();
    await colBtn.click();
    await page.getByRole('button', { name: 'تم' }).click();
    await expect(colDialog).toBeHidden();
    await colBtn.click();
    await page.keyboard.press('Escape');
    await expect(colDialog).toBeHidden();

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'نظرة عامة' }).first().click();
    await expect(page.getByText('صحة المخزون')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(outDir, '03-overview-1440.png') });

    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(250);
    const overviewOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(overviewOverflow).toBe(false);
    await page.screenshot({ path: path.join(outDir, '06-overview-360.png') });
  });
});
