# Personal Harness repository

This repository maintains standalone skills installed through the skills CLI.

## Skill layout

- Keep maintained standalone skills in `skills/custom/<category>/<name>/`.
- Keep external-tool and compatibility adapters in `skills/adapters/<category>/<name>/`.
- Group skills by the work they support. Use `repository`, `development`, `workflow`, `korean-writing`, or `frontend`.
- Put the instruction entry point in `SKILL.md`. Keep the references and runtime files needed by the skill in the same directory.
- Keep tests outside the installable skill folders in `tests/`.
- Install from `https://github.com/tttaliesin/personal-harness/tree/main/skills` with the skills CLI. Use `--skill <name>` to select an individual skill.
- Keep external resource URLs, upstream paths and update channels in `external-resources.toml`. Follow each upstream project's installation instructions.
- Keep the `ste-ko` adapter in `skills/adapters/korean-writing/ste-ko/` and record its upstream specification and reference paths in the manifest.

## Repository checks and data

- Run `npm test` from the repository root.
- Run `npm run test:doctor` after installing the locked dependencies in `skills/custom/development/environment-doctor/`.
- Keep PC paths, product bindings, settings, and app-generated runtime and trust data in their local environments.
- Keep authentication, account records, sessions, runtime pipes and backup contents out of Git.
- Track maintained project guides, specifications, test source, fixtures and approved baselines.
- Put local review notes and raw test evidence in ignored `.local/reviews/` or `.local/artifacts/`.
- Inspect staged files before committing.
