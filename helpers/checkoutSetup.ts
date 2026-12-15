import { createPreparedUser } from '../helpers/userSetup';


export type CheckoutFixtures = Pick<
    import('@playwright/test').PlaywrightTestArgs & import('@playwright/test').PlaywrightTestOptions,
    'context' | 'page' | 'request' | 'baseURL'
>;

export async function prepareCheckoutWithProduct({ context, page, request, baseURL }: CheckoutFixtures, productName: string) {
    const { token, bid } = await createPreparedUser(request);

    await context.addCookies([
        { name: 'welcomebanner_status', value: 'dismiss', url: baseURL },
        { name: 'cookieconsent_status', value: 'dismiss', url: baseURL },
        { name: 'language', value: 'en', url: baseURL },
    ]);
    await context.addInitScript(({ token, bid }) => {
        window.localStorage.setItem('token', token);
        window.sessionStorage.setItem('bid', bid);
    }, { token, bid });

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
