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

  return (
    <div className="calculator" onKeyDown={handleKeyDown} tabIndex={0}>
      <div className="calculator-display" data-testid="calc-display">
        <div className="calculator-expression">
          {state.firstOperand !== null && state.operator
            ? `${state.firstOperand} ${opSymbol[state.operator]}`
            : ' '}
        </div>
        <div className="calculator-value">{state.display}</div>
        {state.error && <div className="calculator-error">{state.error}</div>}
      </div>
      <div className="calculator-grid">
        <button onClick={clear}>C</button>
        <button onClick={backspace}>{'⌫'}</button>
        <button onClick={percent}>%</button>
        <button onClick={() => handleOperator('/')}>{'÷'}</button>
        <button onClick={() => inputDigit('7')}>7</button>
        <button onClick={() => inputDigit('8')}>8</button>
        <button onClick={() => inputDigit('9')}>9</button>
        <button onClick={() => handleOperator('*')}>{'×'}</button>
        <button onClick={() => inputDigit('4')}>4</button>
        <button onClick={() => inputDigit('5')}>5</button>
        <button onClick={() => inputDigit('6')}>6</button>
        <button onClick={() => handleOperator('-')}>{'−'}</button>
        <button onClick={() => inputDigit('1')}>1</button>
        <button onClick={() => inputDigit('2')}>2</button>
        <button onClick={() => inputDigit('3')}>3</button>
        <button onClick={() => handleOperator('+')}>+</button>
        <button onClick={() => inputDigit('0')}>0</button>
        <button onClick={inputDot}>.</button>
        <button onClick={toggleSign}>+/-</button>
        <button onClick={equals}>=</button>
      </div>
    </div>
  )
}
