import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'AI Engineering Meetup — Chiang Mai',
  description:
    'Join the AI Engineering Meetup every Thursday at 5:30 pm in the 3rd floor conference room at 4Seas Nimman Coliving Coworking Space, Chiang Mai. Suggest topics and vote on what we discuss.',
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
