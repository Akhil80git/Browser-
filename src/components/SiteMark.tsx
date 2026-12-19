import { Globe } from 'lucide-react';

interface SiteMarkProps {
  id?: string;
  name: string;
  shortCode?: string;
  accent?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function SiteMark({ id, name, shortCode, accent, size = 'md' }: SiteMarkProps) {
  const dim =
    size === 'sm'
      ? 'w-5 h-5 text-[10px] rounded-[5px]'
      : size === 'lg'
        ? 'w-11 h-11 text-sm rounded-xl'
        : 'w-8 h-8 text-xs rounded-lg';

  const iconDim = size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';

  const key = (id || name).toLowerCase();

  if (key.includes('youtube')) {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center bg-[#DC2626] text-white shrink-0 select-none`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={iconDim} fill="currentColor">
          <path d="M9.75 15.02V8.98L15.5 12l-5.75 3.02Z" />
        </svg>
      </span>
    );
  }

  if (key.includes('vercel')) {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center bg-slate-900 dark:bg-white text-white dark:text-slate-900 shrink-0 select-none`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={iconDim} fill="currentColor">
          <path d="M12 4 21 19.5H3L12 4Z" />
        </svg>
      </span>
    );
  }

  if (key.includes('netlify')) {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center bg-[#0891B2] text-white shrink-0 select-none`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={iconDim} fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M12 3 21 12l-9 9-9-9 9-9Z" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      </span>
    );
  }

  if (key.includes('render')) {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center bg-[#0D9488] text-white shrink-0 select-none`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={iconDim} fill="currentColor">
          <path d="M16.5 4.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM6 6h4.5a4.5 4.5 0 0 1 0 9H10v4.5H6V6Z" />
        </svg>
      </span>
    );
  }

  if (key.includes('google')) {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center bg-[#2563EB] text-white font-bold shrink-0 select-none`}
        aria-hidden="true"
      >
        G
      </span>
    );
  }

  if (key.includes('github')) {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 shrink-0 select-none`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={iconDim} fill="currentColor">
          <path d="M12 2.5a9.5 9.5 0 0 0-3 18.51c.48.09.65-.2.65-.46v-1.7c-2.66.58-3.22-1.14-3.22-1.14-.43-1.1-1.06-1.4-1.06-1.4-.87-.6.07-.59.07-.59.96.07 1.46.99 1.46.99.85 1.46 2.24 1.04 2.79.8.09-.62.33-1.04.6-1.28-2.12-.24-4.35-1.06-4.35-4.73 0-1.05.37-1.9.98-2.57-.1-.24-.42-1.21.1-2.52 0 0 .8-.26 2.62.98a9.06 9.06 0 0 1 4.76 0c1.82-1.24 2.62-.98 2.62-.98.52 1.31.2 2.28.1 2.52.61.67.98 1.52.98 2.57 0 3.68-2.24 4.49-4.37 4.72.34.3.65.88.65 1.77v2.63c0 .26.17.56.66.46A9.5 9.5 0 0 0 12 2.5Z" />
        </svg>
      </span>
    );
  }

  if (shortCode || name) {
    const label = (shortCode || name.slice(0, 2)).toUpperCase();
    return (
      <span
        className={`${dim} inline-flex items-center justify-center text-white font-semibold shrink-0 select-none`}
        style={{ backgroundColor: accent || '#334155' }}
        aria-hidden="true"
      >
        {label}
      </span>
    );
  }

  return (
    <span
      className={`${dim} inline-flex items-center justify-center bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0`}
      aria-hidden="true"
    >
      <Globe className={iconDim} />
    </span>
  );
}
