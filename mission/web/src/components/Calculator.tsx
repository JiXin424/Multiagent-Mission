import { useState, useCallback } from 'react'

type Op = '+' | '-' | '*' | '/' | null

interface CalcState {
  display: string
  result: string | null
  error: string | null
  firstOperand: number | null
  operator: Op
  waitingForSecond: boolean
}

const opSymbol: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' }

function evaluate(a: number, b: number, op: NonNullable<Op>): number {
  switch (op) {
    case '+': return a + b
    case '-': return a - b
    case '*': return a * b
    case '/':
      if (b === 0) throw new Error('division by zero')
      return a / b
  }
}

function formatResult(n: number): string {
  if (!Number.isFinite(n)) throw new Error('Invalid result')
  if (Number.isInteger(n)) return String(n)
  return parseFloat(n.toPrecision(12)).toString()
}

const initialState: CalcState = {
  display: '0',
  result: null,
  error: null,
  firstOperand: null,
  operator: null,
  waitingForSecond: false,
}

export default function Calculator() {
  const [state, setState] = useState<CalcState>(initialState)

  const inputDigit = useCallback((digit: string) => {
    setState(prev => {
      if (prev.waitingForSecond) {
        return { ...prev, display: digit, waitingForSecond: false }
      }
      if (prev.display === '0' && digit !== '.') {
        return { ...prev, display: digit }
      }
      return { ...prev, display: prev.display + digit }
    })
  }, [])

  const inputDot = useCallback(() => {
    setState(prev => {
      if (prev.waitingForSecond) {
        return { ...prev, display: '0.', waitingForSecond: false }
      }
      if (prev.display.includes('.')) return prev
      return { ...prev, display: prev.display + '.' }
    })
  }, [])

  const clear = useCallback(() => {
    setState(initialState)
  }, [])

  const backspace = useCallback(() => {
    setState(prev => {
      if (prev.waitingForSecond || prev.error) return prev
      const next = prev.display.slice(0, -1)
      return { ...prev, display: next || '0' }
    })
  }, [])

  const toggleSign = useCallback(() => {
    setState(prev => {
      const val = parseFloat(prev.display)
      if (val === 0) return prev
      return { ...prev, display: formatResult(-val) }
    })
  }, [])

  const percent = useCallback(() => {
    setState(prev => {
      const val = parseFloat(prev.display)
      return { ...prev, display: formatResult(val / 100) }
    })
  }, [])

  const handleOperator = useCallback((nextOp: NonNullable<Op>) => {
    setState(prev => {
      const current = parseFloat(prev.display)
      if (prev.firstOperand === null) {
        return {
          ...prev,
          firstOperand: current,
          operator: nextOp,
          waitingForSecond: true,
          error: null,
        }
      }
      if (prev.waitingForSecond) {
        return { ...prev, operator: nextOp }
      }
      try {
        const result = evaluate(prev.firstOperand, current, prev.operator!)
        return {
          ...prev,
          display: formatResult(result),
          result: formatResult(result),
          firstOperand: result,
          operator: nextOp,
          waitingForSecond: true,
          error: null,
        }
      } catch (e) {
        return {
          ...prev,
          display: prev.display,
          result: null,
          error: (e as Error).message,
        }
      }
    })
  }, [])

  const equals = useCallback(() => {
    setState(prev => {
      if (prev.firstOperand === null || prev.operator === null) return prev
      const current = parseFloat(prev.display)
      try {
        const result = evaluate(prev.firstOperand, current, prev.operator)
        return {
          ...initialState,
          display: formatResult(result),
          result: formatResult(result),
        }
      } catch (e) {
        return {
          ...prev,
          result: null,
          error: (e as Error).message,
        }
      }
    })
  }, [])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key >= '0' && e.key <= '9') inputDigit(e.key)
    else if (e.key === '.') inputDot()
    else if (e.key === '+') handleOperator('+')
    else if (e.key === '-') handleOperator('-')
    else if (e.key === '*') handleOperator('*')
    else if (e.key === '/') { e.preventDefault(); handleOperator('/') }
    else if (e.key === 'Enter' || e.key === '=') equals()
    else if (e.key === 'Escape') clear()
    else if (e.key === 'Backspace') backspace()
  }, [inputDigit, inputDot, handleOperator, equals, clear, backspace])

  const buttons = [
    { label: 'C', onClick: clear },
    { label: '⌫', onClick: backspace },
    { label: '%', onClick: percent },
    { label: '÷', onClick: () => handleOperator('/') },
    { label: '7', onClick: () => inputDigit('7') },
    { label: '8', onClick: () => inputDigit('8') },
    { label: '9', onClick: () => inputDigit('9') },
    { label: '×', onClick: () => handleOperator('*') },
    { label: '4', onClick: () => inputDigit('4') },
    { label: '5', onClick: () => inputDigit('5') },
    { label: '6', onClick: () => inputDigit('6') },
    { label: '−', onClick: () => handleOperator('-') },
    { label: '1', onClick: () => inputDigit('1') },
    { label: '2', onClick: () => inputDigit('2') },
    { label: '3', onClick: () => inputDigit('3') },
    { label: '+', onClick: () => handleOperator('+') },
    { label: '0', onClick: () => inputDigit('0') },
    { label: '.', onClick: inputDot },
    { label: '+/-', onClick: toggleSign },
    { label: '=', onClick: equals },
  ]

  return (
    <div
      className="w-full max-w-[320px] mx-auto font-[var(--font-mono)]"
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      <div
        data-testid="calc-display"
        className="bg-[var(--c-bg-card)] border border-[var(--c-border)] rounded-lg p-4 mb-2 text-right min-h-[80px] flex flex-col justify-end"
      >
        <div className="text-xs text-[var(--c-text-dim)] mb-1">
          {state.firstOperand !== null && state.operator
            ? `${state.firstOperand} ${opSymbol[state.operator]}`
            : ' '}
        </div>
        <div className="text-[28px] font-semibold text-[var(--c-text-bright)] break-all">{state.display}</div>
        {state.error && <div className="text-xs text-[var(--c-accent3)] mt-1">{state.error}</div>}
      </div>
      <div className="grid grid-cols-4 gap-1">
        {buttons.map(({ label, onClick }) => (
          <button
            key={label}
            onClick={onClick}
            className="font-[var(--font-mono)] text-base py-3.5 border border-[var(--c-border)] rounded-md bg-[var(--c-bg-card)] text-[var(--c-text)] cursor-pointer transition-all duration-150 hover:bg-[rgba(0,240,255,0.08)] hover:border-[var(--c-border-active)] active:scale-95"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
