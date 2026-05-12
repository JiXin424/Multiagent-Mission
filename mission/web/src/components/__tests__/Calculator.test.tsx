import { render, screen } from '@testing-library/react'
import Calculator from '../Calculator'

describe('Calculator Visual UI', () => {
  // A002-1: Display area with test marker
  test('renders a display area with data-testid="calc-display"', () => {
    render(<Calculator />)
    expect(screen.getByTestId('calc-display')).toBeInTheDocument()
  })

  // A002-5: Display shows initial value "0" on mount
  test('display shows initial value "0" on mount', () => {
    render(<Calculator />)
    const display = screen.getByTestId('calc-display')
    expect(display).toHaveTextContent('0')
  })

  // A002-2: At least 16 required buttons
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
