import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Orbit Browser',
  description:
    'A built-in multi-tab web browser with quick-launch access for YouTube, Google, Render, Vercel, Netlify, and other websites inside one unified workspace.',
  openGraph: {
    title: 'Orbit Browser',
    description:
      'A built-in multi-tab web browser with quick-launch access for YouTube, Google, Render, Vercel, Netlify, and other websites inside one unified workspace.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Orbit Browser',
    description:
      'A built-in multi-tab web browser with quick-launch access for YouTube, Google, Render, Vercel, Netlify, and other websites inside one unified workspace.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="h-full overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        {children}
      </body>
    </html>
  );
}
