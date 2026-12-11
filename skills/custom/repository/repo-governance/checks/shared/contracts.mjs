export const rulesVersion = '0.2.0';
export const checks = Object.freeze({
  'commit-message': ['text', 'file'], branch: ['text'], 'pull-request': ['pr', 'pr-create']
});
export const digestPattern = /^[0-9a-f]{64}$/;
export const oidPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
export const readmePath = name => /(?:^|[\\/])readme(?:\.(?:md|markdown))?$/i.test(name);
export class Missing extends Error {}

export function fields(object, required, optional = [], label = 'input') {
  if (!object || typeof object !== 'object' || Array.isArray(object)) throw Error(label + ' must be an object');
  if (optional) {
    for (const key of Object.keys(object)) {
      if (!required.includes(key) && !optional.includes(key)) throw Error(label + ': unknown field ' + key);
    }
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
const sourceKeys = {text:['text'], file:['path'], pr:['number','headOid','baseOid','title','body'],
  'pr-create':['repository','headRef','baseRef','headOid','baseOid','title','body','draft']};

function creationRef(value) {
  return value.startsWith('refs/heads/') && value.length > 'refs/heads/'.length
    && !/[\x00-\x20\x7f~^:?*\[\\]/.test(value) && !value.includes('..') && !value.includes('@{') && !value.endsWith('.')
    && value.split('/').every(part => part && !part.startsWith('.') && !part.endsWith('.lock'));
}

export function requestFrom(value, argv, defaultBundlePath, { source = false, allowMissingBundle = false } = {}) {
  fields(value, ['schemaVersion','operation','check','sources','context'], [], 'request');
  if (value.schemaVersion !== 3 || value.operation !== 'check' || typeof value.check !== 'string' || !Object.hasOwn(checks, value.check))
    throw Error('Expected schemaVersion 3, operation check and a supported check');
  fields(value.context, [], ['repository','bundlePath','productPath','baseRef'], 'context');
  const context = {...value.context};
  const flags = new Map([['--bundle','bundlePath'], ['--repository','repository'], ['--product','productPath']]);
  for (let i=0; i<argv.length; i+=2) {
    const key = flags.get(argv[i]);
    if (!key || !argv[i+1] || argv[i+1].startsWith('--') || Object.hasOwn(context,key))
      throw Error('Unknown, duplicate or incomplete option: ' + argv[i]);
    context[key]=argv[i+1];
  }
  for (const [key, val] of Object.entries(context)) string(val, key);
  if (source && context.bundlePath) {
    throw Error('Use the bundle checker (scripts/check.mjs) with context.bundlePath or --bundle.');
  }
  if (!source && !context.bundlePath) {
    if (defaultBundlePath) context.bundlePath = defaultBundlePath;
    else if (!allowMissingBundle) throw new Missing('Missing context.bundlePath or --bundle');
  }
  if (!Array.isArray(value.sources)) throw Error('sources must be an array');
  if (!value.sources.length) throw new Missing('At least one source is required');
  for (const s of value.sources) {
    if (!s || !checks[value.check].includes(s.kind)) throw Error('Unsupported source kind for ' + value.check);
    const required = sourceKeys[s.kind];
    const optional = s.kind === 'pr-create' ? ['headRepository'] : [];
    fields(s, ['kind', ...required], optional, s.kind);
    for (const key of [...required, ...optional.filter(key => Object.hasOwn(s, key))]) {
      if (key === 'number') {
        if (!Number.isSafeInteger(s.number) || s.number < 1) throw Error('Invalid PR number');
      } else if (key === 'draft') {
        if (typeof s.draft !== 'boolean') throw Error('Invalid PR draft stage');
      } else {
        string(s[key], key, {empty:['text','title','body'].includes(key)});
        if (key.endsWith('Oid') && !oidPattern.test(s[key])) throw Error('Expected full Git OID: ' + key);
        if ((key === 'repository' || key === 'headRepository') && (!/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+$/.test(s[key])
            || ['.', '..'].includes(s[key].split('/')[1]))) throw Error('Expected a GitHub owner/repo: ' + key);
        if (s.kind === 'pr-create' && key.endsWith('Ref') && !creationRef(s[key])) throw Error('Expected a full Git branch ref: ' + key);
      }
    }
  }
  if (value.sources.length !== 1) throw Error('Expected one source');
  return {...value,context};
}

function contractEvidence(value, label) {
  for (const key of ['source', 'scope', 'expires']) {
    string(value[key], label + '.' + key);
    if (/[\x00-\x1f\x7f\u2028\u2029]/u.test(value[key])) throw Error('Invalid ' + label + '.' + key);
  }
}

function branchProduct(product) {
  const selected = {};
  if ('baseRef' in product) selected.baseRef = string(product.baseRef, 'product.baseRef');
  if ('branchNamespace' in product) {
    const namespace = product.branchNamespace;
    fields(namespace, ['prefix', 'source', 'scope', 'expires'], ['kind'], 'product.branchNamespace');
    string(namespace.prefix, 'product.branchNamespace.prefix');
    contractEvidence(namespace, 'product.branchNamespace');
    if ('kind' in namespace && !['host', 'automation'].includes(namespace.kind))
      throw Error('product.branchNamespace.kind must be host or automation');
    if (!namespace.prefix.endsWith('/') || /[\s\x00-\x1f\x7f]/u.test(namespace.prefix))
      throw Error('product.branchNamespace.prefix must be an exact prefix with its final slash');
    selected.branchNamespace = namespace;
  }
  if ('branchNameRule' in product) {
    const rule = product.branchNameRule;
    fields(rule, ['source', 'pattern'], [], 'product.branchNameRule');
    string(rule.source, 'product.branchNameRule.source');
    string(rule.pattern, 'product.branchNameRule.pattern');
    let expression;
    try {
      expression = new RegExp(rule.pattern, 'u');
    } catch (error) {
      throw Error('Invalid product.branchNameRule.pattern: ' + error.message);
    }
    selected.branchNameRule = { source: rule.source, pattern: `^(?:${expression.source})(?![\\s\\S])` };
  }
  return selected;
}

export function productFrom(product, check, { legacyBundle = false } = {}) {
  fields(product, ['schemaVersion'], null, 'product');
  if (product.schemaVersion !== 1) throw new Missing('Unsupported product schemaVersion (expected 1)');
  if (legacyBundle && 'bundle' in product) {
    fields(product.bundle, ['version','sha256'], [], 'product.bundle');
    string(product.bundle.version, 'product.bundle.version');
    if (typeof product.bundle.sha256 !== 'string' || !digestPattern.test(product.bundle.sha256))
      throw Error('Invalid product.bundle.sha256');
  }
  if (check === 'branch') return branchProduct(product);
  if (check === 'commit-message' && 'commitConvention' in product) {
    const convention=product.commitConvention;
    fields(convention,['style','areas','source','scope','expires'],[],'product.commitConvention');
    if (convention.style!=='upstream-area') throw Error('product.commitConvention.style must be upstream-area');
    if (!Array.isArray(convention.areas) || !convention.areas.length
        || convention.areas.some(area=>typeof area!=='string' || !/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(area) || /[\s\x00-\x1f\x7f]/u.test(area))
        || new Set(convention.areas).size!==convention.areas.length)
      throw Error('Upstream commit areas must be unique literal identifiers.');
    contractEvidence(convention, 'product.commitConvention');
    return { commitConvention: convention };
  }
  return {};
}
