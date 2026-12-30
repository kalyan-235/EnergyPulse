import { useEffect, useState } from "react";
import MetricCard from "../components/MetricCard";
import ForecastChart from "../charts/ForecastChart";
import { getForecast, parseTimestamp } from "../services/api";

const HORIZONS = [12, 24, 48, 72, 168];

export default function Forecasting({
  households,
  selectedHousehold,
  setSelectedHousehold,
  globalError,
}) {
  const [horizon, setHorizon] = useState(24);
  const [forecast, setForecast] = useState([]);
  const [prophetWeight, setProphetWeight] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!selectedHousehold) return;
    let active = true;
    setBusy(true);
    setError("");
    setForecast([]);
    setProphetWeight(null);

    getForecast(selectedHousehold, horizon)
      .then((res) => {
        if (!active) return;
        setForecast(res.forecast || []);
        setProphetWeight(res.prophet_weight ?? null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });

    return () => {
      active = false;
    };
  }, [selectedHousehold, horizon]);

  const totalKwh = forecast.reduce((s, x) => s + x.prediction, 0);
  const avgKwh = forecast.length ? totalKwh / forecast.length : 0;
  const peak = forecast.length
    ? forecast.reduce((a, b) => (a.prediction > b.prediction ? a : b))
    : null;

  return (
    <main className="main">
      <header className="topbar">
        <div>
          <div className="eyebrow">ENERGY INTELLIGENCE / FORECASTING</div>
          <h1>Multi-horizon load forecast</h1>
          <p>Compare Prophet, LightGBM, and hybrid hourly predictions.</p>
        </div>
        <div className="controls-row">
          <div className="select-wrap">
            <label htmlFor="fc-household">HOUSEHOLD</label>
            <select
              id="fc-household"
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
          <div className="select-wrap">
            <label htmlFor="fc-horizon">HORIZON</label>
            <select
              id="fc-horizon"
              value={horizon}
              onChange={(e) => setHorizon(Number(e.target.value))}
            >
              {HORIZONS.map((h) => (
                <option key={h} value={h}>
                  {h} hours
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {(globalError || error) && <div className="error">{globalError || error}</div>}
      {busy && (
        <div className="notice">
          Generating {horizon}-hour forecast for <strong>{selectedHousehold}</strong>…
        </div>
      )}

      <section className="metrics">
        <MetricCard
          label="HORIZON"
          value={forecast.length ? `${forecast.length} h` : "—"}
          sub="Forecast window"
        />
        <MetricCard
          label="TOTAL FORECAST"
          value={forecast.length ? `${totalKwh.toFixed(2)} kWh` : "—"}
          sub="Sum over selected horizon"
        />
        <MetricCard
          label="MEAN HOURLY"
          value={forecast.length ? `${avgKwh.toFixed(3)} kWh` : "—"}
          sub="Hybrid average per hour"
        />
        <MetricCard
          label="PROPHET WEIGHT"
          value={prophetWeight !== null ? `${(prophetWeight * 100).toFixed(0)}%` : "—"}
          sub={
            peak
              ? `Peak: ${peak.prediction.toFixed(3)} kWh`
              : "Selected on validation set"
          }
        />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>
              {selectedHousehold || "—"} · Next {horizon} hours
            </h2>
            <p>Prophet vs LightGBM vs Hybrid hourly predictions (kWh)</p>
          </div>
          <span className="pill">HYBRID FORECAST</span>
        </div>
        {forecast.length ? (
          <ForecastChart data={forecast} height={340} />
        ) : (
          <div className="empty">No forecast data available.</div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Hourly forecast table</h2>
            <p>Peak hour highlighted in amber</p>
          </div>
          <span className="pill">{forecast.length} ROWS</span>
        </div>
        {forecast.length ? (
          <div className="table-wrap table-scroll">
            <table>
              <thead>
                <tr>
                  <th>TIMESTAMP</th>
                  <th>PROPHET (kWh)</th>
                  <th>LIGHTGBM (kWh)</th>
                  <th>HYBRID (kWh)</th>
                  <th>LOWER (kWh)</th>
                  <th>UPPER (kWh)</th>
                </tr>
              </thead>
              <tbody>
                {forecast.map((row) => {
                  const isPeak = peak && row.ds === peak.ds;
                  return (
                    <tr key={row.ds} className={isPeak ? "row-highlight" : ""}>
                      <td>
                        {parseTimestamp(row.ds).toLocaleString()}
                        {isPeak && (
                          <>
                            {" "}
                            <span className="pill pill-warn">PEAK</span>
                          </>
                        )}
                      </td>
                      <td>{row.prediction_prophet.toFixed(4)}</td>
                      <td>{row.prediction_lightgbm.toFixed(4)}</td>
                      <td>
                        <strong>{row.prediction.toFixed(4)}</strong>
                      </td>
                      <td>{row.yhat_lower.toFixed(4)}</td>
                      <td>{row.yhat_upper.toFixed(4)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">Select a trained household to view hourly forecasts.</div>
        )}
      </section>
    </main>
  );
}
