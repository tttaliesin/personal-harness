import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Missing, requestFrom, rulesVersion } from './contracts.mjs';
import { loadCriteria, loadSourceCriteria, readInput, withInputRuntime } from './inputs.mjs';

const bundlePath = fileURLToPath(new URL('../../assets/bundle.json', import.meta.url));
export const isSourceLayout = existsSync(new URL('../../scripts/check-source.mjs', import.meta.url));
const exitCodes = { pass: 0, error: 1, violation: 2, 'needs-context': 3 };

export async function runRequest(requestText, argv, runtime, loadCriterion, { fixedKind, source = false } = {}) {
  const result = {
    schemaVersion: 3, rulesVersion: 'unavailable', check: fixedKind ?? 'unknown', scope: 'mechanical', decision: 'pass',
    observed: [], findings: [], semanticChecks: [],
  };
  try {
    await withInputRuntime(runtime, async () => {
      let json = JSON.parse(requestText);
      const kind = fixedKind ?? json?.check;
      const criterion = typeof kind === 'string' ? await loadCriterion(kind) : undefined;
      if (criterion) {
        result.check = kind;
        const { ruleId, question, requiredEvidence } = criterion;
        result.semanticChecks = [{ ruleId, question, requiredEvidence }];
      }
      if (fixedKind && json && typeof json === 'object' && !Array.isArray(json)) {
        if (Object.hasOwn(json, 'check') && json.check !== fixedKind) throw Error('This checker accepts only ' + fixedKind);
        json = { ...json, check: fixedKind };
      }
      const defaultBundle = fixedKind && !isSourceLayout ? bundlePath : undefined;
      const request = requestFrom(json, argv, defaultBundle, { source, allowMissingBundle: isSourceLayout });
      const criteria = request.context.bundlePath ? loadCriteria : loadSourceCriteria;
      const { policy, product } = await criteria(request.context, result.observed);
      result.rulesVersion = rulesVersion;
      const input = await readInput(request, product, result.observed);
      function finding(decision, code, message, target = input.target) {
        result.findings.push({ ruleId: criterion.ruleId, code, message, target });
        if (result.decision !== 'violation') result.decision = decision;
      }
      await criterion.evaluate(input, policy, {
        violation: (...args) => finding('violation', ...args),
        missing: (...args) => finding('needs-context', ...args),
        product,
        observed: result.observed,
      });
    });
  } catch (error) {
    const missing = error instanceof Missing || error.code === 'ENOENT';
    if (result.decision !== 'violation') result.decision = missing ? 'needs-context' : 'error';
    result.findings.push({
      ruleId: result.semanticChecks[0]?.ruleId ?? 'contract', code: missing ? 'required-input' : 'check-error',
      message: error.message, target: result.check,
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
  return runCli(moduleUrl, (request, argv) => runRequest(request, argv, {}, () => criterion, { fixedKind: criterion.kind }));
}
