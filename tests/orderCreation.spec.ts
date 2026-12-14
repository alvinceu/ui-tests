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

    test('[AT-01] Создание заказа с сохраненной картой', async ({ context, page, request, baseURL }) => {
        const productName = 'Apple Juice (1000ml)';
        await test.step('Предусловия: Пользователь авторизован, у пользователя есть адрес доставки и способ оплаты, корзина содержит один товар “Apple Juice (1000ml)”.', async () => {
            await prepareCheckoutWithProduct({ context, page, request, baseURL }, productName);
        });

        await test.step('Шаги:', async () => {
            await test.step('1. Пользователь переходит в корзину и нажимает “Checkout”', async () => {
                await openCheckout(page);
            });

            await test.step('2. Пользователь Пользователь выбирает сохранненый адрес доставки и нажимает “Continue”', async () => {
                await chooseSavedAddress(page);
            });

            await test.step('3. Пользователь выбирает “One Day Delivery” и нажимает “Continue”', async () => {
                await chooseOneDayDelivery(page);
            });

            await test.step('4. Пользователь выбирает сохраненный способ оплаты и переходит к итогам заказа.', async () => {
                await chooseSavedCard(page);
            });

            await test.step('5. Пользователь нажимает “Place your order and pay”', async () => {
                await page.getByRole('button', { name: 'Complete your purchase' }).click();
            });
        });

        await test.step('Ожидаемый результат: Откроется страница подтверждения заказа. На ней отобразиться сообщение “Thank you for your purchase!” и товар “Apple Juice (1000ml)”', async () => {
            await expect(page.getByRole('heading', { name: 'Thank you for your purchase!' })).toBeVisible();
            await expect(page.getByRole('cell', { name: productName, exact: true })).toBeVisible();
        });
    });

    test('[AT-02] Оформления без выбора адреса доставки', async ({ context, page, request, baseURL }) => {
        await test.step('Предусловия: Пользователь авторизирован и у пользователя есть адрес, который он сохранил. В корзине есть товар.', async () => {
            await prepareCheckoutWithProduct({ context, page, request, baseURL }, 'Apple Juice (1000ml)');
        });

        await test.step('Шаги:', async () => {
            await test.step('1. Пользователь переходит в корзину и нажимает “Checkout”', async () => {
                await openCheckout(page);
            });

            await test.step('2. Пользователь оставляет все адреса не выбранными.', async () => {
                await getOnlySavedOption(page);
                await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
            });
        });

        await test.step('Ожидаемый результат: Кнопка “Continue” не нажимается. Пользователь остается на странице выбора адреса.', async () => {
            await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeDisabled();
            await expect(page.getByRole('heading', { name: 'Select an address', exact: true })).toBeVisible();
            await expect(page).toHaveURL(/#\/address\/select/);
        });
    });

    test('[AT-03] Стоимость one day delivery учитывается в итоговой стоимости', async ({ context, page, request, baseURL }) => {
        const productName = 'Apple Juice (1000ml)';
        const amountPattern = /^\d+(?:\.\d{1,2})?\s*¤$/;

        function summaryAmount(label: string) {
            const labelCell = page.getByRole('cell', { name: label, exact: true });
            return page.getByRole('row')
                .filter({ has: labelCell })
                .getByRole('cell', { name: amountPattern });
        }

        function toMinorUnits(amount: string) {
            return Math.round(Number.parseFloat(amount) * 100);
        }

        function formatAmount(amountInMinorUnits: number) {
            return `${(amountInMinorUnits / 100).toFixed(2)}¤`;
        }

        await test.step('Предусловия: Пользователь авторизован, у пользователя есть сохраненная адрес доставки и сохраненная карта. В корзине есть один товар “Apple Juice (1000ml)”. Скидки не применены.', async () => {
            await prepareCheckoutWithProduct({ context, page, request, baseURL }, productName);
        });

        const { itemPrice, deliveryPrice } = await test.step('Шаги:', async () => {
            const itemPrice = await test.step('1. Пользователь открывает корзину и нажимает “Checkout”', async () => {
                await page.getByRole('button', { name: /Show the shopping cart/i }).click();
                const productCell = page.getByRole('cell', { name: productName, exact: true });
                const productRow = page.getByRole('row').filter({ has: productCell });
                const priceInBasket = await productRow.getByRole('cell', { name: amountPattern }).innerText();
                await page.getByRole('button', { name: 'Checkout', exact: true }).click();
                return toMinorUnits(priceInBasket);
            });

            await test.step('2. Пользователь выбирает сохраненный адрес доставки и нажимает “Continue”', async () => {
                await chooseSavedAddress(page);
            });

            const deliveryPrice = await test.step('3. Пользователь запоминает указанную стоимость “One Day Delivery”, выбирает этот способ доставки и нажимает “Contitnue”', async () => {
                const price = await oneDayDeliveryRow(page).getByRole('cell', { name: amountPattern }).innerText();
                await chooseOneDayDelivery(page);
                return toMinorUnits(price);
            });

            await test.step('4. Пользователь выбирает сохраненную карту и переходит к итогам заказа', async () => {
                await chooseSavedCard(page);
            });

            return { itemPrice, deliveryPrice };
        });

        await test.step('Ожидаемый результат: В итогах заказа стоимость доставки совпадает с ценой, указанной при выборе “One Day Delivery”. Итоговая стоимость равна стоимости товара, а также его доставки.', async () => {
            await expect(summaryAmount('Delivery')).toHaveText(formatAmount(deliveryPrice));
            await expect(summaryAmount('Items')).toHaveText(formatAmount(itemPrice));
            await expect(summaryAmount('Promotion')).toHaveText('0.00¤');
            await expect(summaryAmount('Total Price')).toHaveText(formatAmount(itemPrice + deliveryPrice));
        });
    });

    test('[AT-04] Продолжение оформления без выбора способа оплаты', async ({ context, page, request, baseURL }) => {
        await test.step('Предусловия: Пользователь авторизован, у пользователя есть сохраненная адрес доставки и сохраненная карта. В корзине есть один товар “Apple Juice (1000ml)”.', async () => {
            await prepareCheckoutWithProduct({ context, page, request, baseURL }, 'Apple Juice (1000ml)');
        });

        await test.step('Шаги:', async () => {
            await test.step('1. Пользователь открывает корзину и нажимает “Checkout”', async () => {
                await openCheckout(page);
            });

            await test.step('2. Пользователь выбирает сохраненный адрес доставки и нажимает “Continue”', async () => {
                await chooseSavedAddress(page);
            });

            await test.step('3. Пользователь выбирает “One Day Delivery” и нажимает “Continue”', async () => {
                await chooseOneDayDelivery(page);
            });

            await test.step('4. На странице оплаты пользователь оставляет все способы оплаты не выбранными', async () => {
                await getOnlySavedOption(page);
                await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
            });
        });

        await test.step('Ожидаемый результат: Кнопка “Continue” не нажимается. Пользователь остается на странице выбора способа оплаты.', async () => {
            await expect(page.getByRole('button', { name: 'Proceed to review' })).toBeDisabled();
            await expect(page.getByRole('heading', { name: 'My Payment Options', exact: true })).toBeVisible();
            await expect(page).toHaveURL(/#\/payment\/shop/);
        });
    });
});
