import { test, expect } from "@playwright/test";
for (const width of [390, 1440])
  test(`阅读流程与布局 ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const external: string[] = [];
    page.on("request", (r) => {
      if (
        !r.url().startsWith("http://127.0.0.1:4173") &&
        !r.url().startsWith("data:")
      )
        external.push(r.url());
    });
    await page.goto("/");
    await page.screenshot({
      path: `.cache/screenshots/production-home-${width}.png`,
      fullPage: true,
    });
    await expect(page.getByRole("heading", { name: /学习方法/ })).toBeVisible();
    await expect(
      page
        .locator(".subject-section")
        .filter({ has: page.getByRole("heading", { name: /学习方法/ }) })
        .locator(".progress"),
    ).toContainText("0 / 2");
    await page
      .locator(".subject-section")
      .filter({ has: page.getByRole("heading", { name: /学习方法/ }) })
      .getByRole("link", { name: "继续学习 →" })
      .click();
    await expect(
      page.getByRole("heading", { name: "如何判断自己学会了", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".figure svg").first()).toBeVisible({
      timeout: 30000,
    });
    await expect(page.locator(".figure")).toHaveCount(2);
    await page.screenshot({
      path: `.cache/screenshots/production-note-${width}.png`,
      fullPage: true,
    });
    await page
      .locator(".figure")
      .first()
      .getByRole("button", { name: /放大/ })
      .click();
    await expect(page.locator(".figure output").first()).toHaveText("120%");
    await expect(page.locator(".figure output").nth(1)).toHaveText("100%");
    await page
      .locator(".figure")
      .first()
      .getByRole("button", { name: /展开阅读/ })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page
        .locator(".figure")
        .first()
        .getByRole("button", { name: /展开阅读/ }),
    ).toBeFocused();
    await page.getByRole("link", { name: "查看反馈回路", exact: true }).click();
    await expect(page).toHaveURL(/figure=loop/);
    await expect(page.locator("#figure-loop svg")).toBeVisible();
    await expect(
      page.locator("#figure-loop svg .node text").first(),
    ).toBeVisible();
    expect(
      await page
        .locator("#figure-loop svg .node rect")
        .first()
        .evaluate((el) => getComputedStyle(el).fill),
    ).not.toBe("rgb(0, 0, 0)");
    await page
      .locator("#figure-loop svg .node")
      .filter({ hasText: "观察结果" })
      .click();
    await expect(page.locator(".explanations [role=status]")).toContainText(
      "先观察行动的实际结果",
    );

    await page.getByRole("button", { name: "B", exact: true }).click();
    await expect(page.locator(".explanations [role=status]")).toContainText(
      "先观察行动的实际结果",
    );
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "反馈机制", exact: true }),
    ).toBeVisible();
    if (width === 390) {
      await page.getByRole("button", { name: "☰ 学习目录" }).click();
      await expect(page.locator(".sidebar")).toBeVisible();
      await page.getByRole("button", { name: "关闭目录" }).click();
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.goto("/#/note/feedback?path=engineering-control");
    await expect(
      page.getByRole("navigation", { name: "路线前后篇" }),
    ).toContainText("恒温器怎样调节室温");
    await page.goto("/#/");
    await page.getByRole("textbox", { name: "搜索笔记" }).fill("反馈回路");
    await page.locator(".result").first().click();
    await expect(page).not.toHaveURL(/path=/);
    expect(external).toEqual([]);
  });
test("图解目录、筛选与安全回退", async ({ page }) => {
  await page.goto("/#/diagrams");
  await expect(page.locator(".diagram-grid section")).toHaveCount(4);
  await page
    .getByRole("combobox", { name: "学科筛选" })
    .selectOption("engineering");
  await expect(page.locator(".diagram-grid section")).toHaveCount(2);
  await page.goto("/#/note/feedback?path=missing&figure=nope");
  await expect(page.getByRole("status").first()).toContainText("路线无效");
  await page.goto("/#/missing");
  await expect(
    page.getByRole("heading", { name: "这一页还没有记录" }),
  ).toBeVisible();
});
