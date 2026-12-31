import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { getEvaluationMeta, getGameStatus, getMovePairs } from './chessHelpers'

describe('getGameStatus', () => {
  it('returns White to move at the starting position', () => {
    const game = new Chess()
    expect(getGameStatus(game)).toEqual({ label: 'White to move.', tone: 'neutral' })
  })

  it('returns Black to move after White plays', () => {
    const game = new Chess()
    game.move('e4')
    expect(getGameStatus(game)).toEqual({ label: 'Black to move.', tone: 'neutral' })
  })

  it('detects check', () => {
    const game = new Chess('4k3/8/8/8/8/8/4Q3/4K3 b - - 0 1')
    expect(getGameStatus(game)).toEqual({ label: 'Black is in check.', tone: 'warning' })
  })

  it('detects checkmate', () => {
    const game = new Chess()
    game.move('f3')
    game.move('e5')
    game.move('g4')
    game.move('Qh4#')
    expect(getGameStatus(game)).toEqual({ label: 'White is checkmated.', tone: 'danger' })
  })

  it('detects stalemate', () => {
    const game = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    expect(getGameStatus(game)).toEqual({ label: 'Stalemate — draw.', tone: 'warning' })
  })

  it('detects insufficient material', () => {
    const game = new Chess('4k3/8/8/8/8/8/8/4K3 w - - 0 1')
    expect(getGameStatus(game)).toEqual({ label: 'Insufficient material — draw.', tone: 'warning' })
  })

  it('detects threefold repetition', () => {
    const game = new Chess()
    const sequence = ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']
    sequence.forEach((move) => game.move(move))
    expect(getGameStatus(game)).toEqual({ label: 'Threefold repetition — draw.', tone: 'warning' })
  })

  it('detects fifty-move rule draw', () => {
    const game = new Chess('4k3/8/8/8/8/8/R7/4K3 w - - 100 60')
    expect(getGameStatus(game)).toEqual({ label: 'Draw by rule.', tone: 'warning' })
  })
})

describe('getMovePairs', () => {
  it('returns an empty array for empty history', () => {
    expect(getMovePairs([])).toEqual([])
  })

  it('groups even number of moves into full pairs', () => {
    expect(getMovePairs(['e4', 'e5', 'Nf3', 'Nc6'])).toEqual([
      ['e4', 'e5'],
      ['Nf3', 'Nc6'],
    ])
  })

  it('handles odd number of moves with a trailing single-move pair', () => {
    expect(getMovePairs(['e4', 'e5', 'Nf3'])).toEqual([['e4', 'e5'], ['Nf3']])
  })
})

describe('getEvaluationMeta', () => {
  it('handles null evaluation', () => {
    expect(getEvaluationMeta(null)).toEqual({
      label: 'No evaluation yet',
      text: 'No evaluation yet',
      percent: 50,
      side: 'neutral',
    })
  })

  it('handles invalid numeric evaluation text', () => {
    expect(getEvaluationMeta('invalid')).toEqual({
      label: 'No evaluation yet',
      text: 'invalid',
      percent: 50,
      side: 'neutral',
    })
  })

  it('handles positive mate scores', () => {
    expect(getEvaluationMeta('Mate 3')).toEqual({
      label: 'White has a mating advantage',
      text: 'Mate 3',
      percent: 100,
      side: 'white',
    })
  })

  it('handles negative mate scores', () => {
    expect(getEvaluationMeta('Mate -2')).toEqual({
      label: 'Black has a mating advantage',
      text: 'Mate -2',
      percent: 0,
      side: 'black',
    })
  })

  it('handles equal numeric score', () => {
    expect(getEvaluationMeta('0.00')).toEqual({
      label: 'Equal position',
      text: '0.00',
      percent: 50,
      side: 'neutral',
    })
  })

  it('handles positive numeric score and clamps at +5', () => {
    expect(getEvaluationMeta('1.5')).toEqual({
      label: 'White advantage',
      text: '+1.50',
      percent: 65,
      side: 'white',
    })
    expect(getEvaluationMeta('8.2')).toEqual({
      label: 'White advantage',
      text: '+8.20',
      percent: 100,
      side: 'white',
    })
  })

  it('handles negative numeric score and clamps at -5', () => {
    expect(getEvaluationMeta('-2.5')).toEqual({
      label: 'Black advantage',
      text: '-2.50',
      percent: 25,
      side: 'black',
    })
    expect(getEvaluationMeta('-9.0')).toEqual({
      label: 'Black advantage',
      text: '-9.00',
      percent: 0,
      side: 'black',
    })
  })
})
