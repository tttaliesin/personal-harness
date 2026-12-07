import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const skills = {
  custom: {
    development: ['development-environment', 'environment-doctor'],
    frontend: ['korean-typography'],
    repository: ['create-readme', 'repo-governance', 'repo-identity', 'repository-artifacts'],
    workflow: ['worker-orchestrator'],
  },
  adapters: {
    frontend: ['taste-windows-runtime'],
    'korean-writing': ['humanize-windows-runtime', 'ste-ko'],
    workflow: ['openspec-workflow'],
  },
};

async function directories(folder) {
  const entries = await readdir(folder, { withFileTypes: true });
  return entries.filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
}

for (const [group, categories] of Object.entries(skills)) {
  test(`discovers standalone ${group} skills under their categories`, async () => {
    const groupFolder = join(root, 'skills', group);
    assert.deepEqual(await directories(groupFolder), Object.keys(categories).sort());
    for (const [category, names] of Object.entries(categories)) {
      const folder = join(groupFolder, category);
      assert.deepEqual(await directories(folder), names);
      for (const name of names) {
        const file = join(folder, name, 'SKILL.md');
        assert.ok((await lstat(file)).isFile(), file);
        const instructions = await readFile(file, 'utf8');
        assert.ok(instructions.startsWith('---\n'));
        assert.ok(instructions.split('---', 2)[1].split('\n').includes(`name: ${name}`));
      }
    }
  });
}

function runCli(path, { cwd = root, args = [], input, exitCode = 0 } = {}) {
  const result = spawnSync(process.execPath, [path, ...args], { cwd, encoding: 'utf8', input });
  assert.ifError(result.error);
  assert.equal(result.status, exitCode, result.stderr + result.stdout);
  return JSON.parse(result.stdout);
}

function runSkill(category, skill, script, options) {
  return runCli(resolve(root, 'skills', 'custom', category, skill, script), options);
}

async function temporary(t) {
  const parent = await realpath(tmpdir());
  const directory = await mkdtemp(join(parent, 'harness-distribution-'));
  t.after(async () => {
    assert.equal(dirname(await realpath(directory)), parent);
    assert.ok(basename(directory).startsWith('harness-distribution-'));
    await rm(directory, { recursive: true });
  });
  return directory;
}

test('repo-identity checks names and descriptions from an isolated skill copy', async t => {
  const cwd = await temporary(t);
  const directory = join(cwd, 'repo-identity');
  await cp(join(root, 'skills/custom/repository/repo-identity'), directory, { recursive: true });
  const run = (script, request, exitCode = 0) =>
    runCli(join(directory, 'scripts', script), { cwd, input: JSON.stringify(request), exitCode });
  const textRequest = text => ({ schemaVersion: 3, operation: 'check', sources: [{ kind: 'text', text }], context: {} });
  const report = run('check.mjs', { ...textRequest('product-inventory-api'), check: 'name' });
  assert.equal(report.decision, 'pass');
  assert.equal(report.observed.find(entry => entry.kind === 'source-policy')?.target,
    await realpath(join(directory, 'assets/policy.json')));

  assert.ok(run('check-name.mjs', textRequest('inventory_api'), 2).findings.some(finding => finding.code === 'name-format'));
  assert.equal(run('check-description.mjs', textRequest('재고 현황을 조회하는 업무 API')).decision, 'pass');
  assert.ok(run('check-description.mjs', textRequest('TODO'), 2).findings.some(finding => finding.code === 'placeholder'));

  const exception = textRequest('Inventory.API');
  exception.context.productPath = 'product.json';
  await writeFile(join(cwd, 'product.json'), JSON.stringify({
    schemaVersion: 1, readmeProfile: 'unrelated-profile',
    repositoryNameException: { name: 'Inventory.API', source: 'platform contract', scope: 'inventory', expires: 'until replaced' },
  }));
  assert.equal(run('check-name.mjs', exception).decision, 'pass');
});

test('repo-identity checks the applicable naming rule and uses its defaults for unconfigured repositories', async t => {
  const cwd = await temporary(t);
  const productPath = 'product.json';
  const productContext = { productPath };
  const organizationRule = { source: 'Organization service naming guide', pattern: 'svc_[a-z0-9]+(?:_[a-z0-9]+)*' };
  const repositoryRule = { source: 'Repository naming guide', pattern: '[a-z]+' };
  const selectedContext = { productPath, repositoryNameRule: organizationRule };
  const request = (text, context, check = 'name') => ({
    schemaVersion: 3, operation: 'check', check, sources: [{ kind: 'text', text }], context,
  });
  const run = (text, context, exitCode = 0, script = 'check-name.mjs') => runSkill('repository', 'repo-identity', `scripts/${script}`, {
    cwd, exitCode, input: JSON.stringify(request(text, context)),
  });
  await writeFile(join(cwd, productPath), JSON.stringify({
    schemaVersion: 1, repositoryNameRule: repositoryRule,
    repositoryNameException: { name: 'Inventory.API', source: 'platform contract', scope: 'inventory', expires: 'until replaced' },
  }));

  assert.equal(run('team-orders', {}, 2).findings[0].code, 'name-category');
  assert.equal(run('payments', productContext).decision, 'pass');
  const organizationResult = run('svc_order_history', selectedContext, 0, 'check.mjs');
  assert.equal(organizationResult.decision, 'pass');
  assert.equal(organizationResult.observed.find(entry => entry.kind === 'repository-name-rule')?.target, organizationRule.source);
  assert.equal(run('product-inventory-api', selectedContext, 2).findings[0].code, 'name-convention');
  assert.equal(run('svc_order_history\n', selectedContext, 2).findings[0].code, 'name-convention');
  assert.equal(run('Inventory.API', selectedContext).decision, 'pass');
  assert.equal(run('product-inventory-api', { repositoryNameRule: { source: 'Incomplete naming guide' } }, 3).decision, 'needs-context');
  assert.equal(run('product-inventory-api', { repositoryNameRule: { source: 'Malformed naming guide', pattern: '[' } }, 1).decision, 'error');

  const commitReport = runSkill('repository', 'repo-governance', 'scripts/check.mjs', {
    cwd, input: JSON.stringify(request('fix: 재고 조회를 고친다', productContext, 'commit-message')),
  });
  assert.equal(commitReport.decision, 'pass');
});

test('repo-governance handles commit messages and delegates identity checks', () => {
  const execute = (check, text, exitCode) => runSkill('repository', 'repo-governance', 'scripts/check.mjs', {
    exitCode,
    input: JSON.stringify({ schemaVersion: 3, operation: 'check', check, sources: [{ kind: 'text', text }], context: {} }),
  });
  assert.equal(execute('commit-message', 'fix: 재고 조회 오류를 고친다', 0).decision, 'pass');
  for (const check of ['name', 'description']) {
    const report = execute(check, 'product-inventory-api', 3);
    assert.equal(report.decision, 'needs-context');
    assert.match(report.findings[0].message, /repo-identity/);
  }
});

test('standalone README checks use the target README language in authoring guidance', () => {
  for (const text of ['# Example\n\nRead the guide to run the project.', '# 예제\n\n프로젝트 실행 방법을 확인합니다.']) {
    const report = runSkill('repository', 'create-readme', 'scripts/check-readme.mjs', {
      input: JSON.stringify({ schemaVersion: 3, operation: 'check', sources: [{ kind: 'text', text }], context: {} }),
    });
    assert.equal(report.decision, 'pass');
    const guidance = report.semanticChecks.find(check => check.ruleId === 'K3');
    assert.match(guidance.question, /language requested by the user or established for the target README/);
    assert.doesNotMatch(guidance.question, /\b(?:Korean|English)\b/);
  }
});

test('file inclusion validates only product fields used for the Git candidate', async t => {
  const cwd = await temporary(t);
  execFileSync('git', ['init', '--quiet'], { cwd, windowsHide: true });
  await mkdir(join(cwd, '.out'));
  await writeFile(join(cwd, '.gitignore'), '.out/\n');
  await writeFile(join(cwd, '.out', 'sample.log'), 'Test output\n');
  const productPath = join(cwd, 'product.json');
  const run = (sources, exitCode) => runSkill('repository', 'repository-artifacts', 'scripts/check-file-scope.mjs', {
    exitCode, cwd,
    input: JSON.stringify({ schemaVersion: 3, operation: 'check', check: 'file-scope', sources,
      context: { repository: cwd, productPath } }),
  });
  const files = [{ kind: 'file', path: '.out/sample.log' }];
  const product = {
    schemaVersion: 1,
    outputBoundaries: [{ path: '.out/', purpose: null }],
    readmeProfile: 'example-profile',
    repositoryNameException: 17,
    commitConvention: 'unrelated',
    branchNamespace: false,
  };
  await writeFile(productPath, JSON.stringify(product));
  assert.equal(run(files, 0).decision, 'pass');

  execFileSync('git', ['-c', 'core.autocrlf=false', 'add', '-f', '--', '.out/sample.log'], { cwd, windowsHide: true });
  assert.ok(run([{ kind: 'index' }], 2).findings.some(finding => finding.code === 'included-output'));

  await writeFile(productPath, JSON.stringify({ ...product, outputBoundaries: [{ path: '../outside' }] }));
  assert.match(run(files, 1).findings[0].message, /portable relative path/);
  await writeFile(productPath, JSON.stringify({ ...product, baseRef: 42 }));
  assert.match(run(files, 1).findings[0].message, /product\.baseRef/);
});

test('worker skill runs its CLI and reports supported operations', () => {
  const report = runSkill('workflow', 'worker-orchestrator', 'scripts/run-skill.mjs', { args: ['capabilities'] });
  assert.equal(report.ok, true);
  assert.equal(report.adapter, 'codex-desktop');
  assert.ok(report.supports.includes('work-spec'));
});
