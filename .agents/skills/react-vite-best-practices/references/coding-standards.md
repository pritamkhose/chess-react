# React + TypeScript + Vite Coding Standards Reference

Detailed reference guidelines supporting the `react-vite-best-practices` skill.

## 1. TypeScript Standards (`tsconfig.app.json`)

- **Type-only imports**: Because `verbatimModuleSyntax` is enabled, always write:
  ```ts
  import type { CSSProperties } from 'react'
  import { Chess, type Square } from 'chess.js'
  ```
- **No non-erasable syntax**: With `erasableSyntaxOnly: true`, avoid TypeScript `enum` and parameter properties; use union types and `as const` objects instead.
- **Exhaustive handling**: Model asynchronous or game states with discriminated unions so impossible states cannot be represented.
- **Zero unused code**: `noUnusedLocals` and `noUnusedParameters` fail builds—delete unused refs, helpers, and props rather than prefixing everything with `_`.

## 2. React 19 & Hooks Hygiene

- **Pure rendering**: Never read or write `.current` on refs during render for mutable state synchronization; interact with refs inside event handlers or `useEffect`.
- **Immutable state updates**: For stateful class instances like `chess.js`, construct a new instance before setting state rather than mutating the existing instance in place.
- **Effect cleanup**: Every `addEventListener`, timer, subscription, or `Worker` created in `useEffect` must be cleaned up:
  ```ts
  useEffect(() => {
    const worker = new Worker(`${import.meta.env.BASE_URL}stockfish.js?v=2`)
    worker.postMessage('uci')

    return () => {
      worker.postMessage('quit')
      worker.terminate()
    }
  }, [])
  ```
- **Stale async guards**: When consuming messages from a Web Worker or async source, tag requests with an identifier (such as the active FEN) and ignore responses that no longer match current state.
- **Derived state**: Compute display values (status pills, move pairs, evaluation percentages) directly from source state instead of storing duplicates.

## 3. Component Organization

Recommended separation as a feature grows:

```text
src/
├── components/        # Reusable, focused UI components (Board, Sidebar, EnginePanel, MoveHistory)
├── hooks/             # Custom hooks (useStockfish, useBoardWidth)
├── utils/             # Pure TypeScript helpers (notation, evaluation math, status formatting)
├── types/             # Shared domain types and worker message contracts
└── styles/            # Shared tokens and layout styles
```

- Keep business logic testable and free of React imports inside `utils/`.
- Pass explicit typed props down rather than coupling deeply nested components.

## 4. Vite & Subpath Deployment

- `vite.config.ts` normalizes `VITE_APP_BASE_URL` into `base` (e.g., `/chess-react/`).
- Always prefix `public/` asset URLs with `import.meta.env.BASE_URL`:
  ```ts
  const workerUrl = `${import.meta.env.BASE_URL}stockfish.js?v=2`
  ```
- Never reference `process.env` in `src/`; use `import.meta.env.VITE_*` for client-exposed environment variables.
- Prefer keeping only actively referenced binaries inside `public/` to minimize bundle and deployment size.

## 5. Accessibility & CSS Conventions

- Always associate `<label>` elements with inputs (`htmlFor` or wrapping).
- Add `type="button"` to all buttons that are not form submits.
- Use `target="_blank" rel="noopener noreferrer"` on external links.
- Respect responsive breakpoints using Grid/Flexbox (`minmax`, `clamp`, `flex-wrap`) so layouts adapt cleanly across mobile and desktop viewports.
- Avoid inline objects for large static styles when classes are clearer; reserve inline styles for genuinely dynamic values (such as computed bar widths or board dimensions).

## 6. Error Handling & Edge Cases

- Wrap fallible browser APIs (`navigator.clipboard.writeText`, `JSON.parse`, `loadPgn`) in `try/catch` and surface clear user feedback.
- Guard `window` / `navigator` access inside lazy initializers or effects when appropriate.
- Validate user inputs (e.g., PGN text) before updating game state.
