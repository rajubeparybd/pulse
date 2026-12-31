---
name: plan
description: Turn a feature request, bug report, or refactor into a codebase-specific implementation plan with ordered steps and acceptance checks. Use when the user asks how to approach a change, break work into tasks, or plan before coding.
license: MIT
---

# Plan

Produce a plan another developer can execute and verify. For a planning-only
request, leave the project unchanged unless the user asks for a saved plan.

## Establish the scope

- State the observable outcome and preserve the user's constraints. If the
  user names a phase or issue, find its definition before expanding the scope.
- Trace one relevant path from the entry point through the affected code to
  its existing tests. Use project instructions and nearby implementations to
  identify conventions, dependencies, and available verification commands.
- Cite the file or symbol behind current behavior and label proposed paths
  as new. If the project is empty or unavailable, avoid guessing the stack.
- Ask a question only when the answer materially changes the plan and the
  available evidence cannot resolve it. Otherwise state the assumption.

## Build the plan

1. Identify the smallest change that demonstrates the requested behavior
   end to end. If a technical uncertainty could invalidate the approach,
   put a focused check for that uncertainty first.
2. Order the remaining steps by dependency. Give each step a concrete change,
   the affected files or components, and an observable way to verify it.
   Keep tests with the behavior they cover.
3. Cover relevant failure cases. For changes to persisted data or external
   contracts, explain how existing consumers keep working during rollout and
   how to recover if the change fails.
4. Check the plan against each user requirement. Remove unrelated cleanup
   and call out any decision still blocking a step.

## Deliver the result

Lead with the goal and recommended approach. Follow with numbered steps and
finish with acceptance checks that specify the input and expected outcome.
Include commands only when supported by the project. Make clear which checks
are proposed and which, if any, have already run.

For example, a step for a CSV export might read “Reuse the table's filter
query in the export handler. With one matching and one excluded record,
verify that the downloaded CSV contains only the matching record.”
