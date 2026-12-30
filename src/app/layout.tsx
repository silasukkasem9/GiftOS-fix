import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GiftOS — Gift Shop POS',
  description: 'Professional POS system for gift shops and gift-wrapping businesses',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
