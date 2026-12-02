import { expect, test } from "@playwright/test";

test.describe("public smoke", () => {
  test("login page renders", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
  });

  test("register page renders", async ({ page }) => {
    await page.goto("/register");
    await expect(
      page.getByRole("heading", { name: /create|register|sign up/i }),
    ).toBeVisible();
  });

  test("unauthenticated app routes redirect to login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("cron reminders reject missing secret", async ({ request }) => {
    const response = await request.get("/api/cron/reminders");
    expect(response.status()).toBe(401);
    const body = await response.json();
    expect(body.error).toMatch(/unauthorized/i);
  });
});
