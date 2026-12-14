import { expect, type Page } from '@playwright/test';

// The authenticated shell exists on every viewport. On mobile its navigation
// is deliberately hidden until the user opens the menu.
export async function waitForAuthenticatedShell(page: Page) {
  const navigation = page.locator('#primary-navigation');
  await expect(navigation).toHaveCount(1);
  if ((page.viewportSize()?.width ?? 1440) <= 900) {
    const menu = page.getByRole('main').getByRole('button', { name: /^(Abrir|Fechar) navegação$/ });
    await expect(menu).toBeVisible();
    await expect(menu).toHaveAttribute('aria-controls', 'primary-navigation');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(navigation).toBeHidden();
  } else {
    await expect(navigation).toBeVisible();
  }
}
