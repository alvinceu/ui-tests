import { expect, test, type Locator, type Page } from '@playwright/test';
import { configureShop, prepareCheckoutWithProduct, prepareShopUser } from '../helpers/checkoutSetup';
import { chooseOneDayDelivery, chooseSavedAddress, chooseSavedCard, oneDayDeliveryRow } from '../helpers/buttonClickers';

const product = 'Apple Juice (1000ml)';
const price = /^\s*\d+(?:\.\d{1,2})?\s*¤\s*$/;

async function cents(cell: Locator) {
    await expect(cell).toHaveText(price);
    return Math.round(parseFloat(await cell.innerText()) * 100);
}

function summary(page: Page, label: string) {
    return page.getByRole('row')
        .filter({ has: page.getByRole('cell', { name: label, exact: true }) })
        .getByRole('cell', { name: price });
}

async function proceedToPayment(page: Page) {
    await page.getByRole('button', { name: /Show the shopping cart/i }).click();
    const row = page.getByRole('row').filter({ hasText: product });
    const items = await cents(row.getByRole('cell', { name: price }));
    await page.getByRole('button', { name: 'Checkout', exact: true }).click();
    await chooseSavedAddress(page);
    const delivery = await cents(oneDayDeliveryRow(page).getByRole('cell', { name: price }));
    await chooseOneDayDelivery(page);
    return { items, delivery };
}

async function deposit(page: Page) {
    await page.goto('/#/wallet');
    const balance = page.locator('app-wallet .confirmation');
    await expect(balance).toHaveText('0.00');
    await page.getByRole('spinbutton', { name: 'Enter an amount' }).fill('10');
    await page.getByRole('button', { name: 'Button to continue to payment' }).click();
    await expect(page).toHaveURL(/#\/payment\/wallet/);
    await chooseSavedCard(page);
    await expect(page).toHaveURL(/#\/wallet$/);
    await expect(balance).toHaveText('10.00');
}

test('[AT-05] Неавторизованный пользователь не может создать заказ', async ({ context, page, baseURL }) => {
    await configureShop({ context, baseURL });
    await test.step('Гость добавляет товар и открывает корзину', async () => {
        await page.goto('/');
        await page.locator('mat-card').filter({ hasText: product })
            .getByRole('button', { name: /Add to Basket/i }).click();
        await page.getByRole('button', { name: /Show the shopping cart/i }).click();
        await expect(page.getByText(product, { exact: true })).toBeVisible();
    });
    await test.step('При попытке оформления открывается форма входа', async () => {
        await page.getByRole('button', { name: 'Checkout', exact: true }).click();
        await expect(page).toHaveURL(/#\/login(?:\?|$)/);
        await expect(page.locator('#email')).toBeVisible();
        await expect(page.locator('#password')).toBeVisible();
    });
});

test('[WLLT-01] Пополнение кошелька с сохранённой карты', async ({ context, page, request, baseURL }) => {
    await prepareShopUser({ context, page, request, baseURL });
    await test.step('Пополнить пустой кошелёк на 10 ¤ с сохранённой карты', () => deposit(page));
    await test.step('Баланс сохраняется после обновления страницы', async () => {
        await page.reload();
        await expect(page.locator('app-wallet .confirmation')).toHaveText('10.00');
    });
});

test('[WLLT-02] Оплата заказа кошельком', async ({ context, page, request, baseURL }) => {
    await test.step('Подготовить корзину и кошелёк с балансом 10 ¤', async () => {
        await prepareCheckoutWithProduct({ context, page, request, baseURL }, product);
        await deposit(page);
    });
    const amount = await test.step('Выбрать доставку и оплату кошельком', async () => {
        const { items, delivery } = await proceedToPayment(page);
        const total = items + delivery;
        expect(total).toBeGreaterThan(0);
        const expectedPrice = (total / 100).toFixed(2) + '¤';
        // До загрузки стоимости доставки кнопка уже доступна с суммой 0.00¤.
        await page.getByRole('button', { name: `Pay ${expectedPrice}`, exact: true }).click();
        await expect(page).toHaveURL(/#\/order-summary/);
        await expect(summary(page, 'Total Price')).toHaveText(expectedPrice);
        return total;
    });
    await test.step('Подтвердить заказ и проверить списание', async () => {
        await page.getByRole('button', { name: 'Complete your purchase' }).click();
        await expect(page.getByRole('heading', { name: 'Thank you for your purchase!' })).toBeVisible();
        await expect(page.getByRole('cell', { name: product, exact: true })).toBeVisible();
        await page.goto('/#/wallet');
        await expect(page.locator('app-wallet .confirmation')).toHaveText(((1000 - amount) / 100).toFixed(2));
    });
});

test('[COUP-01] Применение действительного купона', async ({ context, page, request, baseURL }) => {
    const code = process.env.JUICE_SHOP_COUPON?.trim() ?? '';
    const percent = Number(process.env.JUICE_SHOP_DISCOUNT_PERCENT);
    test.skip(!code, 'Задайте JUICE_SHOP_COUPON и JUICE_SHOP_DISCOUNT_PERCENT для действующей акции');
    expect(percent).toBeGreaterThan(0);
    expect(percent).toBeLessThanOrEqual(100);

    await prepareCheckoutWithProduct({ context, page, request, baseURL }, product);
    const { items, delivery } = await test.step('Запомнить цену товара и доставки до применения купона',
        () => proceedToPayment(page));
    await test.step('Применить купон и выбрать карту', async () => {
        await page.getByRole('button', { name: /Add a coupon/i }).click();
        await page.locator('#coupon').fill(code);
        await page.locator('#applyCouponButton').click();
        await expect(page.locator('#collapseCouponElement .confirmation')).toBeVisible();
        await chooseSavedCard(page);
    });
    await test.step('Скидка применяется только к товару, доставка оплачивается полностью', async () => {
        const discount = (percent / 100) * (items / 100);
        const total = items / 100 + delivery / 100 - discount;
        await expect(summary(page, 'Promotion')).toHaveText(discount.toFixed(2) + '¤');
        await expect(summary(page, 'Total Price')).toHaveText(total.toFixed(2) + '¤');
    });
});
