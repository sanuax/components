import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { dict } from "@/i18n";

/** Свой заголовок вкладки: страница не должна называться как главная. */
export const metadata: Metadata = { title: dict.privacy.title, description: dict.privacy.description };

/**
 * Политика конфиденциальности простым языком. Страница статическая: ни форм, ни запросов —
 * рассказывает ровно то, что делает сайт (память браузера) и чего он не делает (куки, счётчики).
 */
export default function Privacy() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 focus:outline-none sm:px-6 lg:py-14"
    >
      <div className="flex items-center gap-3">
        <BrandMark className="size-10 shrink-0 rounded-[22.5%] shadow-lg shadow-accent/15" />
        <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-muted">{dict.app.brand}</p>
      </div>

      <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">{dict.privacy.title}</h1>
      <p className="mt-1 text-xs text-muted">{dict.privacy.updated}</p>
      <p className="mt-4 text-sm leading-relaxed">{dict.privacy.intro}</p>

      {dict.privacy.sections.map((section) => (
        <section key={section.heading} className="mt-6">
          <h2 className="text-base font-semibold">{section.heading}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{section.text}</p>
        </section>
      ))}

      <p className="mt-8 text-sm">
        <a
          href="https://github.com/sanuax"
          target="_blank"
          rel="noreferrer noopener"
          className="font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {dict.privacy.contact}
        </a>
      </p>

      <Link
        href="/"
        className="press accent-grad mt-8 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-bg hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
          <path
            d="M15 6l-6 6 6 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {dict.privacy.back}
      </Link>
    </main>
  );
}
