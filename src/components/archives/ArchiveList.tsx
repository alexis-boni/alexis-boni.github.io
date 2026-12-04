import { useMemo, useState, useEffect } from 'react'
import SearchBar from './SearchBar'
import { getAllTags, slugifyTag } from '../../lib/tags'
import { searchPosts, type Post } from '../../lib/search'
import { formatDisplayDate } from '../../lib/format'
import { withBase } from '../../lib/paths'

export type ArchiveListProps = {
  posts?: Post[]
}

function useUrlQuery() {
  const [query, setQuery] = useState('')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('q')
      if (q !== null) setQuery(q)
    } catch {
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    try {
      const params = new URLSearchParams(window.location.search)
      const currentQ = params.get('q') ?? ''
      const nextQ = (query || '').trim()
      if (currentQ !== nextQ) {
        if (nextQ) {
          params.set('q', nextQ)
        } else {
          params.delete('q')
        }
        const qs = params.toString()
        const newUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`
        window.history.replaceState({}, '', newUrl)
      }
    } catch {
    }
  }, [query, ready])

  return [query, setQuery] as const
}

function PostItem({ post }: { post: Post }) {
  return (
    <li className="group py-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <time className="font-mono text-xs tabular-nums text-muted-foreground/60">
          {formatDisplayDate(post.date)}
        </time>
        <h3 className="text-base font-medium text-foreground transition-colors group-hover:text-accent">
          <a href={withBase(`/archives/${post.slug}`)}>{post.title}</a>
        </h3>
        {typeof post.readMinutes === 'number' && (
          <span className="font-mono text-[0.6875rem] text-muted-foreground/60">
            {post.readMinutes} min read
          </span>
        )}
        {post.tags && post.tags.length > 0 && (
          <span className="flex flex-wrap gap-1.5">
            {post.tags.map((tag) => (
              <a
                key={tag}
                href={withBase(`/tags/${slugifyTag(tag)}`)}
                className="font-mono text-[0.6875rem] text-muted-foreground/60 transition-colors hover:text-accent"
              >
                #{tag}
              </a>
            ))}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground text-pretty">
        {post.excerpt}
      </p>
    </li>
  )
}

export default function ArchiveList({ posts = [] }: ArchiveListProps) {
  const [query, setQuery] = useUrlQuery()

  const allTags = useMemo(() => getAllTags(posts), [posts])

  const filteredPosts = useMemo(() => {
    return searchPosts(posts || [], query || '')
  }, [posts, query])

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-10">
        <div className="max-w-md">
          <SearchBar 
            value={query || ''} 
            onChange={setQuery} 
            placeholder="Search articles..." 
          />
        </div>
        {allTags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {allTags.map((tag) => (
              <a
                key={tag.slug}
                href={withBase(`/tags/${tag.slug}`)}
                className="group inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-3 py-1 text-xs text-muted-foreground transition-all hover:border-accent/40 hover:text-accent hover:bg-card"
              >
                <span className="text-accent/70 font-mono">#</span>
                <span className="font-medium text-foreground/90 group-hover:text-accent">{tag.name}</span>
                <span className="text-muted-foreground/60 text-[11px] font-mono ml-0.5">{tag.count}</span>
              </a>
            ))}
          </div>
        )}
      </div>

      {filteredPosts.length === 0 ? (
        <div className="text-center text-muted-foreground py-12" aria-live="polite" role="status">
          No matching articles found.
        </div>
      ) : (
        <ul className="divide-y divide-border/30 border-t border-border/30">
          {filteredPosts.map((post) => (
            <PostItem key={post.slug} post={post} />
          ))}
        </ul>
      )}
    </div>
  )
}
