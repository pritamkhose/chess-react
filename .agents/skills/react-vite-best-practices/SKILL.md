---
name: react-vite-best-practices
description: >-
  Use this skill when creating, refactoring, or editing React 19, TypeScript,
  and Vite components, hooks, styles, or worker integrations in this project to
  enforce React best practices, React Compiler compatibility, strict TypeScript
  standards, and clean coding conventions.
---

# React + Vite Best Practices

Apply these standards when writing or modifying code in this React 19 + TypeScript 6 + Vite 8 + React Compiler workspace.

For detailed patterns and examples, read [coding-standards.md](./references/coding-standards.md).

## Core Workflow

1. **Keep components focused and composable**
   - Extract pure domain helpers (formatting, parsing, rule checks) out of components into dedicated modules or top-level functions.
   - Split oversized components into cohesive sub-components and custom hooks (e.g., separate worker lifecycle hooks from presentational UI panels).
   - Keep component files readable and single-responsibility.

2. **Follow React 19 & React Compiler rules**
   - Keep render functions pure—never mutate state, refs, props, or external objects during render.
   - Use immutable updates for state (e.g., new object/array/class instances rather than in-place mutation).
   - Prefer deriving values during render instead of duplicating state or syncing state with `useEffect`.
   - Use `useEffect` strictly for external system synchronization (DOM listeners, Web Workers, timers, clipboard/network), and always return a cleanup function.
   - Avoid unnecessary manual `useMemo`/`useCallback` boilerplate unless needed for referential stability of effects or external APIs—the React Compiler is enabled in `vite.config.ts`.

3. **Write strict, idiomatic TypeScript**
   - Respect `tsconfig.app.json`: `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUnusedLocals`, `noUnusedParameters`, and `noFallthroughCasesInSwitch`.
   - Use `import type` for type-only imports.
   - Avoid `any`; model states and messages with discriminated unions and narrow external/worker payloads defensively.
   - Remove dead refs, variables, and imports immediately.

4. **Follow Vite & asset standards**
   - Resolve `public/` assets and Web Worker URLs using `${import.meta.env.BASE_URL}` (never hardcode root-absolute paths like `'/stockfish.js'`) so subpath builds (`VITE_APP_BASE_URL`) work reliably.
   - Keep `public/` free of unreferenced duplicate assets.

5. **Maintain accessible, responsive UI & CSS**
   - Use semantic HTML (`button`, `main`, `header`, `section`, `aside`, `label`) and explicit `type="button"` on non-submit buttons.
   - Provide `aria-label`, `role`, and `aria-live` attributes where dynamic status updates or icon-only controls exist.
   - Keep styles responsive with CSS Grid/Flexbox and consistent custom properties or design tokens.

## Verification

After making changes, run the project checks:

```bash
npm run lint && npm run build
```

Fix any TypeScript (`tsc -b`), ESLint, or Vite bundling errors before finishing.
