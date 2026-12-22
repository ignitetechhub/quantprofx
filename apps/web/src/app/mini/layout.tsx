import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "QuantProFX — Copytrade",
  description: "QuantProFX mobile copy trading mini app",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function MiniLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#000000] text-white antialiased selection:bg-blue-500/30">
      {children}
    </div>
  );
}
