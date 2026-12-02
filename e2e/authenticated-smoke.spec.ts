import { expect, test } from "@playwright/test";

/**
 * Optional authenticated smoke. Skips unless E2E_EMAIL + E2E_PASSWORD are set
 * for an existing onboarded workspace user.
 */
const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
const hasCreds = Boolean(email && password);

test.describe("authenticated smoke", () => {
  test.skip(!hasCreds, "Set E2E_EMAIL and E2E_PASSWORD to run");

  test("signed-in user reaches dashboard shell", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(email!);
    await page.getByLabel(/password/i).fill(password!);
    await page.getByRole("button", { name: /sign in|log in/i }).click();

    await expect(page).toHaveURL(/\/(dashboard|onboarding)/, { timeout: 30_000 });

    if (page.url().includes("/onboarding")) {
      test.info().annotations.push({
        type: "note",
        description: "User still needs onboarding; complete manually before re-run",
      });
      return;
    }

    await expect(
      page.getByRole("navigation", { name: /primary navigation/i }),
    ).toBeVisible();
    await page.goto("/suppliers");
    await expect(page.getByRole("heading", { name: /suppliers/i })).toBeVisible();
    await page.goto("/purchase-orders");
    await expect(
      page.getByRole("heading", { name: /purchase orders/i }),
    ).toBeVisible();
    await page.goto("/follow-ups");
    await expect(page.getByRole("heading", { name: /follow-ups/i })).toBeVisible();
  });
});
