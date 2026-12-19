export type TabViewKind = 'home' | 'youtube' | 'search' | 'web' | 'reader';

export type WebEngineMode = 'proxy' | 'direct';

export interface HistoryEntry {
  kind: TabViewKind;
  url: string;
  title: string;
  query?: string;
  videoId?: string;
  engineMode?: WebEngineMode;
  timestamp: number;
}

export interface BrowserTab {
  id: string;
  title: string;
  kind: TabViewKind;
  url: string;
  query?: string;
  videoId?: string;
  engineMode: WebEngineMode;
  isLoading: boolean;
  reloadKey: number;
  favicon?: string | null;
  history: HistoryEntry[];
  historyIndex: number;
}

export type SiteCategory = 'media' | 'deploy' | 'dev' | 'custom';

export interface QuickSite {
  id: string;
  name: string;
  url: string;
  description: string;
  category: SiteCategory;
  preferredView: 'youtube' | 'search' | 'web' | 'reader';
  accent: string;
  shortCode: string;
  isPinnedBar?: boolean;
  isCustom?: boolean;
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  preferredView: TabViewKind;
  createdAt: number;
}

export interface YouTubeVideo {
  id: string;
  title: string;
  channel: string;
  views: string;
  duration: string;
  published: string;
  thumbnail: string;
}

export interface WebSearchResult {
  title: string;
  url: string;
  displayUrl: string;
  snippet: string;
}

export interface ReaderBlock {
  type: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'quote' | 'code';
  text: string;
}

export interface ReaderLink {
  text: string;
  url: string;
}

export interface ReaderData {
  url: string;
  title: string;
  siteName: string;
  description: string;
  image: string | null;
  blocks: ReaderBlock[];
  links: ReaderLink[];
  status?: number;
}
