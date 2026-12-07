import { runNamedCli } from '../../../checks/shared/runner.mjs';

function branch({text,validRef,base,existing},policy,{violation,missing,product}) {
  if (!validRef) violation('branch-ref','Git rejects the full branch ref.');
  let body=text;
  if (text.includes('/')) {
    const prefix=product?.branchNamespace?.prefix;
    if (!prefix) {
      if (product || /^(?:fix|feat)\//.test(text)) violation('branch-namespace','No matching host or automation namespace is declared.');
      else missing('branch-namespace','A slash requires a pinned, sourced host or automation namespace declaration.');
      body=text.slice(text.lastIndexOf('/')+1);
    } else if (!text.startsWith(prefix)) violation('branch-namespace','The prefix differs from the exact declared namespace.');
    else body=text.slice(prefix.length);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body) || /\s/.test(body))
    violation('branch-name','Use a lowercase alphanumeric kebab name after the exact declared prefix.');
  if (!base) missing('branch-base','Supply the repository and an actual base ref that resolves to a commit.');
  if (existing) missing('existing-branch','The branch already exists. Check its purpose, worktree and the scope of any reuse.');
}

export const criterion = {
  kind: 'branch',
  ruleId: 'K5',
  evaluate: branch,
  question: "Does the name identify the requested task at the intended base, with any namespace independently justified?",
  requiredEvidence: [
    "actual base ref/OID, repository and worktree",
    "current task, existing refs and worktree usage",
    "when present: actual host contract or consuming automation, exact prefix, source, scope and expiry; the declaration alone is not approval",
  ],
};

await runNamedCli(import.meta.url, criterion);
