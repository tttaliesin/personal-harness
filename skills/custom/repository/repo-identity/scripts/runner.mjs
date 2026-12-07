import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const rulesVersion = '0.2.0';
const exitCodes = { pass: 0, error: 1, violation: 2, 'needs-context': 3 };
const sha = (value) => createHash('sha256').update(value).digest('hex');
const skillRoot = fileURLToPath(new URL('../', import.meta.url));
const policyFile = fileURLToPath(new URL('../assets/policy.json', import.meta.url));

class Missing extends Error {}

function fields(value, required, optional, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(label + ' must be an object');
  for (const key of required) {
    if (!Object.hasOwn(value, key)) throw new Missing(label + ': missing ' + key);
  }
  if (optional) {
    for (const key of Object.keys(value)) {
      if (!required.includes(key) && !optional.includes(key)) throw Error(label + ': unknown field ' + key);
    }
  }
}

function string(value, label, { empty = false } = {}) {
  if (typeof value !== 'string' || (!empty && !value.trim()) || value.includes('\0')) throw Error('Invalid ' + label);
}

function readRequest(value, argv, criterion) {
  fields(value, ['schemaVersion', 'operation', 'check', 'sources', 'context'], [], 'request');
  if (value.schemaVersion !== 3 || value.operation !== 'check' || !criterion) {
    throw Error('Expected schemaVersion 3, operation check and check name or description');
  }

  fields(value.context, [], ['repository', 'productPath', 'bundlePath', 'baseRef', 'repositoryNameRule'], 'context');
  const context = { ...value.context };
  const flags = new Map([['--repository', 'repository'], ['--product', 'productPath'], ['--bundle', 'bundlePath']]);
  for (let i = 0; i < argv.length; i += 2) {
    const key = flags.get(argv[i]);
    const argument = argv[i + 1];
    if (!key || !argument || argument.startsWith('--') || Object.hasOwn(context, key)) {
      throw Error('Unknown, duplicate or incomplete option: ' + argv[i]);
    }
    context[key] = argument;
  }
  for (const [key, val] of Object.entries(context)) {
    if (key !== 'repositoryNameRule') string(val, key);
  }
  if (context.bundlePath) throw new Missing('Use the checker shipped with the selected bundle.');

  if (!Array.isArray(value.sources)) throw Error('sources must be an array');
  if (!value.sources.length) throw new Missing('At least one source is required');
  if (value.sources.length !== 1) throw Error('Expected one source');
  const [source] = value.sources;
  if (source?.kind !== 'text') throw Error('Unsupported source kind for ' + value.check);
  fields(source, ['kind', 'text'], [], 'text');
  string(source.text, 'text', { empty: true });
  return { text: source.text, context };
}

async function readJson(file, kind, observed) {
  if (!(await stat(file)).isFile()) throw Error('Expected a regular file: ' + file);
  const bytes = await readFile(file);
  observed.push({ kind, target: file, digestOrOid: sha(bytes) });
  return JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes));
}

async function loadPolicy(observed) {
  const file = await realpath(policyFile);
  const location = relative(await realpath(skillRoot), file);
  if (isAbsolute(location) || location === '..' || location.startsWith('..' + sep)) {
    throw Error('Policy path is outside the skill folder');
  }
  const policy = await readJson(file, 'source-policy', observed);
  fields(policy, ['schemaVersion', 'version', 'nameCategories'], [], 'policy');
  const { nameCategories } = policy;
  if (policy.schemaVersion !== 1 || policy.version !== rulesVersion || !Array.isArray(nameCategories)
      || !nameCategories.length || !nameCategories.every(name => typeof name === 'string' && /^[a-z]+$/.test(name))
      || new Set(nameCategories).size !== nameCategories.length) {
    throw new Missing('Invalid policy vocabulary or version');
  }
  return policy;
}

async function loadProduct(context, kind, observed) {
  if (!context.productPath) return;
  const file = await realpath(resolve(context.repository ?? '.', context.productPath));
  const product = await readJson(file, 'product', observed);
  fields(product, ['schemaVersion'], null, 'product');
  if (product.schemaVersion !== 1) throw new Missing('Unsupported product schemaVersion (expected 1)');
  if (kind !== 'name') return;
  if (!Object.hasOwn(product, 'repositoryNameException')) return product;

  const exception = product.repositoryNameException;
  fields(exception, ['name', 'source', 'scope', 'expires'], [], 'repositoryNameException');
  string(exception.name, 'repositoryNameException.name');
  if (!/^[A-Za-z0-9_.-]+$/.test(exception.name) || ['.', '..'].includes(exception.name)) {
    throw Error('Repository name exceptions must identify one literal portable GitHub name.');
  }
  for (const key of ['source', 'scope', 'expires']) {
    string(exception[key], 'repositoryNameException.' + key);
    if (/[\x00-\x1f\x7f\u2028\u2029]/u.test(exception[key])) throw Error('Invalid repositoryNameException.' + key);
  }
  return product;
}

function selectRepositoryNameRule(context, product, observed) {
  const input = Object.hasOwn(context, 'repositoryNameRule') ? context : product;
  if (!input || !Object.hasOwn(input, 'repositoryNameRule')) return;
  const rule = input.repositoryNameRule;
  fields(rule, ['source', 'pattern'], [], 'repositoryNameRule');
  string(rule.source, 'repositoryNameRule.source');
  string(rule.pattern, 'repositoryNameRule.pattern');
  const expression = new RegExp(rule.pattern, 'u');
  const pattern = `^(?:${expression.source})(?![\\s\\S])`;
  observed.push({ kind: 'repository-name-rule', target: rule.source, digestOrOid: sha(JSON.stringify(rule)) });
  return { source: rule.source, pattern };
}

export async function runRequest(requestText, argv, checkFor, fixedCriterion) {
  const result = {
    schemaVersion: 3, rulesVersion: 'unavailable', check: fixedCriterion?.kind ?? 'unknown',
    scope: 'mechanical', decision: 'pass', observed: [], findings: [], semanticChecks: [],
  };
  try {
    let request = JSON.parse(requestText);
    const criterion = fixedCriterion ?? checkFor(request?.check);
    if (criterion) {
      const { kind, ruleId, question, requiredEvidence } = criterion;
      result.check = kind;
      result.semanticChecks = [{ ruleId, question, requiredEvidence }];
    }
    if (fixedCriterion && request && typeof request === 'object' && !Array.isArray(request)) {
      if (Object.hasOwn(request, 'check') && request.check !== fixedCriterion.kind) {
        throw Error('This checker accepts only ' + fixedCriterion.kind);
      }
      request = { ...request, check: fixedCriterion.kind };
    }
    const { text, context } = readRequest(request, argv, criterion);
    const policy = await loadPolicy(result.observed);
    const product = await loadProduct(context, criterion.kind, result.observed);
    const repositoryNameRule = criterion.kind === 'name' ? selectRepositoryNameRule(context, product, result.observed) : undefined;
    result.rulesVersion = rulesVersion;
    result.observed.push({ kind: 'text', target: criterion.kind, digestOrOid: sha(text) });
    criterion.evaluate({ text }, policy, {
      product,
      repositoryNameRule,
      violation(code, message) {
        result.decision = 'violation';
        result.findings.push({ ruleId: criterion.ruleId, code, message, target: criterion.kind });
      },
    });
  } catch (error) {
    const missing = error instanceof Missing || error.code === 'ENOENT';
    result.decision = missing ? 'needs-context' : 'error';
    result.findings.push({
      ruleId: result.semanticChecks[0]?.ruleId ?? 'contract',
      code: missing ? 'required-input' : 'check-error', message: error.message, target: result.check,
    });
  }
  return { line: JSON.stringify(result) + '\n', exitCode: exitCodes[result.decision] };
}

export async function runCli(moduleUrl, runCheck) {
  const entry = process.argv[1];
  if (entry && existsSync(entry) && relative(realpathSync(entry), fileURLToPath(moduleUrl)) === '') {
    const result = await runCheck(readFileSync(0, 'utf8'), process.argv.slice(2));
    process.stdout.write(result.line);
    process.exitCode = result.exitCode;
  }
}

export function runNamedCli(moduleUrl, criterion) {
  return runCli(moduleUrl, (request, argv) => runRequest(request, argv, undefined, criterion));
}
