import type { APIRoute } from 'astro'
import { getArchiveEntries } from '../lib/archive_data'
import { info } from '../lib/info'
import { escapeXml } from '../lib/xml'

export const GET: APIRoute = async () => {
  const site = new URL(import.meta.env.BASE_URL, import.meta.env.SITE).href.replace(/\/+$/, '')
  const entries = await getArchiveEntries()

  const items = entries
    .map((entry) => {
      const url = `${site}/archives/${entry.id}/`
      return `<item>
  <title>${escapeXml(entry.data.title)}</title>
  <link>${escapeXml(url)}</link>
  <guid isPermaLink="true">${escapeXml(url)}</guid>
  <description>${escapeXml(entry.data.description)}</description>
  <pubDate>${new Date(entry.data.date).toUTCString()}</pubDate>
</item>`
    })
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${escapeXml(info.site.title)}</title>
  <link>${escapeXml(`${site}/`)}</link>
  <description>${escapeXml(info.site.description)}</description>
  <language>${escapeXml((info.site.locale ?? 'en_US').replace('_', '-'))}</language>
  <atom:link href="${escapeXml(`${site}/rss.xml`)}" rel="self" type="application/rss+xml"/>
${items}
</channel>
</rss>`

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  })
}
