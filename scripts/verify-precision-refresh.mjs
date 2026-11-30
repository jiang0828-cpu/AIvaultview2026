import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const base = process.env.PRECISION_QA_ORIGIN || 'http://127.0.0.1:5180';
const output = resolve('output/playwright/precision-refresh');
const temporary = await mkdtemp(join(tmpdir(), 'precision-refresh-'));
const session = `pm-refresh-${Date.now()}`;
const npx = resolve(dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js');
let browser;
let opened = false;
function cli(args) {
  const result = execFileSync(process.execPath, [npx, '--offline', '--yes', '--package', '@playwright/cli', 'playwright-cli', `-s=${session}`, ...args],
    { encoding: 'utf8', windowsHide: true, timeout: 90000, maxBuffer: 4 * 1024 * 1024 });
  assert.ok(!/### Error/.test(result), result);
  return result;
}
try {
  await mkdir(output, { recursive: true });
  if (process.env.PRECISION_PLAYWRIGHT_MODULE) {
    const { chromium } = await import(pathToFileURL(process.env.PRECISION_PLAYWRIGHT_MODULE).href);
    browser = await chromium.launch({ headless: true, executablePath: process.env.PRECISION_CHROMIUM_EXECUTABLE });
  } else {
    cli(['open', base]);
    opened = true;
  }
  const filename = join(temporary, 'refresh.js');
  await writeFile(filename, `async page => {
    const base = ${JSON.stringify(base)}, output = ${JSON.stringify(output)};
    page.setDefaultTimeout(10000);
    await page.clock.install({ time: new Date('2026-11-18T02:00:00Z') });
    const old = { id: 1, projectId: 213, runKey: 'qa-old', issueDate: '2026-11-12',
      windowStart: '2026-11-11T01:00:00Z', windowEnd: '2026-11-12T01:00:00Z', firstIssue: false,
      status: 'published', summary: '已核实的行业动态。', publishedAt: '2026-11-12T02:00:00Z',
      errorMessage: '', isCurrent: true, createdAt: '2026-11-12T01:00:00Z', updatedAt: '2026-11-12T02:00:00Z',
      tasks: [], items: [], sources: [], validation: {} };
    const fresh = { ...old, id: 2, runKey: 'qa-new', issueDate: '2026-11-18',
      windowStart: '2026-11-17T01:00:00Z', windowEnd: '2026-11-18T01:00:00Z', updatedAt: '2026-11-18T02:00:00Z' };
    let current = { run: old, lastAttempt: { ...fresh, status: 'queued' }, canInspect: false, canManage: false,
      schedule: { enabled: true, automationId: 'pm', timezone: 'Asia/Shanghai', hour: 9, configuredAt: old.createdAt } };
    let requests = 0, failRead = false;
    await page.route('**/api/precision-brief/projects/213/current', route => {
      requests++;
      return failRead ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ message: '暂时无法读取' }) })
        : route.fulfill({ json: current });
    });
    await page.route('**/__precision_refresh_qa__?**', route => route.fulfill({ contentType: 'text/html', body:
      '<html><body><div id="qa-root"></div><script type="module">' +
      'import RefreshRuntime from "/@react-refresh"; RefreshRuntime.injectIntoGlobalHook(window); window.$RefreshReg$=()=>{}; window.$RefreshSig$=()=>type=>type; window.__vite_plugin_react_preamble_installed__=true;' +
      'await import("/test/precisionBrief.fixture.tsx");' +
      '</script></body></html>' }));
    await page.setViewportSize({ width: 1280, height: 960 });
    await page.goto(base + '/__precision_refresh_qa__?project=213&briefView=current');
    await page.getByText('本期任务已排队，等待采集执行。', { exact: true }).waitFor();
    current.lastAttempt = { ...fresh, status: 'running' };
    await page.clock.fastForward(60000);
    await page.getByText('本期正在采集与核验，尚未发布。', { exact: true }).waitFor();
    current.lastAttempt = { ...fresh, status: 'failed', errorMessage: '关键原文无法核验。' };
    await page.clock.fastForward(60000);
    await page.getByText('本期更新失败，仍保留上一份成功日报。', { exact: true }).waitFor();
    await page.screenshot({ path: output + '/failed-desktop.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: output + '/failed-mobile.png', fullPage: true });
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('Mobile overflow');
    failRead = true;
    await page.clock.fastForward(60000);
    await page.getByRole('alert').waitFor();
    failRead = false;
    current = { ...current, run: fresh, lastAttempt: fresh };
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.getByRole('heading', { name: '2026/11/18 行业简报' }).waitFor();
    await page.waitForFunction(() => !document.querySelector('.precision-schedule-notice') && !document.querySelector('[role="alert"]'));
    await page.screenshot({ path: output + '/published-mobile.png', fullPage: true });
    if (requests < 5) throw new Error('Expected automatic refresh requests');
    return { passed: true, requests, checks: ['queued', 'running', 'failed', 'polling', 'focus', 'read recovery', 'published', 'mobile overflow'] };
  }`);
  if (browser) {
    const code = await readFile(filename, 'utf8');
    const moduleFile = join(temporary, 'check.mjs');
    await writeFile(moduleFile, `export default ${code}`);
    const { default: check } = await import(pathToFileURL(moduleFile).href);
    const page = await browser.newPage();
    page.on('pageerror', error => console.error(`Browser: ${error.message}`));
    let result;
    try { result = await check(page); }
    catch (error) {
      await page.screenshot({ path: join(output, 'failure.png'), fullPage: true });
      console.error(await page.locator('body').innerText());
      throw error;
    }
    assert.equal(result.passed, true);
    console.log(JSON.stringify(result));
  } else {
    const result = cli(['run-code', '--filename', filename]);
    assert.ok(result.includes('"passed": true'), result);
    console.log(result.split('### Ran Playwright code')[0]);
  }
} finally {
  if (browser) await browser.close();
  if (opened) try { cli(['close']); } catch { /* The browser may already be closed after a failed launch. */ }
  await rm(temporary, { recursive: true, force: true });
}
