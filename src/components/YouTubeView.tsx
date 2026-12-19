'use client';

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import {
  Search,
  Play,
  Bookmark,
  Globe,
  RefreshCw,
  AlertCircle,
  SquarePlus,
} from 'lucide-react';
import type { YouTubeVideo } from '../types/browser';
import { SiteMark } from './SiteMark';

interface YouTubeViewProps {
  initialQuery?: string;
  initialVideoId?: string;
  reloadKey: number;
  onVideoChange: (videoId: string, title: string) => void;
  onQueryChange: (query: string) => void;
  onOpenWebProxy: (url: string, newTab?: boolean) => void;
  onBookmark: (title: string, url: string) => void;
}

const YT_TOPICS = [
  { label: 'Trending', query: 'trending videos music tech' },
  { label: 'Web Dev', query: 'react vite full stack tutorial' },
  { label: 'Music', query: 'lofi hip hop instrumental live music' },
  { label: 'Tech', query: 'latest technology gadgets review' },
  { label: 'News', query: 'world news today live' },
  { label: 'Hindi Hits', query: 'new hindi songs playlist' },
  { label: 'Deploy Guides', query: 'vercel render netlify deploy tutorial' },
];

export function YouTubeView({
  initialQuery = '',
  initialVideoId,
  reloadKey,
  onVideoChange,
  onQueryChange,
  onOpenWebProxy,
  onBookmark,
}: YouTubeViewProps) {
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery || YT_TOPICS[0].query);
  const [videos, setVideos] = useState<YouTubeVideo[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<YouTubeVideo | null>(
    initialVideoId
      ? {
          id: initialVideoId,
          title: 'YouTube Video',
          channel: 'YouTube',
          views: '',
          duration: '',
          published: '',
          thumbnail: `https://i.ytimg.com/vi/${initialVideoId}/hqdefault.jpg`,
        }
      : null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchVideos = useCallback(async (q: string) => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/youtube/search?q=${encodeURIComponent(q)}`);
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not load YouTube videos');
      }
      const list = Array.isArray(data.videos) ? (data.videos as YouTubeVideo[]) : [];
      setVideos(list);
      if (list.length === 0) {
        setError('No videos found for this search. Try another keyword.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach YouTube search');
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVideos(activeQuery);
  }, [activeQuery, reloadKey, fetchVideos]);

  useEffect(() => {
    if (initialVideoId && initialVideoId !== selectedVideo?.id) {
      setSelectedVideo({
        id: initialVideoId,
        title: 'Playing Video',
        channel: 'YouTube',
        views: '',
        duration: '',
        published: '',
        thumbnail: `https://i.ytimg.com/vi/${initialVideoId}/hqdefault.jpg`,
      });
    }
  }, [initialVideoId, selectedVideo?.id]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) return;
    setActiveQuery(trimmed);
    onQueryChange(trimmed);
  };

  const handlePickTopic = (topicQuery: string) => {
    setSearchInput(topicQuery);
    setActiveQuery(topicQuery);
    onQueryChange(topicQuery);
  };

  const handlePlayVideo = (video: YouTubeVideo) => {
    setSelectedVideo(video);
    onVideoChange(video.id, video.title);
  };

  return (
    <div className="h-full overflow-y-auto orbit-scroll bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sub-header search bar */}
      <div className="sticky top-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
            <SiteMark id="youtube" name="YouTube" size="md" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap">
              YouTube
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline whitespace-nowrap">
              In-tab player
            </span>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 max-w-xl flex items-center gap-2 min-w-[220px]">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search YouTube videos..."
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
              />
            </div>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search
            </button>
          </form>

          <button
            type="button"
            onClick={() => onOpenWebProxy('https://www.youtube.com', false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            Try Web Proxy
          </button>
        </div>

        {/* Topic quick filters */}
        <div className="max-w-7xl mx-auto flex items-center gap-1.5 mt-3 overflow-x-auto no-scrollbar">
          {YT_TOPICS.map((topic) => {
            const isActive = activeQuery.toLowerCase() === topic.query.toLowerCase();
            return (
              <button
                key={topic.label}
                type="button"
                onClick={() => handlePickTopic(topic.query)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {topic.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Active In-Tab Video Player */}
        {selectedVideo && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8 pb-8 border-b border-slate-200 dark:border-slate-800">
            <div className="lg:col-span-8">
              <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                <iframe
                  key={selectedVideo.id}
                  src={`https://www.youtube-nocookie.com/embed/${selectedVideo.id}?autoplay=1&rel=0&modestbranding=1`}
                  title={selectedVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>

              <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-lg font-semibold text-slate-900 dark:text-white leading-snug">
                    {selectedVideo.title}
                  </h1>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {selectedVideo.channel}
                    </span>
                    {selectedVideo.views && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{selectedVideo.views}</span>
                      </>
                    )}
                    {selectedVideo.published && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{selectedVideo.published}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onBookmark(
                        selectedVideo.title,
                        `https://www.youtube.com/watch?v=${selectedVideo.id}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    Bookmark
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenWebProxy(`https://www.youtube.com/watch?v=${selectedVideo.id}`, true)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <SquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    New Tab
                  </button>
                </div>
              </div>
            </div>

            {/* Up Next Queue */}
            <div className="lg:col-span-4">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
                Up Next
              </div>
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto orbit-scroll pr-1">
                {videos
                  .filter((v) => v.id !== selectedVideo.id)
                  .slice(0, 10)
                  .map((video) => (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => handlePlayVideo(video)}
                      className="w-full flex items-start gap-3 p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-900 text-left transition-colors cursor-pointer"
                    >
                      <div className="relative w-32 aspect-video rounded-md overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0">
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {video.duration && (
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono tabular-nums">
                            {video.duration}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                          {video.title}
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {video.channel}
                        </div>
                        {video.views && (
                          <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                            {video.views}
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* Loading state */}
        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-video w-full rounded-xl bg-slate-200 dark:bg-slate-800 mb-3" />
                <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-5/6 mb-2" />
                <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
              </div>
            ))}
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="max-w-lg mx-auto my-8 p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
            <AlertCircle className="w-6 h-6 text-amber-500 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm text-slate-700 dark:text-slate-300 mb-4">{error}</p>
            <button
              type="button"
              onClick={() => fetchVideos(activeQuery)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry Search
            </button>
          </div>
        )}

        {/* Video Grid */}
        {!loading && videos.length > 0 && (
          <>
            {selectedVideo && (
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
                More videos for &ldquo;{activeQuery}&rdquo;
              </h2>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {videos.map((video) => {
                const isPlaying = selectedVideo?.id === video.id;
                return (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => handlePlayVideo(video)}
                    className={`group text-left flex flex-col rounded-xl overflow-hidden transition-colors cursor-pointer ${
                      isPlaying ? 'ring-2 ring-red-500 bg-white dark:bg-slate-900 p-1.5' : ''
                    }`}
                  >
                    <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800">
                      <img
                        src={video.thumbnail}
                        alt={video.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                        <span className="w-11 h-11 rounded-full bg-red-600/95 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                        </span>
                      </div>
                      {video.duration && (
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono tabular-nums">
                          {video.duration}
                        </span>
                      )}
                    </div>
                    <div className="pt-2.5 px-0.5">
                      <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                        {video.title}
                      </h3>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {video.channel}
                      </div>
                      {(video.views || video.published) && (
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                          {video.views && <span>{video.views}</span>}
                          {video.views && video.published && <span aria-hidden="true">·</span>}
                          {video.published && <span>{video.published}</span>}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
