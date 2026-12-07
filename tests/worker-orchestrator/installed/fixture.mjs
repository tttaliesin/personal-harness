import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const skillRoot = fileURLToPath(new URL('../../../skills/custom/workflow/worker-orchestrator/', import.meta.url));
const cliEntry = 'scripts/run-skill.mjs';
export const standaloneCli = path.join(skillRoot, cliEntry);

export async function copyInstalledCli(root) {
  await cp(skillRoot, root, { recursive: true, errorOnExist: true, force: false });
  return path.join(root, cliEntry);
}

export async function createInstallation(t) {
  const parent = await realpath(tmpdir());
  const sandbox = await mkdtemp(path.join(parent, 'worker-install-'));
  t.after(async () => {
    const target = await realpath(sandbox);
    assert.equal(path.dirname(target), parent);
    assert.equal(target, sandbox);
    await rm(target, { recursive: true, force: true, maxRetries: 3 });
  });
  const entry = await copyInstalledCli(path.join(sandbox, 'installed worker skill'));
  const stateDir = path.join(sandbox, 'state');
  const workspace = path.join(sandbox, 'workspace');
  await mkdir(workspace);
  const { CODEX_THREAD_ID, CODEX_HOST_ID, ...env } = process.env;

  function cli(command, input, { failure = false } = {}) {
    const args = [entry, command, '--state-dir', stateDir, ...(input === undefined ? [] : ['--input', '-'])];
    const result = spawnSync(process.execPath, args, {
      cwd: workspace,
      encoding: 'utf8',
      input: input === undefined ? undefined : JSON.stringify(input),
      env: { ...env, NODE_PATH: '' },
      windowsHide: true,
      timeout: 30_000,
    });
    assert.ifError(result.error);
    const details = [command, result.stderr, result.stdout].join('\n');
    const response = JSON.parse(result.stdout);
    if (failure) {
      assert.notEqual(result.status, 0, details);
      assert.equal(response.ok, false, details);
    } else {
      assert.equal(result.status, 0, details);
      assert.equal(response.ok, true, details);
    }
    return response;
  }

  return { workspace, entry, cli };
}
