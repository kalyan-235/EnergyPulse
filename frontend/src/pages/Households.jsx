import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import MetricCard from "../components/MetricCard";
import { getHouseholdSummaries, parseTimestamp } from "../services/api";

export default function Households({
  selectedHousehold,
  setSelectedHousehold,
  globalError,
}) {
  const [summaries, setSummaries] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    setBusy(true);
    setError("");
    getHouseholdSummaries()
      .then((res) => {
        if (!active) return;
        setSummaries(res.households || []);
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
  }, []);

  const totalCombined = summaries.reduce((s, x) => s + x.total_kwh, 0);
  const trainedCount = summaries.filter((x) => x.model_trained).length;
  const highestPeak = summaries.length
    ? summaries.reduce((a, b) => (a.peak_kwh > b.peak_kwh ? a : b))
    : null;

  const openPage = (hid, path) => {
    setSelectedHousehold(hid);
    navigate(path);
  };

  return (
    <main className="main">
      <header className="topbar">
        <div>
          <div className="eyebrow">ENERGY INTELLIGENCE / HOUSEHOLDS</div>
          <h1>Monitored households</h1>
          <p>Historical consumption statistics and model readiness across all meters.</p>
        </div>
      </header>

      {(globalError || error) && <div className="error">{globalError || error}</div>}
      {busy && <div className="notice">Loading household summaries…</div>}

      <section className="metrics">
        <MetricCard
          label="TOTAL HOUSEHOLDS"
          value={summaries.length || "—"}
          sub="Detected in processed dataset"
        />
        <MetricCard
          label="COMBINED CONSUMPTION"
          value={summaries.length ? `${totalCombined.toFixed(1)} kWh` : "—"}
          sub="Sum across all history"
        />
        <MetricCard
          label="HIGHEST PEAK LOAD"
          value={highestPeak ? `${highestPeak.peak_kwh.toFixed(3)} kWh` : "—"}
          sub={highestPeak ? `Household ${highestPeak.household_id}` : "—"}
        />
        <MetricCard
          label="TRAINED MODELS"
          value={summaries.length ? `${trainedCount} / ${summaries.length}` : "—"}
          sub="Ready for forecasting"
        />
      </section>

      <section className="cards-grid">
        {summaries.map((item) => (
          <article
            key={item.household_id}
            className={`home-card${
              item.household_id === selectedHousehold ? " home-card-active" : ""
            }`}
          >
            <div className="home-card-head">
              <h3>{item.household_id}</h3>
              <span className={`pill${item.model_trained ? "" : " pill-danger"}`}>
                {item.model_trained ? "MODEL TRAINED" : "NOT TRAINED"}
              </span>
            </div>

            <dl className="home-stats">
              <div>
                <dt>TOTAL USAGE</dt>
                <dd>{item.total_kwh.toFixed(2)} kWh</dd>
              </div>
              <div>
                <dt>AVG HOURLY</dt>
                <dd>{item.average_kwh.toFixed(4)} kWh</dd>
              </div>
              <div>
                <dt>PEAK LOAD</dt>
                <dd>{item.peak_kwh.toFixed(4)} kWh</dd>
              </div>
              <div>
                <dt>RECORDS</dt>
                <dd>{item.records.toLocaleString()} h</dd>
              </div>
            </dl>

            <div className="home-card-meta">
              {parseTimestamp(item.start_ds).toLocaleDateString()} –{" "}
              {parseTimestamp(item.end_ds).toLocaleDateString()}
              <br />
              Peak at: {parseTimestamp(item.peak_ds).toLocaleString()}
            </div>

            <div className="btn-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openPage(item.household_id, "/")}
              >
                Overview
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => openPage(item.household_id, "/forecasting")}
              >
                Forecast
              </button>
            </div>
          </article>
        ))}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Household comparison table</h2>
            <p>Computed directly from processed hourly meter readings</p>
          </div>
        </div>
        {summaries.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>HOUSEHOLD</th>
                  <th>HOURS</th>
                  <th>TOTAL (kWh)</th>
                  <th>AVERAGE (kWh/h)</th>
                  <th>MIN (kWh)</th>
                  <th>PEAK (kWh)</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {summaries.map((item) => (
                  <tr key={item.household_id}>
                    <td>
                      <strong>{item.household_id}</strong>
                    </td>
                    <td>{item.records.toLocaleString()}</td>
                    <td>{item.total_kwh.toFixed(2)}</td>
                    <td>{item.average_kwh.toFixed(4)}</td>
                    <td>{item.min_kwh.toFixed(4)}</td>
                    <td>{item.peak_kwh.toFixed(4)}</td>
                    <td>
                      <span className={`pill${item.model_trained ? "" : " pill-danger"}`}>
                        {item.model_trained ? "READY" : "MISSING MODEL"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">No households found in the processed dataset.</div>
        )}
      </section>
    </main>
  );
}
