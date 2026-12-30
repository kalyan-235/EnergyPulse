const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

async function parseError(res) {
  const text = await res.text();
  try {
    const data = JSON.parse(text);
    return data.detail || text || `Request failed (${res.status})`;
  } catch {
    return text || `Request failed (${res.status})`;
  }
}

export async function getHouseholds() {
  const r = await fetch(`${API}/households`);
  if (!r.ok) throw new Error(await parseError(r));
  return r.json();
}

export async function getHouseholdSummaries() {
  const r = await fetch(`${API}/households/summary`);
  if (!r.ok) throw new Error(await parseError(r));
  return r.json();
}

export async function getHistory(id, limit = 168) {
  const r = await fetch(`${API}/households/${encodeURIComponent(id)}/history?limit=${limit}`);
  if (!r.ok) throw new Error(await parseError(r));
  return r.json();
}

export async function getForecast(id, periods = 24) {
  const r = await fetch(`${API}/forecast`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ household_id: id, periods }),
  });
  if (!r.ok) throw new Error(await parseError(r));
  return r.json();
}

export async function getMetrics(id) {
  const url = id
    ? `${API}/models/metrics?household_id=${encodeURIComponent(id)}`
    : `${API}/models/metrics`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(await parseError(r));
  return r.json();
}

export async function estimateDemandResponse({ baseline_kwh, actual_or_target_kwh, rate_per_kwh }) {
  const r = await fetch(`${API}/demand-response/estimate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      baseline_kwh: Number(baseline_kwh),
      actual_or_target_kwh: Number(actual_or_target_kwh),
      rate_per_kwh: Number(rate_per_kwh),
    }),
  });
  if (!r.ok) throw new Error(await parseError(r));
  return r.json();
}

export function parseTimestamp(value) {
  return new Date(String(value).replace(" ", "T"));
}
