import { Missing } from '../checks/shared/contracts.mjs';
import { runCli, runRequest } from '../checks/shared/runner.mjs';

const checkModules = new Map([
  ['commit-message', () => import('../guides/repo-commit/scripts/check-commit-message.mjs')],
  ['branch', () => import('../guides/repo-branch/scripts/check-branch.mjs')],
  ['pull-request', () => import('../guides/repo-pull-request/scripts/check-pull-request.mjs')],
]);

export async function loadCriterion(kind) {
  if (['name', 'description', 'topics'].includes(kind)) {
    throw new Missing('Use the repo-identity skill for repository name, description and topics checks.');
  }
  if (kind === 'readme') throw new Missing('Use the create-readme skill for the README check.');
  if (kind === 'file-scope') throw new Missing('Use the repository-artifacts skill for the file-scope check.');
  const module = await checkModules.get(kind)?.();
  return module?.criterion;
}

export function runCheck(requestText, argv = [], runtime = {}) {
  return runRequest(requestText, argv, runtime, loadCriterion);
}

await runCli(import.meta.url, runCheck);
