const rawBase = import.meta.env.BASE_URL || '/'
const siteOrigin = (import.meta.env.SITE || '').replace(/\/+$/, '')

export const basePath = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
const baseRoot = basePath.replace(/\/+$/, '')

export function withBase(path: string = '/'): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path
  if (baseRoot && (path === baseRoot || path.startsWith(`${baseRoot}/`))) return path
  return `${basePath}${path.replace(/^\/+/, '')}`
}

export function stripBase(pathname: string = '/'): string {
  if (!baseRoot) return pathname || '/'
  if (pathname === baseRoot) return '/'
  if (pathname.startsWith(`${baseRoot}/`)) return pathname.slice(baseRoot.length) || '/'
  return pathname || '/'
}

export function absoluteUrl(path: string = '/'): string {
  if (/^https?:\/\//i.test(path)) return path
  const normalized = path.startsWith('/') ? path : `/${path}`
  return new URL(withBase(normalized), `${siteOrigin}/`).href
}

export function pageUrl(pathname: string = '/'): string {
  const path = stripBase(pathname)
  const joined = `${basePath.replace(/^\//, '')}${path.replace(/^\//, '')}`
  return new URL(joined || basePath, `${siteOrigin}/`).href
}
