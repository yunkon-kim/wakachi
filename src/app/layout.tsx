import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Wakachi (와카치) - 띄어쓰기로 읽는 여행 일본어',
  description:
    '일본어 문장을 의미 단위(分かち書き)로 자연스럽게 띄어 표기하여 여행 전 학습과 현지 실전 검색을 돕는 정적 웹 앱입니다.',
  manifest: './manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Wakachi',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: './favicon.svg', type: 'image/svg+xml' },
      { url: './icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: './apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
};

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('wakachi:theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (stored === 'dark' || (stored !== 'light' && prefersDark)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-neutral-50 text-neutral-950 antialiased transition-colors dark:bg-neutral-950 dark:text-neutral-50"
      >
        {children}
      </body>
    </html>
  );
}
