import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '../..')

describe('project scaffold', () => {
  it('has package.json with required dependencies', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf-8'))
    const allDeps = [...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.devDependencies || {})]
    const required = ['react', 'react-dom', 'react-router-dom', 'tailwindcss', 'vitest', '@testing-library/react']
    for (const dep of required) {
      expect(allDeps, `missing dependency: ${dep}`).toContain(dep)
    }
  })

  it('has tsconfig.json with strict mode', () => {
    const tsconfig = JSON.parse(fs.readFileSync(path.join(root, 'tsconfig.json'), 'utf-8'))
    expect(tsconfig.compilerOptions.strict).toBe(true)
  })

  it('has vite.config.ts with defineConfig', () => {
    const content = fs.readFileSync(path.join(root, 'vite.config.ts'), 'utf-8')
    expect(content).toContain('defineConfig')
  })

  it('has tailwind.config.js with content array', () => {
    const content = fs.readFileSync(path.join(root, 'tailwind.config.js'), 'utf-8')
    expect(content).toContain('./src/**/*.{')
  })

  it('has index.html entry point', () => {
    expect(fs.existsSync(path.join(root, 'index.html'))).toBe(true)
  })

  it('has src/main.tsx entry', () => {
    expect(fs.existsSync(path.join(root, 'src/main.tsx'))).toBe(true)
  })
})
