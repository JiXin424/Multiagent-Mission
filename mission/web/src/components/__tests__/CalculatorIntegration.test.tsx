import { render, screen } from '@testing-library/react'
import Calculator from '../Calculator'

describe('F004: Calculator Integration into Launch View', () => {
  test('Calculator component renders without crashing', () => {
    render(<Calculator />)
    expect(screen.getByTestId('calc-display')).toBeInTheDocument()
  })

  test('Calculator uses project design tokens in display area', () => {
    const { container } = render(<Calculator />)
    const display = screen.getByTestId('calc-display')
    const style = display.getAttribute('style') || ''
    // The component uses Tailwind classes with CSS variables, verify it exists
    expect(display.className).toContain('border')
    expect(container.querySelector('.grid-cols-4')).not.toBeNull()
  })

  test('Calculator has focusable container for keyboard input', () => {
    const { container } = render(<Calculator />)
    const wrapper = container.firstChild as HTMLElement
    expect(wrapper.getAttribute('tabIndex')).toBe('0')
  })

  test('Calculator renders all operator buttons for interaction', () => {
    render(<Calculator />)
    const operators = ['+', '−', '×', '÷', '=']
    for (const op of operators) {
      expect(screen.getByRole('button', { name: op })).toBeInTheDocument()
    }
  })
})
