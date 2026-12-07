import dictionaries from "../../i18n";
import {
  SourcesPanel,
  VisitsPanel,
} from "../components/dashboard/dashboard-panels";

export default function Dashboard({ lang }) {
  const copy = dictionaries[lang].dashboard;
  const number = new Intl.NumberFormat(lang);
  const weekday = new Intl.DateTimeFormat(lang, {
    weekday: "short",
    timeZone: "UTC",
  });
  const visits = [126, 158, 147, 192, 178, 224, 215];
  const days = visits.map((_, index) =>
    weekday.format(new Date(Date.UTC(2024, 0, 1 + index))),
  );
  const channels = [480, 360, 250, 150];
  const colors = ["#2563eb", "#0f766e", "#7c3aed", "#64748b"];
  const total = visits.reduce((sum, value) => sum + value, 0);
  const stats = [
    { label: copy.total, value: total, icon: "visibility" },
    {
      label: copy.average,
      value: Math.round(total / visits.length),
      icon: "bar_chart",
    },
    { label: copy.peak, value: Math.max(...visits), icon: "trending_up" },
  ];
  return (
    <section
      aria-labelledby="dashboard-title"
      class="@container [overflow-wrap:anywhere]"
    >
      <div class="space-y-4">
        <header class="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-linear-to-br from-slate-950 to-blue-900 px-4 py-5 text-white @lg:px-6 @lg:py-7">
          <div>
            <p class="text-sm font-medium text-blue-200">{copy.period}</p>
            <h1
              id="dashboard-title"
              class="mt-1 text-2xl font-semibold tracking-tight @lg:text-4xl"
            >
              {copy.title}
            </h1>
          </div>
          <span class="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-blue-100">
            {copy.demo}
          </span>
        </header>

        <dl class="grid gap-3 @2xl:grid-cols-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              class="flex min-w-0 flex-wrap items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs @lg:p-4"
            >
              <span
                aria-hidden="true"
                class="material-symbols-outlined rounded-lg bg-blue-50 p-2 text-blue-700"
              >
                {stat.icon}
              </span>
              <div class="min-w-0 flex-1">
                <dt class="text-sm text-slate-600">{stat.label}</dt>
                <dd class="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {number.format(stat.value)}
                </dd>
              </div>
            </div>
          ))}
        </dl>

        <div class="grid gap-4 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <VisitsPanel
            lang={lang}
            copy={copy}
            days={days}
            visits={visits}
            number={number}
          />
          <SourcesPanel
            lang={lang}
            copy={copy}
            channels={channels}
            colors={colors}
            number={number}
          />
        </div>
      </div>
    </section>
  );
}
