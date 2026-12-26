import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Boxes,
  ArrowLeftRight,
  AlertTriangle,
  ClipboardCheck,
  PackageCheck,
} from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';

  const [bases, setBases] = useState([]);
  const [baseFilter, setBaseFilter] = useState(isAdmin ? 'all' : user.base?._id || 'all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/bases').then((res) => setBases(res.bases)).catch(() => {});
  }, []);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError('');
      try {
        const qs = baseFilter !== 'all' ? `?baseId=${encodeURIComponent(baseFilter)}` : '';
        const res = await apiFetch(`/dashboard${qs}`);
        setData(res);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [baseFilter]);

  return (
    <div className="page-stack">
      <header className="topbar">
        <div>
          <h2>Dashboard</h2>
          <p className="muted">
            {isAdmin
              ? 'Overview of assets, stock by base, pending transfers, and low-stock alerts.'
              : `Base overview for ${user.base?.name} (${user.base?.location}).`}
          </p>
        </div>

        {isAdmin && (
          <label className="filter-field compact">
            <span>View Base</span>
            <select value={baseFilter} onChange={(e) => setBaseFilter(e.target.value)}>
              <option value="all">All Bases</option>
              {bases.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>

      {error && <div className="alert-error">{error}</div>}

      {loading && !data ? (
        <div className="card">
          <p className="muted">Loading dashboard...</p>
        </div>
      ) : (
        data && (
          <>
            <section className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-head">
                  <span>Total Assets</span>
                  <Boxes size={18} className="muted-icon" />
                </div>
                <div className="kpi-value">{data.summary.totalAssetRecords}</div>
                <small className="muted">Inventory records tracked</small>
              </div>

              <div className="kpi-card highlight">
                <div className="kpi-head">
                  <span>Available Stock</span>
                  <PackageCheck size={18} className="accent-icon" />
                </div>
                <div className="kpi-value">
                  {data.summary.totalAvailableStock.toLocaleString()}
                </div>
                <small className="muted">Ready for assignment or transfer</small>
              </div>

              <div className="kpi-card">
                <div className="kpi-head">
                  <span>Assigned</span>
                  <ClipboardCheck size={18} className="amber-icon" />
                </div>
                <div className="kpi-value">
                  {data.summary.totalAssignedStock.toLocaleString()}
                </div>
                <small className="muted">
                  Used total: {data.summary.totalUsedStock.toLocaleString()}
                </small>
              </div>

              <Link to="/transfers" className="kpi-card clickable link-reset">
                <div className="kpi-head">
                  <span>Pending Transfers</span>
                  <ArrowLeftRight size={18} className="amber-icon" />
                </div>
                <div className="kpi-value">{data.summary.pendingTransfers}</div>
                <small className="accent-text">Review requests →</small>
              </Link>

              <Link to="/assets?lowStock=true" className="kpi-card clickable link-reset">
                <div className="kpi-head">
                  <span>Low Stock Alerts</span>
                  <AlertTriangle size={18} className="danger-icon" />
                </div>
                <div className="kpi-value text-red">{data.summary.lowStockCount}</div>
                <small className="accent-text">View low stock →</small>
              </Link>
            </section>

            <section className="card">
              <h3>Stock by Base</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Base</th>
                      <th>Location</th>
                      <th>Asset Lines</th>
                      <th>Available Stock</th>
                      <th>Assigned</th>
                      <th>Used</th>
                      <th>Low Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.stockByBase.map((b) => (
                      <tr key={b.baseId}>
                        <td>
                          <strong>{b.name}</strong> <span className="muted small-text">({b.code})</span>
                        </td>
                        <td className="muted">{b.location}</td>
                        <td>{b.assetCount}</td>
                        <td className="text-green">
                          <strong>{b.availableStock.toLocaleString()}</strong>
                        </td>
                        <td>{b.assignedStock.toLocaleString()}</td>
                        <td>{b.usedStock.toLocaleString()}</td>
                        <td>
                          {b.lowStockCount > 0 ? (
                            <span className="pill status-expended">{b.lowStockCount} low</span>
                          ) : (
                            <span className="pill status-returned">Healthy</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {data.lowStockAssets.length > 0 && (
              <section className="card low-stock-card">
                <div className="card-header">
                  <h3 className="text-red">Low Stock Alerts</h3>
                  <Link to="/purchases" className="btn-secondary link-reset">
                    Restock via Purchases →
                  </Link>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Asset</th>
                        <th>SKU</th>
                        <th>Base</th>
                        <th>Available</th>
                        <th>Threshold</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.lowStockAssets.map((a) => (
                        <tr key={a._id}>
                          <td>
                            <strong>{a.name}</strong>
                          </td>
                          <td className="muted">{a.sku}</td>
                          <td>{a.base?.name}</td>
                          <td className="text-red">
                            <strong>
                              {a.quantity} {a.unit}
                            </strong>
                          </td>
                          <td className="muted">
                            {a.lowStockThreshold} {a.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="card">
              <div className="card-header">
                <h3>Recent Stock History</h3>
                <Link to="/history" className="muted small-text link-reset">
                  View full history →
                </Link>
              </div>
              {data.recentHistory.length === 0 ? (
                <p className="muted">No stock changes recorded yet.</p>
              ) : (
                <div className="activity-list">
                  {data.recentHistory.map((h) => (
                    <div key={h._id} className="activity-row">
                      <span className={`pill action-${h.action}`}>
                        {h.action.replace('_', ' ')}
                      </span>
                      <div className="activity-body">
                        <strong>{h.details}</strong>
                        <small className="muted">
                          {h.base?.name} • by {h.performedBy?.name}
                        </small>
                      </div>
                      <small className="muted">
                        {new Date(h.createdAt).toLocaleString()}
                      </small>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )
      )}
    </div>
  );
}
