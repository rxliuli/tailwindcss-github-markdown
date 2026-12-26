import fs from 'node:fs'
import path from 'node:path'
import { compile } from 'tailwindcss'
import { describe, expect, it } from 'vitest'
import markdownPlugin from '../src/index'

async function compileWithPlugin(candidates: string[]) {
  const compiled = await compile(`@import "tailwindcss";\n@plugin "tailwindcss-github-markdown";`, {
    base: process.cwd(),
    loadStylesheet: async (id, base) => {
      const resolved =
        id === 'tailwindcss' ? path.resolve('node_modules/tailwindcss/index.css') : path.resolve(base, id)
      return {
        path: resolved,
        base: path.dirname(resolved),
        content: fs.readFileSync(resolved, 'utf8'),
      }
    },
    loadModule: async () => ({
      path: 'tailwindcss-github-markdown',
      base: process.cwd(),
      module: markdownPlugin,
    }),
  })
  return compiled.build(candidates)
}

describe('tailwindcss-github-markdown list styles', () => {
  it('restores GitHub list-style-type for ul and ol after Tailwind preflight', async () => {
    const css = await compileWithPlugin(['prose', 'dark:prose-invert'])

    // Tailwind preflight strips list markers in @layer base
    expect(css).toContain('list-style: none;')

    // Top-level and nested ul markers (GitHub defaults)
    expect(css).toContain('& :where(ul:not([type])) {\n      list-style-type: disc;\n    }')
    expect(css).toContain('& :where(ol, ul, menu, dir) :where(ul:not([type])) {\n      list-style-type: circle;\n    }')
    expect(css).toContain(
      '& :where(ol, ul, menu, dir) :where(ol, ul, menu, dir) :where(ul:not([type])) {\n      list-style-type: square;\n    }',
    )

    // Top-level and nested ol markers (GitHub defaults)
    expect(css).toContain('& :where(ol:not([type])) {\n      list-style-type: decimal;\n    }')
    expect(css).toContain('& :where(ol, ul) :where(ol:not([type])) {\n      list-style-type: lower-roman;\n    }')
    expect(css).toContain(
      '& :where(ol, ul) :where(ol, ul) :where(ol:not([type])) {\n      list-style-type: lower-alpha;\n    }',
    )
    expect(css).toContain('& :where(div>ol:not([type])) {\n      list-style-type: decimal;\n    }')
  })

  it('supports explicit HTML type attributes on ol and ul', async () => {
    const css = await compileWithPlugin(['prose'])

    expect(css).toContain('& :where(ol[type], ul[type]) {\n      list-style-type: revert;\n    }')
    expect(css).toContain('& :where(ol[type="a"]) {\n      list-style-type: lower-alpha;\n    }')
    expect(css).toContain('& :where(ol[type="i"]) {\n      list-style-type: lower-roman;\n    }')
    expect(css).toContain('& :where(ol[type="a" s]) {\n      list-style-type: lower-alpha;\n    }')
    expect(css).toContain('& :where(ol[type="A" s]) {\n      list-style-type: upper-alpha;\n    }')
    expect(css).toContain('& :where(ol[type="i" s]) {\n      list-style-type: lower-roman;\n    }')
    expect(css).toContain('& :where(ol[type="I" s]) {\n      list-style-type: upper-roman;\n    }')
    expect(css).toContain('& :where(ol[type="1"]) {\n      list-style-type: decimal;\n    }')
    expect(css).toContain('& :where(ul[type="disc" i]) {\n      list-style-type: disc;\n    }')
    expect(css).toContain('& :where(ul[type="circle" i]) {\n      list-style-type: circle;\n    }')
    expect(css).toContain('& :where(ul[type="square" i]) {\n      list-style-type: square;\n    }')
  })

  it('preserves no-list, task-list-item, and Tailwind utility overrides', async () => {
    const css = await compileWithPlugin(['prose', 'list-none'])

    expect(css).toContain('& ul.no-list {\n      padding: 0;\n      list-style-type: none;\n    }')
    expect(css).toContain('& ol.no-list {\n      padding: 0;\n      list-style-type: none;\n    }')
    expect(css).toContain('& .task-list-item {\n      list-style-type: none;\n    }')

    // .list-none utility appears after .prose so it can override zero-specificity :where(...) list rules
    expect(css.indexOf('.prose {')).toBeLessThan(css.indexOf('.list-none {'))
  })
})
