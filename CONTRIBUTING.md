# Contributing to Pulse

Use Node.js 22.20.0 or newer. From the repository root, run `npm ci --ignore-scripts` to install the development tools from the lockfile.

## Create a component

Use `npm run create`. Choose a number or type a component name, then enter the name and description. Hook creation also prompts for an event. For non-interactive use, see the [shortcuts and folder structure](README.md#create-a-component) or supply the type and name directly.

```sh
npm run create -- agent reviewer --description "Inspect a change for regressions."
```

Choose a unique name of up to 64 lowercase letters and digits with single hyphens between words. Skills and commands share an invocation name, so choose distinct names for them. Existing files are preserved.

The generator checks the structure of each draft and updates the catalog in `README.md`. Only the content between the catalog markers is generated. Finish the template before publishing. Replace the instructions in angle brackets, including the description if you omitted it.

- **Skills** should work independently. Describe the steps in `SKILL.md`, link to longer procedures in the skill’s own `references/` directory and add realistic test cases. See [plan](skills/plan/SKILL.md).
- **Agents** start with read-only tools. Describe their responsibilities and what evidence they should return.
- **Commands** receive Claude Code arguments through `$ARGUMENTS`. Explain how to handle empty input.
- **Hooks** get a Node.js script in `hooks/scripts/` and an entry in `hooks/hooks.json`. Choose `SessionStart` (the shortcut default), `PreToolUse`, `PostToolUse` or `Stop` with `--event`. The script reads JSON from standard input and takes no action until you implement it. Replace its TODO, test with sample events and narrow the matcher if needed. Test in each target plugin host before release. Codex requires review and trust for plugin hooks. See the [Codex hook guide](https://learn.chatgpt.com/docs/hooks) and [Claude Code hook guide](https://code.claude.com/docs/en/hooks).

## Verify changes

```sh
npm run catalog:generate
npm test
```

After editing or deleting components, regenerate the README catalog. `npm run validate` checks the component files and fails on unfinished templates or an outdated catalog without writing files. `npm test` runs this check and the test suite on Node 22 and 24 in CI. The installation tests use temporary projects for Codex and Claude Code.

Use `npm run skill:validate` to check only skill metadata, names, instructions and local Markdown file links. Use `npm run skill:test` to run the tests independently.

For an optional staged-file check, run `git -c core.hooksPath=.githooks commit` for a single commit. To use the hook for this repository, set `git config --local core.hooksPath .githooks` if you have no existing hook configuration to preserve. Undo that setting with `git config --local --unset core.hooksPath`.

## Evaluate planning behavior

1. Run `npm run benchmark` to print the [requests and context](tests/scenarios/plan.json).
2. Install the skill in a separate project. Start a fresh session for each case and send the context and prompt. Save the responses as `export.md`, `migration.md` and `unrelated.md` in a separate results directory.
3. Run `npm run benchmark -- /path/to/results`. The scorer looks for observable terms and flags missing or unexpected ones. A missing signal exits with an error for investigation.
4. Read each response. Check the export plan against the filter and header requirements, test the migration sequence against old clients and verify that the unrelated request gets a direct answer. Check that the project stayed unchanged. Record the agent version and any false positives when comparing runs.

These checks score text. They do not run a model or prove that the recommended steps work.

## Release

1. Update the package version, lockfile, both plugin manifests and [changelog](CHANGELOG.md). Run `npm test`.
2. After CI passes on main, check the GitHub install against the same checkout with `PULSE_SOURCE=https://github.com/rajubeparybd/pulse node --test tests/install.test.mjs`.
3. Push an annotated tag using `v` followed by the package version. The [release workflow](.github/workflows/release.yml) checks the version and tests before publishing the GitHub release. No npm publish step is required.
