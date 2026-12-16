import { createPreparedUser } from '../helpers/userSetup';


export type CheckoutFixtures = Pick<
    import('@playwright/test').PlaywrightTestArgs & import('@playwright/test').PlaywrightTestOptions,
    'context' | 'page' | 'request' | 'baseURL'
>;

export async function configureShop({ context, baseURL }: Pick<CheckoutFixtures, "context" | "baseURL">) {
    if (!baseURL) throw new Error("Не задан baseURL");
    await context.addCookies([
        { name: 'welcomebanner_status', value: 'dismiss', url: baseURL },
        { name: 'cookieconsent_status', value: 'dismiss', url: baseURL },
        { name: 'language', value: 'en', url: baseURL },
    ]);
}

export async function prepareShopUser(fixtures: CheckoutFixtures) {
    const { context, request } = fixtures;
    const { token, bid } = await createPreparedUser(request);
    await configureShop(fixtures);
    await context.addInitScript(({ token, bid }) => {
        window.localStorage.setItem('token', token);
        window.sessionStorage.setItem('bid', bid);
    }, { token, bid });
}

export async function prepareCheckoutWithProduct(fixtures: CheckoutFixtures, productName: string) {
    const { page } = fixtures;
    await prepareShopUser(fixtures);
    await page.goto('/');
    const added = page.waitForResponse(
        r => r.url().includes('/api/BasketItems') && r.request().method() === 'POST'
    );
    await page.locator('mat-card')
        .filter({ hasText: productName })
        .getByRole('button', { name: /Add to Basket/i })
        .click();
    await added;
}
