import { runInNewContext } from 'node:vm';
import { runNamedCli } from '../../../checks/shared/runner.mjs';

function branch({text,validRef,base,existing},policy,{violation,missing,product}) {
  if (!validRef) violation('branch-ref','Git rejects the full branch ref.');
  const prefix = product?.branchNamespace?.prefix;
  const matchesNamespace = !prefix || text.startsWith(prefix);
  if (!matchesNamespace) violation('branch-namespace', 'Use the exact declared host or automation namespace.');

  const rule = product?.branchNameRule;
  if (rule) {
    const matches = runInNewContext('new RegExp(pattern, "u").test(text)', { pattern: rule.pattern, text }, { timeout: 250 });
    if (!matches) violation('branch-name', 'The full branch name must follow the convention from ' + rule.source + '.');
  } else if (matchesNamespace) {
    let body = prefix ? text.slice(prefix.length) : text;
    if (!prefix && text.includes('/')) {
      if (/^(?:fix|feat)\//.test(text)) violation('branch-namespace', 'No matching host or automation namespace is declared.');
      else missing('branch-namespace', 'Supply the applicable naming rule or the exact host or automation namespace.');
      body = text.slice(text.lastIndexOf('/') + 1);
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body) || /\s/.test(body))
      violation('branch-name', 'Use a lowercase alphanumeric kebab name after any declared prefix.');
  }
  if (!base) missing('branch-base','Supply the repository and an actual base ref that resolves to a commit.');
  if (existing) missing('existing-branch','The branch already exists. Check its purpose, worktree and the scope of any reuse.');
}

export const criterion = {
  kind: 'branch',
  ruleId: 'K5',
  evaluate: branch,
  question: "Does the name follow the applicable repository rule, identify the requested task at the intended base, and use any required namespace?",
  requiredEvidence: [
    "actual base ref/OID, repository and worktree",
    "current task, existing refs and worktree usage",
    "the source of the applicable branch naming convention, when defined",
    "when present: actual host contract or consuming automation, exact prefix, source, scope and expiry; the declaration alone is not approval",
  ],
};

await runNamedCli(import.meta.url, criterion);
