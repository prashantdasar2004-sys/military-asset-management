import { useEffect, useState } from 'react';
import { Check, Flame, UserPlus } from 'lucide-react';
import { apiFetch } from '../api/client.js';

const today = () => new Date().toISOString().slice(0, 10);

export default function AssignmentsPage() {
  const [assets, setAssets] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');

  const [form, setForm] = useState({
    assetId: '',
    personnelName: '',
    personnelRank: 'Capt.',
    personnelId: '',
    quantity: 1,
    assignedDate: today(),
    notes: '',
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  async function loadAssets() {
    const res = await apiFetch('/assets');
    setAssets(res.assets);
    if (res.assets[0]) {
      setForm((prev) => ({ ...prev, assetId: prev.assetId || res.assets[0]._id }));
    }
  }

  async function loadAssignments() {
    setLoading(true);
    try {
      const qs = statusFilter !== 'all' ? `?status=${statusFilter}` : '';
      const res = await apiFetch(`/assignments${qs}`);
      setAssignments(res.assignments);
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAssets().catch(() => {});
  }, []);

  useEffect(() => {
    loadAssignments();
  }, [statusFilter]);

  async function handleAssign(e) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      await apiFetch('/assignments', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          quantity: Number(form.quantity),
        }),
      });
      setMessage({ ok: true, text: 'Asset assigned to personnel.' });
      setForm((prev) => ({
        ...prev,
        personnelName: '',
        personnelId: '',
        quantity: 1,
        notes: '',
      }));
      await Promise.all([loadAssignments(), loadAssets()]);
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function updateStatus(id, status) {
    setMessage(null);
    try {
      await apiFetch(`/assignments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMessage({
        ok: true,
        text:
          status === 'returned'
            ? 'Asset marked returned and stock restored!'
            : 'Asset marked as used.',
      });
      await Promise.all([loadAssignments(), loadAssets()]);
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
  }

  const selectedAsset = assets.find((a) => a._id === form.assetId);

  return (
    <div className="page-stack">
      <header className="topbar">
        <div>
          <h2>Assignments</h2>
          <p className="muted">Assign assets to personnel and mark them as returned or used.</p>
        </div>
      </header>

      <section className="card">
        <h3>Assign Asset to Personnel</h3>
        <form onSubmit={handleAssign} className="form-grid">
          <label className="field span-2">
            <span>Asset</span>
            <select
              value={form.assetId}
              onChange={(e) => setForm((f) => ({ ...f, assetId: e.target.value }))}
              required
            >
              {assets.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.name} ({a.sku}) — {a.base?.name} [Available: {a.quantity} {a.unit}]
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
            <span>Rank</span>
            <input
              type="text"
              placeholder="Capt."
              value={form.personnelRank}
              onChange={(e) => setForm((f) => ({ ...f, personnelRank: e.target.value }))}
              required
            />
          </label>

          <label className="field">
            <span>Personnel Name</span>
            <input
              type="text"
              placeholder="Full name"
              value={form.personnelName}
              onChange={(e) => setForm((f) => ({ ...f, personnelName: e.target.value }))}
              required
            />
          </label>

          <label className="field">
            <span>Service ID</span>
            <input
              type="text"
              placeholder="IC-40512"
              value={form.personnelId}
              onChange={(e) => setForm((f) => ({ ...f, personnelId: e.target.value }))}
              required
            />
          </label>

          <label className="field">
            <span>Assigned Date</span>
            <input
              type="date"
              value={form.assignedDate}
              onChange={(e) => setForm((f) => ({ ...f, assignedDate: e.target.value }))}
              required
            />
          </label>

          <label className="field">
            <span>Notes (optional)</span>
            <input
              type="text"
              placeholder="Unit or mission"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </label>

          <div className="form-actions span-full">
            <span className="pill stock-pill">
              Available:{' '}
              <strong>
                {selectedAsset ? `${selectedAsset.quantity} ${selectedAsset.unit}` : '—'}
              </strong>
            </span>
            <button type="submit" className="btn-primary inline" disabled={submitting}>
              <UserPlus size={16} />
              <span>{submitting ? 'Assigning...' : 'Assign Asset'}</span>
            </button>
          </div>
        </form>

        {message && (
          <div className={message.ok ? 'alert-success' : 'alert-error'}>{message.text}</div>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <h3>Assignment Records ({assignments.length})</h3>
          <div className="chip-row">
            {['all', 'assigned', 'returned', 'used'].map((s) => (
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
          <p className="muted">Loading assignments...</p>
        ) : assignments.length === 0 ? (
          <p className="muted">No assignment records found.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Base</th>
                  <th>Personnel</th>
                  <th>Asset</th>
                  <th>Qty</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a._id}>
                    <td>{new Date(a.assignedDate).toLocaleDateString()}</td>
                    <td>{a.base?.name}</td>
                    <td>
                      <strong>
                        {a.personnelRank} {a.personnelName}
                      </strong>
                      <div className="muted small-text">{a.personnelId}</div>
                    </td>
                    <td>{a.asset?.name}</td>
                    <td>
                      {a.quantity.toLocaleString()} {a.asset?.unit}
                    </td>
                    <td>
                      <span className={`pill status-${a.status}`}>{a.status}</span>
                    </td>
                    <td>
                      {a.status === 'assigned' ? (
                        <div className="row-actions">
                          <button
                            type="button"
                            className="mini-btn success"
                            onClick={() => updateStatus(a._id, 'returned')}
                          >
                            <Check size={13} /> Returned
                          </button>
                          <button
                            type="button"
                            className="mini-btn danger"
                            onClick={() => updateStatus(a._id, 'used')}
                          >
                            <Flame size={13} /> Used
                          </button>
                        </div>
                      ) : (
                        <span className="muted">—</span>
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
