const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function main() {
    const origin = process.env.SMOKE_URL || 'http://127.0.0.1:8000';
    const browser = await chromium.launch();

    try {
        const page = await browser.newPage({ locale: 'en-US' });
        const errors = [];
        const assets = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('response', (response) => {
            if (response.url().startsWith(origin + '/build/assets/')) {
                assets.push([response.request().resourceType(), response.status()]);
            }
        });
        await page.route('**/*', (route) => {
            return new URL(route.request().url()).origin === origin ? route.continue() : route.abort();
        });

        assert.equal((await page.goto(origin)).status(), 200);
        for (const type of ['script', 'stylesheet']) {
            assert.ok(assets.some(([kind, status]) => kind === type && status === 200), `Missing built ${type}`);
        }

        const accordion = page.locator('#features button[aria-controls]').first();
        const panelId = await accordion.getAttribute('aria-controls');
        assert.equal(await page.locator('#' + panelId).count(), 1);
        assert.equal(await accordion.getAttribute('aria-expanded'), 'false');
        await accordion.press('Enter');
        assert.equal(await accordion.getAttribute('aria-expanded'), 'true');
        await accordion.press('Space');
        assert.equal(await accordion.getAttribute('aria-expanded'), 'false');

        const registration = page.locator('main a[href$="/register"]').first();
        await Promise.all([page.waitForURL('**/register'), registration.press('Enter')]);
        await page.locator('form input[type="email"]').waitFor();
        assert.deepEqual(errors, []);
        console.log('Browser smoke check passed');
    } finally {
        await browser.close();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
