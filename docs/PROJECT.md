# Chess React — Complete Project Documentation

**Chess React** is a single-page React + TypeScript chess application built with Vite. It runs entirely in the browser with no backend required, combining full chess rule enforcement (`chess.js`), an interactive board UI (`react-chessboard`), and a local **Stockfish 18** WebAssembly engine running in a Web Worker.

## Table of Contents

1. [Key Features](#key-features)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Architecture & Code Walkthrough](#architecture--code-walkthrough)
5. [Stockfish Engine Integration](#stockfish-engine-integration)
6. [Development, Build & Deployment](#development-build--deployment)
7. [Known Quirks & Notes from the Codebase](#known-quirks--notes-from-the-codebase)

---

## Key Features

- **Play Modes**: Switch between **AI vs Player** (Stockfish can play either White or Black) and **Local Two-Player** mode.
- **Interactive Board**: Drag-and-drop and click-to-move piece controls with animated piece movement (`800ms`), board flip, and responsive resizing (`320px`–`620px`).
- **Rule Enforcement**: Strict validation using `chess.js` for legal moves, check, checkmate, stalemate, insufficient material, threefold repetition, and rule-based draws.
- **Visual Highlights**:
  - Last move squares (yellow)
  - Legal destination squares (green dots, toggleable)
  - Best engine move squares (blue)
  - Currently selected square (soft blue)
- **Stockfish Engine Panel**:
  - Configurable **Skill Level** (`0`–`20`), **Search Depth** (`4`–`20`), **Analysis Depth** (`6`–`28`), and **MultiPV Lines** (`1`–`5`)
  - **Hint**, **Analyze**, and **Stop** actions
  - Live depth, centipawn/mate evaluation, best move readout, and multi-line principal variations (PV)
- **Evaluation Bar**: Visual horizontal advantage bar mapping centipawn scores (`-5.00` to `+5.00`) and forced mates to `0%`–`100%`.
- **Game Controls & Utilities**:
  - **New Game** (resets board, engine state, and move history)
  - **Reset** (resets board while preserving move history)
  - **Undo Move** (reverts the last half-move/ply)
  - **Flip / Unflip Board**, **Show / Hide Coordinates**, **Show / Hide Legal Moves**, and **Copy FEN**
- **PGN Import / Export**: Paste a PGN string to load a position and its history, or copy the current game's PGN to the clipboard.
- **Move History**: Paired SAN (Standard Algebraic Notation) move list (`1. e4 e5`, etc.).
- **Game-Over Overlay**: Confetti celebration card displaying checkmate winner or draw status.

---

## Tech Stack

| Layer | Package / Tool | Version (`package.json`) |
| --- | --- | --- |
| UI Framework | `react`, `react-dom` | `^19.2.7` |
| Chess Rules | `chess.js` | `^1.4.0` |
| Board Component | `react-chessboard` | `^5.10.0` |
| Chess Engine | `stockfish` (WASM + Web Worker) | `^18.0.8` |
| Language | `typescript` | `~6.0.2` |
| Build Tool | `vite` | `^8.1.0` |
| React Optimization | `babel-plugin-react-compiler` via `@rolldown/plugin-babel` | `^1.0.0` / `^0.2.3` |
| Linting | `eslint`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` | `^10.5.0` / `^8.61.0` |

---

## Project Structure

```text
chess-react/
├── index.html                        # HTML entry point (title: "Pritam Chess React")
├── package.json                      # Dependencies, metadata, and npm scripts
├── vite.config.ts                    # Vite config with dynamic base URL and React Compiler
├── eslint.config.js                  # Flat ESLint configuration for TS/TSX
├── tsconfig.json                     # Project references root
├── tsconfig.app.json                 # TypeScript config for src/
├── tsconfig.node.json                # TypeScript config for vite.config.ts
├── .env.example                      # Example environment variables (TZ, VITE_APP_BASE_URL, etc.)
├── README.md                         # Original repository README and initial prompt
├── public/
│   ├── favicon.svg                   # App icon
│   ├── icons.svg                     # SVG icon sprite
│   ├── stockfish.js                  # Worker entrypoint loaded by ChessGame.tsx
│   ├── stockfish-worker.js           # Duplicate of stockfish.js (383 B)
│   ├── stockfish-18-lite-single.js   # Stockfish 18 JS glue loaded by the worker (21 KB)
│   ├── stockfish-18-lite-single.wasm # Stockfish 18 WASM binary loaded by the worker (7.0 MB)
│   └── stockfish.wasm                # Additional Stockfish WASM binary (7.0 MB)
└── src/
    ├── main.tsx                      # React root mount wrapped in StrictMode
    ├── index.css                     # Global typography, dark gradient background, resets
    ├── App.tsx                       # App shell rendering <ChessGame />
    ├── App.css                       # Viewport padding for .app-shell
    ├── assets/
    │   ├── react.svg                 # Unused template asset
    │   └── vite.svg                  # Unused template asset
    └── components/
        ├── ChessGame.tsx             # Complete game logic, engine worker integration, and UI
        └── ChessGame.css             # Layout, cards, evaluation bar, overlay, responsive rules
```

---

## Architecture & Code Walkthrough

The entire application uses a minimal component tree where `ChessGame` owns gameplay, UI, and Stockfish worker orchestration.

### Component Hierarchy

```mermaid
flowchart TD
    HTML["index.html (#root)"] --> Main["src/main.tsx (StrictMode)"]
    Main --> App["src/App.tsx (.app-shell)"]
    App --> ChessGame["src/components/ChessGame.tsx"]
    ChessGame --> Board["react-chessboard (&lt;Chessboard /&gt;)"]
    ChessGame --> Rules["chess.js (new Chess())"]
    ChessGame --> Worker["Web Worker (/stockfish.js?v=2)"]
    Worker --> WASM["stockfish-18-lite-single.js + .wasm"]
```

### Entry Points

- **`src/main.tsx`**: Mounts `<App />` inside `<StrictMode>` onto `#root` and imports global styles from `src/index.css`.
- **`src/App.tsx`**: Wraps `<ChessGame />` in `<main className="app-shell">`.
- **`src/index.css`**: Defines the global `Inter` font stack, dark slate gradient background (`#020617` → `#111827` → `#1e293b`), `box-sizing: border-box`, and `font: inherit` for form controls.
- **`src/App.css`**: Sets `min-height: 100vh` and outer padding (`2rem`, reduced to `1rem` at `<= 640px`).

### Pure Helper Functions (`src/components/ChessGame.tsx`)

| Function | Purpose |
| --- | --- |
| `getGameStatus(game)` | Returns `{ label, tone }` (`neutral` \| `warning` \| `danger`) checking checkmate, stalemate, insufficient material, threefold repetition, general draw, check, and normal turn. |
| `getMovePairs(history)` | Groups a flat array of SAN move strings into `[whiteMove, blackMove?]` tuples for the two-column move list. |
| `getEvaluationMeta(scoreText)` | Converts Stockfish's `engineScore` string (`"Mate N"` or centipawn float string like `"0.45"`) into `{ label, text, percent, side }`. Centipawn values are clamped to `[-5, +5]` and mapped linearly to `[0%, 100%]`. |

### React State (`src/components/ChessGame.tsx`)

| Group | State Variable | Default | Purpose |
| --- | --- | --- | --- |
| Game | `game` | `new Chess()` | Active `chess.js` board/position instance |
| Game | `moveHistory` | `[]` | Flat list of SAN moves played |
| Game | `selectedSquare` | `null` | Selected square for click-to-move |
| Board UI | `boardWidth` | `320`–`620` | Responsive square board width in px |
| Board UI | `boardOrientation` | `'white'` | `'white'` or `'black'` perspective |
| Board UI | `showCoordinates` | `true` | Toggle rank/file notation |
| Board UI | `showLegalMoves` | `true` | Toggle legal destination highlights |
| Mode | `playMode` | `'ai'` | `'local'` or `'ai'` |
| Mode | `aiColor` | `'black'` | Which side Stockfish controls in AI mode |
| Engine Config | `skillLevel` | `10` | UCI `Skill Level` (`0`–`20`) |
| Engine Config | `searchDepth` | `12` | Depth used for AI moves and Hint (`4`–`20`) |
| Engine Config | `analysisDepth` | `16` | Depth used for Analyze (`6`–`28`) |
| Engine Config | `multiPV` | `3` | Number of candidate lines (`1`–`5`) |
| Engine Output | `engineReady` | `false` | `true` after worker responds with `uciok` |
| Engine Output | `engineThinking` | `false` | `true` while a `go depth` search is active |
| Engine Output | `analysisMode` | `false` | Controls visibility of MultiPV lines panel |
| Engine Output | `engineLines` | `[]` | Formatted PV strings (`#1 +0.35 e2e4 ...`) |
| Engine Output | `bestEngineMove` | `null` | Best UCI move (e.g., `e2e4`) for highlighting |
| Engine Output | `engineScore` | `null` | Latest score string (`+0.35` or `Mate 3`) |
| Engine Output | `engineDepth` | `0` | Latest reported search depth |
| Misc UI | `hintMessage` | `null` | Status/feedback message in engine card |
| Misc UI | `copiedFen` | `false` | Transient feedback for Copy FEN button |
| Misc UI | `pgnText` | `''` | Controlled value for PGN textarea |

### Refs for Worker Synchronization

Because the Web Worker `onmessage` handler is registered once on mount, `ChessGame` mirrors frequently changing state into refs to avoid stale closures:

- `engineRef`: Holds the `Worker` instance.
- `activeFenRef`: FEN string of the position currently being searched; stale `info` / `bestmove` lines for other positions are ignored.
- `autoMoveRef`: When `true`, receiving `bestmove` automatically applies the move on the board (used for AI turns).
- `engineThinkingRef`: Tracks whether a search is in progress without waiting for React re-renders.
- `multiPVRef`: Keeps the latest `multiPV` count accessible inside `onmessage`.
- `gameRef`, `playModeRef`, `aiColorRef`, `skillLevelRef`, `applyMoveRef`: Keep worker callbacks aligned with the latest state and move handler.
- `searchPendingRef`: Currently reset to `false` on `bestmove` (not set to `true` elsewhere).

### Move Execution & Board Interaction

1. **`applyMove(from, to)`** creates a fresh `new Chess(game.fen())` so React state stays immutable, attempts `nextGame.move({ from, to, promotion: 'q' })`, resets engine state, clears previous analysis/evaluation values, appends `move.san` to `moveHistory`, and clears `selectedSquare`.
2. **`handlePieceDrop`** rejects drops during the AI's turn in `'ai'` mode, then delegates to `applyMove`.
3. **`handleSquareClick`** supports click-to-move: clicking a friendly piece selects it; clicking a different square attempts to move from `selectedSquare` to the clicked square (or switches selection if the destination holds another friendly piece).
4. **Square Highlight Precedence** (later entries override earlier ones in `squareStyles`):
   1. `lastMoveStyles` (yellow)
   2. `legalMoveStyles` (green circles)
   3. `bestEngineMoveStyles` (blue border + tint)
   4. `selectedSquare` (soft blue background)

### Layout & Styling (`src/components/ChessGame.css`)

- **`.game-header`**: Flex row containing the title/repo link and `.status-card` (status pill + turn/mode meta).
- **`.game-shell`**: Two-column CSS Grid (`minmax(0, 1.7fr) minmax(280px, 0.95fr)`), collapsing to a single column below `900px`.
- **`.board-panel`**: Centered dark container (`min-height: 80vh` desktop, `58vh` at `<= 900px`, `48vh` at `<= 640px`). Board colors are configured inline on `<Chessboard />`: light `#f0e9d2`, dark `#6c8456`.
- **`.sidebar`**: Vertical stack of:
  1. `.evaluation-card` (score + animated horizontal progress bar)
  2. `.engine-card` (mode toggles, status, stats grid, sliders, Hint/Analyze/Stop buttons, MultiPV lines, hint message)
  3. `.button-panel` (New Game, Reset, Undo Move)
  4. `.utility-panel` (Flip Board, Coordinates, Legal Moves, Copy FEN)
  5. PGN Import / Export card
  6. Move History card (scrollable up to `320px`)
- **`.celebration-overlay`**: Absolute overlay (`z-index: 20`, `pointer-events: none`) with 24 CSS-animated confetti elements (`@keyframes confetti-fall`) and a centered result card.

---

## Stockfish Engine Integration

Chess React runs **Stockfish 18 (lite, single-threaded WebAssembly)** entirely client-side inside a dedicated Web Worker so engine searches never block the React UI thread.

### Engine Assets in `public/`

| File | Size | Role |
| --- | --- | --- |
| `public/stockfish.js` | `383 B` | Worker entrypoint instantiated by `ChessGame.tsx` (`new Worker('/stockfish.js?v=2')`) |
| `public/stockfish-worker.js` | `383 B` | Identical copy of `stockfish.js` (not referenced by app code) |
| `public/stockfish-18-lite-single.js` | `21 KB` | Stockfish JS wrapper imported via `self.importScripts(...)` |
| `public/stockfish-18-lite-single.wasm` | `7.0 MB` | WASM binary resolved by `Module.locateFile` inside the worker |
| `public/stockfish.wasm` | `7.0 MB` | Additional WASM binary in `public/` (not referenced by `stockfish.js`) |

`public/stockfish.js` configures `self.Module.locateFile` so any `.wasm` request resolves relative to `self.location` to `./stockfish-18-lite-single.wasm`, then loads `./stockfish-18-lite-single.js`.

### Worker Communication Lifecycle

```mermaid
sequenceDiagram
    participant UI as ChessGame.tsx
    participant W as Web Worker (stockfish.js)

    UI->>W: new Worker('/stockfish.js?v=2')
    UI->>W: postMessage('uci')
    W-->>UI: 'uciok'
    UI->>W: setoption name UCI_LimitStrength value true
    UI->>W: setoption name Skill Level value <skillLevel>
    UI->>W: setoption name MultiPV value <multiPV>

    Note over UI,W: On AI turn, Hint, or Analyze
    UI->>W: postMessage('stop')
    UI->>W: postMessage('position fen <fen>')
    UI->>W: postMessage('go depth <depth>')
    W-->>UI: 'info depth ... score (cp|mate) ... multipv ... pv ...'
    W-->>UI: 'bestmove <from><to>[promo]'

    Note over UI,W: On unmount
    UI->>W: postMessage('quit') & worker.terminate()
```

### UCI Commands Sent by the App

| Command | Trigger | Purpose |
| --- | --- | --- |
| `uci` | On mount | Initializes UCI mode |
| `setoption name UCI_LimitStrength value true` | After `uciok` | Enables strength limiting |
| `setoption name Skill Level value <0..20>` | After `uciok` and slider change | Controls playing strength |
| `setoption name MultiPV value <1..5>` | After `uciok` and slider change | Sets number of principal variation lines |
| `position fen <fen>` | `startEngineSearch` | Loads current board position |
| `go depth <depth>` | `startEngineSearch` | Starts fixed-depth search (`searchDepth` or `analysisDepth`) |
| `stop` | `resetEngineState` / before new search | Cancels active search |
| `quit` | Component unmount | Cleanly exits engine before `worker.terminate()` |

### Parsing Worker Output

Inside `worker.onmessage`, `ChessGame.tsx` guards `info` and `bestmove` messages by verifying `activeFenRef.current === gameRef.current.fen()` so late output from a canceled search is discarded.

- **`engine-load-error`**: Marks `engineReady` as `false` and shows an initialization error message.
- **`uciok`**: Marks `engineReady` as `true` and pushes initial UCI options.
- **`info` lines**: Parsed with regular expressions:
  - Depth: `/\bdepth\s+(\d+)/i`
  - Score: `/\bscore\s+(cp|mate)\s+(-?\d+)/i` (centipawns divided by `100` to two decimals, or `Mate <N>`)
  - MultiPV index: `/\bmultipv\s+(\d+)/i`
  - Principal variation moves: `/\bpv\s+(.+)$/i`
  - Stored in `engineLines` as `#<rank> <score> <pv>`.
- **`bestmove` lines**: Parsed with `/bestmove ([a-h][1-8][a-h][1-8][nbrq]?)/`. Updates `bestEngineMove`, stops the thinking indicator, and—if `autoMoveRef.current` is `true`, `playMode` is `'ai'`, the game is not over, and it is still the AI's turn—calls `applyMoveRef.current(from, to)`.

### Evaluation Bar Calculation

`getEvaluationMeta(scoreText)` maps the engine score to the bar width:

- **No score yet**: `50%`, label `"No evaluation yet"`.
- **Mate score (`Mate N`)**: `100%` if `N > 0` (White mating), `0%` if `N <= 0` (Black mating).
- **Centipawn score (pawns)**: Clamped to `[-5, +5]` and mapped using:
  $$\text{percent} = \frac{\text{clamped} + 5}{10} \times 100$$

---

## Development, Build & Deployment

### Prerequisites

- Node.js (compatible with Vite 8 and TypeScript 6)
- `npm` or `yarn` (both `package-lock.json` and `yarn.lock` are present in the repo)

### Getting Started

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173/chess-react/` if `VITE_APP_BASE_URL=chess-react` is set in `.env`, or `http://localhost:5173/` otherwise).

### Available Scripts

Defined in `package.json`:

| Script | Command | Description |
| --- | --- | --- |
| `dev` | `vite` | Starts the Vite dev server with HMR |
| `build` | `tsc -b && vite build` | Type-checks project references and builds `dist/` |
| `build-github-pages` | `VITE_APP_BASE_URL=${VITE_APP_BASE_URL:-chess-react} tsc -b && VITE_APP_BASE_URL=${VITE_APP_BASE_URL:-chess-react} vite build` | Builds for GitHub Pages under `/chess-react/` (or custom `VITE_APP_BASE_URL`) |
| `lint` | `eslint .` | Runs ESLint across all `.ts` and `.tsx` files |
| `preview` | `vite preview` | Serves the production build locally |

### Environment Variables

From `.env.example`:

| Variable | Example Value | Used By |
| --- | --- | --- |
| `TZ` | `Asia/Calcutta` | Environment timezone |
| `VITE_APP_BASE_URL` | `chess-react` | `vite.config.ts` to compute `base` (normalized to `/<value>/`, or `/` if unset) |
| `VITE_APP_API_URL` | `https://pritam-chess.onrender.com/` | Defined in `.env.example` (not currently referenced in `src/`) |

### Toolchain Configuration

- **Vite (`vite.config.ts`)**: Loads `.env` values via `loadEnv(mode, process.cwd())`, normalizes `VITE_APP_BASE_URL` to a leading/trailing-slash `base` path, and enables `@vitejs/plugin-react` along with `@rolldown/plugin-babel` running `reactCompilerPreset()` (**React Compiler**).
- **TypeScript (`tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`)**: Uses project references separating `src/` from `vite.config.ts`. Enables `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`, `noFallthroughCasesInSwitch`, and `verbatimModuleSyntax`. Targets `ES2023`, `jsx: "react-jsx"`, `moduleResolution: "bundler"`.
- **ESLint (`eslint.config.js`)**: Flat config ignoring `dist`, applying `js.configs.recommended`, `tseslint.configs.recommended`, `reactHooks.configs.flat.recommended`, and `reactRefresh.configs.vite` to `**/*.{ts,tsx}`.

---

## Known Quirks & Notes from the Codebase

1. **Worker path vs. subpath deployment**: `src/components/ChessGame.tsx` loads the worker with `new Worker('/stockfish.js?v=2')` (root-absolute). When deployed under a subpath via `VITE_APP_BASE_URL=chess-react` (e.g., GitHub Pages), a root-absolute path resolves to `/stockfish.js` instead of `/chess-react/stockfish.js`. Using `${import.meta.env.BASE_URL}stockfish.js?v=2` avoids this mismatch.
2. **Duplicate public engine files**: `public/stockfish-worker.js` is identical to `public/stockfish.js`, and `public/stockfish.wasm` (7.0 MB) sits unused next to `public/stockfish-18-lite-single.wasm` (7.0 MB).
3. **Pawn promotion**: `applyMove` always promotes pawns to a queen (`promotion: 'q'`); there is no promotion piece picker UI.
4. **Reset vs. New Game**: `resetCurrentGame` resets the board (`new Chess()`) while intentionally keeping `moveHistory`, and it does not clear `bestEngineMove`, `engineScore`, or `engineDepth`. `startNewGame` clears everything.
5. **Undo in AI mode**: `undoLastMove` reverts a single ply. In `'ai'` mode, undoing back to the AI's turn triggers the AI `useEffect`, causing Stockfish to immediately compute and play a new move.
6. **Unused ref**: `searchPendingRef` is reset to `false` when `bestmove` arrives, but is never set to `true` or checked.
7. **Evaluation perspective**: Stockfish UCI scores are reported from the side-to-move's perspective, while `getEvaluationMeta` always labels positive scores as White advantage and negative scores as Black advantage.
