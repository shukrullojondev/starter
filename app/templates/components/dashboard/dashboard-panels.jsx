import { DashboardChart } from "./dashboard-chart";

export function VisitsPanel({ lang, copy, days, visits, number }) {
  return (
    <section
      aria-labelledby="visits-title"
      class="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-xs @lg:p-5"
    >
      <h2 id="visits-title" class="text-base font-semibold text-slate-900">
        {copy.trend}
      </h2>
      <DashboardChart
        kind="line"
        lang={lang}
        copy={copy}
        labels={days}
        values={visits}
      >
        {(ready) => (
          <details
            open={!ready}
            class="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-700"
          >
            <summary class="cursor-pointer rounded font-medium text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
              {copy.showData}
            </summary>
            <dl class="mt-2 divide-y divide-slate-100">
              {days.map((day, index) => (
                <div key={day} class="flex justify-between gap-2 py-1.5">
                  <dt>{day}</dt>
                  <dd class="tabular-nums">{number.format(visits[index])}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
      </DashboardChart>
    </section>
  );
}

export function SourcesPanel({ lang, copy, channels, colors, number }) {
  return (
    <section
      aria-labelledby="sources-title"
      class="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-xs @lg:p-5"
    >
      <h2 id="sources-title" class="text-base font-semibold text-slate-900">
        {copy.sources}
      </h2>
      <DashboardChart
        kind="doughnut"
        lang={lang}
        copy={copy}
        labels={copy.channels}
        values={channels}
        colors={colors}
      />
      <dl class="mt-3 divide-y divide-slate-100 text-sm text-slate-700">
        {copy.channels.map((channel, index) => (
          <div
            key={channel}
            class="flex items-center justify-between gap-2 py-2"
          >
            <dt class="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                class="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: colors[index] }}
              ></span>
              <span class="min-w-0">{channel}</span>
            </dt>
            <dd class="font-semibold text-slate-900 tabular-nums">
              {number.format(channels[index])}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
