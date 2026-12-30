import { useEffect, useState } from "react";
import MetricCard from "../components/MetricCard";
import MetricsComparisonChart from "../charts/MetricsComparisonChart";
import { getMetrics } from "../services/api";

export default function ModelPerformance({
  households,
  selectedHousehold,
  setSelectedHousehold,
  globalError,
}) {
  const [metrics, setMetrics] = useState(null);
  const [allModels, setAllModels] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getMetrics()
      .then((res) => {
        if (!active) return;
        setAllModels(res.models || []);
      })
      .catch(() => {
        if (!active) return;
        setAllModels([]);
      });
    return () => {
      active = false;
    };
  }, [selectedHousehold]);

  useEffect(() => {
    if (!selectedHousehold) return;
    let active = true;
    setBusy(true);
    setError("");
    setMetrics(null);

    getMetrics(selectedHousehold)
      .then((data) => {
        if (!active) return;
        setMetrics(data);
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
  }, [selectedHousehold]);

  const testMetrics = metrics?.test_metrics || null;
  const valMetrics = metrics?.validation_metrics || null;
  const bestModel = testMetrics
    ? Object.entries(testMetrics).reduce((a, b) => (a[1].mae <= b[1].mae ? a : b))
    : null;

  return (
    <main className="main">
      <header className="topbar">
        <div>
          <div className="eyebrow">ENERGY INTELLIGENCE / MODEL PERFORMANCE</div>
          <h1>Evaluation & comparison</h1>
          <p>Chronological validation and held-out test metrics by household.</p>
        </div>
        <div className="select-wrap">
          <label htmlFor="mp-household">HOUSEHOLD</label>
          <select
            id="mp-household"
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

      {(globalError || error) && <div className="error">{globalError || error}</div>}
      {busy && (
        <div className="notice">
          Loading evaluation metrics for <strong>{selectedHousehold}</strong>…
        </div>
      )}

      <section className="metrics">
        <MetricCard
          label="BEST TEST MODEL"
          value={bestModel ? bestModel[0].replaceAll("_", " ") : "—"}
          sub={bestModel ? `Lowest MAE: ${bestModel[1].mae.toFixed(4)} kWh` : "—"}
        />
        <MetricCard
          label="HYBRID TEST MAE"
          value={testMetrics?.hybrid ? testMetrics.hybrid.mae.toFixed(4) : "—"}
          sub="kWh mean absolute error"
        />
        <MetricCard
          label="HYBRID TEST RMSE"
          value={testMetrics?.hybrid ? testMetrics.hybrid.rmse.toFixed(4) : "—"}
          sub="kWh root mean squared error"
        />
        <MetricCard
          label="HYBRID TEST sMAPE"
          value={testMetrics?.hybrid ? `${testMetrics.hybrid.smape.toFixed(2)}%` : "—"}
          sub={
            metrics
              ? `Prophet weight: ${(metrics.prophet_weight * 100).toFixed(0)}%`
              : "—"
          }
        />
      </section>

      {testMetrics && (
        <div className="grid-2">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Test MAE & RMSE</h2>
                <p>Lower is better · kWh ({selectedHousehold})</p>
              </div>
              <span className="pill">TEST SET</span>
            </div>
            <MetricsComparisonChart
              metricsMap={testMetrics}
              keys={["mae", "rmse"]}
              unit="kWh"
            />
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Test sMAPE</h2>
                <p>Symmetric mean absolute percentage error ({selectedHousehold})</p>
              </div>
              <span className="pill">PERCENT</span>
            </div>
            <MetricsComparisonChart
              metricsMap={testMetrics}
              keys={["smape"]}
              unit="%"
            />
          </section>
        </div>
      )}

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Held-out test metrics</h2>
              <p>Final 20% chronological window</p>
            </div>
          </div>
          {testMetrics ? (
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
                  {Object.entries(testMetrics).map(([name, m]) => (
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
            <div className="empty">No test metrics available.</div>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Validation metrics</h2>
              <p>Used to select hybrid blend weight</p>
            </div>
          </div>
          {valMetrics ? (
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
                  {Object.entries(valMetrics).map(([name, m]) => (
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
            <div className="empty">No validation metrics available.</div>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>All trained households comparison</h2>
            <p>Hybrid held-out test metrics across saved models</p>
          </div>
          <span className="pill">{allModels.length} MODELS</span>
        </div>
        {allModels.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>HOUSEHOLD</th>
                  <th>PROPHET WEIGHT</th>
                  <th>PROPHET MAE</th>
                  <th>LIGHTGBM MAE</th>
                  <th>HYBRID MAE</th>
                  <th>HYBRID RMSE</th>
                  <th>HYBRID sMAPE</th>
                  <th>TRAINED THROUGH</th>
                </tr>
              </thead>
              <tbody>
                {allModels.map((m) => (
                  <tr
                    key={m.household_id}
                    className={
                      m.household_id === selectedHousehold ? "row-highlight" : ""
                    }
                  >
                    <td>
                      <strong>{m.household_id}</strong>
                    </td>
                    <td>{(m.prophet_weight * 100).toFixed(0)}%</td>
                    <td>{m.test_metrics.prophet.mae.toFixed(4)}</td>
                    <td>{m.test_metrics.lightgbm.mae.toFixed(4)}</td>
                    <td>
                      <strong>{m.test_metrics.hybrid.mae.toFixed(4)}</strong>
                    </td>
                    <td>{m.test_metrics.hybrid.rmse.toFixed(4)}</td>
                    <td>{m.test_metrics.hybrid.smape.toFixed(2)}%</td>
                    <td>{m.trained_through}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">No trained models found yet.</div>
        )}
      </section>
    </main>
  );
}
