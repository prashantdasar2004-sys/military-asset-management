import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const ACTIONS = [
  'all',
  'asset_created',
  'asset_updated',
  'asset_deleted',
  'purchase',
  'transfer_in',
  'transfer_out',
  'assigned',
  'returned',
  'used',
];

export default function HistoryPage() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';

  const [bases, setBases] = useState([]);
  const [history, setHistory] = useState([]);
  const [filters, setFilters] = useState({
    baseId: isAdmin ? 'all' : user.base?._id || 'all',
    action: 'all',
    search: '',
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/bases').then((res) => setBases(res.bases)).catch(() => {});
  }, []);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (filters.baseId !== 'all') params.set('baseId', filters.baseId);
        if (filters.action !== 'all') params.set('action', filters.action);
        if (filters.search.trim()) params.set('search', filters.search.trim());
        const res = await apiFetch(`/history?${params.toString()}`);
        setHistory(res.history);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [filters]);

  return (
    <div className="page-stack">
      <header className="topbar">
        <div>
          <h2>Stock History</h2>
          <p className="muted">Complete audit trail of every stock change — who, what, and when.</p>
        </div>
      </header>

      <section className="filter-bar">
        <label className="filter-field">
          <span>Search</span>
          <div className="input-wrap compact-wrap">
            <Search size={15} />
            <input
              type="text"
              placeholder="Asset, SKU, or details..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            />
          </div>
        </label>

        <label className="filter-field">
          <span>Base</span>
          <select
            value={filters.baseId}
            disabled={!isAdmin}
            onChange={(e) => setFilters((f) => ({ ...f, baseId: e.target.value }))}
          >
            {isAdmin && <option value="all">All Bases</option>}
            {bases.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>

        <label className="filter-field">
          <span>Action</span>
          <select
            value={filters.action}
            onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value }))}
          >
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a === 'all' ? 'All Actions' : a.replace('_', ' ')}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="card">
        <h3>Audit Log ({history.length})</h3>
        {loading ? (
          <p className="muted">Loading history...</p>
        ) : history.length === 0 ? (
          <p className="muted">No history records found.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Who</th>
                  <th>Action</th>
                  <th>Asset</th>
                  <th>Base</th>
                  <th>Change</th>
                  <th>Before → After</th>
                  <th>What Happened</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h._id}>
                    <td className="muted small-text">
                      {new Date(h.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <strong>{h.performedBy?.name || 'System'}</strong>
                    </td>
                    <td>
                      <span className={`pill action-${h.action}`}>
                        {h.action.replace('_', ' ')}
                      </span>
                    </td>
                    <td>
                      {h.assetName}
                      <div className="muted small-text">{h.assetSku}</div>
                    </td>
                    <td>{h.base?.name}</td>
                    <td
                      className={
                        h.change > 0 ? 'text-green' : h.change < 0 ? 'text-red' : 'muted'
                      }
                    >
                      <strong>{h.change > 0 ? `+${h.change}` : h.change}</strong>
                    </td>
                    <td className="muted">
                      {h.beforeQuantity} → {h.afterQuantity}
                    </td>
                    <td>{h.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
