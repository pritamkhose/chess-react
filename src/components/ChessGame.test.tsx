import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { CSSProperties } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ChessGame from './ChessGame'

type MockBoardOptions = {
  position: string
  onPieceDrop: (args: { sourceSquare: string; targetSquare: string | null }) => boolean
  onSquareClick: (args: { square: string }) => void
  allowDragging: boolean
  boardOrientation: 'white' | 'black'
  showNotation: boolean
  squareStyles: Record<string, CSSProperties>
  boardStyle: CSSProperties
}

let latestBoardOptions: MockBoardOptions | null = null

vi.mock('react-chessboard', () => ({
  Chessboard: ({ options }: { options: MockBoardOptions }) => {
    latestBoardOptions = options
    return (
      <div
        data-testid="mock-chessboard"
        data-position={options.position}
        data-orientation={options.boardOrientation}
        data-notation={String(options.showNotation)}
        data-dragging={String(options.allowDragging)}
        data-width={String(options.boardStyle.width)}
      />
    )
  },
}))

class MockWorker {
  static instances: MockWorker[] = []
  url: string
  onmessage: ((event: MessageEvent<string>) => void) | null = null
  onmessageerror: ((event: MessageEvent) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  postMessage = vi.fn()
  terminate = vi.fn()

  constructor(url: string) {
    this.url = url
    MockWorker.instances.push(this)
  }

  emitMessage(data: string) {
    this.onmessage?.({ data } as MessageEvent<string>)
  }

  emitError(message: string) {
    this.onerror?.({ message } as ErrorEvent)
  }

  emitMessageError() {
    this.onmessageerror?.({} as MessageEvent)
  }
}

const getWorker = () => {
  const worker = MockWorker.instances[MockWorker.instances.length - 1]
  if (!worker) {
    throw new Error('Expected MockWorker instance to exist')
  }
  return worker
}

const initEngine = () => {
  act(() => {
    getWorker().emitMessage('uciok')
  })
}

const dropPiece = (sourceSquare: string, targetSquare: string | null) => {
  let result = false
  act(() => {
    result = latestBoardOptions!.onPieceDrop({ sourceSquare, targetSquare })
  })
  return result
}

const clickSquare = (square: string) => {
  act(() => {
    latestBoardOptions!.onSquareClick({ square })
  })
}

const mockClipboard = (impl: (text: string) => Promise<void>) => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(impl) },
  })
}

describe('ChessGame', () => {
  beforeEach(() => {
    MockWorker.instances = []
    latestBoardOptions = null
    vi.stubGlobal('Worker', MockWorker)
    mockClipboard(() => Promise.resolve())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('initializes Stockfish worker, handles uciok, and cleans up on unmount', () => {
    const { unmount } = render(<ChessGame />)
    const worker = getWorker()

    expect(worker.url).toBe('/stockfish.js?v=2')
    expect(worker.postMessage).toHaveBeenCalledWith('uci')
    expect(screen.getByText('Loading…')).toBeInTheDocument()

    initEngine()

    expect(screen.getByText('Ready')).toBeInTheDocument()
    expect(worker.postMessage).toHaveBeenCalledWith('setoption name UCI_LimitStrength value true')
    expect(worker.postMessage).toHaveBeenCalledWith('setoption name Skill Level value 10')
    expect(worker.postMessage).toHaveBeenCalledWith('setoption name MultiPV value 3')

    unmount()

    expect(worker.postMessage).toHaveBeenCalledWith('quit')
    expect(worker.terminate).toHaveBeenCalledTimes(1)
  })

  it('handles worker initialization errors and message errors', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<ChessGame />)
    const worker = getWorker()

    act(() => {
      worker.emitMessage('engine-load-error')
    })
    expect(screen.getByText('Failed to initialize Stockfish engine in the web worker.')).toBeInTheDocument()

    act(() => {
      worker.emitMessageError()
    })
    expect(screen.getByText('Engine worker failed to receive messages.')).toBeInTheDocument()

    act(() => {
      worker.emitError('Script load failed')
    })
    expect(screen.getByText('Stockfish failed to load. Check console for details.')).toBeInTheDocument()
    expect(consoleErrorSpy).toHaveBeenCalled()
  })

  it('switches between AI and Local modes and handles AI auto-moves', async () => {
    const user = userEvent.setup()
    render(<ChessGame />)
    initEngine()
    const worker = getWorker()

    // Switch AI to White -> engine should immediately think
    await user.click(screen.getByRole('button', { name: 'AI as White' }))
    expect(screen.getByText('Thinking…')).toBeInTheDocument()
    expect(worker.postMessage).toHaveBeenCalledWith(expect.stringMatching(/^go depth \d+/))

    // User cannot drag during AI turn
    expect(dropPiece('e2', 'e4')).toBe(false)

    // Emit stale bestmove/info for another FEN -> ignored
    const currentFen = latestBoardOptions!.position
    act(() => {
      worker.emitMessage('info depth 10 score cp 40 multipv 1 pv e2e4 e7e5')
      worker.emitMessage('bestmove e2e4')
    })
    expect(latestBoardOptions!.position).not.toBe(currentFen)

    // Switch to Local mode
    await user.click(screen.getByRole('button', { name: 'Switch to Local mode' }))
    expect(screen.getByText(/Mode: Local two-player/)).toBeInTheDocument()
    expect(latestBoardOptions!.allowDragging).toBe(true)
  })

  it('plays valid moves via drag-and-drop and click-to-move, rejecting invalid moves', async () => {
    const user = userEvent.setup()
    render(<ChessGame />)

    // Switch to local mode so AI doesn't auto-move
    await user.click(screen.getByRole('button', { name: 'Switch to Local mode' }))

    // Null target rejected
    expect(dropPiece('e2', null)).toBe(false)
    // Illegal drop rejected
    expect(dropPiece('e2', 'e5')).toBe(false)

    // Valid drag move: e2 -> e4
    expect(dropPiece('e2', 'e4')).toBe(true)
    expect(screen.getByText('e4')).toBeInTheDocument()
    expect(screen.getByText('Black to move.')).toBeInTheDocument()

    // Click empty square clears selection
    clickSquare('a3')
    // Click Black pawn on e7, switch selection to d7, then move d7 -> d5
    clickSquare('e7')
    clickSquare('d7')
    clickSquare('d5')
    expect(screen.getByText('d5')).toBeInTheDocument()
  })

  it('supports Hint, Analyze with MultiPV/Mate parsing, sliders, and Stop', async () => {
    const user = userEvent.setup()
    render(<ChessGame />)
    await user.click(screen.getByRole('button', { name: 'Switch to Local mode' }))
    initEngine()
    const worker = getWorker()

    // Adjust sliders
    fireEvent.change(screen.getByLabelText(/Skill Level/i), { target: { value: '15' } })
    expect(worker.postMessage).toHaveBeenCalledWith('setoption name Skill Level value 15')

    fireEvent.change(screen.getByLabelText(/Search Depth/i), { target: { value: '14' } })
    fireEvent.change(screen.getByLabelText(/Analysis depth/i), { target: { value: '20' } })
    fireEvent.change(screen.getByLabelText(/Lines/i), { target: { value: '2' } })
    expect(worker.postMessage).toHaveBeenCalledWith('setoption name MultiPV value 2')

    // Request Hint
    await user.click(screen.getByRole('button', { name: 'Hint' }))
    expect(screen.getByText('Finding best move...')).toBeInTheDocument()
    expect(worker.postMessage).toHaveBeenCalledWith('go depth 14')

    // Stop engine
    await user.click(screen.getByRole('button', { name: 'Stop' }))
    expect(screen.getByText('Engine stopped.')).toBeInTheDocument()
    expect(screen.getByText('Ready')).toBeInTheDocument()

    // Request full analysis
    await user.click(screen.getByRole('button', { name: 'Analyze' }))
    expect(screen.getByText('Running full analysis...')).toBeInTheDocument()
    expect(worker.postMessage).toHaveBeenCalledWith('go depth 20')

    act(() => {
      worker.emitMessage('info depth 12 score cp 35 multipv 1 pv e2e4 e7e5')
      worker.emitMessage('info depth 12 score mate 4 multipv 2 pv d2d4 d7d5')
      worker.emitMessage('bestmove e2e4')
    })

    expect(screen.getByText('Engine lines')).toBeInTheDocument()
    expect(screen.getByText('#1 0.35 e2e4 e7e5')).toBeInTheDocument()
    expect(screen.getByText('#2 Mate 4 d2d4 d7d5')).toBeInTheDocument()
    expect(screen.getByText('e2e4')).toBeInTheDocument()
    expect(latestBoardOptions!.squareStyles.e2).toBeDefined()
    expect(latestBoardOptions!.squareStyles.e4).toBeDefined()
  })

  it('supports New Game, Reset, and Undo Move controls', async () => {
    const user = userEvent.setup()
    render(<ChessGame />)
    await user.click(screen.getByRole('button', { name: 'Switch to Local mode' }))

    dropPiece('e2', 'e4')
    dropPiece('e7', 'e5')
    expect(screen.getByText('e4')).toBeInTheDocument()
    expect(screen.getByText('e5')).toBeInTheDocument()

    // Undo reverts last ply
    await user.click(screen.getByRole('button', { name: 'Undo Move' }))
    expect(screen.queryByText('e5')).not.toBeInTheDocument()

    // Undo again on initial position is a no-op
    await user.click(screen.getByRole('button', { name: 'Undo Move' }))
    await user.click(screen.getByRole('button', { name: 'Undo Move' }))
    expect(screen.getByText('Your moves will appear here as you play.')).toBeInTheDocument()

    // Play a move then Reset -> board resets but history remains
    dropPiece('d2', 'd4')
    expect(screen.getByText('d4')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(latestBoardOptions!.position).toContain('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')
    expect(screen.getByText('d4')).toBeInTheDocument()

    // New Game clears both board and move history
    await user.click(screen.getByRole('button', { name: 'New Game' }))
    expect(screen.getByText('Your moves will appear here as you play.')).toBeInTheDocument()
  })

  it('supports board utility toggles and Copy FEN (success and failure)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    render(<ChessGame />)

    // Flip / Unflip
    await user.click(screen.getByRole('button', { name: 'Flip Board' }))
    expect(latestBoardOptions!.boardOrientation).toBe('black')
    await user.click(screen.getByRole('button', { name: 'Unflip Board' }))
    expect(latestBoardOptions!.boardOrientation).toBe('white')

    // Coordinates toggle
    await user.click(screen.getByRole('button', { name: 'Hide Coordinates' }))
    expect(latestBoardOptions!.showNotation).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Show Coordinates' }))
    expect(latestBoardOptions!.showNotation).toBe(true)

    // Legal moves toggle
    await user.click(screen.getByRole('button', { name: 'Hide Moves' }))
    expect(latestBoardOptions!.squareStyles.e4).toBeUndefined()
    await user.click(screen.getByRole('button', { name: 'Show Moves' }))
    expect(latestBoardOptions!.squareStyles.e4).toBeDefined()

    // Copy FEN success + reset label after timeout
    await user.click(screen.getByRole('button', { name: 'Copy FEN' }))
    expect(await screen.findByRole('button', { name: 'FEN Copied' })).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(1500)
    })
    expect(screen.getByRole('button', { name: 'Copy FEN' })).toBeInTheDocument()

    // Copy FEN failure
    mockClipboard(() => Promise.reject(new Error('denied')))
    await user.click(screen.getByRole('button', { name: 'Copy FEN' }))
    expect(screen.getByRole('button', { name: 'Copy FEN' })).toBeInTheDocument()

    vi.useRealTimers()
  })

  it('handles PGN import (valid and invalid) and export (success and failure)', async () => {
    const user = userEvent.setup()
    render(<ChessGame />)
    await user.click(screen.getByRole('button', { name: 'Switch to Local mode' }))

    const textarea = screen.getByPlaceholderText(/Paste PGN here/i)

    // Invalid PGN
    await user.type(textarea, 'not valid pgn %%%')
    await user.click(screen.getByRole('button', { name: 'Import PGN' }))
    expect(screen.getByText('Invalid PGN. Please check the text and try again.')).toBeInTheDocument()

    // Valid PGN resulting in checkmate overlay (Fool's Mate)
    await user.clear(textarea)
    await user.type(textarea, '1. f3 e5 2. g4 Qh4#')
    await user.click(screen.getByRole('button', { name: 'Import PGN' }))
    expect(screen.getByText('PGN imported successfully.')).toBeInTheDocument()
    expect(screen.getByText('Black wins by checkmate!')).toBeInTheDocument()
    expect(screen.getByText('🏆 Game Over')).toBeInTheDocument()

    // Export PGN success
    await user.click(screen.getByRole('button', { name: 'Copy PGN' }))
    expect(await screen.findByText('PGN copied to clipboard.')).toBeInTheDocument()

    // Export PGN clipboard rejection fallback
    mockClipboard(() => Promise.reject(new Error('blocked')))
    await user.click(screen.getByRole('button', { name: 'Copy PGN' }))
    expect(await screen.findByText('PGN ready to copy.')).toBeInTheDocument()
  })

  it('shows draw overlay on draw by stalemate/insufficient material PGN and responds to resize', async () => {
    const user = userEvent.setup()
    render(<ChessGame />)
    await user.click(screen.getByRole('button', { name: 'Switch to Local mode' }))

    const textarea = screen.getByPlaceholderText(/Paste PGN here/i)
    fireEvent.change(textarea, { target: { value: '[SetUp "1"]\n[FEN "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"]' } })
    await user.click(screen.getByRole('button', { name: 'Import PGN' }))

    expect(screen.getByText('It is a draw!')).toBeInTheDocument()
    expect(screen.getByText('🤝 Draw')).toBeInTheDocument()

    // Window resize adjusts board width across mobile, tablet, and desktop
    act(() => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 })
      window.dispatchEvent(new Event('resize'))
    })
    expect(latestBoardOptions!.boardStyle.width).toBe(368)

    act(() => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 820 })
      window.dispatchEvent(new Event('resize'))
    })
    expect(latestBoardOptions!.boardStyle.width).toBe(580)

    act(() => {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 })
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
      window.dispatchEvent(new Event('resize'))
    })
    expect(latestBoardOptions!.boardStyle.width).toBe(600)
  })

  it('switches mobile sidebar tabs cleanly', async () => {
    const user = userEvent.setup()
    render(<ChessGame />)

    const engineTab = screen.getByRole('button', { name: 'Engine' })
    const movesTab = screen.getByRole('button', { name: /^Moves \(0\)$/ })
    const pgnTab = screen.getByRole('button', { name: 'PGN' })

    expect(engineTab).toHaveAttribute('aria-pressed', 'true')
    expect(movesTab).toHaveAttribute('aria-pressed', 'false')
    expect(pgnTab).toHaveAttribute('aria-pressed', 'false')

    await user.click(movesTab)
    expect(movesTab).toHaveAttribute('aria-pressed', 'true')
    expect(engineTab).toHaveAttribute('aria-pressed', 'false')

    await user.click(pgnTab)
    expect(pgnTab).toHaveAttribute('aria-pressed', 'true')
    expect(movesTab).toHaveAttribute('aria-pressed', 'false')

    await user.click(engineTab)
    expect(engineTab).toHaveAttribute('aria-pressed', 'true')
  })

  it('shows percentage progress on evaluation bar and updates on each move', async () => {
    const user = userEvent.setup()
    render(<ChessGame />)
    initEngine()
    const worker = getWorker()

    // Switch to Local mode -> triggers auto-eval for starting position
    await user.click(screen.getByRole('button', { name: 'Switch to Local mode' }))
    expect(screen.getByRole('progressbar', { name: 'Position evaluation progress' })).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByText('Evaluating…')).toBeInTheDocument()

    // White advantage +1.50 -> White 65% / Black 35%
    act(() => {
      worker.emitMessage('info depth 10 score cp 150 pv e2e4')
    })
    expect(screen.getByText('+1.50')).toBeInTheDocument()
    expect(screen.getByText('White 65%')).toBeInTheDocument()
    expect(screen.getByText('Black 35%')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Position evaluation progress' })).toHaveAttribute('aria-valuenow', '65')

    // Play White move -> now Black to move; auto-eval fires again in Local mode
    dropPiece('e2', 'e4')
    expect(worker.postMessage).toHaveBeenCalledWith(expect.stringContaining('position fen rnbqkbnr/pppppppp/8/8/4P3'))

    // Stockfish reports +200cp from Black's perspective -> normalized to -2.00 (White 30% / Black 70%)
    act(() => {
      worker.emitMessage('info depth 10 score cp 200 pv e7e5')
    })
    expect(screen.getAllByText('-2.00')).toHaveLength(2)
    expect(screen.getByText('White 30%')).toBeInTheDocument()
    expect(screen.getByText('Black 70%')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Position evaluation progress' })).toHaveAttribute('aria-valuenow', '30')

    // Switch back to AI mode (AI plays Black): after AI plays bestmove, eval is preserved
    await user.click(screen.getByRole('button', { name: 'Switch to AI mode' }))
    act(() => {
      worker.emitMessage('bestmove e7e5')
    })
    expect(screen.getAllByText('-2.00')).toHaveLength(2)
    expect(screen.getByText('White 30%')).toBeInTheDocument()
    expect(screen.getByText('Black 70%')).toBeInTheDocument()
  })

  it('toggles between dark and light themes and persists preference', async () => {
    window.localStorage.removeItem('chess-theme')
    const user = userEvent.setup()
    render(<ChessGame />)

    expect(document.documentElement.dataset.theme).toBe('dark')
    const toggle = screen.getByRole('button', { name: 'Switch to light mode' })
    expect(toggle).toHaveTextContent('Light mode')

    await user.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem('chess-theme')).toBe('light')
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toHaveTextContent('Dark mode')

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('chess-theme')).toBe('dark')
  })
})
