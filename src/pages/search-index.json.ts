import type { APIRoute } from 'astro'
import { getArchivePosts } from '../lib/archive_data'

export const GET: APIRoute = async () => {
  const posts = await getArchivePosts()
  return new Response(JSON.stringify(posts), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
