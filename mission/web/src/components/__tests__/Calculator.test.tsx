import { render, screen, fireEvent } from '@testing-library/react'
import Calculator from '../Calculator'

function clickButton(label: string) {
  fireEvent.click(screen.getByRole('button', { name: label }))
}

// --- F002: Visual UI tests ---

describe('Calculator Visual UI', () => {
  test('renders a display area with data-testid="calc-display"', () => {
    render(<Calculator />)
    expect(screen.getByTestId('calc-display')).toBeInTheDocument()
  })

  test('display shows initial value "0" on mount', () => {
    render(<Calculator />)
    const display = screen.getByTestId('calc-display')
    expect(display).toHaveTextContent('0')
  })

  test('display shows pending expression after operator', () => {
    render(<Calculator />)
    clickButton('8')
    clickButton('+')
    const display = screen.getByTestId('calc-display')
    expect(display.textContent).toContain('8')
    expect(display.textContent).toContain('+')
  })

  const requiredButtons = ['0','1','2','3','4','5','6','7','8','9','+','−','×','÷','=','C','⌫','.','%','+/-']
  test.each(requiredButtons)('renders button "%s"', (label) => {
    render(<Calculator />)
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
  })

  test('button grid uses grid-cols-4 class', () => {
    const { container } = render(<Calculator />)
    const grid = container.querySelector('.grid-cols-4')
    expect(grid).not.toBeNull()
  })

  test('wrapper is keyboard-focusable with tabIndex={0}', () => {
    const { container } = render(<Calculator />)
    const wrapper = container.firstChild as HTMLElement
    expect(wrapper).not.toBeNull()
    expect(wrapper.getAttribute('tabIndex')).toBe('0')
  })
})

// --- F001: State management tests ---

describe('Calculator digit input (F001)', () => {
  test('clicking digit buttons 5 then 3 updates display to 53', () => {
    render(<Calculator />)
    clickButton('5')
    clickButton('3')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('53')
  })
})

// --- F003: Arithmetic interaction tests ---

describe('Calculator arithmetic operations', () => {
  test('addition: 5 + 3 = 8', () => {
    render(<Calculator />)
    clickButton('5')
    clickButton('+')
    clickButton('3')
    clickButton('=')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('8')
  })

  test('subtract: 9 − 4 = 5', () => {
    render(<Calculator />)
    clickButton('9')
    clickButton('−')
    clickButton('4')
    clickButton('=')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('5')
  })

  test('multiplication: 3 × 7 = 21', () => {
    render(<Calculator />)
    clickButton('3')
    clickButton('×')
    clickButton('7')
    clickButton('=')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('21')
  })

  test('division: 10 ÷ 2 = 5', () => {
    render(<Calculator />)
    clickButton('1')
    clickButton('0')
    clickButton('÷')
    clickButton('2')
    clickButton('=')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('5')
  })
})

describe('Calculator error handling', () => {
  test('divide by zero shows error message', () => {
    render(<Calculator />)
    clickButton('1')
    clickButton('÷')
    clickButton('0')
    clickButton('=')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('division by zero')
  })
})

describe('Calculator clear and reset', () => {
  test('clear resets display to "0" after entering digits', () => {
    render(<Calculator />)
    clickButton('5')
    clickButton('3')
    clickButton('C')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('0')
  })

  test('clear resets display to "0" after computation', () => {
    render(<Calculator />)
    clickButton('5')
    clickButton('+')
    clickButton('3')
    clickButton('=')
    clickButton('C')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('0')
  })
})

// --- Additional coverage: keyboard input, edge cases ---

describe('Calculator keyboard input', () => {
  test('digit keys update display', () => {
    const { container } = render(<Calculator />)
    const calc = container.firstChild as HTMLElement
    fireEvent.keyDown(calc, { key: '7' })
    fireEvent.keyDown(calc, { key: '2' })
    expect(screen.getByTestId('calc-display')).toHaveTextContent('72')
  })

  test('Enter key computes result', () => {
    const { container } = render(<Calculator />)
    const calc = container.firstChild as HTMLElement
    fireEvent.keyDown(calc, { key: '4' })
    fireEvent.keyDown(calc, { key: '+' })
    fireEvent.keyDown(calc, { key: '6' })
    fireEvent.keyDown(calc, { key: 'Enter' })
    expect(screen.getByTestId('calc-display')).toHaveTextContent('10')
  })

  test('Escape key clears the calculator', () => {
    const { container } = render(<Calculator />)
    const calc = container.firstChild as HTMLElement
    fireEvent.keyDown(calc, { key: '9' })
    fireEvent.keyDown(calc, { key: 'Escape' })
    expect(screen.getByTestId('calc-display')).toHaveTextContent('0')
  })

  test('Backspace key deletes last digit', () => {
    const { container } = render(<Calculator />)
    const calc = container.firstChild as HTMLElement
    fireEvent.keyDown(calc, { key: '3' })
    fireEvent.keyDown(calc, { key: '1' })
    fireEvent.keyDown(calc, { key: '4' })
    fireEvent.keyDown(calc, { key: 'Backspace' })
    expect(screen.getByTestId('calc-display')).toHaveTextContent('31')
  })

  test('Backspace on single digit shows "0"', () => {
    const { container } = render(<Calculator />)
    const calc = container.firstChild as HTMLElement
    fireEvent.keyDown(calc, { key: '5' })
    fireEvent.keyDown(calc, { key: 'Backspace' })
    expect(screen.getByTestId('calc-display')).toHaveTextContent('0')
  })
})

describe('Calculator edge cases', () => {
  test('decimal input works correctly', () => {
    render(<Calculator />)
    clickButton('3')
    clickButton('.')
    clickButton('1')
    clickButton('4')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('3.14')
  })

  test('leading zero is replaced by next digit', () => {
    render(<Calculator />)
    clickButton('0')
    clickButton('7')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('7')
  })

  test('percent converts value correctly', () => {
    render(<Calculator />)
    clickButton('5')
    clickButton('0')
    clickButton('%')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('0.5')
  })

  test('sign toggle negates positive number', () => {
    render(<Calculator />)
    clickButton('4')
    clickButton('+/-')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('-4')
  })

  test('chained operations work', () => {
    render(<Calculator />)
    clickButton('2')
    clickButton('+')
    clickButton('3')
    clickButton('+')
    clickButton('5')
    clickButton('=')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('10')
  })

  test('equals with no prior operator is no-op', () => {
    render(<Calculator />)
    clickButton('5')
    clickButton('=')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('5')
  })

  test('operator changes mid-expression', () => {
    render(<Calculator />)
    clickButton('8')
    clickButton('+')
    clickButton('×')
    clickButton('2')
    clickButton('=')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('16')
  })

  test('decimal after operator starts at 0.', () => {
    render(<Calculator />)
    clickButton('5')
    clickButton('+')
    clickButton('.')
    clickButton('5')
    clickButton('=')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('5.5')
  })
})
