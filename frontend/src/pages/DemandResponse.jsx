import { useEffect, useState } from "react";
import MetricCard from "../components/MetricCard";
import ForecastChart from "../charts/ForecastChart";
import { estimateDemandResponse, getForecast, parseTimestamp } from "../services/api";

export default function DemandResponse({
  households,
  selectedHousehold,
  setSelectedHousehold,
  globalError,
}) {
  const [horizon, setHorizon] = useState(24);
  const [forecast, setForecast] = useState([]);
  const [thresholdPct, setThresholdPct] = useState(75);
  const [baselineKwh, setBaselineKwh] = useState("");
  const [targetKwh, setTargetKwh] = useState("");
  const [ratePerKwh, setRatePerKwh] = useState("5");
  const [estimate, setEstimate] = useState(null);
  const [busy, setBusy] = useState(false);
  const [estimating, setEstimating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!selectedHousehold) return;
    let active = true;
    setBusy(true);
    setError("");
    setForecast([]);
    setEstimate(null);

    getForecast(selectedHousehold, horizon)
      .then((res) => {
        if (!active) return;
        const rows = res.forecast || [];
        setForecast(rows);
        if (rows.length) {
          const total = rows.reduce((s, r) => s + r.prediction, 0);
          setBaselineKwh(total.toFixed(3));
          setTargetKwh((total * 0.85).toFixed(3));
        }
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

  const sortedVals = forecast.map((x) => x.prediction).sort((a, b) => a - b);
  const pctIndex = sortedVals.length
    ? Math.min(
        sortedVals.length - 1,
        Math.floor((thresholdPct / 100) * sortedVals.length)
      )
    : 0;
  const threshold = sortedVals.length ? sortedVals[pctIndex] : null;
  const peakHours =
    threshold !== null
      ? forecast.filter((x) => x.prediction >= threshold)
      : [];
  const totalPredicted = forecast.reduce((s, x) => s + x.prediction, 0);
  const maxPeak = forecast.length
    ? forecast.reduce((a, b) => (a.prediction > b.prediction ? a : b))
    : null;

  const handleEstimate = async (e) => {
    e.preventDefault();
    setError("");
    setEstimating(true);
    try {
      const res = await estimateDemandResponse({
        baseline_kwh: baselineKwh,
        actual_or_target_kwh: targetKwh,
        rate_per_kwh: ratePerKwh,
      });
      setEstimate(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setEstimating(false);
    }
  };

  return (
    <main className="main">
      <header className="topbar">
        <div>
          <div className="eyebrow">ENERGY INTELLIGENCE / DEMAND RESPONSE</div>
          <h1>Peak load & incentive estimator</h1>
          <p>Identify high-demand forecast hours and estimate load-shifting savings.</p>
        </div>
        <div className="controls-row">
          <div className="select-wrap">
            <label htmlFor="dr-household">HOUSEHOLD</label>
            <select
              id="dr-household"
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
            <label htmlFor="dr-horizon">HORIZON</label>
            <select
              id="dr-horizon"
              value={horizon}
              onChange={(e) => setHorizon(Number(e.target.value))}
            >
              <option value={24}>24 hours</option>
              <option value={48}>48 hours</option>
            </select>
          </div>
        </div>
      </header>

      {(globalError || error) && <div className="error">{globalError || error}</div>}
      {busy && (
        <div className="notice">
          Loading demand-response forecast for <strong>{selectedHousehold}</strong>…
        </div>
      )}

      <section className="metrics">
        <MetricCard
          label="PREDICTED DEMAND"
          value={forecast.length ? `${totalPredicted.toFixed(2)} kWh` : "—"}
          sub={`Next ${horizon} hours total`}
        />
        <MetricCard
          label="PEAK HOUR LOAD"
          value={maxPeak ? `${maxPeak.prediction.toFixed(3)} kWh` : "—"}
          sub={maxPeak ? parseTimestamp(maxPeak.ds).toLocaleString() : "—"}
        />
        <MetricCard
          label="FLAGGED PEAK HOURS"
          value={forecast.length ? peakHours.length : "—"}
          sub={
            threshold !== null
              ? `>= ${threshold.toFixed(3)} kWh (P${thresholdPct})`
              : "—"
          }
        />
        <MetricCard
          label="ESTIMATED INCENTIVE"
          value={estimate ? `${estimate.estimated_incentive.toFixed(2)}` : "—"}
          sub={
            estimate
              ? `Reduction: ${estimate.estimated_reduction_kwh.toFixed(3)} kWh`
              : "Run estimator below"
          }
        />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Peak-load identification</h2>
            <p>Forecast hours at or above the selected percentile threshold</p>
          </div>
          <div className="select-wrap">
            <label htmlFor="dr-threshold">THRESHOLD PERCENTILE</label>
            <select
              id="dr-threshold"
              value={thresholdPct}
              onChange={(e) => setThresholdPct(Number(e.target.value))}
            >
              <option value={50}>50th percentile (median)</option>
              <option value={75}>75th percentile (recommended)</option>
              <option value={90}>90th percentile (strict peak)</option>
            </select>
          </div>
        </div>
        {forecast.length ? (
          <ForecastChart data={forecast} threshold={threshold} />
        ) : (
          <div className="empty">No forecast data available.</div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Demand-response incentive calculator</h2>
            <p>
              Pre-filled with {selectedHousehold || "selected household"} predicted demand;
              adjust values and compute via backend API.
            </p>
          </div>
          <span className="pill">POST /api/demand-response/estimate</span>
        </div>

        <form className="form-grid" onSubmit={handleEstimate}>
          <div className="field">
            <label htmlFor="dr-baseline">BASELINE CONSUMPTION (kWh)</label>
            <input
              id="dr-baseline"
              type="number"
              min="0"
              step="0.001"
              value={baselineKwh}
              onChange={(e) => setBaselineKwh(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="dr-target">TARGET / ACTUAL (kWh)</label>
            <input
              id="dr-target"
              type="number"
              min="0"
              step="0.001"
              value={targetKwh}
              onChange={(e) => setTargetKwh(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="dr-rate">INCENTIVE RATE (per kWh)</label>
            <input
              id="dr-rate"
              type="number"
              min="0"
              step="0.01"
              value={ratePerKwh}
              onChange={(e) => setRatePerKwh(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={estimating}>
            {estimating ? "Calculating…" : "Calculate"}
          </button>
        </form>

        {estimate && (
          <div className="result-banner">
            <div>
              <span>ESTIMATED REDUCTION</span>
              <strong>{estimate.estimated_reduction_kwh.toFixed(4)} kWh</strong>
            </div>
            <div>
              <span>RATE PER kWh</span>
              <strong>{estimate.rate_per_kwh}</strong>
            </div>
            <div>
              <span>ESTIMATED INCENTIVE</span>
              <strong>{estimate.estimated_incentive.toFixed(2)}</strong>
            </div>
            <p>{estimate.notice}</p>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Flagged peak hours</h2>
            <p>Predicted hours recommended for load shifting</p>
          </div>
          <span className="pill pill-warn">{peakHours.length} HOURS</span>
        </div>
        {peakHours.length ? (
          <div className="table-wrap table-scroll">
            <table>
              <thead>
                <tr>
                  <th>TIMESTAMP</th>
                  <th>HYBRID (kWh)</th>
                  <th>PROPHET (kWh)</th>
                  <th>LIGHTGBM (kWh)</th>
                  <th>ABOVE THRESHOLD</th>
                </tr>
              </thead>
              <tbody>
                {peakHours.map((row) => (
                  <tr key={row.ds} className="row-highlight">
                    <td>{parseTimestamp(row.ds).toLocaleString()}</td>
                    <td>
                      <strong>{row.prediction.toFixed(4)}</strong>
                    </td>
                    <td>{row.prediction_prophet.toFixed(4)}</td>
                    <td>{row.prediction_lightgbm.toFixed(4)}</td>
                    <td>+{(row.prediction - threshold).toFixed(4)} kWh</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">No peak hours flagged for this threshold.</div>
        )}
      </section>
    </main>
  );
}
