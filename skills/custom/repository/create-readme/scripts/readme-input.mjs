import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, realpath, stat, lstat } from 'node:fs/promises';
import path from 'node:path';
import { AsyncLocalStorage } from 'node:async_hooks';

const oidPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const readmePath = name => /(?:^|[\\/])readme(?:\.(?:md|markdown))?$/i.test(name);
export class Missing extends Error {}

export function fields(object, required, optional = [], label = 'input') {
  if (!object || typeof object !== 'object' || Array.isArray(object)) throw Error(label + ' must be an object');
  for (const key of Object.keys(object)) {
    if (![...required, ...optional].includes(key)) throw Error(label + ': unknown field ' + key);
  }
  for (const key of required) if (!Object.hasOwn(object, key)) throw new Missing(label + ': missing ' + key);
}
export function string(value, label, {empty = false} = {}) {
  if (typeof value !== 'string' || (!empty && !value.trim()) || value.includes('\0')) throw Error('Invalid ' + label);
  return value;
}
export function relativeName(value) {
  string(value, 'relative path');
  if (/[\\:\x00-\x1f]/.test(value) || value.split('/').some(part =>
    !part || part === '.' || part === '..' || part.toLowerCase() === '.git' || /[. ]$/.test(part)))
    throw Error('Expected a portable relative path: ' + value);
  return value;
}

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

function sourcePath(root,input) {
  if (/[\x00-\x1f]/.test(input) || /^(?:\\\\|\/\/)/.test(input)) throw Error('Invalid file path');
  if (input.split(/[\\/]/).includes('..')) throw Error('Parent traversal is not a file source: '+input);
  const p=below(root,path.resolve(root,input));
  const rel=path.relative(root,p).split(path.sep).join('/');
  relativeName(rel);
  return p;
}
function relative(root,p) {return path.relative(root,p).split(path.sep).join('/');}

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
  return cachedSnapshot(JSON.stringify(['readme-index',root,comparison]),seen,async records=>{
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

async function gitBlob(root,name,entry) {
  if (!['100644','100755','120000'].includes(entry.mode)) throw new Missing('Candidate is not a readable Git blob: '+name);
  const blob=(await git(root,['cat-file','blob',entry.oid])).stdout;
  const computed=createHash(entry.oid.length===64?'sha256':'sha1').update('blob '+blob.length+'\0').update(blob).digest('hex');
  if (computed!==entry.oid) throw Error('Git blob identity mismatch: '+name);
  return blob;
}
async function candidateBlob(root,name,entry,seen) {
  const bytes=await gitBlob(root,name,entry);
  seen.push(observed('blob',path.join(root,name),entry.oid));
  return readmePath(name)?{name,bytes}:{name};
}

function gitPathFrom(directory,name) {
  if (path.posix.isAbsolute(name) || /[\\:\x00-\x1f]/.test(name)) throw Error('Expected a relative Git link target: '+name);
  const resolved=path.posix.normalize(path.posix.join(directory,name)).replace(/\/$/,'');
  return resolved==='.' || resolved===''?'':relativeName(resolved);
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

function snapshotLinks(root,entries,knownBytes=new Map(),incoming) {
  const entryAt=name=>name===incoming?{mode:'100644'}:entries.get(name);
  async function blob(name) {
    if (!knownBytes.has(name)) knownBytes.set(name,await gitBlob(root,name,entries.get(name)));
    return knownBytes.get(name);
  }
  return {
    async resolveLink(_root,from,link) {
      let name=gitPathFrom(path.posix.dirname(relative(root,from)),link);
      const followed=new Set();
      while (name) {
        const symlink=[...parentPaths(name),name].find(candidate=>entryAt(candidate)?.mode==='120000');
        if (!symlink) break;
        if (followed.size===40 || followed.has(symlink)) throw new Missing('Cannot resolve Git symbolic link: '+symlink);
        followed.add(symlink);
        const target=gitPathFrom(path.posix.dirname(symlink),utf8(await blob(symlink)));
        const suffix=name.slice(symlink.length+1);
        name=suffix?gitPathFrom(target,suffix):target;
      }
      const entry=entryAt(name);
      if (!entry && !gitDirectory(entries,name)) return null;
      return {path:path.join(root,name),isFile:regularBlob(entry)};
    },
    async readLink(file,seen) {
      const name=relative(root,file);
      const bytes=await blob(name);
      seen.push(observed('linked-file',file,sha(bytes)));
      return utf8(bytes);
    }
  };
}

function stagedReadme(root,{entries,files}) {
  const documents=[], knownBytes=new Map();
  for (const {name,bytes} of files) {
    if (bytes===undefined) continue;
    if (!regularBlob(entries.get(name))) throw new Missing('Staged README must be a regular Git blob: '+name);
    const target=path.join(root,relativeName(name));
    documents.push({text:utf8(bytes).replace(/^\uFEFF/,''),target,root});
    knownBytes.set(name,bytes);
  }
  return {target:root,documents,...snapshotLinks(root,entries,knownBytes)};
}

async function remoteFileInput(root,source,remote,seen) {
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
  const target=path.join(root,name), bytes=Buffer.from(source.text);
  seen.push(observed('text',target,sha(bytes)));
  return {target,root,text:utf8(bytes),...snapshotLinks(root,entries,new Map([[name,bytes]]),name)};
}

export async function readInput({ sources: [source], context }, seen) {
  const remote = inputRuntime.getStore()?.remoteFile;
  if (remote) {
    if (source.kind !== 'text') throw Error('Remote file inspection requires one explicit file or README text candidate');
    return remoteFileInput(await repoRoot(context), source, remote, seen);
  }
  if (source.kind === 'index') {
    const root = await repoRoot(context);
    return stagedReadme(root, await indexSnapshot(root, seen));
  }
  if (source.kind === 'text') {
    if (!context.repository) {
      seen.push(observed('text', 'readme', sha(source.text)));
      return { text: source.text, target: 'readme' };
    }
    const root = await realpath(context.repository);
    if (!(await stat(root)).isDirectory()) throw Error('README context.repository must identify its root directory');
    const target = source.path === undefined ? path.join(root, 'README.md')
      : await physical(root, sourcePath(root, source.path), { allowNew: true });
    relativeName(relative(root, target));
    seen.push(observed('text', target, sha(source.text)));
    return { text: source.text, target, root };
  }
  if (!context.repository) throw new Missing('context.repository is required to identify this candidate');
  const root = await realpath(context.repository);
  const target = await physical(root, sourcePath(root, source.path));
  relativeName(relative(root, target));
  const bytes = await fileBytes(target);
  seen.push(observed('file', target, sha(bytes)));
  return { text: utf8(bytes).replace(/^\uFEFF/, ''), target, root };
}

export async function linkFile(root,from,link) {
  const candidate=below(root,path.resolve(path.dirname(from),link));
  if (candidate!==root) relativeName(relative(root,candidate));
  try {
    const p=await physical(root,candidate);
    if (p!==root) relativeName(relative(root,p));
    const st=await stat(p);
    return {path:p,isFile:st.isFile()};
  } catch(e) {if (e.code==='ENOENT' || e.code==='ENOTDIR') return null; throw e;}
}
export async function linkDocument(file,seen) {
  const bytes=await fileBytes(file);
  seen.push(observed('linked-file',file,sha(bytes)));
  return utf8(bytes);
}
