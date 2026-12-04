if (typeof window.Chart === "function") {
  for (const canvas of document.querySelectorAll("[data-dashboard-chart]")) {
    const { dashboardChart: type, labels, values, colors, unit } = canvas.dataset;
    const isLine = type === "line";
    const data = JSON.parse(values);
    const container = canvas.parentElement;

    container.hidden = false;
    new window.Chart(canvas, {
      type,
      data: {
        labels: JSON.parse(labels),
        datasets: [
          isLine
            ? {
                label: unit,
                data,
                borderColor: "#2563eb",
                backgroundColor: "rgba(37, 99, 235, 0.12)",
                borderWidth: 2,
                pointRadius: 3,
                fill: true,
                tension: 0.3,
              }
            : { data, backgroundColor: JSON.parse(colors), borderWidth: 2, hoverOffset: 4 },
        ],
      },
      options: {
        locale: document.documentElement.lang,
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { display: false } },
        ...(isLine
          ? {
              scales: {
                x: { grid: { display: false }, ticks: { color: "#475569", maxRotation: 0 } },
                y: { beginAtZero: true, ticks: { color: "#475569", maxTicksLimit: 5 } },
              },
            }
          : { cutout: "72%", layout: { padding: 5 } }),
      },
    });

    const section = container.parentElement;
    section.querySelector("[data-chart-fallback]").hidden = true;
    const details = section.querySelector("details");
    if (details) details.open = false;
  }
}
