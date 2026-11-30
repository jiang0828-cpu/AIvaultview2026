import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { homedir } from 'node:os';

const target = resolve(process.argv[2] || process.env.CODEX_AUTOMATION_FILE ||
  resolve(process.env.CODEX_HOME || resolve(homedir(), '.codex'), 'automations/automation-2/automation.toml'));

const suspicious = [
  '\uFFFD', // Unicode replacement character: the original byte sequence is already lost.
  '\u00ef\u00bf\u00bd',
];

function assertUtf8(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`不是有效的 UTF-8 文本：${target}`);
  }
}

const text = assertUtf8(await readFile(target));
const hits = suspicious.filter(token => text.includes(token));
if (hits.length) {
  throw new Error(`检测到自动化配置编码异常（${hits.join(', ')}）：${target}`);
}

const hasControlCharacter = [...text].some(character => {
  const code = character.codePointAt(0);
  return code <= 0x08 || code === 0x0B || code === 0x0C || (code >= 0x0E && code <= 0x1F);
});
if (!text.trim() || hasControlCharacter) {
  throw new Error(`文本为空或包含异常控制字符：${target}`);
}

console.log(`Automation encoding OK: ${target}`);
