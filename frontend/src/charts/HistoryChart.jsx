import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { parseTimestamp } from "../services/api";

export default function HistoryChart({ data, height = 270 }) {
  const chartData = data.map((x) => ({
    ...x,
    time: parseTimestamp(x.ds).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
    }),
  }));

  return (
    <div className="chart" style={{ height }}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="energyFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#168b82" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#168b82" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e6edf2" />
          <XAxis dataKey="time" minTickGap={36} fontSize={11} />
          <YAxis fontSize={11} />
          <Tooltip
            formatter={(val) => [`${Number(val).toFixed(4)} kWh`, "Consumption"]}
          />
          <Area
            type="monotone"
            dataKey="y"
            name="Historical load (kWh)"
            stroke="#168b82"
            strokeWidth={2}
            fill="url(#energyFill)"
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
