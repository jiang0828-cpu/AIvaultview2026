import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config();
const { chromium } = createRequire(process.env.PLAYWRIGHT_PACKAGE_JSON || import.meta.url)("playwright");
const base = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
const output = resolve("output/playwright/romantic-studio");
const db = new PrismaClient();
const browser = await chromium.launch({ channel: "chrome", headless: true });
let userId;
const works = [
  ["散文｜山移走以后", "底下是平的。", "mountain.md"],
  ["诗词｜给候鸟留一面暗窗（附《江城夜泊》）", "一扇留暗待秋鸿。", "dark-window.md"],
  ["短篇小说｜给风一张票", "在商量先送谁回家。", "wind-ticket.md"],
  ["中篇小说｜逆光的河图", "我还没走到河。", "river-atlas.md"],
  ["闻潮首辑｜编审与修订记录", "四行各七字", "collection-review.md"],
];
try {
  await mkdir(output, { recursive: true });
  const project = await db.content.findFirstOrThrow({ where: { isProject: true, scene: "hobbies", title: "闻潮｜浪漫主义写作室" } });
  const password = randomBytes(24).toString("base64url");
  const user = await db.user.create({ data: { username: `qa-romantic-${randomBytes(5).toString("hex")}`, passwordHash: await bcrypt.hash(password, 4), role: "visitor", mustChangePassword: false, grants: { create: { projectId: project.id } } } });
  userId = user.id;
  const context = await browser.newContext();
  const login = await context.request.post(`${base}/api/auth/login`, { headers: { Origin: base }, data: { username: user.username, password } });
  if (login.status() !== 200) throw new Error("Romantic browser verification login failed");
  const page = await context.newPage();
  const ids = {};
  page.on("pageerror", error => { throw error; });
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/home?project=${project.id}`);
    const studio = page.getByRole("region", { name: project.title, exact: true });
    await studio.getByRole("heading", { name: /闻潮.*浪漫主义写作室/ }).waitFor();
    await studio.getByText("兴趣爱好 · 公版经典研习", { exact: true }).waitFor();
    const library = studio.getByRole("complementary", { name: "写作档案" });
    if (await library.locator("details").count() !== 7) throw new Error("Romantic section count mismatch");
    for (const [title, marker, filename] of [["雨果经典研习｜方法而非复刻", "不整段搬运译文"], ["钟楼下的雨｜模仿练习定稿", "不复制原文"], ...works]) {
      await library.getByRole("button", { name: title, exact: true }).click();
      await studio.getByRole("region", { name: "文稿阅读与编辑" }).getByRole("heading", { name: title, exact: true, level: 2 }).waitFor();
      const reading = studio.locator(".writing-reading");
      await reading.getByText(marker, { exact: false }).first().waitFor();
      if (filename === "river-atlas.md" && await reading.locator("h2").count() !== 10) throw new Error("Novella chapter count mismatch");
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error(`Romantic overflow at ${width}: ${title}`);
      if (filename && width === 390) {
        const exported = page.waitForEvent("download");
        await studio.getByRole("button", { name: "导出 Markdown", exact: true }).click();
        const actual = await readFile(await (await exported).path(), "utf8");
        const expected = (await readFile(resolve("docs/romantic-writing", filename), "utf8")).replaceAll("\r\n", "\n");
        if (actual !== expected) throw new Error(`Markdown export differs: ${title}`);
        ids[filename] = Number(new URL(page.url()).searchParams.get("studioDoc"));
      }
    }
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error(`Romantic overflow at ${width}`);
    await page.screenshot({ path: resolve(output, `romantic-${width}.png`), fullPage: true });
  }
  const result = { ok: true, projectId: project.id, widths: [1440, 390, 320], sections: 7, ids, overflow: false };
  await writeFile(resolve(output, "result.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
  if (userId) { await db.accessLog.deleteMany({ where: { userId } }); await db.user.delete({ where: { id: userId } }); }
  await db.$disconnect();
}
