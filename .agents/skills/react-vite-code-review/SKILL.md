---
name: react-vite-code-review
description: >-
  Use this skill when reviewing code, auditing quality, refactoring, or
  verifying changes in this React + TypeScript + Vite project. Runs automated
  checks and applies a focused checklist for React, TypeScript, Vite, and
  accessibility issues.
---

# React + Vite Code Review

Run a structured quality review for changes in this workspace.

## Review Procedure

1. **Inspect scope and diff**
   - Review modified files with `git status` and `git diff` (or read targeted files when reviewing existing code).

2. **Run automated checks**
   ```bash
   npm run lint && npm run build
   ```
   - Verify ESLint (`react-hooks`, `react-refresh`, `typescript-eslint`), TypeScript project references (`tsc -b`), and Vite production bundling all succeed with zero errors or warnings.
   - If subpath deployment is affected, also verify:
     ```bash
     npm run build-github-pages
     ```

3. **Audit against project standards**
   Check every changed file for:
   - **React**: Pure renders, immutable state updates, no redundant state mirrored via `useEffect`, proper `useEffect` cleanup for listeners/workers/timers, and React Compiler compatibility.
   - **TypeScript**: `import type` for type-only imports, no `any`, no unused locals/params/refs, and narrow parsing for external/worker data.
   - **Vite & Assets**: Public and worker paths use `import.meta.env.BASE_URL` rather than hardcoded root-absolute paths; no unused duplicate files added to `public/`.
   - **Error Handling**: Clipboard, PGN parsing, and worker errors are handled gracefully with clear UI feedback.
   - **Accessibility & UX**: Semantic elements, `type="button"`, proper `<label>` associations, `aria-*` attributes on dynamic status regions, and responsive behavior on narrow viewports.

4. **Report findings clearly**
   - Group issues by severity (**High** / **Medium** / **Low**).
   - Reference exact file paths and line numbers.
   - Provide concise, actionable fixes rather than vague suggestions.
