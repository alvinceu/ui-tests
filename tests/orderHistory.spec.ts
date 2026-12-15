import { test, expect } from '@playwright/test';
import { prepareCheckoutWithProduct } from '../helpers/checkoutSetup';
import {
    openCheckout,
    chooseOneDayDelivery,
    chooseSavedCard,
    chooseSavedAddress,
} from '../helpers/buttonClickers';

test.describe('История заказов', () => {
    test('[HIST-01] Оформленный заказ появляется в истории заказов', async ({ context, page, request, baseURL }) => {
        const productName = 'Apple Juice (1000ml)';

        await test.step('Предусловия: Пользователь авторизован, у него есть адрес и карта, корзина содержит “Apple Juice (1000ml)”.', async () => {
            await prepareCheckoutWithProduct({ context, page, request, baseURL }, productName);
        });

        await test.step('1. Пользователь оформляет заказ с сохраненными адресом и картой', async () => {
            await openCheckout(page);
            await chooseSavedAddress(page);
            await chooseOneDayDelivery(page);
            await chooseSavedCard(page);
            await page.getByRole('button', { name: 'Complete your purchase' }).click();
            await expect(page.getByRole('heading', { name: 'Thank you for your purchase!' })).toBeVisible();
        });

        await test.step('2. Пользователь открывает историю заказов', async () => {
            await page.goto('/#/order-history');
        });

        await test.step('Ожидаемый результат: В истории есть заказ с товаром “Apple Juice (1000ml)”', async () => {
            await expect(page.getByText(productName).first()).toBeVisible();
        });
    });
});
