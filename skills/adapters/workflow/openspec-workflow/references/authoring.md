# Author OpenSpec artifacts

Read the resolved root's `openspec/config.yaml` or `config.yml`, along with the relevant specs and active changes.
Reuse a matching active change.
For a new change, derive its name from the requested behavior.
Use the command variant for the root confirmed by `openspec context`.
If the context includes `root.store_id`, use that ID for every `<id>` in the store commands.

| Action | Project root without a store ID | Selected store |
| --- | --- | --- |
| Create a change | `openspec new change <name> --json` | `openspec new change <name> --store <id> --json` |
| Check artifact status | `openspec status --change <name> --json` | `openspec status --change <name> --store <id> --json` |
| Read artifact instructions | `openspec instructions <artifact-id> --change <name> --json` | `openspec instructions <artifact-id> --change <name> --store <id> --json` |

Use the configured schema unless the user requests a different one.

Use `status` to find artifact dependencies and output locations.
Use `instructions` for each artifact you need to author.
Follow the returned template, constraints, and dependency paths.
Keep artifacts within the change's resolved output paths.
For a glob output, choose a matching concrete path within the change.

Ground requirements and design in the relevant implementation and tests.
Reuse existing capability paths and express behavior as observable scenarios.
Write the schema's required artifacts in dependency order and keep them proportional to the requested change.
Use a schema-supported skip only when its condition applies.
Treat file-existence status as progress tracking and assess artifact contents against the requested behavior.

Resolve ambiguity that materially affects behavior, compatibility, or scope with the user.
Record routine implementation choices and continue within the existing authorization.
