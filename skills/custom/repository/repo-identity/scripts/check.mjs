import { criterion as name } from './check-name.mjs';
import { criterion as description } from './check-description.mjs';
import { runCli, runRequest } from './runner.mjs';

const checks = new Map([[name.kind, name], [description.kind, description]]);

export function runCheck(requestText, argv = []) {
  return runRequest(requestText, argv, (kind) => checks.get(kind));
}

await runCli(import.meta.url, runCheck);
