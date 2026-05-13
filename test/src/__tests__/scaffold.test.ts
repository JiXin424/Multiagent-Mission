import { describe, it, expect } from 'vitest'

describe('scaffold', () => {
  it('should verify package.json has correct dependencies', async () => {
    const pkg = await import('../../package.json', { with: { type: 'json' } })
    const deps = Object.keys(pkg.default.dependencies)
    const devDeps = Object.keys(pkg.default.devDependencies)

    expect(deps).toContain('react')
    expect(deps).toContain('react-dom')
    expect(devDeps).toContain('vite')
    expect(devDeps).toContain('@vitejs/plugin-react')
    expect(devDeps).toContain('typescript')
    expect(devDeps).toContain('tailwindcss')
  })

  it('should verify react-router-dom is a dependency', async () => {
    const pkg = await import('../../package.json', { with: { type: 'json' } })
    expect(Object.keys(pkg.default.dependencies)).toContain('react-router-dom')
  })

  it('should verify vitest is a devDependency', async () => {
    const pkg = await import('../../package.json', { with: { type: 'json' } })
    expect(Object.keys(pkg.default.devDependencies)).toContain('vitest')
  })
})
