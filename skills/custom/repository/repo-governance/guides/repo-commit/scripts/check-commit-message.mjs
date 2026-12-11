import { knownPlaceholder } from '../../../checks/shared/placeholders.mjs';
import { runNamedCli } from '../../../checks/shared/runner.mjs';

function commit({text},policy,{violation,product}) {
  const [title,...rest]=text.replaceAll('\r\n','\n').replace(/\n+$/,'').split('\n');
  const temporary=/^(?:fixup|squash|amend)! /.test(title);
  if (temporary) {
    if (!title.replace(/^(?:fixup|squash|amend)! /,'').trim() || knownPlaceholder(title))
      violation('temporary-message','Provide the actual nonempty target summary for this temporary message.');
  }
  const m=/^([a-z]+)(?:\(([a-z0-9]+(?:-[a-z0-9]+)*)\))?(!)?: (\S.*)$/u.exec(title);
  const upstream=/^([^:\r\n]+): (\S.*)$/u.exec(title);
  const upstreamTitle=product?.commitConvention?.style==='upstream-area'
    && upstream && product.commitConvention.areas.includes(upstream[1]);
  if ((!temporary && (!m || !policy.commitTypes.includes(m[1])) && !upstreamTitle) || /[\r\u2028\u2029]/.test(title))
    violation('commit-title','Use an allowed type or exact declared upstream area, colon, one space and a nonempty summary.');
  if ((m && knownPlaceholder(m[4])) || (upstreamTitle && knownPlaceholder(upstream[2])))
    violation('placeholder','Replace the summary placeholder.');
  if (rest.length && rest[0]!=='') violation('commit-separator','Separate the subject from the body with a blank line.');
  const body=rest.join('\n').trim();
  if ((m?.[3] || m?.[1]==='revert') && !body) violation('commit-body','Breaking changes and reverts require an explanatory body.');
  if (!temporary && /^BREAKING CHANGE:/m.test(body) && !m?.[3]) violation('commit-breaking','Mark a declared breaking change with ! in the title.');
  for (let i=0;i<rest.length;i++) {
    if (!/^(?:refs?|close[sd]?|fix(?:es|ed)?|resolve[sd]?)(?:\s*:|\s+#|\s+[^ ]+\/[^ ]+#)/i.test(rest[i])) continue;
    if (!/^(?:Refs|Closes): (?:[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+)?#[1-9]\d*$/.test(rest[i]))
      violation('commit-reference','Use Refs: or Closes: with an actual issue reference.');
    else if (i && rest[i-1]!=='' && !/^(?:Refs|Closes): /.test(rest[i-1]))
      violation('commit-reference-separator','Separate issue references from prose with a blank line.');
  }
}

export const criterion = {
  kind: 'commit-message',
  ruleId: 'K4',
  evaluate: commit,
  question: "Which format and summary explain the actual diff under the applicable convention? Use the language requested by the user, required by the repository, or Korean by default. Describe impact and any required migration.",
  requiredEvidence: [
    "actual parent, staged blobs and diff for this commit invocation",
    "current scope usage, change purpose, affected users and related issue or revert target",
    "for temporary history: allowed scope, target, cleanup plan and final messages",
    "for upstream areas or language: read the actual contribution contract and verify its target, scope and expiry; a declaration does not prove that contract applies",
  ],
};

await runNamedCli(import.meta.url, criterion);
