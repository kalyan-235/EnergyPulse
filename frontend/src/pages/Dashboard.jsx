import { useEffect, useState } from "react";
import MetricCard from "../components/MetricCard";
import ForecastChart from "../charts/ForecastChart";
import HistoryChart from "../charts/HistoryChart";
import { getForecast, getHistory, getMetrics, parseTimestamp } from "../services/api";

export default function Dashboard({
  households,
  selectedHousehold,
  setSelectedHousehold,
  globalError,
}) {
  const [historyData, setHistoryData] = useState([]);
  const [forecast, setForecast] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!selectedHousehold) return;
    let active = true;
    setBusy(true);
    setError("");
    setHistoryData([]);
    setForecast([]);
    setMetrics(null);

    Promise.allSettled([
      getHistory(selectedHousehold, 168),
      getForecast(selectedHousehold, 24),
      getMetrics(selectedHousehold),
    ])
      .then(([histRes, fcRes, metRes]) => {
        if (!active) return;
        const errors = [];
        if (histRes.status === "fulfilled") {
          setHistoryData(histRes.value.history || []);
        } else {
          errors.push(`History: ${histRes.reason.message}`);
        }
        if (fcRes.status === "fulfilled") {
          setForecast(fcRes.value.forecast || []);
        } else {
          errors.push(`Forecast: ${fcRes.reason.message}`);
        }
        if (metRes.status === "fulfilled") {
          setMetrics(metRes.value);
        } else {
          errors.push(`Metrics: ${metRes.reason.message}`);
        }
        if (errors.length) setError(errors.join(" | "));
      })
      .finally(() => {
        if (active) setBusy(false);
      });

    return () => {
      active = false;
    };
  }, [selectedHousehold]);

  const avg = forecast.length
    ? forecast.reduce((s, x) => s + x.prediction, 0) / forecast.length
    : 0;
  const peak = forecast.length
    ? forecast.reduce((a, b) => (a.prediction > b.prediction ? a : b))
    : null;
  const peakRatio = avg > 0 && peak ? ((peak.prediction - avg) / avg) * 100 : 0;

  return (
    <main className="main">
      <header className="topbar">
        <div>
          <div className="eyebrow">ENERGY INTELLIGENCE / OVERVIEW</div>
          <h1>Household energy forecast</h1>
          <p>Understand usage patterns and anticipate upcoming demand.</p>
        </div>
        <div className="select-wrap">
          <label htmlFor="overview-household">HOUSEHOLD</label>
          <select
            id="overview-household"
            value={selectedHousehold}
            onChange={(e) => setSelectedHousehold(e.target.value)}
            disabled={!households.length}
          >
            {households.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
        </div>
      </header>

      {(globalError || error) && (
        <div className="error">
          {globalError || error}
          <br />
          <small>
            Ensure the dataset is preprocessed and the selected household model is trained (run{" "}
            <code>python -m ml.train --all</code>).
          </small>
        </div>
      )}

      {busy && (
        <div className="notice">
          Loading historical usage, 24-hour forecast, and model metrics for{" "}
          <strong>{selectedHousehold}</strong>…
        </div>
      )}

      <section className="metrics">
        <MetricCard
          label="FORECAST HOURS"
          value={forecast.length || "—"}
          sub="Hourly prediction horizon"
        />
        <MetricCard
          label="MEAN FORECAST"
          value={forecast.length ? `${avg.toFixed(3)} kWh` : "—"}
          sub="Average per forecast hour"
        />
        <MetricCard
          label="PEAK FORECAST"
          value={peak ? `${peak.prediction.toFixed(3)} kWh` : "—"}
          sub={peak ? parseTimestamp(peak.ds).toLocaleString() : "No forecast yet"}
        />
        <MetricCard
          label="PROPHET BLEND WEIGHT"
          value={metrics ? `${(metrics.prophet_weight * 100).toFixed(0)}%` : "—"}
          sub="Selected on validation data"
        />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Next 24 hours</h2>
            <p>Forecast comparison by hour · kWh ({selectedHousehold || "—"})</p>
          </div>
          <span className="pill">MODEL OUTPUT</span>
        </div>
        {forecast.length ? (
          <>
            <ForecastChart data={forecast} />
            {peak && (
              <div className="peak-strip">
                <span>
                  <strong>Peak hour:</strong> {parseTimestamp(peak.ds).toLocaleString()}
                </span>
                <span>
                  <strong>Peak demand:</strong> {peak.prediction.toFixed(4)} kWh
                </span>
                <span>
                  <strong>Above mean:</strong> +{peakRatio.toFixed(1)}%
                </span>
                <span>
                  <strong>LightGBM weight:</strong>{" "}
                  {metrics ? `${((1 - metrics.prophet_weight) * 100).toFixed(0)}%` : "—"}
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="empty">No forecast available yet.</div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Recent historical usage</h2>
            <p>Last 7 days (168 hours) · kWh ({selectedHousehold || "—"})</p>
          </div>
          <span className="pill">ACTUAL METER DATA</span>
        </div>
        {historyData.length ? (
          <HistoryChart data={historyData} />
        ) : (
          <div className="empty">No historical data available.</div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Model evaluation</h2>
            <p>Held-out chronological test results ({selectedHousehold || "—"})</p>
          </div>
        </div>
        {metrics?.test_metrics ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>MODEL</th>
                  <th>MAE</th>
                  <th>RMSE</th>
                  <th>sMAPE</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(metrics.test_metrics).map(([name, m]) => (
                  <tr key={name}>
                    <td className="model-name">{name.replaceAll("_", " ")}</td>
                    <td>{m.mae.toFixed(4)}</td>
                    <td>{m.rmse.toFixed(4)}</td>
                    <td>{m.smape.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">Train a household model to view evaluation metrics.</div>
        )}
      </section>

      <footer>
        EnergyPulse · Forecasts are estimates and should not be treated as guaranteed meter readings.
      </footer>
    </main>
  );
}
