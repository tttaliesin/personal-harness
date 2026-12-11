import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, realpath, stat, lstat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AsyncLocalStorage } from 'node:async_hooks';
import { Missing, fields, string, relativeName, rulesVersion, digestPattern, oidPattern, productFrom } from './contracts.mjs';

const exec = promisify(execFile);
const inputRuntime = new AsyncLocalStorage();
export function withInputRuntime(runtime, run) {
  fields(runtime, [], ['gitEnvironment','indexComparison','snapshotCache','remoteFile'], 'checker runtime');
  if (runtime.indexComparison !== undefined && !['head','amend'].includes(runtime.indexComparison))
    throw Error('Invalid index comparison');
  if (runtime.gitEnvironment !== undefined && (!runtime.gitEnvironment || typeof runtime.gitEnvironment !== 'object'
      || Array.isArray(runtime.gitEnvironment) || Object.values(runtime.gitEnvironment).some(value=>typeof value!=='string' && value!==undefined)))
    throw Error('Invalid checker Git environment');
  if (runtime.snapshotCache !== undefined && !(runtime.snapshotCache instanceof Map)) throw Error('Invalid Git snapshot cache');
  if (runtime.remoteFile !== undefined) {
    const remote=runtime.remoteFile;
    fields(remote,['revision','operation'],['expectedBlob'],'remote file');
    if (typeof remote.revision!=='string' || !oidPattern.test(remote.revision)
        || !['create','update'].includes(remote.operation)
        || (remote.operation==='create' ? Object.hasOwn(remote,'expectedBlob')
          : typeof remote.expectedBlob!=='string' || !oidPattern.test(remote.expectedBlob))) throw Error('Invalid remote file candidate');
  }
  return inputRuntime.run({...runtime, ...(runtime.gitEnvironment ? {gitEnvironment:{...runtime.gitEnvironment}} : {})}, run);
}
const runtimeRoot = fileURLToPath(new URL('../../', import.meta.url));
const manifestRoot = '..';
const policyPath = 'assets/policy.json';
const runtimeModules = new Set([
  'scripts/check.mjs',
  'checks/shared/contracts.mjs','checks/shared/inputs.mjs','checks/shared/runner.mjs',
  'checks/shared/placeholders.mjs','checks/shared/markdown.mjs','checks/shared/vendor/markdown-it.mjs',
  'skills/repo-identity/scripts/check-name.mjs','skills/repo-identity/scripts/check-description.mjs',
  'skills/repo-branch/scripts/check-branch.mjs','skills/repo-commit/scripts/check-commit-message.mjs',
  'skills/repo-pull-request/scripts/check-pull-request.mjs',
]);
export const requiredBundleFiles = [
  '.agents/plugins/marketplace.json','.codex-plugin/plugin.json','.claude-plugin/plugin.json',
  'package.json','README.md','SPEC.md','Taskfile.yml',
  'specs/commits.md',
  'skills/repo-identity/SKILL.md','skills/repo-commit/SKILL.md','skills/repo-branch/SKILL.md','skills/repo-pull-request/SKILL.md',
  'skills/repo-identity/references/naming.md','skills/repo-identity/references/description.md',
  'skills/repo-identity/assets/examples/name-valid.json','skills/repo-identity/assets/examples/name-invalid.json',
  'skills/repo-branch/references/branches.md',
  'skills/repo-pull-request/references/pull-requests.md','skills/repo-pull-request/assets/PULL_REQUEST.md',
  'templates/github-actions.yml',
  ...['repository-policy','pi-tools','codex-tools','claude-code-tools','checker','architecture','verification'].map(n=>'docs/'+n+'.md'),
  policyPath,'assets/product.example.json','assets/readme-hero.svg',
  'scripts/bundle.mjs','scripts/task-cli.mjs','scripts/product-location.mjs',
  'checks/shared/vendor/markdown-it.LICENSE',...runtimeModules,
];
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const utf8 = b => new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(b);
const observed = (kind,target,digestOrOid) => ({kind,target,digestOrOid});
const inside = (root,target) => {
  const rel = path.relative(root,target);
  return rel === '' || (rel !== '..' && !rel.startsWith('..'+path.sep) && !path.isAbsolute(rel));
};
async function fileBytes(p) {
  if (!(await stat(p)).isFile()) throw Error('Expected a regular file: ' + p);
  return readFile(p);
}
function below(root,p) {
  if (!inside(root,p)) throw Error('Path outside the declared root: ' + p);
  return p;
}
async function physical(root,target) {
  below(root,target);
  let dest=root;
  for (const part of path.relative(root,target).split(path.sep).filter(Boolean)) {
    dest=path.join(dest,part);
    const entry=await lstat(dest);
    if (entry.isSymbolicLink()) dest=below(root,await realpath(dest));
  }
  return dest;
}
export async function loadCriteria({ context, check }, seen) {
  const cwd=path.resolve(context.repository ?? '.');
  const manifestPath=await realpath(path.resolve(cwd,context.bundlePath));
  const raw=await fileBytes(manifestPath);
  const digest=sha(raw);
  seen.push(observed('bundle',manifestPath,digest));
  const m=JSON.parse(utf8(raw));
  fields(m,['schemaVersion','version','checkerSchemaVersion','root','files'],[],'bundle');
  if (m.schemaVersion!==1 || m.version!==rulesVersion || m.checkerSchemaVersion!==3 || m.root!==manifestRoot || !Array.isArray(m.files))
    throw new Missing('Incompatible bundle schema, release, root or checker version');
  const root=await realpath(path.resolve(path.dirname(manifestPath),m.root));
  const names=new Set(), physicalNames=new Set();
  let policy;
  for (const f of m.files) {
    fields(f,['path','sha256'],[],'bundle entry'); relativeName(f.path);
    if (typeof f.sha256!=='string' || !digestPattern.test(f.sha256) || names.has(f.path)) throw Error('Invalid or duplicate manifest entry: '+f.path);
    names.add(f.path);
    const p=await physical(root,path.join(root,f.path));
    const key=process.platform==='win32'?p.toLowerCase():p;
    if (path.relative(p,manifestPath)==='' || physicalNames.has(key)) throw Error('Circular or aliased manifest entry: '+f.path);
    physicalNames.add(key);
    const bytes=await fileBytes(p);
    if (sha(bytes)!==f.sha256) throw new Missing('Bundle digest mismatch: '+f.path);
    if (runtimeModules.has(f.path) && path.relative(runtimeRoot,root)!=='' && sha(await fileBytes(path.join(runtimeRoot,f.path)))!==f.sha256)
      throw new Missing('Running checker differs from the selected bundle: '+f.path);
    if (['package.json','.codex-plugin/plugin.json','.claude-plugin/plugin.json'].includes(f.path)) {
      const pkg=JSON.parse(utf8(bytes));
      if (pkg.name!=='repo-governance' || pkg.version!==m.version) throw new Missing('Package or adapter release differs: '+f.path);
    }
    if (f.path===policyPath) policy=JSON.parse(utf8(bytes));
  }
  for (const name of requiredBundleFiles) if (!names.has(name)) throw new Missing('Required resource missing from bundle: '+name);
  return {policy: validatePolicy(policy, m.version), product: await readProduct(cwd, context, check, seen)};
}

export async function loadSourceCriteria({ context, check }, seen) {
  const root = await realpath(runtimeRoot);
  const source = await physical(root, path.join(root, policyPath));
  const bytes = await fileBytes(source);
  seen.push(observed('source-policy', source, sha(bytes)));
  const policy = validatePolicy(JSON.parse(utf8(bytes)), rulesVersion);
  const product = await readProduct(path.resolve(context.repository ?? '.'), context, check, seen);
  return {policy, product};
}

function validatePolicy(policy, version) {
  fields(policy, ['schemaVersion', 'version', 'commitTypes'], ['nameCategories'], 'policy');
  const { commitTypes } = policy;
  if (policy.schemaVersion !== 1 || policy.version !== version || !Array.isArray(commitTypes) || !commitTypes.length
      || !commitTypes.every(type => typeof type === 'string' && /^[a-z]+$/.test(type))
      || new Set(commitTypes).size !== commitTypes.length)
    throw new Missing('Invalid policy vocabulary or version');
  return policy;
}

async function readProduct(cwd, { productPath, bundlePath }, check, seen) {
  if (!productPath) return;
  const p = await realpath(path.resolve(cwd, productPath));
  const bytes = await fileBytes(p);
  seen.push(observed('product', p, sha(bytes)));
  const input = JSON.parse(utf8(bytes));
  const product = productFrom(input, check, { legacyBundle: Boolean(bundlePath) });
  if (product.branchNameRule) {
    seen.push(observed('branch-name-rule', product.branchNameRule.source, sha(JSON.stringify(input.branchNameRule))));
  }
  return product;
}
async function git(repo,args,accepted=[0]) {
  const options={cwd:repo,encoding:'buffer',windowsHide:true,maxBuffer:64*1024*1024,
    env:{...(inputRuntime.getStore()?.gitEnvironment ?? process.env),GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'',GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1'}};
  try {
    const {stdout}=await exec('git',['-c','core.fsmonitor=false',...args],options);
    return {code:0,stdout};
  } catch(e) {
    if (typeof e.code==='number' && accepted.includes(e.code)) return {code:e.code,stdout:e.stdout};
    throw Error('git '+args[0]+' failed: '+String(e.stderr || e.message).trim());
  }
}
const gitLine=async(repo,args)=>utf8((await git(repo,args)).stdout).replace(/\r?\n$/,'');
async function repoRoot(ctx) {
  if (!ctx.repository) throw new Missing('context.repository is required to identify this candidate');
  const cwd=await realpath(ctx.repository);
  const root=await realpath(await gitLine(cwd,['rev-parse','--show-toplevel']));
  if (!inside(root,cwd)) throw Error('Git worktree does not contain the declared repository');
  return root;
}
async function resolveCommit(repo,ref,optional=false) {
  string(ref,'Git revision');
  if (ref.startsWith('-') || /[\x00-\x1f]/.test(ref)) throw Error('Invalid Git revision');
  const r=await git(repo,['rev-parse','--verify','--quiet','--end-of-options',ref+'^{commit}'],[0,1]);
  if (r.code===1) {if (optional) return null; throw new Missing('Cannot resolve commit: '+ref);}
  const oid=utf8(r.stdout).trim();
  if (!oidPattern.test(oid)) throw Error('Invalid resolved Git OID');
  return oid;
}
function baseFor(ctx, product) {
  return ctx.baseRef ?? product?.baseRef;
}
function sourcePath(root,input) {
  if (/[\x00-\x1f]/.test(input) || /^(?:\\\\|\/\/)/.test(input)) throw Error('Invalid file path');
  if (input.split(/[\\/]/).includes('..')) throw Error('Parent traversal is not a file source: '+input);
  const p=below(root,path.resolve(root,input));
  const rel=path.relative(root,p).split(path.sep).join('/');
  relativeName(rel);
  return p;
}
function relative(root,p) {return path.relative(root,p).split(path.sep).join('/');}
async function readMessage(root, source) {
  const requested = path.resolve(root, source.path);
  const message = path.resolve(root, await gitLine(root, ['rev-parse', '--path-format=absolute', '--git-path', 'COMMIT_EDITMSG']));
  if (path.relative(requested, message) === '') {
    if ((await lstat(message)).isSymbolicLink()) throw Error('Unexpected symbolic Git message file');
    return { path: message, bytes: await fileBytes(message) };
  }
  const actual = await physical(root, sourcePath(root, source.path));
  relativeName(relative(root, actual));
  return { path: actual, bytes: await fileBytes(actual) };
}

export async function readInput({check,sources,context},product,seen) {
  if (inputRuntime.getStore()?.remoteFile)
    throw Error('Remote file inspection requires one explicit file or README text candidate');
  const s=sources[0];
  if (s.kind==='text') {
    seen.push(observed('text',check,sha(s.text)));
    if (check!=='branch') return {text:s.text,target:check};
    const validRef=(await git(undefined,['check-ref-format','refs/heads/'+s.text],[0,1])).code===0;
    const baseRef=baseFor(context,product);
    let base=null, existing=null;
    if (context.repository && baseRef) {
      const root=await repoRoot(context);
      base=await resolveCommit(root,baseRef,true);
      if (base) seen.push(observed('base',root+'@'+baseRef,base));
      if (validRef) existing=await resolveCommit(root,'refs/heads/'+s.text,true);
      if (existing) seen.push(observed('existing-branch',root+'@refs/heads/'+s.text,existing));
      const worktrees=(await git(root,['worktree','list','--porcelain','-z'])).stdout;
      seen.push(observed('worktrees',root,sha(worktrees)));
    }
    return {text:s.text,target:check,validRef,base,existing};
  }
  if (s.kind==='pr') {
    const target='supplied PR #'+s.number;
    seen.push(observed('pr-head',target,s.headOid),observed('pr-base',target,s.baseOid),
      observed('pr-title',target,sha(s.title)),observed('pr-body',target,sha(s.body)));
    return {target,pr:s};
  }
  if (s.kind==='pr-create') {
    const headRepository = s.headRepository ?? s.repository;
    const headTarget = headRepository + '@' + s.headRef;
    const baseTarget = s.repository + '@' + s.baseRef;
    const sameRepository = headRepository.toLowerCase() === s.repository.toLowerCase();
    const target = sameRepository
      ? 'https://github.com/' + s.repository + '/compare/' + encodeURIComponent(s.baseRef) + '...' + encodeURIComponent(s.headRef)
      : baseTarget + '...' + headTarget;
    seen.push(observed('pr-head',headTarget,s.headOid),observed('pr-base',baseTarget,s.baseOid),
      observed('pr-title',target,sha(s.title)),observed('pr-body',target,sha(s.body)),observed('pr-draft',target,sha(JSON.stringify(s.draft))));
    return {target,pr:s};
  }
  const root = await repoRoot(context);
  const file = await readMessage(root, s);
  seen.push(observed('file', file.path, sha(file.bytes)));
  return { text: utf8(file.bytes).replace(/^\uFEFF/, ''), target: file.path, root };
}
