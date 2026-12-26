import { useEffect, useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function TransfersPage() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const myBaseId = user.base?._id;

  const [bases, setBases] = useState([]);
  const [allAssets, setAllAssets] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');

  const [form, setForm] = useState({
    sourceAssetId: '',
    toBaseId: '',
    quantity: 1,
    notes: '',
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  async function loadReference() {
    const [baseRes, assetRes] = await Promise.all([apiFetch('/bases'), apiFetch('/assets')]);
    setBases(baseRes.bases);
    setAllAssets(assetRes.assets);

    const firstAsset = assetRes.assets[0];
    if (firstAsset) {
      const dest = baseRes.bases.find((b) => b._id !== firstAsset.base?._id);
      setForm((prev) => ({
        ...prev,
        sourceAssetId: prev.sourceAssetId || firstAsset._id,
        toBaseId: prev.toBaseId || dest?._id || '',
      }));
    }
  }

  async function loadTransfers() {
    setLoading(true);
    try {
      const qs = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
      const res = await apiFetch(`/transfers${qs}`);
      setTransfers(res.transfers);
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReference().catch(() => {});
  }, []);

  useEffect(() => {
    loadTransfers();
  }, [statusFilter]);

  const selectedSourceAsset = allAssets.find((a) => a._id === form.sourceAssetId);

  async function handleRequest(e) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      await apiFetch('/transfers', {
        method: 'POST',
        body: JSON.stringify({
          sourceAssetId: form.sourceAssetId,
          toBaseId: form.toBaseId,
          quantity: Number(form.quantity),
          notes: form.notes,
        }),
      });
      setMessage({
        ok: true,
        text: 'Transfer requested (pending approval). Stock will NOT move until approved.',
      });
      setForm((f) => ({ ...f, quantity: 1, notes: '' }));
      await loadTransfers();
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecision(id, action) {
    setMessage(null);
    try {
      await apiFetch(`/transfers/${id}/${action}`, {
        method: 'PATCH',
        body: JSON.stringify({}),
      });
      setMessage({
        ok: true,
        text:
          action === 'approve'
            ? 'Transfer approved! Stock moved between bases and logged in history.'
            : 'Transfer rejected. No stock was moved.',
      });
      await Promise.all([loadTransfers(), loadReference()]);
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
  }

  function canDecide(transfer) {
    if (transfer.status !== 'pending') return false;
    if (isAdmin) return true;
    return transfer.fromBase?._id === myBaseId;
  }

  return (
    <div className="page-stack">
      <header className="topbar">
        <div>
          <h2>Transfers</h2>
          <p className="muted">
            Request asset transfers between bases. Stock moves <strong>only</strong> after an Admin
            or the <strong>source base commander</strong> approves.
          </p>
        </div>
      </header>

      <section className="card">
        <h3>Request Transfer</h3>
        <form onSubmit={handleRequest} className="form-grid">
          <label className="field span-2">
            <span>Source Asset (From Base)</span>
            <select
              value={form.sourceAssetId}
              onChange={(e) => {
                const nextId = e.target.value;
                const src = allAssets.find((a) => a._id === nextId);
                const fallbackDest = bases.find((b) => b._id !== src?.base?._id)?._id || '';
                setForm((f) => ({
                  ...f,
                  sourceAssetId: nextId,
                  toBaseId: f.toBaseId === src?.base?._id ? fallbackDest : f.toBaseId,
                }));
              }}
              required
            >
              {allAssets.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.name} ({a.sku}) — {a.base?.name} [Available: {a.quantity} {a.unit}]
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Destination Base</span>
            <select
              value={form.toBaseId}
              onChange={(e) => setForm((f) => ({ ...f, toBaseId: e.target.value }))}
              required
            >
              {bases
                .filter((b) => b._id !== selectedSourceAsset?.base?._id)
                .map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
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

          <label className="field span-full">
            <span>Reason / Notes (optional)</span>
            <input
              type="text"
              placeholder="e.g. Training exercise support"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </label>

          <div className="form-actions span-full">
            <span className="pill stock-pill">
              Source available:{' '}
              <strong>
                {selectedSourceAsset
                  ? `${selectedSourceAsset.quantity} ${selectedSourceAsset.unit}`
                  : '—'}
              </strong>
            </span>
            <button type="submit" className="btn-primary inline" disabled={submitting}>
              <span>{submitting ? 'Requesting...' : 'Submit Transfer Request'}</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </form>

        {message && (
          <div className={message.ok ? 'alert-success' : 'alert-error'}>{message.text}</div>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <h3>Transfer Requests ({transfers.length})</h3>
          <div className="chip-row">
            {['all', 'pending', 'approved', 'rejected'].map((s) => (
              <button
                key={s}
                type="button"
                className={`filter-chip${statusFilter === s ? ' active' : ''}`}
                onClick={() => setStatusFilter(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="muted">Loading transfers...</p>
        ) : transfers.length === 0 ? (
          <p className="muted">No transfers found.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Route</th>
                  <th>Asset</th>
                  <th>Qty</th>
                  <th>Status</th>
                  <th>Requested By</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {transfers.map((t) => (
                  <tr key={t._id}>
                    <td>{new Date(t.createdAt).toLocaleDateString()}</td>
                    <td>
                      <strong>{t.fromBase?.name}</strong> → <strong>{t.toBase?.name}</strong>
                    </td>
                    <td>
                      {t.assetName}
                      <div className="muted small-text">{t.assetSku}</div>
                    </td>
                    <td>{t.quantity.toLocaleString()}</td>
                    <td>
                      <span className={`pill status-${t.status}`}>{t.status}</span>
                    </td>
                    <td className="muted">{t.requestedBy?.name}</td>
                    <td>
                      {canDecide(t) ? (
                        <div className="row-actions">
                          <button
                            type="button"
                            className="mini-btn success"
                            onClick={() => handleDecision(t._id, 'approve')}
                          >
                            <Check size={13} /> Approve
                          </button>
                          <button
                            type="button"
                            className="mini-btn danger"
                            onClick={() => handleDecision(t._id, 'reject')}
                          >
                            <X size={13} /> Reject
                          </button>
                        </div>
                      ) : t.status === 'pending' ? (
                        <span className="muted small-text">Awaiting {t.fromBase?.name}</span>
                      ) : (
                        <span className="muted small-text">
                          By {t.decidedBy?.name || '—'}
                        </span>
                      )}
                    </td>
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
