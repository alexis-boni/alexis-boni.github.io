import type { APIRoute } from 'astro'
import { getArchivePosts } from '../lib/archive_data'
import { getAllTags } from '../lib/tags'
import { escapeXml } from '../lib/xml'

export const GET: APIRoute = async () => {
  const site = new URL(import.meta.env.BASE_URL, import.meta.env.SITE).href.replace(/\/+$/, '')
  const posts = await getArchivePosts()

  const routes: Array<{ loc: string; lastmod?: string }> = [
    { loc: '/' },
    { loc: '/archives/' },
    { loc: '/synapsis/' },
    { loc: '/resume/' },
    ...posts.map((post) => ({ loc: `/archives/${post.slug}/`, lastmod: post.date })),
    ...getAllTags(posts).map((tag) => ({ loc: `/tags/${tag.slug}/` })),
  ]

  const urls = routes
    .map(({ loc, lastmod }) => {
      const lastmodTag = lastmod ? `<lastmod>${lastmod}</lastmod>` : ''
      return `  <url><loc>${escapeXml(site + loc)}</loc>${lastmodTag}</url>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  })
}
