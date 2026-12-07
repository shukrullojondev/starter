import { useEffect, useRef, useState } from "preact/hooks";

export function DashboardChart({
  kind,
  lang,
  copy,
  labels,
  values,
  colors,
  children,
}) {
  const canvas = useRef();
  const [ready, setReady] = useState(false);
  const line = kind === "line";

  useEffect(() => {
    let active = true;
    let chart;
    import("chart.js/auto")
      .then(({ default: Chart }) => {
        if (!active || !canvas.current?.getContext("2d")) return;

        chart = new Chart(canvas.current, {
          type: kind,
          data: {
            labels,
            datasets: [
              line
                ? {
                    label: copy.title,
                    data: values,
                    borderColor: "#2563eb",
                    backgroundColor: "rgba(37, 99, 235, 0.12)",
                    borderWidth: 2,
                    pointRadius: 3,
                    fill: true,
                    tension: 0.3,
                  }
                : {
                    data: values,
                    backgroundColor: colors,
                    borderWidth: 2,
                    hoverOffset: 4,
                  },
            ],
          },
          options: {
            locale: lang,
            maintainAspectRatio: false,
            animation: false,
            plugins: { legend: { display: false } },
            ...(line
              ? {
                  scales: {
                    x: {
                      grid: { display: false },
                      ticks: { color: "#475569", maxRotation: 0 },
                    },
                    y: {
                      beginAtZero: true,
                      ticks: { color: "#475569", maxTicksLimit: 5 },
                    },
                  },
                }
              : { cutout: "72%", layout: { padding: 5 } }),
          },
        });
        setReady(true);
      })
      .catch(() => {
        // The text data stays visible if the chart cannot load.
      });
    return () => {
      active = false;
      chart?.destroy();
    };
  }, [kind, lang, copy, labels, values, colors, line]);

  return (
    <>
      {!ready && (
        <p class="mt-2 text-sm text-slate-600">{copy.chartUnavailable}</p>
      )}
      <div
        hidden={!ready}
        class={
          line
            ? "relative mt-4 h-48 @lg:h-64"
            : "relative mx-auto mt-4 h-40 max-w-60 @lg:h-48"
        }
      >
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      {children?.(ready)}
    </>
  );
}
