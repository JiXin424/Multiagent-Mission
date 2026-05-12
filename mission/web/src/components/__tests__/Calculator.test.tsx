import { render, screen, fireEvent } from '@testing-library/react'
import Calculator from '../Calculator'

function clickButton(label: string) {
  fireEvent.click(screen.getByRole('button', { name: label }))
}

describe('Calculator Visual UI', () => {
  // A002-1: Display area with test marker
  test('renders a display area with data-testid="calc-display"', () => {
    render(<Calculator />)
    expect(screen.getByTestId('calc-display')).toBeInTheDocument()
  })

  // A002-4: Display shows initial value "0" on mount
  test('display shows initial value "0" on mount', () => {
    render(<Calculator />)
    const display = screen.getByTestId('calc-display')
    expect(display).toHaveTextContent('0')
  })

  // A002-2: All required buttons
  const requiredButtons = ['0','1','2','3','4','5','6','7','8','9','+','−','×','÷','=','C','⌫','.']
  test.each(requiredButtons)('renders button "%s"', (label) => {
    render(<Calculator />)
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
  })

  // A002-3: Button grid uses 4-column layout via grid-cols-4
  test('button grid uses grid-cols-4 class', () => {
    const { container } = render(<Calculator />)
    const grid = container.querySelector('.grid-cols-4')
    expect(grid).not.toBeNull()
  })
})

describe('Calculator Arithmetic', () => {
  // A002-5: 5 + 3 = 8
  test('clicking 5, +, 3, = displays "8"', () => {
    render(<Calculator />)
    clickButton('5')
    clickButton('+')
    clickButton('3')
    clickButton('=')
    const display = screen.getByTestId('calc-display')
    expect(display).toHaveTextContent('8')
  })

  // A002-6: Division by zero shows error, no crash
  test('clicking 1, ÷, 0, = displays error and no exception is thrown', () => {
    render(<Calculator />)
    clickButton('1')
    clickButton('÷')
    clickButton('0')
    clickButton('=')
    const display = screen.getByTestId('calc-display')
    expect(display).toHaveTextContent('division by zero')
  })
})
