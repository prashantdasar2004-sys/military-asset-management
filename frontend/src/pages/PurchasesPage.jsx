import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const today = () => new Date().toISOString().slice(0, 10);

export default function PurchasesPage() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';

  const [assets, setAssets] = useState([]);
  const [bases, setBases] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [baseFilter, setBaseFilter] = useState(isAdmin ? 'all' : user.base?._id || 'all');

  const [form, setForm] = useState({
    assetId: '',
    quantity: 1,
    unitCost: 0,
    supplier: '',
    purchaseDate: today(),
    notes: '',
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    Promise.all([apiFetch('/assets'), apiFetch('/bases')]).then(([assetRes, baseRes]) => {
      setAssets(assetRes.assets);
      setBases(baseRes.bases);
      if (assetRes.assets[0]) {
        setForm((f) => ({ ...f, assetId: assetRes.assets[0]._id }));
      }
    });
  }, []);

  async function loadPurchases() {
    setLoading(true);
    try {
      const qs = baseFilter !== 'all' ? `?baseId=${encodeURIComponent(baseFilter)}` : '';
      const res = await apiFetch(`/purchases${qs}`);
      setPurchases(res.purchases);
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPurchases();
  }, [baseFilter]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      await apiFetch('/purchases', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          quantity: Number(form.quantity),
          unitCost: Number(form.unitCost),
        }),
      });
      setMessage({ ok: true, text: 'Purchase recorded! Asset stock increased.' });
      setForm((f) => ({ ...f, quantity: 1, unitCost: 0, supplier: '', notes: '' }));
      const [assetRes] = await Promise.all([apiFetch('/assets'), loadPurchases()]);
      setAssets(assetRes.assets);
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  const selectedAsset = assets.find((a) => a._id === form.assetId);
  const totalPreview = (Number(form.quantity) || 0) * (Number(form.unitCost) || 0);

  return (
    <div className="page-stack">
      <header className="topbar">
        <div>
          <h2>Purchases</h2>
          <p className="muted">Record incoming procurements to increase available stock automatically.</p>
        </div>
      </header>

      <section className="card">
        <h3>Record New Purchase</h3>
        <form onSubmit={handleSubmit} className="form-grid">
          <label className="field span-2">
            <span>Asset (Base)</span>
            <select
              value={form.assetId}
              onChange={(e) => setForm((f) => ({ ...f, assetId: e.target.value }))}
              required
            >
              {assets.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.name} ({a.sku}) — {a.base?.name} [Stock: {a.quantity} {a.unit}]
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Quantity</span>
            <input
              type="number"
              min="1"
              value={form.quantity}
              onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
              required
            />
          </label>

          <label className="field">
            <span>Unit Cost ($)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.unitCost}
              onChange={(e) => setForm((f) => ({ ...f, unitCost: e.target.value }))}
              required
            />
          </label>

          <label className="field">
            <span>Supplier</span>
            <input
              type="text"
              placeholder="e.g. Ordnance Factory Board"
              value={form.supplier}
              onChange={(e) => setForm((f) => ({ ...f, supplier: e.target.value }))}
              required
            />
          </label>

          <label className="field">
            <span>Purchase Date</span>
            <input
              type="date"
              value={form.purchaseDate}
              onChange={(e) => setForm((f) => ({ ...f, purchaseDate: e.target.value }))}
              required
            />
          </label>

          <label className="field span-2">
            <span>Notes (optional)</span>
            <input
              type="text"
              placeholder="Invoice or batch reference"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </label>

          <div className="form-actions span-full">
            <span className="muted">
              {selectedAsset && (
                <>
                  Stock after purchase:{' '}
                  <strong className="text-green">
                    {(selectedAsset.quantity + (Number(form.quantity) || 0)).toLocaleString()}{' '}
                    {selectedAsset.unit}
                  </strong>{' '}
                  •{' '}
                </>
              )}
              Total Cost: <strong>${totalPreview.toLocaleString()}</strong>
            </span>
            <button type="submit" className="btn-primary inline" disabled={submitting}>
              <Plus size={16} />
              <span>{submitting ? 'Saving...' : 'Add Purchase'}</span>
            </button>
          </div>
        </form>

        {message && (
          <div className={message.ok ? 'alert-success' : 'alert-error'}>{message.text}</div>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <h3>Purchase History ({purchases.length})</h3>
          {isAdmin && (
            <select
              className="mini-select"
              value={baseFilter}
              onChange={(e) => setBaseFilter(e.target.value)}
            >
              <option value="all">All Bases</option>
              {bases.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {loading ? (
          <p className="muted">Loading purchases...</p>
        ) : purchases.length === 0 ? (
          <p className="muted">No purchases found.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Base</th>
                  <th>Asset</th>
                  <th>Qty Added</th>
                  <th>Total Cost</th>
                  <th>Supplier</th>
                  <th>Recorded By</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((p) => (
                  <tr key={p._id}>
                    <td>{new Date(p.purchaseDate).toLocaleDateString()}</td>
                    <td>{p.base?.name}</td>
                    <td>
                      <strong>{p.asset?.name}</strong>
                      <div className="muted small-text">{p.asset?.sku}</div>
                    </td>
                    <td className="text-green">
                      <strong>
                        +{p.quantity.toLocaleString()} {p.asset?.unit}
                      </strong>
                    </td>
                    <td>${p.totalCost.toLocaleString()}</td>
                    <td>{p.supplier}</td>
                    <td className="muted">{p.createdBy?.name}</td>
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
