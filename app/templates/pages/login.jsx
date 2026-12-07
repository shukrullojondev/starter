import { Document } from "../layouts/document";

const field =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-2 focus:outline-blue-600";

export function Login({ lang, translations, next, invalid }) {
  const copy = translations.login;
  return (
    <Document lang={lang} title={copy.title}>
      <main class="grid min-h-screen place-items-center p-4">
        <section
          aria-labelledby="login-title"
          class="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
        >
          <h1 id="login-title" class="text-2xl font-semibold tracking-tight">
            {copy.title}
          </h1>
          <form
            action={`/${lang}/login`}
            method="post"
            encType="multipart/form-data"
            class="mt-6 space-y-4"
          >
            <input type="hidden" name="next" value={next} />
            <label class="block text-sm font-medium">
              {copy.username}
              <input
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="off"
                required
                class={field}
              />
            </label>
            <label class="block text-sm font-medium">
              {copy.password}
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                class={field}
              />
            </label>
            {invalid && (
              <p
                role="alert"
                class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {copy.invalid}
              </p>
            )}
            <button
              type="submit"
              class="min-h-10 w-full cursor-pointer rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              {copy.submit}
            </button>
          </form>
        </section>
      </main>
    </Document>
  );
}
