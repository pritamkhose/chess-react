import type { Chess } from 'chess.js'

export type StatusTone = 'neutral' | 'warning' | 'danger'

export type GameStatus = {
  label: string
  tone: StatusTone
}

export type EvaluationMeta = {
  label: string
  text: string
  percent: number
  side: 'white' | 'black' | 'neutral'
}

export const getGameStatus = (game: Chess): GameStatus => {
  const turn = game.turn() === 'w' ? 'White' : 'Black'

  if (game.isCheckmate()) {
    return { label: `${turn} is checkmated.`, tone: 'danger' }
  }

  if (game.isStalemate()) {
    return { label: 'Stalemate — draw.', tone: 'warning' }
  }

  if (game.isInsufficientMaterial()) {
    return { label: 'Insufficient material — draw.', tone: 'warning' }
  }

  if (game.isThreefoldRepetition()) {
    return { label: 'Threefold repetition — draw.', tone: 'warning' }
  }

  if (game.isDraw()) {
    return { label: 'Draw by rule.', tone: 'warning' }
  }

  if (game.inCheck()) {
    return { label: `${turn} is in check.`, tone: 'warning' }
  }

  return { label: `${turn} to move.`, tone: 'neutral' }
}

export const getMovePairs = (history: string[]): string[][] => {
  const pairs: string[][] = []

  history.forEach((move, index) => {
    if (index % 2 === 0) {
      pairs.push([move])
    } else {
      pairs[pairs.length - 1].push(move)
    }
  })

  return pairs
}

export const getEvaluationMeta = (scoreText: string | null): EvaluationMeta => {
  if (!scoreText) {
    return {
      label: 'No evaluation yet',
      text: 'No evaluation yet',
      percent: 50,
      side: 'neutral',
    }
  }

  if (scoreText.startsWith('Mate')) {
    const mateValue = Number(scoreText.replace('Mate ', ''))
    const side = mateValue > 0 ? 'White' : 'Black'
    return {
      label: `${side} has a mating advantage`,
      text: scoreText,
      percent: mateValue > 0 ? 100 : 0,
      side: side.toLowerCase() as 'white' | 'black',
    }
  }

  const numericValue = Number.parseFloat(scoreText)
  if (Number.isNaN(numericValue)) {
    return {
      label: 'No evaluation yet',
      text: scoreText,
      percent: 50,
      side: 'neutral',
    }
  }

  const clamped = Math.max(-5, Math.min(5, numericValue))
  const percent = ((clamped + 5) / 10) * 100
  const side = numericValue > 0 ? 'white' : numericValue < 0 ? 'black' : 'neutral'

  return {
    label: numericValue > 0 ? 'White advantage' : numericValue < 0 ? 'Black advantage' : 'Equal position',
    text: `${numericValue > 0 ? '+' : ''}${numericValue.toFixed(2)}`,
    percent,
    side,
  }
}
