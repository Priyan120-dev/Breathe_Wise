import type { Metadata } from 'next';
import { AppShell } from '@/components/layout/AppShell';
import { BreatheWiseProvider } from '@/components/providers/BreatheWiseContext';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'BreatheWise — Urban Air Quality Assistant',
    template: '%s — BreatheWise',
  },
  description:
    'Navigate winter smog and urban air pollution with deterministic rules, grounded AI planning, indoor air toolkits, and sustainable commute choices.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.ReactElement {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <BreatheWiseProvider>
          <AppShell>{children}</AppShell>
        </BreatheWiseProvider>
      </body>
    </html>
  );
}
