import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();
const { chromium } = createRequire(process.env.PLAYWRIGHT_PACKAGE_JSON || import.meta.url)('playwright');
const base = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const output = resolve('output/playwright/writing-studio');
const db = new PrismaClient();
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const users = [];
const createdDocuments = [];
const errors = [];
const checks = [];
let documentTitle;
try {
  await mkdir(output, { recursive: true });
  const project = await db.content.findFirstOrThrow({ where: { isProject: true, scene: 'hobbies', description: { contains: '<!-- SHENYUAN_WRITING_STUDIO_V1 -->' } }, include: { parent: true } });
  if (project.parent?.scene !== 'hobbies' || project.parent.parentId !== null) throw new Error('Studio is outside the hobbies scene');
  const suffix = randomBytes(5).toString('hex');
  const password = randomBytes(24).toString('base64url');
  const passwordHash = await bcrypt.hash(password, 4);
  async function session(role) {
    const username = `qa-writing-${role}-${suffix}`;
    const user = await db.user.create({ data: { username, role, passwordHash, mustChangePassword: false,
      ...(role === 'visitor' ? { grants: { create: { projectId: project.id } } } : {}) } });
    users.push(user.id);
    const context = await browser.newContext({ acceptDownloads: true });
    const response = await context.request.post(`${base}/api/auth/login`, { headers: { Origin: base }, data: { username, password } });
    if (response.status() !== 200) throw new Error(`Verification login failed: ${response.status()}`);
    return context;
  }
  const visitor = await session('visitor');
  const page = await visitor.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  const root = `${base}/home?project=${project.id}`;
  const manuscripts = [
    { title: '散文｜没录进去的十分钟', file: 'essay.md', end: '是哨子响。' },
    { title: '短篇小说｜最后一班合影', file: 'short-story.md', end: '没有把那只袖子剪下来补进任何一张里。' },
    { title: '中篇小说｜夜里还有一扇门', file: 'novella.md', end: '留，已经进巷了。' },
  ];
  const manuscriptIds = {};
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 950 });
    await page.goto(root);
    const studio = page.getByRole('region', { name: '现实主义写作室', exact: true });
    await studio.getByRole('heading', { name: '现实主义写作室', exact: false }).waitFor();
    await studio.getByText('兴趣爱好 · 长期写作', { exact: true }).waitFor();
    const library = studio.getByRole('complementary', { name: '写作档案' });
    if (await library.locator('details').count() !== 6) throw new Error('Wrong section count');
    if (await studio.getByRole('button', { name: '编辑', exact: true }).count()) throw new Error('Reader has editing controls');
    const manuscript = studio.getByRole('region', { name: '文稿阅读与编辑' });
    for (const work of manuscripts) {
      await library.getByRole('button', { name: work.title, exact: true }).click();
      await manuscript.getByRole('heading', { name: work.title, exact: true, level: 2 }).waitFor();
      const body = manuscript.locator('.writing-reading .markdown');
      if (!(await body.innerText()).trimEnd().endsWith(work.end)) throw new Error(`Incomplete manuscript: ${work.title}`);
      if (work.file === 'novella.md' && await body.locator('h2').count() !== 10) throw new Error('Incomplete novella chapters');
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error(`Manuscript overflow ${width}: ${work.title}`);
      if (width === 390) {
        const exported = page.waitForEvent('download');
        await manuscript.getByRole('button', { name: '导出 Markdown', exact: true }).click();
        const text = await readFile(await (await exported).path(), 'utf8');
        const source = (await readFile(resolve('docs/writing-studio', work.file), 'utf8')).replaceAll('\r\n', '\n');
        if (text !== source) throw new Error(`Markdown export changed: ${work.title}`);
        manuscriptIds[work.file] = Number(new URL(page.url()).searchParams.get('studioDoc'));
      }
    }
    for (const title of ['三体裁联写｜创作任务书', '三体裁联写｜编审与修订记录', '《夜里还有一扇门》｜长篇档案与交接卡']) {
      await library.getByRole('button', { name: title, exact: true }).click();
      await manuscript.getByRole('heading', { name: title, exact: true, level: 2 }).waitFor();
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error(`Editorial record overflow ${width}: ${title}`);
    }
    await library.getByRole('button', { name: '续写交接卡', exact: true }).click();
    await studio.getByRole('region', { name: '文稿阅读与编辑' }).getByRole('heading', { name: '续写交接卡', exact: true, level: 2 }).waitFor();
    const path = page.url(); await page.reload();
    await studio.getByRole('region', { name: '文稿阅读与编辑' }).getByRole('heading', { name: '续写交接卡', exact: true, level: 2 }).waitFor();
    if (page.url() !== path) throw new Error('Document location not retained');
    await library.getByRole('button', { name: '项目指令｜沈远', exact: true }).click();
    await studio.locator('.writing-reading').getByText('虚构的创作身份', { exact: false }).first().waitFor();
    if (!(await studio.locator('.writing-reading').innerText()).includes('虚构的创作身份')) throw new Error('Instruction body missing');
    await library.getByRole('button', { name: '无人来取的鞋｜文风试写', exact: true }).click();
    await studio.getByRole('region', { name: '文稿阅读与编辑' }).getByRole('heading', { name: '无人来取的鞋｜文风试写', level: 2 }).waitFor();
    const cover = studio.locator('.writing-books');
    if (!await cover.evaluate(image => image.complete && image.naturalWidth > 0)) throw new Error('Library image blank');
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error(`Reading overflow ${width}`);
    await page.screenshot({ path: resolve(output, `reading-${width}.png`), fullPage: true });
    await page.screenshot({ path: resolve(output, `viewport-${width}.png`) });
    await studio.getByRole('button', { name: '准备写作任务', exact: false }).click();
    const composer = studio.getByRole('region', { name: '写作任务准备' });
    await composer.getByRole('button', { name: '载入修鞋匠试写题', exact: true }).click();
    await composer.getByRole('button', { name: '引用当前文稿', exact: true }).click();
    await composer.getByLabel('保留事项与改动边界', { exact: true }).fill('保留第三人称，不编造亲历。');
    await composer.getByRole('button', { name: '整理本次任务', exact: true }).click();
    const prompt = studio.getByRole('textbox', { name: '可复制的完整指令', exact: true });
    const prepared = await prompt.inputValue();
    if (!prepared.includes('县城修鞋匠') || !prepared.includes('虚构的创作身份') || !prepared.includes('保留第三人称')) throw new Error('Prompt incomplete');
    for (const label of ['构思', '诊断', '润色', '重写', '长篇续写', '日常交流']) {
      await composer.getByRole('button', { name: label, exact: false }).first().click();
      if (label === '长篇续写') {
        await composer.getByRole('button', { name: '引用长篇档案', exact: true }).click();
        const archive = await composer.getByLabel('参考原文与档案', { exact: false }).inputValue();
        for (const title of ['人物档案与关系', '时间线与章节摘要', '伏笔与未决事项', '续写交接卡'])
          if (!archive.includes(title)) throw new Error(`Missing continuation archive ${title}`);
      }
      await composer.getByRole('button', { name: '整理本次任务', exact: true }).click();
      if (!(await prompt.inputValue()).includes(`本次任务：${label}`)) throw new Error(`Wrong task ${label}`);
    }
    await studio.getByRole('button', { name: '复制完整指令', exact: true }).click();
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error(`Composer overflow ${width}`);
    await page.screenshot({ path: resolve(output, `tasks-${width}.png`), fullPage: true });
    await library.getByRole('textbox', { name: '搜索写作文稿' }).fill('当前所在 / 已知信息');
    await library.getByRole('button', { name: '人物档案与关系', exact: true }).waitFor();
    if (await library.getByRole('button').count() !== 1) throw new Error('Document search incorrect');
    checks.push({ width, read: true, tabs: 7, reload: true, search: true, image: true, overflow: false });
  }
  const admin = await session('admin');
  const editor = await admin.newPage();
  editor.on('pageerror', error => errors.push(error.message));
  await editor.setViewportSize({ width: 390, height: 950 });
  await editor.goto(root);
  const studio = editor.getByRole('region', { name: '现实主义写作室', exact: true });
  await studio.getByRole('button', { name: '新建文稿', exact: true }).click();
  documentTitle = `验收文稿-${suffix}`;
  await studio.getByLabel('文稿标题', { exact: true }).fill(documentTitle);
  await studio.getByLabel('归档栏目', { exact: true }).selectOption({ label: '日常交流' });
  const creation = editor.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith('/api/contents'));
  await studio.getByRole('button', { name: '建立文稿', exact: true }).click();
  const created = await (await creation).json();
  if (!created.id) throw new Error('New document failed'); createdDocuments.push(created.id);
  await studio.getByRole('region', { name: '文稿阅读与编辑' }).getByRole('heading', { name: documentTitle, exact: true, level: 2 }).waitFor();
  await studio.getByRole('button', { name: '编辑', exact: true }).click();
  const body = studio.getByLabel('文稿正文', { exact: true });
  await body.fill('# 我的阅读记录\n\n这是一条临时验收记录，不是实际创作素材。');
  await studio.getByRole('button', { name: '预览', exact: true }).click();
  await studio.locator('.writing-reading').getByRole('heading', { name: '我的阅读记录', exact: true }).waitFor();
  editor.once('dialog', dialog => dialog.dismiss());
  await studio.getByRole('complementary', { name: '写作档案' }).getByRole('button', { name: '续写交接卡', exact: true }).click();
  if (!await body.isVisible() || !(await body.inputValue()).includes('临时验收记录')) throw new Error('Unsaved edit was lost');
  await editor.screenshot({ path: resolve(output, 'editor-390.png'), fullPage: true });
  await studio.getByRole('button', { name: '保存文稿', exact: true }).click();
  await studio.getByRole('button', { name: '编辑', exact: true }).waitFor();
  const saved = await (await admin.request.get(`${base}/api/contents/${created.id}`)).json();
  if (!saved.description.includes('临时验收记录')) throw new Error('Save was not persisted');
  await editor.reload();
  await studio.locator('.writing-reading').getByRole('heading', { name: '我的阅读记录', exact: true }).waitFor();
  const download = editor.waitForEvent('download');
  await studio.getByRole('button', { name: '导出 Markdown', exact: true }).click();
  if (!(await download).suggestedFilename().endsWith('.md')) throw new Error('Markdown export failed');
  await studio.getByRole('button', { name: '编辑', exact: true }).click();
  await body.fill('# 本地尚未保存的改稿');
  const latest = await (await admin.request.get(`${base}/api/contents/${created.id}`)).json();
  const { title, type, scene, parentId, topics, sortOrder, coverUrl, fileUrl, hlsUrl, pdfUrl, imagesJson, assetsJson } = latest;
  const external = await admin.request.put(`${base}/api/contents/${created.id}`, { headers: { Origin: base }, data: {
    title, type, scene, parentId, topics, sortOrder, coverUrl, fileUrl, hlsUrl, pdfUrl, imagesJson, assetsJson,
    description: '# 另一个页面刚保存的版本',
  } });
  if (!external.ok()) throw new Error('Conflict fixture update failed');
  await studio.getByRole('button', { name: '保存文稿', exact: true }).click();
  await studio.getByText('文稿已在其他页面更新。请先导出当前文字，再刷新核对，避免覆盖。', { exact: true }).waitFor();
  if ((await body.inputValue()) !== '# 本地尚未保存的改稿') throw new Error('Conflict discarded local draft');
  const persisted = await (await admin.request.get(`${base}/api/contents/${created.id}`)).json();
  if (persisted.description !== '# 另一个页面刚保存的版本') throw new Error('Conflict overwrote the newer version');
  if (await editor.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error('Editor overflow');
  checks.push('Administrator creates, previews, saves, reloads and exports; unsaved switch and changed-version conflict protected.');
  const outsider = await browser.newContext();
  if ((await outsider.request.get(`${base}/api/contents/${project.id}`)).status() !== 401) throw new Error('Anonymous project access allowed');
  if (errors.length) throw new Error(errors.join('; '));
  const result = { ok: true, projectId: project.id, base, manuscriptIds, checks };
  await writeFile(resolve(output, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
  if (documentTitle) {
    const leftovers = await db.content.findMany({ where: { title: documentTitle } });
    for (const row of leftovers) if (!createdDocuments.includes(row.id)) createdDocuments.push(row.id);
  }
  await db.accessLog.deleteMany({ where: { OR: [{ userId: { in: users } }, { contentId: { in: createdDocuments } }] } });
  await db.content.deleteMany({ where: { id: { in: createdDocuments } } });
  await db.user.deleteMany({ where: { id: { in: users } } });
  await db.$disconnect();
}
