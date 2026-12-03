import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm, appendFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const bundleFiles = ['vaultview-upgrade.tar.gz', 'vaultview-content-update.tar.gz', 'upgrade.sh', 'SHA256SUMS', 'manifest.json'];

/** Map SSH failures to safe labels without printing raw command output. */
export function sshFailure(result) {
  const stderr = result.stderr || '';
  if (result.error?.code === 'ETIMEDOUT') return 'SSH command timed out';
  if (result.error) return 'Could not run the SSH client';
  if (/host key verification failed|remote host identification has changed/i.test(stderr)) return 'SSH host verification failed';
  if (/permission denied|too many authentication failures/i.test(stderr)) return 'SSH authentication rejected';
  if (/connection timed out|connection refused|connection reset|connection closed|no route to host|could not resolve hostname|broken pipe/i.test(stderr))
    return 'SSH connection interrupted or unavailable';
  return 'SSH remote command failed';
}

/** Observe one deployment until it completes or its final status cannot be confirmed. */
export async function waitForDeployment(readStatus, {
  identity, onUnavailable = console.log, now = Date.now,
  sleep = ms => new Promise(resolveWait => setTimeout(resolveWait, ms)),
  waitMs = 45 * 60 * 1000, intervalMs = 15000,
}) {
  const deadline = now() + waitMs;
  const location = `/root/vaultview-ci/${identity}`;
  let lastFailure;
  while (now() < deadline) {
    let status;
    try {
      status = readStatus(Math.min(25000, deadline - now()));
    } catch (error) {
      if (error.message !== lastFailure) {
        lastFailure = error.message;
        onUnavailable(`Status check unavailable: ${lastFailure}. The server job may still be running.`);
      }
    }
    if (status?.state === 'completed') {
      if (status.exitCode === 0) return;
      throw new Error(`Server upgrade exited with code ${status.exitCode}. Inspect ${location}/upgrade.log.`);
    }
    if (status?.state === 'running') lastFailure = undefined;
    if (status?.state === 'absent')
      throw new Error(`The server no longer reports this deployment. Inspect ${location} before retrying.`);
    const remaining = deadline - now();
    if (remaining > 0) await sleep(Math.min(remaining, intervalMs));
  }
  throw new Error(`Deployment status is unknown. ${lastFailure ? `Last status error: ${lastFailure}. ` : ''}Inspect ${location} before retrying.`);
}

export async function verifyCandidate(directory, revision) {
  if (!/^[a-f0-9]{40}$/.test(revision || '')) throw new Error('An exact approved commit is required.');
  const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8'));
  if (manifest.mode !== 'code-only' || manifest.revision !== revision)
    throw new Error('The release artifact does not match the approved code-only commit.');
  const lines = (await readFile(join(directory, 'SHA256SUMS'), 'utf8')).trim().split(/\r?\n/);
  const required = new Set(bundleFiles.slice(0, 3));
  for (const line of lines) {
    const match = line.match(/^([a-f0-9]{64}) {2}([A-Za-z0-9.-]+)$/);
    if (!match || !required.delete(match[2])) throw new Error('Unexpected or duplicate release checksum entry.');
    const digest = createHash('sha256').update(await readFile(join(directory, match[2]))).digest('hex');
    if (digest !== match[1]) throw new Error(`Release integrity check failed: ${match[2]}`);
  }
  if (required.size) throw new Error('Release checksum entries are incomplete.');
  return manifest;
}

async function main() {
  const directory = resolve(process.argv[2] || '.tmp/ci-candidate');
  const revision = process.env.GITHUB_SHA;
  await verifyCandidate(directory, revision);
  const host = process.env.VAULTVIEW_DEPLOY_HOST;
  const user = process.env.VAULTVIEW_DEPLOY_USER;
  const port = process.env.VAULTVIEW_DEPLOY_PORT || '22';
  const privateKey = process.env.VAULTVIEW_SSH_PRIVATE_KEY;
  const knownHosts = process.env.VAULTVIEW_SSH_KNOWN_HOSTS;
  if (!/^[A-Za-z0-9.-]+$/.test(host || '') || !/^[a-z_][a-z0-9_-]*$/.test(user || '')
      || !/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535 || !privateKey || !knownHosts)
    throw new Error('Configure the deployment host, account, port, dedicated SSH key and trusted host keys first.');
  const run = process.env.GITHUB_RUN_ID;
  const attempt = process.env.GITHUB_RUN_ATTEMPT;
  if (!/^\d+$/.test(run || '') || !/^\d+$/.test(attempt || '')) throw new Error('Missing GitHub run identity.');
  const identity = `${revision}-${run}-${attempt}`;
  const temporary = await mkdtemp(join(tmpdir(), 'vaultview-ci-'));
  try {
    await writeFile(join(temporary, 'key'), privateKey.trim() + '\n', { mode: 0o600 });
    await writeFile(join(temporary, 'known_hosts'), knownHosts.trim() + '\n', { mode: 0o600 });
    const options = ['-T', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'IdentitiesOnly=yes',
      '-o', 'ConnectTimeout=15', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=3',
      '-o', `UserKnownHostsFile=${join(temporary, 'known_hosts')}`, '-i', join(temporary, 'key'), '-p', port];
    const ssh = (command, timeout, input) => {
      const result = spawnSync('ssh', [...options, `${user}@${host}`, command], {
        input, encoding: 'utf8', timeout, maxBuffer: 2 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
      });
      if (result.error || result.status !== 0) throw new Error(sshFailure(result));
      let reply;
      try { reply = JSON.parse(result.stdout.trim()); }
      catch { throw new Error('SSH reply is not valid JSON'); }
      if (!['started', 'running', 'completed', 'absent'].includes(reply?.state)
        || (reply.state === 'completed' && !Number.isInteger(reply.exitCode)))
        throw new Error('SSH reply is not a valid deployment state');
      return reply;
    };
    const archive = join(temporary, 'upload.tar.gz');
    execFileSync('tar', ['-czf', archive, '-C', directory, ...bundleFiles], { stdio: 'pipe', windowsHide: true });
    let started;
    try { started = ssh(`vaultview-install ${identity}`, 180000, await readFile(archive)); }
    catch (error) {
      throw new Error(`Upload acknowledgement unavailable: ${error.message}. Check deployment ${identity} before retrying.`);
    }
    if (started.state !== 'started') throw new Error('The server did not acknowledge this deployment.');
    console.log(`Deployment ${identity} started in the background; checking server status.`);
    await waitForDeployment(timeout => {
      const status = ssh(`vaultview-status ${identity}`, timeout);
      if (status.state === 'started') throw new Error('Unexpected status reply');
      return status;
    }, { identity });
    const response = await fetch('https://vault.trialmatch.xin/api/health', { signal: AbortSignal.timeout(15000) });
    if (!response.ok || (await response.json()).status !== 'ok') throw new Error('Deployment completed, but the external health check failed. Inspect the server.');
    console.log(`Published ${revision}: https://vault.trialmatch.xin`);
    if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY,
      `## Published\n\nCommit: ${revision}\n\nhttps://vault.trialmatch.xin\n\nServer log: /root/vaultview-ci/${identity}/upgrade.log\n`);
  } finally { await rm(temporary, { recursive: true, force: true }); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Child process errors can include SSH options; report controlled messages only.
  main().catch(error => { console.error(error.code || error.status ? 'SSH deployment command failed; inspect the GitHub setup and server access.' : error.message); process.exitCode = 1; });
}
