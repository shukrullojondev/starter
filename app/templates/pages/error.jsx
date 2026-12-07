import { Document } from "../layouts/document";

export function ErrorPage({ lang, statusCode, copy, homeLink }) {
  return (
    <Document lang={lang} title={`${statusCode} · ${copy.title}`}>
      <main class="grid min-h-screen place-items-center p-4">
        <section
          aria-labelledby="error-title"
          class="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 text-center shadow-xs sm:p-10"
        >
          <p class="text-5xl font-semibold tracking-tight text-blue-700 tabular-nums">
            {statusCode}
          </p>
          <h1
            id="error-title"
            class="mt-4 text-2xl font-semibold tracking-tight"
          >
            {copy.title}
          </h1>
          <p class="mt-2 text-sm text-slate-600">{copy.description}</p>
          <a
            href={`/${lang}/`}
            class="mt-6 inline-flex min-h-10 items-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            {homeLink}
          </a>
        </section>
      </main>
    </Document>
  );
}
