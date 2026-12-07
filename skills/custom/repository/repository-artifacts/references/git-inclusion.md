# Git inclusion checks

## Choose or verify an output exclusion

- Use `git ls-files -- <path>` to check for tracked entries.
- For a single untracked output path, use `git check-ignore -q -- <path>`. Exit status `0` means ignored, `1` means not ignored, and a Git error leaves the check unresolved.
- Use `git check-ignore -v -- <path>` to locate the matching rule. A pattern beginning with `!` restores the path even when the verbose command exits successfully.
  An ignored parent directory can prevent a file exception from taking effect.
  Add `--no-index` to diagnose a rule for a tracked path.
- An ignore rule leaves existing tracked entries in place.
  If removing a file from tracking is within scope, preserve needed local content and inspect the resulting staged change.

## Review a specific artifact in staged or outgoing changes

- Use `git ls-files --stage -- <path>` to check inclusion in the index, including entries with no staged diff.
  Use `git status --short -- <path>` or `git diff --cached --name-status -- <path>` for change status.
  Read `git diff --cached -- <path>` when the question depends on the staged content.
  Explicit staging can include ignored paths, and ignore rules provide no access control.
- Use `git ls-tree -r --name-only <source-tip> -- <path>` when checking whether the file is present at the source tip.
  Resolve the source tip from the ref or commit selected for the push.
- If earlier outgoing commits may contain the artifact, inspect the commits the push would introduce for that path.
  For a named remote, use `git remote get-url --push --all <remote>` to identify its push URLs.
  Query current refs at each intended push URL with `git ls-remote`.
  For an existing destination branch, use `git log --full-history --diff-merges=separate --name-status <remote-tip>..<source-tip> -- <path>` with the intended remote and source tips.
  For a first push, use `<base>..<source-tip>` only after verifying that the push destination has `<base>`.
  A current destination ref can confirm the base by an exact commit match or by `git merge-base --is-ancestor <base> <ref-tip>` when both commits are available locally.
  Evidence from another remote does not establish that the push destination has the commit.
  If you cannot verify a base at the push destination, run the history check from `<source-tip>` to cover all its reachable commits.
  Removing a file from the current tree leaves earlier commits intact.
  Preserve published history during routine cleanup.

## Check a declared output boundary

Run the optional [file-scope checker](../scripts/check-file-scope.mjs) with Node.js and Git.
Use the absolute path to the script in the installed skill when running it from another directory.
The checker reads one v3 JSON request from standard input.

```sh
node "/path/to/repository-artifacts/scripts/check-file-scope.mjs" < request.json
```

In PowerShell 7, pass the request to standard input through the pipeline.

```powershell
Get-Content -Raw -Encoding utf8 request.json | node 'C:/path/to/repository-artifacts/scripts/check-file-scope.mjs'
```

This request inspects one working-tree path.

```json
{
  "schemaVersion": 3,
  "operation": "check",
  "sources": [{ "kind": "file", "path": ".local/artifacts/run.log" }],
  "context": { "repository": "/path/to/repository", "productPath": "/path/to/product.json" }
}
```

Use several `file` entries to inspect several paths.
Use `{"kind":"index"}` to inspect staged changes or `{"kind":"revision","revision":"HEAD"}` to inspect a commit.
Provide one source for either Git candidate.
The index comparison defaults to HEAD.
A revision comparison defaults to the first parent unless you supply `context.baseRef` or the explicit product input defines `baseRef`.

Use `context.productPath` or `--product <path>` when you need to supply declared boundaries.
For example, a product input can contain the following fields.

```json
{
  "schemaVersion": 1,
  "outputBoundaries": [
    { "path": ".local/artifacts", "purpose": "test output", "lifetime": "one run" }
  ]
}
```

파일 편입 검사기는 제품 설정에서 `schemaVersion`, `baseRef`, `outputBoundaries[].path`를 검증한다.
경계의 용도와 보관 기간은 배치와 보관을 판단할 때 참고한다.
README 프로필, 브랜치 접두어, 저장소 이름 예외와 커밋 규약은 각 설정을 사용하는 검사에서 다룬다.

The checker records file and Git evidence when you omit the product input.
It evaluates local-output violations against the boundaries you supply.
For a `file` source, the checker compares whether the requested path and the resolved path each fall under any declared output boundary.
It reports `aliased-boundary` when exactly one path falls under a declared boundary.
If both paths fall under declared boundaries, membership is the same even when the boundaries differ.
Read the file contents and confirm the actual consumer when deciding whether Git should include an artifact.

The checker writes one JSON result to stdout.
Exit codes are `0` for pass, `1` for error, `2` for violation, and `3` when required context is missing.

## Official references

- [Git ignore semantics](https://git-scm.com/docs/gitignore)
- [Git check-ignore](https://git-scm.com/docs/git-check-ignore)
- [npm package file selection](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/#files)
