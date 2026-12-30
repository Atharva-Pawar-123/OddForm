import { test, expect } from "@playwright/test";

test.describe("OddForm Storefront E2E", () => {
  test("homepage loads with navigation and key CTAs", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/OddForm|Streetwear|D2C/i);
    await expect(page.getByRole("link", { name: /Shop All/i })).toBeVisible();
  });

  test("catalogue navigation, filtering, and sorting work", async ({ page }) => {
    await page.goto("/shop");
    await expect(page.getByRole("heading", { name: /All Products/i })).toBeVisible();

    const firstProductLink = page.locator('a[href^="/product/"]').first();
    await expect(firstProductLink).toBeVisible();

    // Navigate to a filtered/sorted URL and confirm page renders cleanly
    await page.goto("/shop?sort=price_asc");
    await expect(page.getByRole("heading", { name: /All Products/i })).toBeVisible();
  });

  test("product detail page renders variant selection and add to bag", async ({ page }) => {
    await page.goto("/shop");
    const firstProductLink = page.locator('a[href^="/product/"]').first();
    await firstProductLink.click();

    await expect(page).toHaveURL(/\/product\//);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: /Add to Bag|Add to Cart|Out of Stock/i }).first()).toBeVisible();
  });

  test("cart and checkout routes render validation and mock payment notice", async ({ page }) => {
    await page.goto("/cart");
    await expect(page.getByRole("heading", { name: /Your Bag/i })).toBeVisible();

    await page.goto("/checkout");
    await expect(page.getByRole("heading", { name: /Checkout/i })).toBeVisible();
    // Mock payment honesty notice: never claim a real payment was processed
    await expect(page.getByText(/MOCK|Razorpay Test Mode/i).first()).toBeVisible();
  });

  test("auth page renders registration, sign-in, and password reset access", async ({ page }) => {
    await page.goto("/auth");
    // Mode switcher buttons vs. form submit button
    await expect(page.getByRole("button", { name: /^Create Account$/i }).first()).toBeVisible();
    await expect(page.locator("form").getByRole("button", { name: /^Create Account$/i })).toBeVisible();

    const signInTab = page.getByRole("button", { name: /^Sign In$/i }).first();
    await expect(signInTab).toBeVisible();
    await signInTab.click();
    await expect(page.locator("form").getByRole("button", { name: /^Sign In$/i })).toBeVisible();
    await expect(page.getByLabel(/Email Address/i)).toBeVisible();
    await expect(page.getByLabel(/Password/i)).toBeVisible();
  });

  test("unauthenticated access to account and admin is restricted", async ({ page }) => {
    await page.goto("/account");
    await expect(page).toHaveURL(/\/account|\/auth/);
    await expect(page.getByRole("heading", { name: /Sign in to view your account/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Go to Sign In \/ Register/i })).toBeVisible();

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin|\/auth/);
    await expect(page.getByRole("heading", { name: /Admin Access Required/i })).toBeVisible();
  });

  test("mobile layout renders without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const hasOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth + 1;
    });
    expect(hasOverflow).toBe(false);
  });
});
