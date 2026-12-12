import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zhiye-stress-"));
fs.cpSync("content", tmp, { recursive: true });
let browser, server;
try {
  let body =
    "---\nid: stress\ntitle: 图解压力测试\nsubjects: [learning]\n---\n";
  for (let i = 0; i < 50; i++)
    body += `\n### 图 · 压力图 ${i} {#fig-${i}}\n\n\`\`\`mermaid\nflowchart LR\n A[开始 ${i}] --> B[结束 ${i}]\n\`\`\`\n\n图注 ${i}。\n`;
  body +=
    "\n### 图 · 错误图解 {#broken}\n\n```mermaid\nnot valid diagram\n```\n\n单图错误不影响阅读。\n";
  fs.writeFileSync(path.join(tmp, "notes/learning/stress.md"), body);
  server = spawn(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "--port", "4174", "--strictPort"],
    { env: { ...process.env, ZHIYE_CONTENT_ROOT: tmp }, stdio: "ignore" },
  );
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch("http://127.0.0.1:4174")).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  await page.goto("http://127.0.0.1:4174/#/note/stress");
  await page.locator(".figure svg").first().waitFor({ timeout: 30000 });
  const initial = await page.locator(".figure svg").count();
  assert.ok(initial < 10, `首屏渲染过多 ${initial}`);
  await page.locator("#figure-fig-49").scrollIntoViewIfNeeded();
  await page.locator("#figure-fig-49 svg").waitFor({ timeout: 30000 });
  for (let i = 0; i < 3; i++) {
    await page
      .locator("#figure-fig-49")
      .getByRole("button", { name: /展开阅读/ })
      .click();
    await page.getByRole("dialog").waitFor();
    assert.ok(
      (await page.getByRole("dialog").textContent()).includes("压力图 49"),
    );
    await page.keyboard.press("Escape");
  }
  await page.locator("#figure-broken").scrollIntoViewIfNeeded();
  await page.locator("#figure-broken [role=alert]").waitFor({ timeout: 30000 });
  await page.goto("http://127.0.0.1:4174/#/note/feedback");
  await page.getByRole("heading", { name: "反馈机制", exact: true }).waitFor();
  const f = path.join(tmp, "notes/shared/feedback.md");
  fs.writeFileSync(
    f,
    fs
      .readFileSync(f, "utf8")
      .replace("title: 反馈机制", "title: 已自动更新的反馈机制"),
  );
  await page
    .getByRole("heading", { name: "已自动更新的反馈机制", exact: true })
    .waitFor({ timeout: 15000 });
  fs.mkdirSync(".cache/screenshots", { recursive: true });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("http://127.0.0.1:4174/#/");
    await page.getByRole("heading", { name: /学习方法/ }).waitFor();
    await page.screenshot({
      path: `.cache/screenshots/home-${width}.png`,
      fullPage: true,
    });
  }
  console.log(
    `压力与开发验证通过：51 张图首屏仅渲染 ${initial} 张；末尾图、重复弹窗、局部语法错误降级、内容热更新均通过。`,
  );
} finally {
  await browser?.close();
  server?.kill("SIGTERM");
  fs.rmSync(tmp, { recursive: true, force: true });
}
