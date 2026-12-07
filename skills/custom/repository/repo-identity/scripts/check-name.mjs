import { runNamedCli } from './runner.mjs';

function name({text},policy,{violation,product}) {
  if (product?.repositoryNameException?.name === text) return;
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
  question: "Does the candidate meet the category, grouping and third-slot requirements or a verified platform contract that requires this exact name, and is it available in the intended namespace?",
  requiredEvidence: [
    "README and actual deliverables, entry points or operational ownership",
    "for ordinary names: consistent grouping of related repositories and evidence for including or omitting a third slot",
    "for ordinary shared names: documented adoption unit and user task, actual distribution and entry points, and the individual resource name",
    "for a shared resource with multiple delivery forms: the supported, documented default adoption path",
    "for shared bundles: evidence of co-delivery and a supported path for each unit to perform its task without separately installing or activating another unit",
    "current target, namespace lookup and access limits",
    "for an exact-name exception: read the actual platform contract and verify its target, scope and expiry; the product declaration alone is not approval",
  ],
};

await runNamedCli(import.meta.url, criterion);
