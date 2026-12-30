import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  TrendingUp,
  Home,
  BarChart3,
  Zap,
  Menu,
  X,
} from "lucide-react";

const NAV_ITEMS = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/forecasting", label: "Forecasting", icon: TrendingUp },
  { to: "/households", label: "Households", icon: Home },
  { to: "/models", label: "Model Performance", icon: BarChart3 },
  { to: "/demand-response", label: "Demand Response", icon: Zap },
];

export default function Sidebar() {
  const [open, setOpen] = useState(false);

  return (
    <aside className={`sidebar${open ? " sidebar-open" : ""}`}>
      <div className="brand-row">
        <div className="brand">
          <span className="brand-icon">ϟ</span>
          <div>
            EnergyPulse
            <small>SMART ENERGY ANALYTICS</small>
          </div>
        </div>
        <button
          type="button"
          className="menu-toggle"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={open}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <nav aria-label="Main navigation">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setOpen(false)}
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            <Icon size={17} strokeWidth={2} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="side-foot">
        Data Science Minor Project
        <br />
        Prophet · LightGBM · Hybrid
      </div>
    </aside>
  );
}
