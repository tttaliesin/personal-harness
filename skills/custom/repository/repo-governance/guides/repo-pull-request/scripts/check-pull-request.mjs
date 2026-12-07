import { knownPlaceholder } from '../../../checks/shared/placeholders.mjs';
import { markdown } from '../../../checks/shared/markdown.mjs';
import { runNamedCli } from '../../../checks/shared/runner.mjs';

function pr({pr},policy,{violation}) {
  if (!pr.title.trim() || /[\r\n\u2028\u2029]/.test(pr.title)) violation('pr-title','Use a nonempty single-line PR title.');
  const doc=markdown(pr.body);
  if (doc.fence) violation('code-fence','A fenced code block is not closed.');
  if (knownPlaceholder(pr.title) || doc.visible.some(s=>knownPlaceholder(s) || /<[^<>]*[가-힣][^<>]*>/.test(s.replace(/<\/?[a-zA-Z][^<>]*>/g,''))))
    violation('placeholder','Replace PR template placeholders with actual information.');
}

export const criterion = {
  kind: 'pull-request',
  ruleId: 'K6',
  evaluate: pr,
  question: "What changed, why, and what was actually verified? Give the reviewer a concise Korean explanation for this head and base, with impact when it affects others.",
  requiredEvidence: [
    "actual remote repository, existing PR or explicit creation refs and comparison revisions",
    "current diff, related work, requested stage and verification records",
    "for merge: current repository requirements, integration candidate and final commit messages",
  ],
};

await runNamedCli(import.meta.url, criterion);
