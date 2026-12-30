import { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Sidebar from "./layouts/Sidebar";
import Dashboard from "./pages/Dashboard";
import Forecasting from "./pages/Forecasting";
import Households from "./pages/Households";
import ModelPerformance from "./pages/ModelPerformance";
import DemandResponse from "./pages/DemandResponse";
import { getHouseholds } from "./services/api";

export default function App() {
  const [households, setHouseholds] = useState([]);
  const [selectedHousehold, setSelectedHousehold] = useState("");
  const [globalError, setGlobalError] = useState("");

  useEffect(() => {
    let active = true;
    getHouseholds()
      .then((res) => {
        if (!active) return;
        const list = res.households || [];
        setHouseholds(list);
        if (list.length) {
          setSelectedHousehold((prev) => (prev && list.includes(prev) ? prev : list[0]));
        }
      })
      .catch((err) => {
        if (!active) return;
        setGlobalError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  const sharedProps = {
    households,
    selectedHousehold,
    setSelectedHousehold,
    globalError,
  };

  return (
    <div className="app">
      <Sidebar />
      <Routes>
        <Route path="/" element={<Dashboard {...sharedProps} />} />
        <Route path="/forecasting" element={<Forecasting {...sharedProps} />} />
        <Route path="/households" element={<Households {...sharedProps} />} />
        <Route path="/models" element={<ModelPerformance {...sharedProps} />} />
        <Route path="/demand-response" element={<DemandResponse {...sharedProps} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
