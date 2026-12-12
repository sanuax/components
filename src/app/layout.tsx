import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { dict } from "@/i18n";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "cyrillic"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "cyrillic"],
});

const TITLE = "Сборка ПК — проверка совместимости, питания и продува";
const DESCRIPTION =
  "Калькулятор сборки компьютера: совместимость комплектующих, расчёт блока питания и продува корпуса с советами, что заменить.";

export const metadata: Metadata = {
  // Адрес сайта: Next сам добавит basePath (/components), поэтому здесь только домен.
  metadataBase: new URL("https://sanuax.github.io/"),
  applicationName: "components",
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "components",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "components", statusBarStyle: "black-translucent" },
};

/** Цвет адресной строки на телефоне — как фон сайта. */
export const viewport: Viewport = { themeColor: "#0b0d10" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {/* Для клавиатуры: первая же Tab показывает ссылку мимо шапки сразу к мастеру. */}
        <a
          href="#main"
          className="fixed top-3 left-3 z-50 -translate-y-24 rounded-lg border border-line-strong bg-panel px-4 py-2 text-sm font-medium text-fg shadow-xl transition-transform focus:translate-y-0 focus:outline-2 focus:outline-accent"
        >
          {dict.app.skip}
        </a>
        {children}
      </body>
    </html>
  );
}
