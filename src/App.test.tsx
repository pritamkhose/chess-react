import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

vi.mock('react-chessboard', () => ({
  Chessboard: () => <div data-testid="mock-chessboard" />,
}))

class StubWorker {
  onmessage: ((event: MessageEvent<string>) => void) | null = null
  onmessageerror: ((event: MessageEvent) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  postMessage = vi.fn()
  terminate = vi.fn()
}

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal('Worker', StubWorker)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders the app shell and ChessGame component', () => {
    render(<App />)

    expect(screen.getByRole('main')).toHaveClass('app-shell')
    expect(screen.getByText('React + chess.js + Stockfish')).toBeInTheDocument()
    expect(screen.getByTestId('mock-chessboard')).toBeInTheDocument()
  })
})
