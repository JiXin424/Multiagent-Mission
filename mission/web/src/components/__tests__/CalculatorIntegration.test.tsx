import { render, screen, fireEvent } from '@testing-library/react'
import LaunchView from '../LaunchView'

function clickButton(label: string) {
  fireEvent.click(screen.getByRole('button', { name: label }))
}

describe('F004: Calculator Integration into Launch View', () => {
  test('Calculator renders within LaunchView', () => {
    render(<LaunchView lang="en" />)
    expect(screen.getByTestId('calc-display')).toBeInTheDocument()
  })

  test('Calculator is interactive in LaunchView', () => {
    render(<LaunchView lang="en" />)
    clickButton('5')
    clickButton('+')
    clickButton('3')
    clickButton('=')
    expect(screen.getByTestId('calc-display')).toHaveTextContent('8')
  })

  test('Goal input still works alongside Calculator', () => {
    render(<LaunchView lang="en" />)
    expect(screen.getByPlaceholderText('Describe your mission goal...')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Describe your mission goal...')).toHaveAttribute('type', 'text')
  })

  test('Calculator uses project design tokens in display area', () => {
    const { container } = render(<LaunchView lang="en" />)
    const display = screen.getByTestId('calc-display')
    expect(display.className).toContain('border')
    expect(container.querySelector('.grid-cols-4')).not.toBeNull()
  })

  test('Calculator has focusable container for keyboard input', () => {
    render(<LaunchView lang="en" />)
    const display = screen.getByTestId('calc-display')
    const wrapper = display.closest('[tabIndex]')
    expect(wrapper).not.toBeNull()
    expect(wrapper!.getAttribute('tabIndex')).toBe('0')
  })

  test('Calculator renders all operator buttons for interaction', () => {
    render(<LaunchView lang="en" />)
    const operators = ['+', '−', '×', '÷', '=']
    for (const op of operators) {
      expect(screen.getByRole('button', { name: op })).toBeInTheDocument()
    }
  })
})
