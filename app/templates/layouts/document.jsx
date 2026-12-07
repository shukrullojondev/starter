export function Document({ lang, title, application = false, children }) {
  return (
    <html lang={lang}>
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{title} | Fastify Starter</title>
        <link rel="stylesheet" href="/assets/css/styles.css" />
        {application && (
          <link
            href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined"
            rel="stylesheet"
          />
        )}
      </head>
      <body class="bg-slate-100 text-slate-900">{children}</body>
    </html>
  );
}
