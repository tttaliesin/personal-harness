import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFileSync } from 'node:fs';
import { readFile, realpath, stat, lstat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AsyncLocalStorage } from 'node:async_hooks';

const rulesVersion = '0.2.0';
const check = 'file-scope';
const ruleId = 'K7';
const exitCodes = { pass: 0, error: 1, violation: 2, 'needs-context': 3 };
const oidPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
class Missing extends Error {}

function fields(object, required, optional = [], label = 'input') {
  if (!object || typeof object !== 'object' || Array.isArray(object)) throw Error(label + ' must be an object');
  if (optional) {
    for (const key of Object.keys(object)) {
      if (!required.includes(key) && !optional.includes(key)) throw Error(label + ': unknown field ' + key);
    }
  }
  for (const key of required) if (!Object.hasOwn(object, key)) throw new Missing(label + ': missing ' + key);
}
function string(value, label) {
  if (typeof value !== 'string' || !value.trim() || value.includes('\0')) throw Error('Invalid ' + label);
  return value;
}
function relativeName(value) {
  string(value, 'relative path');
  if (/[\\:\x00-\x1f]/.test(value) || value.split('/').some(part =>
    !part || part === '.' || part === '..' || part.toLowerCase() === '.git' || /[. ]$/.test(part)))
    throw Error('Expected a portable relative path: ' + value);
  return value;
}

const sourceKeys = { file: ['path'], index: [], revision: ['revision'] };

function requestFrom(value, argv, compatibility, requireBundle) {
  if (value && typeof value === 'object' && !Array.isArray(value)
      && Object.hasOwn(value, 'check') && value.check !== check) {
    throw Error('This checker accepts only ' + check);
  }
  fields(value, ['schemaVersion','operation','sources','context'], ['check'], 'request');
  if (value.schemaVersion !== 3 || value.operation !== 'check') {
    throw Error('Expected schemaVersion 3, operation check and a supported check');
  }
  const contextFields = compatibility ? ['repository','bundlePath','productPath','baseRef'] : ['repository','productPath','baseRef'];
  fields(value.context, [], contextFields, 'context');
  const context = { ...value.context };
  const flags = new Map([['--bundle','bundlePath'], ['--repository','repository'], ['--product','productPath']]);
  for (let i=0; i<argv.length; i+=2) {
    const key = flags.get(argv[i]);
    if (!contextFields.includes(key) || !argv[i+1] || argv[i+1].startsWith('--') || Object.hasOwn(context,key))
      throw Error('Unknown, duplicate or incomplete option: ' + argv[i]);
    context[key]=argv[i+1];
  }
  for (const [key, value] of Object.entries(context)) string(value, key);
  if (compatibility && requireBundle && !context.bundlePath) throw new Missing('Missing context.bundlePath or --bundle');
  if (!Array.isArray(value.sources)) throw Error('sources must be an array');
  if (!value.sources.length) throw new Missing('At least one source is required');
  for (const source of value.sources) {
    if (!source || typeof source.kind !== 'string' || !Object.hasOwn(sourceKeys, source.kind)) {
      throw Error('Unsupported source kind for ' + check);
    }
    const keys = sourceKeys[source.kind];
    fields(source, ['kind', ...keys], [], source.kind);
    for (const key of keys) string(source[key], key);
  }
  if (value.sources.length !== 1 && !value.sources.every(source => source.kind === 'file')) {
    throw Error('Expected one source or a file-scope list of files');
  }
  return { sources: value.sources, context };
}

const exec = promisify(execFile);
const inputRuntime = new AsyncLocalStorage();
function withInputRuntime(runtime, run) {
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

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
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
async function physical(root,target,{allowNew=false}={}) {
  below(root,target);
  let dest=root;
  for (const part of path.relative(root,target).split(path.sep).filter(Boolean)) {
    dest=path.join(dest,part);
    let entry;
    try {entry=await lstat(dest);} catch(e) {if (allowNew && e.code==='ENOENT') continue; throw e;}
    if (entry.isSymbolicLink()) dest=below(root,await realpath(dest));
  }
  return dest;
}

async function loadProduct(context, seen) {
  if (!context.productPath) return undefined;
  const cwd = path.resolve(context.repository ?? '.');
  const productPath = await realpath(path.resolve(cwd, context.productPath));
  const bytes = await fileBytes(productPath);
  seen.push(observed('product', productPath, sha(bytes)));
  return productFrom(JSON.parse(utf8(bytes)));
}

function productFrom(product) {
  fields(product, ['schemaVersion'], null, 'product');
  if (product.schemaVersion !== 1) throw new Missing('Unsupported product schemaVersion (expected 1)');
  const { baseRef, outputBoundaries = [] } = product;
  if (baseRef !== undefined) string(baseRef, 'product.baseRef');
  if (!Array.isArray(outputBoundaries)) throw Error('outputBoundaries must be an array');
  return {
    baseRef,
    outputBoundaries: outputBoundaries.map(boundary => {
      fields(boundary, ['path'], null, 'output boundary');
      relativeName(string(boundary.path, 'output boundary path').replace(/\/$/, ''));
      return { path: boundary.path };
    }),
  };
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
const zparts=b=>b.length?utf8(b).split('\0').slice(0,-1):[];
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
function compareKey(p) {return process.platform==='win32'?p.toLowerCase():p;}
function under(name,dir) {
  const n=compareKey(name), d=compareKey(dir);
  return n===d || n.startsWith(d+'/');
}
async function pathFacts(root,source,boundaries,seen) {
  const lexical=sourcePath(root,source.path);
  const actual=await physical(root,lexical,{allowNew:true});
  const name=relativeName(relative(root,actual));
  const requested=relative(root,lexical);
  const match=p=>boundaries.some(b=>under(p,b));
  const tracked=zparts((await git(root,['--literal-pathspecs','ls-files','-z','--',name])).stdout);
  if (match(name) && !tracked.length && name.includes('/')) {
    const ancestors=name.split('/').slice(0,-1).map((_,i)=>name.split('/').slice(0,i+1).join('/'));
    const parents=zparts((await git(root,['--literal-pathspecs','ls-files','-z','--',...ancestors])).stdout);
    if (parents.some(p=>ancestors.includes(p))) tracked.push(name);
  }
  const ignore=await git(root,['check-ignore','--no-index','-q','--',name],[0,1]);
  let exists=false;
  try {
    const st=await stat(actual);
    if (!st.isFile()) throw Error('File target is not a regular file: '+actual);
    const b=await fileBytes(actual); seen.push(observed('file',actual,sha(b))); exists=true;
  } catch(e) { if (e.code!=='ENOENT') throw e; }
  const result={name,requested,output:match(name),aliasedBoundary:match(name)!==match(requested),
    tracked:tracked.length>0,ignored:ignore.code===0,exists};
  seen.push(observed('path-state',actual,sha(JSON.stringify(result))));
  return result;
}
const rawDiffOptions=['--raw','--no-abbrev','--no-ext-diff','--no-textconv','--no-renames','--ignore-submodules=none','-z'];
const regularBlob = entry => entry?.mode==='100644' || entry?.mode==='100755';

function rawChanges(raw) {
  const rows=zparts(raw), files=[];
  for (let i=0;i<rows.length;i+=2) {
    const m=/^:\d+ (\d+) ([0-9a-f]+) ([0-9a-f]+) ([AMDT])$/.exec(rows[i]);
    if (!m || !rows[i+1] || !oidPattern.test(m[2]) || !oidPattern.test(m[3]))
      throw new Missing('Unsupported Git change or unresolved candidate: '+(rows[i+1] ?? 'unknown path'));
    files.push({name:rows[i+1],previous:m[2],status:m[4],entry:{mode:m[1],oid:m[3]}});
  }
  return files;
}

async function treeEntries(root,revision) {
  const raw=(await git(root,['ls-tree','-r','--full-tree','-z',revision])).stdout;
  const entries=new Map();
  for (const row of zparts(raw)) {
    const m=/^(\d+) (?:blob|commit) ([0-9a-f]+)\t([\s\S]+)$/.exec(row);
    if (!m || !oidPattern.test(m[2])) throw Error('Malformed Git tree record');
    entries.set(m[3],{mode:m[1],oid:m[2]});
  }
  return entries;
}

async function cachedSnapshot(key,seen,capture) {
  const cache=inputRuntime.getStore()?.snapshotCache;
  if (cache?.has(key)) {
    const {snapshot,records}=cache.get(key);
    for (const record of records) seen.push(record);
    return snapshot;
  }
  const records=[];
  try {
    const snapshot=await capture(records);
    cache?.set(key,{snapshot,records});
    return snapshot;
  } finally {
    for (const record of records) seen.push(record);
  }
}

async function indexSnapshot(root,seen) {
  const comparison=inputRuntime.getStore()?.indexComparison ?? 'head';
  return cachedSnapshot(JSON.stringify(['file-scope-index',root,comparison]),seen,async records=>{
    const head=await resolveCommit(root,'HEAD',true);
    if (comparison==='amend' && !head) throw new Missing('Amend requires an existing HEAD commit.');
    if (head) records.push(observed(comparison==='head'?'parent':'head',root,head));
    let parents=head?[head]:[];
    if (comparison==='amend') {
      const headers=(await git(root,['cat-file','commit',head])).stdout.toString('latin1').split('\n\n',1)[0];
      parents=[...headers.matchAll(/^parent ([0-9a-f]+)$/gm)].map(match=>match[1]);
      for (const parent of parents) {
        if (!oidPattern.test(parent)) throw Error('Invalid amended parent identity');
        await resolveCommit(root,parent);
        records.push(observed('parent',root+'@'+head,parent));
      }
    }

    const objectFormat=await gitLine(root,['rev-parse','--show-object-format']);
    if (!['sha1','sha256'].includes(objectFormat)) throw Error('Unsupported Git object format');
    // Diff against Git's intrinsic empty tree to capture all committable index entries in one read.
    // Intent-to-add paths remain working drafts, so they are absent from this snapshot.
    const empty=createHash(objectFormat).update('tree 0\0').digest('hex');
    const raw=(await git(root,['diff','--cached','--ita-invisible-in-index',...rawDiffOptions,empty,'--'])).stdout;
    const indexPath=path.resolve(root,await gitLine(root,['rev-parse','--path-format=absolute','--git-path','index']));
    records.push(observed('index',indexPath,sha(raw)));
    const entries=new Map();
    for (const {name,status,entry} of rawChanges(raw)) {
      if (status!=='A' || entries.has(name)) throw new Missing('Cannot identify a complete staged tree: '+name);
      entries.set(name,entry);
    }

    const bases=[];
    for (const parent of parents) bases.push(await treeEntries(root,parent));
    const removed=new Map();
    for (const base of bases) {
      for (const [name,entry] of base) if (!entries.has(name)) removed.set(name,entry);
    }
    for (const [name,entry] of removed) records.push(observed('removed-blob',path.join(root,name),entry.oid));
    const files=[];
    for (const [name,entry] of entries) {
      if (bases.length && bases.every(base=>{
        const prior=base.get(name);
        return prior?.mode===entry.mode && prior.oid===entry.oid;
      })) continue;
      files.push(await candidateBlob(root,name,entry,records));
    }
    return {entries,files};
  });
}

async function revisionCandidates(root,source,ctx,product,seen) {
  const oid=await resolveCommit(root,source.revision);
  seen.push(observed('revision',root+'@'+source.revision,oid));
  const baseRef=baseFor(ctx,product);
  const base=await resolveCommit(root,baseRef ?? oid+'^1',!baseRef);
  if (!base && !baseRef) {
    const headers=(await git(root,['cat-file','commit',oid])).stdout.toString('latin1').split('\n\n',1)[0];
    if (/^parent /m.test(headers)) throw new Missing('Parent of the selected revision is unavailable; supply its comparison base.');
  }
  if (base) seen.push(observed('base',root+'@'+(baseRef ?? oid+'^1'),base));
  const args=base?['diff',...rawDiffOptions,base,oid,'--']:['diff-tree','--root','-r','--no-commit-id',...rawDiffOptions,oid,'--'];
  const files=[];
  for (const {name,previous,status,entry} of rawChanges((await git(root,args)).stdout)) {
    if (status==='D') seen.push(observed('removed-blob',path.join(root,name),previous));
    else files.push(await candidateBlob(root,name,entry,seen));
  }
  return files;
}

async function gitBlob(root,name,entry) {
  if (!['100644','100755','120000'].includes(entry.mode)) throw new Missing('Candidate is not a readable Git blob: '+name);
  const blob=(await git(root,['cat-file','blob',entry.oid])).stdout;
  const computed=createHash(entry.oid.length===64?'sha256':'sha1').update('blob '+blob.length+'\0').update(blob).digest('hex');
  if (computed!==entry.oid) throw Error('Git blob identity mismatch: '+name);
  return blob;
}
async function candidateBlob(root,name,entry,seen) {
  await gitBlob(root,name,entry);
  seen.push(observed('blob',path.join(root,name),entry.oid));
  return {name};
}

function parentPaths(name) {
  const parts=name.split('/');
  return parts.slice(0,-1).map((_,index)=>parts.slice(0,index+1).join('/'));
}

function gitDirectory(entries,name) {
  if (!name) return true;
  for (const candidate of entries.keys()) if (candidate.startsWith(name+'/')) return true;
  return false;
}

async function remoteFileInput(root,source,remote,boundaries,seen) {
  const name=relativeName(source.path);
  const entries=await cachedSnapshot(JSON.stringify(['revision',root,remote.revision]),seen,async records=>{
    const revision=await resolveCommit(root,remote.revision);
    if (revision!==remote.revision) throw new Missing('Remote branch candidate must identify a commit directly.');
    records.push(observed('revision',root+'@'+revision,revision));
    return treeEntries(root,revision);
  });
  const previous=entries.get(name);
  if (remote.operation==='update') {
    if (!regularBlob(previous) || previous.oid!==remote.expectedBlob)
      throw new Missing('The target branch does not contain the expected current file blob: '+name);
    seen.push(observed('existing-blob',path.join(root,name),previous.oid));
  } else if (previous || gitDirectory(entries,name) || parentPaths(name).some(parent=>entries.has(parent))) {
    throw new Missing('The target branch does not have a vacant file path: '+name);
  }
  return {kind:'revision',files:[{name,output:boundaries.some(boundary=>under(name,boundary))}]};
}

async function readInput({sources,context}, product, seen) {
  const source = sources[0];
  const boundaries = (product?.outputBoundaries ?? []).map(boundary => boundary.path.replace(/\/$/,''));
  const remote = inputRuntime.getStore()?.remoteFile;
  if (remote && (source.kind !== 'file' || sources.length !== 1)) {
    throw Error('Remote file inspection requires one explicit file or README text candidate');
  }
  const root = await repoRoot(context);
  if (remote) return remoteFileInput(root, source, remote, boundaries, seen);
  if (source.kind === 'file') {
    const files = [];
    for (const file of sources) files.push(await pathFacts(root, file, boundaries, seen));
    if (new Set(files.map(file => compareKey(file.name))).size !== files.length) throw Error('Duplicate or aliased file source');
    return { kind: 'file', files };
  }
  const files = source.kind === 'index'
    ? (await indexSnapshot(root, seen)).files
    : await revisionCandidates(root, source, context, product, seen);
  return {
    kind: source.kind,
    files: files.map(({name}) => ({ name, output: boundaries.some(boundary => under(name, boundary)) })),
  };
}

function fileScope({kind,files},violation) {
  for (const f of files) {
    if (kind!=='file') {
      if (f.output) violation('included-output','Declared local output is part of the Git candidate.',f.name);
      continue;
    }
    if (f.aliasedBoundary) violation('aliased-boundary','Resolving the path changes its declared output boundary.',f.requested);
    if (f.output && f.tracked) violation('tracked-output','Local output collides with a tracked candidate.',f.name);
    if (f.output && !f.ignored) violation('unignored-output','The declared local output is not effectively ignored.',f.name);
  }
}

export async function runCheck(requestText, argv = [], runtime = {}, legacyCriteria, { requireBundle = true } = {}) {
  const result = {
    schemaVersion: 3, rulesVersion: 'unavailable', check: 'unknown', scope: 'mechanical', decision: 'pass',
    observed: [], findings: [], semanticChecks: [],
  };
  try {
    await withInputRuntime(runtime, async () => {
      const json = JSON.parse(requestText);
      result.check = check;
      result.semanticChecks = [{
        ruleId,
        question: 'Who uses this file, and does that use require keeping it with the repository version? Recommend a local location for personal or generated material.',
        requiredEvidence: [
          'actual contents and their product or local consumer',
          'staged files and any declared local output boundary',
        ],
      }];
      const request = requestFrom(json, argv, legacyCriteria !== undefined, requireBundle);
      const product = legacyCriteria === undefined
        ? await loadProduct(request.context, result.observed)
        : (await legacyCriteria(request.context, result.observed)).product;
      result.rulesVersion = rulesVersion;
      const input = await readInput(request, product, result.observed);
      fileScope(input, (code, message, target) => {
        result.findings.push({ ruleId, code, message, target });
        result.decision = 'violation';
      });
    });
  } catch (error) {
    const missing = error instanceof Missing || error?.code === 'ENOENT';
    if (result.decision !== 'violation') result.decision = missing ? 'needs-context' : 'error';
    result.findings.push({
      ruleId: result.semanticChecks[0]?.ruleId ?? 'contract', code: missing ? 'required-input' : 'check-error',
      message: error?.message ?? String(error), target: result.check,
    });
  }
  return { line: JSON.stringify(result) + '\n', exitCode: exitCodes[result.decision] };
}

async function isCliEntry() {
  if (!process.argv[1]) return false;
  // A skills CLI installation may expose the skill directory through a symlink.
  const entry = await realpath(process.argv[1]).catch(() => undefined);
  return entry !== undefined && path.relative(entry, await realpath(fileURLToPath(import.meta.url))) === '';
}

if (import.meta.main ?? await isCliEntry()) {
  const result = await runCheck(readFileSync(0, 'utf8'), process.argv.slice(2));
  process.stdout.write(result.line);
  process.exitCode = result.exitCode;
}
