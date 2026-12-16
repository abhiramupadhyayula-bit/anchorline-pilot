import './globals.css';
import type { ReactNode } from 'react';

export const metadata = { title: 'Anchorline Capital · News-Driven Pilot', description: 'Autonomous news-driven paper-trading pilot' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
