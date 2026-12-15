import React, { useEffect } from 'react';
import { Calendar, Edit3, Newspaper } from 'lucide-react';
import { NewsPost } from '../types/store';
import { BookImage } from './BookImage';
import { MarkdownRenderer } from './MarkdownRenderer';

interface NewsPageProps {
  posts: NewsPost[];
  loading: boolean;
  isAdmin: boolean;
  focusedPostId?: string | null;
  onEditNewsInAdmin: () => void;
  onNavigatePath: (path: string) => void;
}

export const NewsPage: React.FC<NewsPageProps> = ({
  posts,
  loading,
  isAdmin,
  focusedPostId,
  onEditNewsInAdmin,
  onNavigatePath,
}) => {
  useEffect(() => {
    if (loading || !focusedPostId) return;
    const timer = window.setTimeout(() => {
      const target = document.getElementById(`news-${focusedPostId}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 90);
    return () => window.clearTimeout(timer);
  }, [loading, focusedPostId, posts]);

  return (
    <main className="max-w-[1040px] mx-auto px-3.5 sm:px-8 py-8 sm:py-12 space-y-8 sm:space-y-10">
      {/* Page Header */}
      <div className="border-b border-[#E5E1D8] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-mono text-[#736E65]">h1publishing.com/news</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#161615] tracking-tight">
            New Releases &amp; Press Dispatches
          </h1>
          <p className="text-sm text-[#5A5751]">
            Announcements of new printings, upcoming monographs, and editorial notes from h1 Publishing.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={onEditNewsInAdmin}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#161615] hover:bg-[#B83B28] text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            <span>Edit News Releases</span>
          </button>
        )}
      </div>

      {/* News Feed */}
      {loading ? (
        <div className="py-16 text-center text-sm text-[#6B665D]">
          Loading release dispatches...
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white border border-[#E5E1D8] rounded-xl p-10 text-center space-y-2.5">
          <Newspaper className="w-7 h-7 text-[#8A8479] mx-auto" strokeWidth={1.5} />
          <h2 className="font-serif text-xl font-semibold text-[#161615]">
            No release dispatches yet
          </h2>
          <p className="text-sm text-[#6B665D]">
            Upcoming announcements for new book releases will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-10 sm:space-y-12">
          {posts.map((post) => {
            const isFocused = Boolean(focusedPostId && post.id === focusedPostId);
            return (
              <article
                key={post.id}
                id={`news-${post.id}`}
                className={`bg-white border rounded-xl overflow-hidden scroll-mt-24 transition-shadow ${
                  isFocused
                    ? 'border-[#7A3222] ring-1 ring-[#7A3222]/25'
                    : 'border-[#E5E1D8]'
                }`}
              >
              {post.coverImage && (
                <div className="aspect-[16/7] w-full overflow-hidden bg-[#EFECE5] border-b border-[#E5E1D8]">
                  <BookImage
                    src={post.coverImage}
                    alt={post.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="p-5 sm:p-8 lg:p-10 space-y-5">
                <div className="space-y-2.5 border-b border-[#ECE8DF] pb-5">
                  <div className="inline-flex items-center gap-2 text-xs font-mono text-[#736E65] tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-[#B83B28]" />
                    <time dateTime={post.publishedDate}>{post.publishedDate}</time>
                  </div>

                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#161615] leading-tight">
                    {post.title}
                  </h2>

                  {post.summary && (
                    <p className="text-sm sm:text-base text-[#5A5751] leading-relaxed">
                      {post.summary}
                    </p>
                  )}
                </div>

                <MarkdownRenderer
                  content={post.markdownContent}
                  onNavigatePath={onNavigatePath}
                />
              </div>
            </article>
            );
          })}
        </div>
      )}
    </main>
  );
};
