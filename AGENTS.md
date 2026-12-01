# Project guidelines

## Requirements

- Read the relevant files in [`STATEMENTS/`](STATEMENTS/) before planning or changing the implementation. That directory is the single source of truth for project requirements. Follow it if examples, comments, or existing behavior conflict with it.
- Flag any gaps or conflicts within `STATEMENTS/` that affect the requested behavior.

## Implementation

- Use only vanilla HTML, CSS, and JavaScript with native browser APIs. Frameworks and third-party code libraries are prohibited.
- Keep code readable. Use semantic HTML and accessible controls, and handle invalid input and failures where applicable.
- Before committing, exercise the affected user flows in a browser and check them against the relevant requirements in `STATEMENTS/`.

## Git workflow

1. Create or resume a dedicated branch for the task. Keep implementation work off the default branch.
2. Commit and push each completed change to that branch on `origin`. Set the upstream on the first push and verify each push succeeds.
3. Share the branch name and latest pushed commit at handoff so the user can fetch the changes in their separate clone.
