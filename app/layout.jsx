"use client";
import "./globals.css";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/",          icon: "🧭", label: "나침반" },
  { href: "/simulator", icon: "💹", label: "모의투자" },
  { href: "/news",      icon: "📰", label: "뉴스분석" },
  { href: "/learn",     icon: "📚", label: "학습" },
];

export default function RootLayout({ children }) {
  const path = usePathname();

  return (
    <html lang="ko">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#06090f" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <title>Stock Compass AI</title>
        <meta name="description" content="AI 코칭 기반 주식 투자 플랫폼" />
      </head>
      <body>
        <div id="app-shell">
          {/* 헤더 */}
          <header className="app-header">
            <span className="app-header-logo">📈 Stock Compass</span>
            <span className="app-header-sub">AI 투자 코치</span>
          </header>

          {/* 콘텐츠 */}
          <main className="app-main">
            {children}
          </main>

          {/* 하단 탭바 */}
          <nav className="bottom-tabs">
            {TABS.map(t => (
              <Link
                key={t.href}
                href={t.href}
                className={`tab-item${path === t.href ? " active" : ""}`}
              >
                <span className="tab-icon">{t.icon}</span>
                <span>{t.label}</span>
              </Link>
            ))}
          </nav>
        </div>
      </body>
    </html>
  );
}
