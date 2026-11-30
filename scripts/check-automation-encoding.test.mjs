import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const checker = resolve('scripts/check-automation-encoding.mjs');

test('automation encoding check accepts valid UTF-8 TOML', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'automation-encoding-'));
  try {
    const file = join(directory, 'automation.toml');
    await writeFile(file, 'name = "每日发布准备"\nprompt = "检查配置"\n', 'utf8');
    assert.match(execFileSync(process.execPath, [checker, file], { encoding: 'utf8' }), /encoding OK/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('automation encoding check rejects replacement characters', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'automation-encoding-'));
  try {
    const file = join(directory, 'automation.toml');
    await writeFile(file, 'name = "����"\nprompt = "坏配置"\n', 'utf8');
    assert.throws(() => execFileSync(process.execPath, [checker, file], { encoding: 'utf8', stdio: 'pipe' }), /编码异常/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('automation encoding check rejects malformed bytes and empty or UTF-16 text', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'automation-encoding-'));
  try {
    const file = join(directory, 'automation.toml');
    for (const bytes of [Buffer.from([0xc3, 0x28]), Buffer.from(''), Buffer.from('name = "test"', 'utf16le')]) {
      await writeFile(file, bytes);
      assert.throws(() => execFileSync(process.execPath, [checker, file], { encoding: 'utf8', stdio: 'pipe' }));
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('automation encoding check accepts task source and legitimate accented text', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'automation-encoding-'));
  try {
    const file = join(directory, 'task.txt');
    await writeFile(file, '\uFEFF每日发布准备\nÂge, São Paulo\n', 'utf8');
    assert.match(execFileSync(process.execPath, [checker, file], { encoding: 'utf8' }), /encoding OK/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
