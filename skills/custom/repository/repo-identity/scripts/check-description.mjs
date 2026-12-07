import { runNamedCli } from './runner.mjs';

const knownPlaceholder = text => /\{\{[^{}\n]+\}\}|<(?:업무 대상|핵심 기능이나 결과|저장소 역할|한국어 변경 요약|확인한 [^<>\n]+|실행한 [^<>\n]+)>|\b(?:TODO|TBD)\b(?=\s*(?:[.!]|$))/iu.test(text);

function description({text},policy,{violation}) {
  if (!text.trim() || /[\r\n\u2028\u2029]/u.test(text))
    violation('description-line','Provide a nonempty single-line description.');
  if (knownPlaceholder(text)) violation('placeholder','Replace the description placeholder with actual information.');
}

export const criterion = {
  kind: 'description',
  ruleId: 'K2',
  evaluate: description,
  question: "Does the one-line description explain the repository's current purpose in the applicable language, with Korean as the default?",
  requiredEvidence: [
    "actual target, current entry points, and supported behavior",
    "the user's language request or the repository's description language rule, if specified",
  ],
};

await runNamedCli(import.meta.url, criterion);
