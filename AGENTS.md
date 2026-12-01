# Project guidelines

## Requirements

- Read the relevant files in [`STATEMENTS/`](STATEMENTS/) before planning or changing the implementation. That directory is the single source of truth for project requirements. Follow it if examples, comments, or existing behavior conflict with it.
- Flag any gaps or conflicts within `STATEMENTS/` that affect the requested behavior.

## Implementation

- Read [`PLAN.md`](PLAN.md) when implementing or reviewing an increment. Use its feature scope and browser checklist, and keep each increment runnable on its own checkout.
- Use only vanilla HTML, CSS, and JavaScript with native browser APIs. Frameworks and third-party code libraries are prohibited.
- Keep the three application files at the repository root: `index.html`, `style.css`, and `script.js`.
- Keep code readable. Use semantic HTML and accessible controls, and handle invalid input and failures where applicable.
- Run `make serve` from the repository root and open `http://127.0.0.1:8000/`. Before committing, run the increment's browser checks and recheck affected earlier flows against `STATEMENTS/`.

## Git workflow

1. Create or resume a dedicated branch for the task. Keep implementation work off the default branch.
2. Commit and push each completed change to that branch on `origin`. Set the upstream on the first push and verify each push succeeds.
3. Share the branch name and latest pushed commit at handoff so the user can fetch the changes in their separate clone.
