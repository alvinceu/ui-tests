import { test, expect } from '@playwright/test';
import { createPreparedUser, TestUser } from '../helpers/userSetup';

test.describe('Оформление заказа', () => {
    let user: TestUser;

    test.beforeEach(async ({ context, request, baseURL }) => {
        // Создаем и настраиваем нового пользователя через API
        user = await createPreparedUser(request);

        await context.addCookies([
            { name: 'welcomebanner_status', value: 'dismiss', url: baseURL },
            { name: 'cookieconsent_status', value: 'dismiss', url: baseURL },
            { name: 'language', value: 'en', url: baseURL },
        ]);

        // Устанавливаем ОБА значения: token в localStorage и bid в sessionStorage
        await context.addInitScript(({ token, bid }) => {
            window.localStorage.setItem('token', token);
            window.sessionStorage.setItem('bid', bid);
        }, { token: user.token, bid: user.bid });
    });

    test('Переход к созданию заказа', async ({ page }) => {
        await page.goto('/');

        // 1. Добавляем товар в корзину
        const appleJuiceCard = page
            .locator('mat-card')
            .filter({ hasText: 'Apple Juice (1000ml)' });

        await appleJuiceCard.getByRole('button', { name: /Add to Basket/i }).click();

        // 2. Открываем корзину
        await page.getByRole('button', { name: /Show the shopping cart/i }).click();
        await expect(page.getByRole('heading', { name: /Your Basket/i })).toBeVisible();

        // 3. Переходим к оформлению
        const checkoutBtn = page.getByRole('button', { name: /^Checkout$/i });
        await expect(checkoutBtn).toBeEnabled();
        await checkoutBtn.click();

        // 4. Проверяем страницу выбора адреса
        await expect(page).toHaveURL(/#\/address\/select/);
        await expect(page.getByRole('heading', { name: /Select an address/i })).toBeVisible();
        await expect(page.getByRole('button', { name: /^Continue$/i })).toBeVisible();
    });
});

// NOTE:
// О-нет, время текстов на русском в коде.
// Саша, твой труд я трогать не стал. А также использовал твой хелпер, если ты его уберешь или будешь обновлять.
// Тогда мы столкнемся с тем, что упадут мои тесты, надо держать это в уме.
// REVIEW:
// Миша и Саша, писал в формате того, как в документе описаны через step step. Думаю круто будет иметь единый стиль.
// Хеллперы для своих тестов оставил тут, можно перенести, если будет настроение и т.д. + учитывайте коммент выше.
// Я не против, если в конечном итоге будет один describe после того, как будут какие-то изменения по коду и т.д.
test.describe('Выбор данных и подтверждение заказа', () => {
    type CheckoutFixtures = Pick<
        import('@playwright/test').PlaywrightTestArgs & import('@playwright/test').PlaywrightTestOptions,
        'context' | 'page' | 'request' | 'baseURL'
    >;

    async function prepareCheckoutWithProduct({ context, page, request, baseURL }: CheckoutFixtures, productName: string) {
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
        await page.locator('mat-card')
            .filter({ hasText: productName })
            .getByRole('button', { name: /Add to Basket/i })
            .click();
    }

    async function openCheckout(page: CheckoutFixtures['page']) {
        await page.getByRole('button', { name: /Show the shopping cart/i }).click();
        await page.getByRole('button', { name: 'Checkout', exact: true }).click();
    }

    async function getOnlySavedOption(page: CheckoutFixtures['page']) {
        const option = page.getByRole('table').getByRole('radio');
        // NOTE:
        // первопричина падения при изменениях скорее всего будет тут
        // если вдруг подготовка пользователя будет допускать больше определенных параметров
        await expect(option).toHaveCount(1);
        await expect(option).toBeVisible();
        return option;
    }

    async function chooseSavedAddress(page: CheckoutFixtures['page']) {
        const address = await getOnlySavedOption(page);
        await address.click();
        await page.getByRole('button', { name: 'Continue', exact: true }).click();
    }

    function oneDayDeliveryRow(page: CheckoutFixtures['page']) {
        return page.getByRole('row').filter({ hasText: 'One Day Delivery' });
    }

    async function chooseOneDayDelivery(page: CheckoutFixtures['page']) {
        await oneDayDeliveryRow(page).getByRole('radio').click();
        await page.getByRole('button', { name: 'Proceed to delivery method selection' }).click();
    }

    async function chooseSavedCard(page: CheckoutFixtures['page']) {
        const card = await getOnlySavedOption(page);
        await card.click();
        await page.getByRole('button', { name: 'Proceed to review' }).click();
    }
});
