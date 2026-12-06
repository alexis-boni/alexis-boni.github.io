import type { APIRoute } from 'astro'

export const GET: APIRoute = () => {
  const site = new URL(import.meta.env.BASE_URL, import.meta.env.SITE).href.replace(/\/+$/, '')
  const body = `User-agent: *
Allow: /

Sitemap: ${site}/sitemap.xml
`
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
