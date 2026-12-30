import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import { parseTimestamp } from "../services/api";

export default function ForecastChart({ data, height = 310, threshold = null }) {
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
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e6edf2" />
          <XAxis dataKey="time" minTickGap={28} fontSize={11} />
          <YAxis fontSize={11} />
          <Tooltip
            formatter={(val) => [`${Number(val).toFixed(4)} kWh`]}
          />
          <Legend />
          {threshold !== null && (
            <ReferenceLine
              y={threshold}
              stroke="#a23d35"
              strokeDasharray="6 4"
              label={{
                value: `Peak threshold (${threshold.toFixed(3)} kWh)`,
                fill: "#a23d35",
                fontSize: 10,
                position: "insideTopRight",
              }}
            />
          )}
          <Line
            type="monotone"
            dataKey="prediction"
            name="Hybrid forecast (kWh)"
            stroke="#168b82"
            strokeWidth={3}
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="prediction_prophet"
            name="Prophet"
            stroke="#3478c8"
            dot={false}
          />
          <Line
            type="monotone"
            dataKey="prediction_lightgbm"
            name="LightGBM"
            stroke="#d99a38"
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
