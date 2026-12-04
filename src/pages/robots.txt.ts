import type { APIRoute } from 'astro'
import { info } from '../lib/info'

export const GET: APIRoute = () => {
  const site = info.site.url.replace(/\/+$/, '')
  const body = `User-agent: *
Allow: /

Sitemap: ${site}/sitemap.xml
`
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
