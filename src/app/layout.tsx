import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Deep Research Agent - AI-Powered Research Assistant",
  description: "Advanced autonomous research agent with AI-powered planning, analysis, and report generation. Start your research journey today."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
