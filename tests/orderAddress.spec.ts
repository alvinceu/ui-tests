import { test, expect } from '@playwright/test';
import { CheckoutFixtures, prepareCheckoutWithProduct } from '../helpers/checkoutSetup';
import {
    openCheckout,
    chooseOneDayDelivery,
    chooseSavedCard
} from '../helpers/buttonClickers';

const newAddress = {
    country: 'Russia',
    name: 'Ivan Petrov',
    mobile: '9001234567',
    zip: '123456',
    street: 'Lenina 1, apt 10',
    city: 'Moscow',
    state: 'Moscow',
};

test.describe('Создание и выбор адреса', () => {
    async function openNewAddressForm(page: CheckoutFixtures['page']) {
        await page.getByRole('button', { name: /Add New Address/i }).click();
        await expect(page).toHaveURL(/#\/address\/create/);
    }

    async function fillAddressForm(page: CheckoutFixtures['page'], address: typeof newAddress) {
        await page.getByPlaceholder(/country/i).fill(address.country);
        await page.getByPlaceholder(/name/i).fill(address.name);
        await page.getByPlaceholder(/mobile number/i).fill(address.mobile);
        await page.getByPlaceholder(/ZIP code/i).fill(address.zip);
        await page.getByPlaceholder(/address/i).fill(address.street);
        await page.getByPlaceholder(/city/i).fill(address.city);
        await page.getByPlaceholder(/state/i).fill(address.state);
    }

    function submitAddressButton(page: CheckoutFixtures['page']) {
        return page.getByRole('button', { name: /Submit|send the new address/i });
    }

    test('[ADDR-01] Кнопка сохранения адреса недоступна при незаполненных обязательных полях', async ({ context, page, request, baseURL }) => {
        await test.step('Предусловия: Пользователь авторизован, корзина содержит товар “Apple Juice (1000ml)”, открыта страница выбора адреса.', async () => {
            await prepareCheckoutWithProduct({ context, page, request, baseURL }, 'Apple Juice (1000ml)');
            await openCheckout(page);
        });

        await test.step('1. Пользователь нажимает “Add New Address”', async () => {
            await openNewAddressForm(page);
        });

        await test.step('Ожидаемый результат: Пока форма пустая, кнопка сохранения недоступна', async () => {
            await expect(submitAddressButton(page)).toBeDisabled();
        });

        await test.step('2. Пользователь заполняет все поля, кроме ZIP Code', async () => {
            await fillAddressForm(page, { ...newAddress, zip: '' });
        });

        await test.step('Ожидаемый результат: Кнопка сохранения по-прежнему недоступна', async () => {
            await expect(submitAddressButton(page)).toBeDisabled();
        });

        await test.step('3. Пользователь заполняет ZIP Code', async () => {
            await page.getByPlaceholder(/ZIP code/i).fill(newAddress.zip);
        });

        await test.step('Ожидаемый результат: Кнопка сохранения становится доступной', async () => {
            await expect(submitAddressButton(page)).toBeEnabled();
        });
    });

    test('[ADDR-02] Новый адрес отображается на странице итогов заказа', async ({ context, page, request, baseURL }) => {
        await test.step('Предусловия: Пользователь авторизован, у него есть адрес и карта, корзина содержит “Apple Juice (1000ml)”.', async () => {
            await prepareCheckoutWithProduct({ context, page, request, baseURL }, 'Apple Juice (1000ml)');
            await openCheckout(page);
        });

        await test.step('1. Пользователь добавляет новый адрес доставки', async () => {
            await openNewAddressForm(page);
            await fillAddressForm(page, newAddress);
            await submitAddressButton(page).click();
        });

        await test.step('2. Пользователь выбирает только что созданный адрес и нажимает “Continue”', async () => {
            await expect(page).toHaveURL(/#\/address\/select/);
            await page
                .getByRole('row')
                .filter({ hasText: newAddress.street })
                .getByRole('radio')
                .click();
            await page.getByRole('button', { name: 'Continue', exact: true }).click();
        });

        await test.step('3. Пользователь выбирает доставку и сохраненную карту', async () => {
            await chooseOneDayDelivery(page);
            await chooseSavedCard(page);
        });

        await test.step('Ожидаемый результат: На странице итогов указан новый адрес', async () => {
            await expect(
                page.getByText(new RegExp(`${newAddress.street}.*${newAddress.city}`))
            ).toBeVisible();
        });
    });

});