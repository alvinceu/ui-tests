const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { parseEnv } = require('node:util');
const { defineConfig } = require('@playwright/test');

const settings = parseEnv(readFileSync(join(__dirname, 'compose', 'juice-shop.env'), 'utf8'));
const host = process.env.JUICE_SHOP_HOST ?? settings.JUICE_SHOP_HOST;
const port = process.env.JUICE_SHOP_PORT ?? settings.JUICE_SHOP_PORT;

module.exports = defineConfig({
    testDir: './tests',
    reporter: [
        ['list'],
        ['html', { open: 'never' }]
    ],
    use: {
        actionTimeout: 10_000,
        baseURL: `http://${host}:${port}`,
        browserName: 'chromium',
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure',
    },
});
