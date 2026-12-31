# Pulse

[Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

Pulse is a library of independently installable [Agent Skills](https://agentskills.io/specification) for software projects.

Browse the [component catalog](#component-catalog) or [create a component](#create-a-component).

## Install

Run the [Skills CLI](https://github.com/vercel-labs/skills) from the project where you want to use Pulse. Use Node.js 22.20.0 or newer with npm.

```sh
npx skills add https://github.com/rajubeparybd/pulse --skill plan
```

For a specific agent, append `-a codex` or `-a claude-code`. Add `-g` for a user-wide installation. To preview available skills, run `npx skills add rajubeparybd/pulse --list`.

## Try it

Start a new Codex session in the target project and ask for a plan.

> Use $plan to outline how to export the orders table as CSV. Keep the current filters and cover the empty result case. Leave the code unchanged.

A useful plan identifies where the table filters orders, where the download action belongs and how to verify that excluded rows stay out of the CSV. The skill works on its own.

## Manage a project installation

```sh
npx skills list
npx skills check plan
npx skills update plan -p
```

To uninstall, run `npx skills remove plan`. For a global install use `-g` instead of the project flag `-p`. For a local checkout, install with `npx skills add /path/to/pulse --skill plan` and rerun that command to refresh it.

## Optional integrations

Choose one installation method per agent to avoid duplicate skills. The plugin bundles provide an alternative to installing with the Skills CLI.

**Codex** can load the skill through its plugin marketplace.

```sh
codex plugin marketplace add rajubeparybd/pulse
codex plugin add pulse@pulse-tools
```

**Claude Code** includes the skill plus two read-only agents. The scope mapper traces affected code and the plan checker compares a plan against requirements. Run this command in Claude Code.

```text
/plugin install pulse --marketplace rajubeparybd/pulse
```

## Component catalog

The Skills CLI installs individual skills. Agents, commands and hooks use the plugin integrations.

<!-- pulse:catalog -->
| Type | Name | Purpose |
| --- | --- | --- |
| Skill | [`plan`](skills/plan/SKILL.md) | Turn a feature request, bug report, or refactor into a codebase-specific implementation plan with ordered steps and acceptance checks. Use when the user asks how to approach a change, break work into tasks, or plan before coding. |
| Agent | [`plan-checker`](agents/plan-checker.md) | Check a proposed implementation plan against its original requirements and the repository when asked to evaluate plan coverage. |
| Agent | [`scope-mapper`](agents/scope-mapper.md) | Map the code paths affected by a proposed change when the user requests a scope assessment before planning. |
<!-- /pulse:catalog -->

## Create a component

From a Pulse checkout, install the development tools once with `npm ci --ignore-scripts`. Run `npm run create` to choose a component, enter its name and describe what it does. You can also use a shortcut.

| Component | Example command |
| --- | --- |
| Skill | `npm run skill:create -- code-review` |
| Agent | `npm run agent:create -- reviewer` |
| Command | `npm run command:create -- inspect` |
| Hook | `npm run hook:create -- format --event PostToolUse` |

Add `--description "Your description"` after the name to fill it in. The generator creates a draft and refreshes the README catalog. Finish the template, then run `npm run catalog:generate` and `npm test`. Run `npm run validate` for a read-only check. See [Contributing](CONTRIBUTING.md) for hook events and validation details.

## Folder structure

The generator creates optional component directories on first use.

```text
pulse/
├── skills/                         # Independently installable skills
│   └── plan/
│       └── SKILL.md                # Instructions and metadata
├── agents/                         # Claude Code agent definitions
├── commands/                       # Claude Code slash commands
├── hooks/                          # Plugin automation
│   ├── hooks.json                  # Events and registered handlers
│   └── scripts/                     # Node.js hook handlers
├── templates/                      # Starting files for each component
├── scripts/                        # Generator, validation and benchmarks
├── tests/
│   └── scenarios/                  # Planning benchmark cases
├── .agents/plugins/                # Codex marketplace
├── .claude-plugin/                 # Claude Code plugin and marketplace
├── .codex-plugin/                  # Codex plugin
├── .githooks/                      # Optional Git checks
├── .github/workflows/              # CI and releases
├── CONTRIBUTING.md
├── README.md
└── package.json
```

A skill can also contain its own `references/`, `scripts/` and `assets/` beside `SKILL.md`. Keep everything it needs inside its directory.

## License

[MIT](LICENSE)
