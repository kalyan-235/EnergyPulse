import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";

const MODEL_LABELS = {
  prophet: "Prophet",
  lightgbm: "LightGBM",
  hybrid: "Hybrid",
  baseline_previous_week: "Prev. Week Baseline",
};

export default function MetricsComparisonChart({
  metricsMap,
  keys = ["mae", "rmse"],
  unit = "kWh",
  height = 280,
}) {
  const chartData = Object.entries(metricsMap || {}).map(([name, m]) => {
    const row = { model: MODEL_LABELS[name] || name };
    for (const k of keys) {
      row[k.toUpperCase()] = Number(m[k]);
    }
    return row;
  });

  const colors = ["#168b82", "#3478c8", "#d99a38"];

  return (
    <div className="chart" style={{ height }}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e6edf2" />
          <XAxis dataKey="model" fontSize={11} />
          <YAxis fontSize={11} />
          <Tooltip
            formatter={(val) => [`${Number(val).toFixed(4)}${unit ? ` ${unit}` : ""}`]}
          />
          <Legend />
          {keys.map((k, idx) => (
            <Bar
              key={k}
              dataKey={k.toUpperCase()}
              fill={colors[idx % colors.length]}
              radius={[6, 6, 0, 0]}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
