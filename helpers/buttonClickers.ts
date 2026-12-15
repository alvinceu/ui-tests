import { expect } from '@playwright/test';
import { CheckoutFixtures } from "./checkoutSetup";

export async function openCheckout(page: CheckoutFixtures['page']) {
    await page.getByRole('button', { name: /Show the shopping cart/i }).click();
    await page.getByRole('button', { name: 'Checkout', exact: true }).click();
}

export async function getOnlySavedOption(page: CheckoutFixtures['page']) {
    const option = page.getByRole('table').getByRole('radio');
    // NOTE:
    // первопричина падения при изменениях скорее всего будет тут
    // если вдруг подготовка пользователя будет допускать больше определенных параметров
    await expect(option).toHaveCount(1);
    await expect(option).toBeVisible();
    return option;
}

export async function chooseSavedAddress(page: CheckoutFixtures['page']) {
    const address = await getOnlySavedOption(page);
    await address.click();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
}

export function oneDayDeliveryRow(page: CheckoutFixtures['page']) {
    return page.getByRole('row').filter({ hasText: 'One Day Delivery' });
}

export async function chooseOneDayDelivery(page: CheckoutFixtures['page']) {
    await oneDayDeliveryRow(page).getByRole('radio').click();
    await page.getByRole('button', { name: 'Proceed to delivery method selection' }).click();
}

export async function chooseSavedCard(page: CheckoutFixtures['page']) {
    const card = await getOnlySavedOption(page);
    await card.click();
    await page.getByRole('button', { name: 'Proceed to review' }).click();
}
