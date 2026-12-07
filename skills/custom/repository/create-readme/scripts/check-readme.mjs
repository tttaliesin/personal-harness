import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { hasContent, markdown } from './markdown.mjs';
import { Missing, fields, linkDocument, linkFile, readInput, relativeName, string, withInputRuntime } from './readme-input.mjs';

const rulesVersion = '0.2.0';
const exitCodes = { pass: 0, error: 1, violation: 2, 'needs-context': 3 };
const contextOptions = new Map([
  ['--bundle', 'bundlePath'], ['--repository', 'repository'], ['--product', 'productPath'],
]);
const sourceKeys = new Map([['text', ['text']], ['file', ['path']], ['index', []]]);
const knownPlaceholder = s => /\{\{[^{}\n]+\}\}|<(?:업무 대상|핵심 기능이나 결과|저장소 역할|한국어 변경 요약|확인한 [^<>\n]+|실행한 [^<>\n]+)>|\b(?:TODO|TBD)\b(?=\s*(?:[.!]|$))/iu.test(s);

function requestFrom(value, argv, compatibility, requireBundle) {
  if (value && typeof value === 'object' && !Array.isArray(value)
      && Object.hasOwn(value, 'check') && value.check !== 'readme') {
    throw Error('This checker accepts only readme');
  }
  fields(value, ['schemaVersion', 'operation', 'sources', 'context'], ['check'], 'request');
  if (value.schemaVersion !== 3 || value.operation !== 'check') {
    throw Error('Expected schemaVersion 3, operation check and a supported check');
  }
  const contextFields = compatibility ? ['repository', 'bundlePath', 'productPath', 'baseRef'] : ['repository'];
  fields(value.context, [], contextFields, 'context');
  const context = { ...value.context };
  for (let index = 0; index < argv.length; index += 2) {
    const key = contextOptions.get(argv[index]);
    const argument = argv[index + 1];
    if (!contextFields.includes(key) || !argument || argument.startsWith('--') || Object.hasOwn(context, key)) {
      throw Error('Unknown, duplicate or incomplete option: ' + argv[index]);
    }
    context[key] = argument;
  }
  for (const [key, value] of Object.entries(context)) string(value, key);
  if (compatibility && requireBundle && !context.bundlePath) throw new Missing('Missing context.bundlePath or --bundle');
  if (!Array.isArray(value.sources)) throw Error('sources must be an array');
  if (!value.sources.length) throw new Missing('At least one source is required');
  for (const source of value.sources) {
    const keys = source && sourceKeys.get(source.kind);
    if (!keys) throw Error('Unsupported source kind for readme');
    fields(source, ['kind', ...keys], source.kind === 'text' ? ['path'] : [], source.kind);
    if (source.kind === 'text' && Object.hasOwn(source, 'path')) {
      relativeName(source.path);
      if (!context.repository) throw new Missing('context.repository is required for a README text path');
    }
    for (const key of keys) string(source[key], key, { empty: key === 'text' });
  }
  if (value.sources.length !== 1) throw Error('Expected one source or a file-scope list of files');
  return { ...value, check: 'readme', context };
}

function readme({ text }, { violation }) {
  const doc=markdown(text);
  if (!doc.title) violation('readme-title','Provide a nonempty top-level title (Markdown or HTML).');
  if (doc.fence) violation('code-fence','A fenced code block is not closed.');
  if (doc.visible.some(knownPlaceholder)) violation('placeholder','Replace the visible template placeholder.');
  for (const [i,h] of doc.headings.entries()) {
    const next=doc.headings[i+1];
    if (!h.label.trim() || ((!next || next.level<=h.level) && !hasContent(doc.lines.slice(h.index+1,next?.index))))
      violation('empty-section','Fill or remove the empty heading: '+h.label);
  }
  if (doc.emptyTables) violation('empty-table','Fill or remove the empty table.');
  const local=[];
  for (const link of doc.links) {
    const url=link.url;
    if (!url) {violation('link-target','Provide a nonempty link target.'); continue;}
    if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(url)) continue;
    let name, anchor;
    try {
      const hash=url.indexOf('#');
      name=decodeURIComponent((hash<0?url:url.slice(0,hash)).split('?')[0]);
      anchor=hash<0?'':decodeURIComponent(url.slice(hash+1));
    } catch {violation('link-encoding','Invalid URL encoding: '+url); continue;}
    if (!name) {
      if (anchor && !doc.anchors.has(anchor)) violation('readme-anchor','Unresolved heading or explicit anchor: '+anchor);
    } else local.push({name,anchor});
  }
  return local;
}

async function evaluate(input, { violation, missing, observed }) {
  for (const document of input.documents ?? [input]) {
    const documentViolation = (code, message) => violation(code, message, document.target);
    const documentMissing = (code, message) => missing(code, message, document.target);
    const links = readme(document, { violation: documentViolation });
    for (const { name, anchor } of links) {
      if (!document.root) {
        documentMissing('link-location', 'Provide a repository for the README text or file source to resolve: ' + name);
        continue;
      }
      const file = await (input.resolveLink ?? linkFile)(document.root, document.target, name);
      if (!file) {
        documentViolation('link-missing', 'Relative target does not exist: ' + name);
        continue;
      }
      if (anchor && file.isFile && /\.(?:md|markdown)$/i.test(name)) {
        const contents = await (input.readLink ?? linkDocument)(file.path, observed);
        if (!markdown(contents).anchors.has(anchor)) documentViolation('linked-anchor', 'Linked document has no matching anchor: ' + name + '#' + anchor);
      }
    }
  }
}

const semanticCheck = {
  ruleId: 'K3',
  question: 'What does the reader need to identify this repository and start their task? Show that path in the language requested by the user or established for the target README, and link to the relevant details.',
  requiredEvidence: [
    "README path, audience, actual entry points, and essential prerequisites",
    "a runnable example or material the reader can open, when useful",
    "evidence for any support or test claim, and destinations for detailed tasks",
  ],
};

export async function runCheck(requestText, argv = [], runtime = {}, legacyCriteria, { requireBundle = true } = {}) {
  const result = {
    schemaVersion: 3, rulesVersion: 'unavailable', check: 'unknown', scope: 'mechanical', decision: 'pass',
    observed: [], findings: [], semanticChecks: [],
  };
  try {
    await withInputRuntime(runtime, async () => {
      const json = JSON.parse(requestText);
      result.check = 'readme';
      result.semanticChecks = [semanticCheck];
      const request = requestFrom(json, argv, legacyCriteria !== undefined, requireBundle);
      if (legacyCriteria) {
        // The compatibility CLI still validates its explicit bundle and product inputs.
        await legacyCriteria(request.context, result.observed);
      }
      result.rulesVersion = rulesVersion;
      const input = await readInput(request, result.observed);
      function finding(decision, code, message, target = input.target) {
        result.findings.push({ ruleId: semanticCheck.ruleId, code, message, target });
        if (result.decision !== 'violation') result.decision = decision;
      }
      await evaluate(input, {
        violation: (...args) => finding('violation', ...args),
        missing: (...args) => finding('needs-context', ...args),
        observed: result.observed,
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

function invokedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (invokedDirectly()) {
  const result = await runCheck(readFileSync(0, 'utf8'), process.argv.slice(2));
  process.stdout.write(result.line);
  process.exitCode = result.exitCode;
}
