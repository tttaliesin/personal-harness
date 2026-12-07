import { runInNewContext } from 'node:vm';
import { runNamedCli } from './runner.mjs';

function name({text},policy,{violation,product,repositoryNameRule}) {
  if (product?.repositoryNameException?.name === text) return;
  if (repositoryNameRule) {
    const { source, pattern } = repositoryNameRule;
    const matches = text.trim() && runInNewContext('new RegExp(pattern, "u").test(text)', { pattern, text }, { timeout: 250 });
    if (!matches) violation('name-convention', 'The name must follow the convention from ' + source + '.');
    return;
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(text) || /\s/.test(text)) {
    violation('name-format','Use lowercase letters and digits in kebab-case, with a category followed by at least one word.');
    return;
  }
  const category = text.slice(0, text.indexOf('-'));
  if (!policy.nameCategories.includes(category))
    violation('name-category','The first part must be one of: ' + policy.nameCategories.join(', ') + '.');
}

export const criterion = {
  kind: 'name',
  ruleId: 'K1',
  evaluate: name,
  question: "Does the candidate meet the applicable repository naming rules and remain available in the intended namespace?",
  requiredEvidence: [
    "the applicable repository or organization naming rule, when defined",
    "README and actual deliverables, entry points or operational ownership",
    "for the default scheme: consistent grouping of related repositories and evidence for including or omitting a third slot",
    "for the default shared category: documented adoption unit and user task, actual distribution and entry points, and the individual resource name",
    "for multiple shared delivery forms under the default scheme: the supported, documented default adoption path",
    "for shared bundles under the default scheme: evidence of co-delivery and a supported path for each unit to perform its task without separately installing or activating another unit",
    "current target, namespace lookup and access limits",
    "for an exact-name exception: read the actual platform contract and verify its target, scope and expiry; the product declaration alone is not approval",
  ],
};

await runNamedCli(import.meta.url, criterion);
