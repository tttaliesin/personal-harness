import { runCli, runRequest } from '../checks/shared/runner.mjs';
import { loadCriterion } from './check.mjs';

await runCli(import.meta.url, (request, argv) =>
  runRequest(request, argv, {}, loadCriterion, { source: true }));
