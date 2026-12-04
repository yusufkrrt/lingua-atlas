import type { Metadata } from 'next';
import { Fraunces, IBM_Plex_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { LearnerProvider } from '@/components/LearnerProvider';

const fraunces = Fraunces({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
  variable: '--font-fraunces',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const ibmMono = IBM_Plex_Mono({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-ibm-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'LinguaAtlas — Sıfırdan Dinamik Dil Öğrenme Stüdyosu',
  description:
    'Sıfırdan kişiselleştirilmiş, yapay zeka destekli dinamik dil öğrenme, seviye belirleme testi ve bulut ilerleme takip platformu.',
  openGraph: {
    title: 'LinguaAtlas — Sıfırdan Dinamik Dil Öğrenme Stüdyosu',
    description:
      'Sıfırdan kişiselleştirilmiş, yapay zeka destekli dinamik dil öğrenme, seviye belirleme testi ve bulut ilerleme takip platformu.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LinguaAtlas — Sıfırdan Dinamik Dil Öğrenme Stüdyosu',
    description:
      'Sıfırdan kişiselleştirilmiş, yapay zeka destekli dinamik dil öğrenme, seviye belirleme testi ve bulut ilerleme takip platformu.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="tr"
      className={`${fraunces.variable} ${plusJakarta.variable} ${ibmMono.variable}`}
    >
      <body suppressHydrationWarning className="min-h-screen bg-slate-50 text-slate-900">
        <ErrorBoundary>
          <LearnerProvider>{children}</LearnerProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
