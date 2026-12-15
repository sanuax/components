import Link from "next/link";
import type { Metadata } from "next";
import { BrandMark } from "@/components/BrandMark";
import { dict } from "@/i18n";

/** Свой заголовок вкладки: страница 404 не должна называться как главная. */
export const metadata: Metadata = { title: dict.notFound.title };

/** Своя страница 404 вместо стандартной: та же тёмная тема и понятный путь назад. */
export default function NotFound() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-16 text-center focus:outline-none"
    >
      <BrandMark className="size-16 shrink-0 shadow-lg shadow-accent/20" />
      <h1 className="mt-6 text-2xl font-semibold tracking-tight sm:text-3xl">{dict.notFound.title}</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">{dict.notFound.text}</p>
      <Link
        href="/"
        className="press mt-6 rounded-lg accent-grad px-4 py-2 text-sm font-medium text-bg hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {dict.notFound.back}
      </Link>
    </main>
  );
}
