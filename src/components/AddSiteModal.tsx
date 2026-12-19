'use client';

import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { QuickSite } from '../types/browser';
import { isSafeHttpUrl } from '../utils/url';

interface AddSiteModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (site: QuickSite) => void;
}

const ACCENTS = ['#2563EB', '#DC2626', '#0D9488', '#7C3AED', '#EA580C', '#16A34A', '#334155'];

export function AddSiteModal({ open, onClose, onAdd }: AddSiteModalProps) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [pinToBar, setPinToBar] = useState(true);
  const [accent, setAccent] = useState(ACCENTS[0]);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const rawUrl = url.trim();
    if (!cleanName) {
      setError('Please enter a site name.');
      return;
    }
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    if (!isSafeHttpUrl(normalized)) {
      setError('Please enter a valid http or https website URL.');
      return;
    }

    const shortCode = cleanName
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    onAdd({
      id: `custom-${Date.now()}`,
      name: cleanName,
      url: normalized,
      description: description.trim() || `Saved shortcut for ${cleanName}`,
      category: 'custom',
      preferredView: 'web',
      accent,
      shortCode: shortCode || 'WB',
      isPinnedBar: pinToBar,
      isCustom: true,
    });

    setName('');
    setUrl('');
    setDescription('');
    setPinToBar(true);
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-site-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
        <div className="flex items-center justify-between mb-5">
          <h2 id="add-site-title" className="text-base font-semibold text-slate-900 dark:text-white">
            Add Website Shortcut
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="site-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Site Name
            </label>
            <input
              id="site-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Stack Overflow"
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="site-url" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Website URL
            </label>
            <input
              id="site-url"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://stackoverflow.com"
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="site-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Short Note (optional)
            </label>
            <input
              id="site-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Developer Q&A and code examples"
              className="w-full h-10 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
            />
          </div>

          <div>
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Badge Color
            </div>
            <div className="flex items-center gap-2">
              {ACCENTS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setAccent(color)}
                  aria-label={`Select color ${color}`}
                  className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                    accent === color ? 'ring-2 ring-offset-2 ring-blue-600 dark:ring-offset-slate-900 scale-105' : ''
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={pinToBar}
              onChange={(e) => setPinToBar(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-600"
            />
            Pin to quick bookmarks bar
          </label>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors cursor-pointer"
            >
              Save Shortcut
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
