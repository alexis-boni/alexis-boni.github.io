import type { Root as HastRoot } from 'hast'
import { visit } from 'unist-util-visit'

const URL_TAGS = new Set(['a', 'img', 'source', 'video', 'audio'])

export function rehypeBasePath(base: string) {
  const prefix = base.endsWith('/') ? base : `${base}/`
  const bare = prefix.replace(/\/+$/, '')

  const rewrite = (value: string): string => {
    if (!value.startsWith('/') || value.startsWith('//')) return value
    if (bare && (value === bare || value.startsWith(prefix))) return value
    return `${prefix}${value.replace(/^\/+/, '')}`
  }

  return (tree: HastRoot) => {
    visit(tree, 'element', (node) => {
      if (!URL_TAGS.has(node.tagName)) return
      const properties = node.properties ?? {}
      for (const name of ['href', 'src']) {
        const value = properties[name]
        if (typeof value === 'string') properties[name] = rewrite(value)
      }
      node.properties = properties
    })
  }
}
