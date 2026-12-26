import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, Search, X } from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const CATEGORIES = [
  'Vehicles',
  'Weapons',
  'Ammunition',
  'Comms Gear',
  'Protective Gear',
  'Other',
];

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: 'Weapons',
  baseId: '',
  unit: 'units',
  quantity: 0,
  lowStockThreshold: 10,
  notes: '',
};

export default function AssetsPage() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [searchParams] = useSearchParams();

  const [bases, setBases] = useState([]);
  const [assets, setAssets] = useState([]);
  const [filters, setFilters] = useState({
    baseId: isAdmin ? 'all' : user.base?._id || 'all',
    category: 'all',
    search: '',
    lowStock: searchParams.get('lowStock') === 'true',
  });

  const [showForm, setShowForm] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    apiFetch('/bases').then((res) => setBases(res.bases)).catch(() => {});
  }, []);

  async function loadAssets() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.baseId !== 'all') params.set('baseId', filters.baseId);
      if (filters.category !== 'all') params.set('category', filters.category);
      if (filters.search.trim()) params.set('search', filters.search.trim());
      if (filters.lowStock) params.set('lowStock', 'true');
      const res = await apiFetch(`/assets?${params.toString()}`);
      setAssets(res.assets);
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAssets();
  }, [filters]);

  function openAddModal() {
    setEditingAsset(null);
    setForm({
      ...EMPTY_FORM,
      baseId: user.base?._id || bases[0]?._id || '',
    });
    setShowForm(true);
    setMessage(null);
  }

  function openEditModal(asset) {
    setEditingAsset(asset);
    setForm({
      name: asset.name,
      sku: asset.sku,
      category: asset.category,
      baseId: asset.base?._id || '',
      unit: asset.unit,
      quantity: asset.quantity,
      lowStockThreshold: asset.lowStockThreshold,
      notes: asset.notes || '',
    });
    setShowForm(true);
    setMessage(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      if (editingAsset) {
        await apiFetch(`/assets/${editingAsset._id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: form.name,
            category: form.category,
            unit: form.unit,
            quantity: Number(form.quantity),
            lowStockThreshold: Number(form.lowStockThreshold),
            notes: form.notes,
          }),
        });
        setMessage({ ok: true, text: 'Asset updated and logged in stock history.' });
      } else {
        await apiFetch('/assets', {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            quantity: Number(form.quantity),
            lowStockThreshold: Number(form.lowStockThreshold),
          }),
        });
        setMessage({ ok: true, text: 'Asset added successfully.' });
      }
      setShowForm(false);
      await loadAssets();
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(asset) {
    if (!window.confirm(`Delete "${asset.name}" (${asset.sku}) from ${asset.base?.name}?`)) {
      return;
    }
    setMessage(null);
    try {
      await apiFetch(`/assets/${asset._id}`, { method: 'DELETE' });
      setMessage({ ok: true, text: 'Asset deleted.' });
      await loadAssets();
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
  }

  return (
    <div className="page-stack">
      <header className="topbar">
        <div>
          <h2>Assets Inventory</h2>
          <p className="muted">Add, edit, delete, search, and filter equipment across bases.</p>
        </div>
        <button type="button" className="btn-primary inline" onClick={openAddModal}>
          <Plus size={16} />
          <span>Add Asset</span>
        </button>
      </header>

      <section className="filter-bar">
        <label className="filter-field">
          <span>Search</span>
          <div className="input-wrap compact-wrap">
            <Search size={15} />
            <input
              type="text"
              placeholder="Name or SKU..."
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
          <span>Category</span>
          <select
            value={filters.category}
            onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <div className="filter-field checkbox-field">
          <span>Stock Filter</span>
          <button
            type="button"
            className={`filter-chip${filters.lowStock ? ' active danger-chip' : ''}`}
            onClick={() => setFilters((f) => ({ ...f, lowStock: !f.lowStock }))}
          >
            {filters.lowStock ? 'Showing Low Stock Only' : 'Low Stock Only'}
          </button>
        </div>
      </section>

      {message && (
        <div className={message.ok ? 'alert-success' : 'alert-error'}>{message.text}</div>
      )}

      <section className="card">
        <h3>Assets ({assets.length})</h3>
        {loading ? (
          <p className="muted">Loading assets...</p>
        ) : assets.length === 0 ? (
          <p className="muted">No assets match your filters.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Category</th>
                  <th>Base</th>
                  <th>Available</th>
                  <th>Assigned</th>
                  <th>Used</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((a) => {
                  const isLow = a.quantity <= a.lowStockThreshold;
                  return (
                    <tr key={a._id}>
                      <td>
                        <strong>{a.name}</strong>
                        <div className="muted small-text">{a.sku}</div>
                      </td>
                      <td>
                        <span className="pill">{a.category}</span>
                      </td>
                      <td>{a.base?.name}</td>
                      <td className={isLow ? 'text-red' : 'text-green'}>
                        <strong>
                          {a.quantity.toLocaleString()} {a.unit}
                        </strong>
                      </td>
                      <td>{a.assignedQuantity.toLocaleString()}</td>
                      <td>{a.usedQuantity.toLocaleString()}</td>
                      <td>
                        {isLow ? (
                          <span className="pill status-expended">Low Stock</span>
                        ) : (
                          <span className="pill status-returned">In Stock</span>
                        )}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title="Edit asset"
                            onClick={() => openEditModal(a)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            title="Delete asset"
                            onClick={() => handleDelete(a)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <h3>{editingAsset ? `Edit Asset (${editingAsset.sku})` : 'Add New Asset'}</h3>
              <button type="button" className="icon-btn" onClick={() => setShowForm(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="form-grid">
              <label className="field">
                <span>Asset Name</span>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  required
                />
              </label>

              <label className="field">
                <span>SKU</span>
                <input
                  type="text"
                  placeholder="e.g. WPN-INS-02"
                  value={form.sku}
                  disabled={Boolean(editingAsset)}
                  onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                  required
                />
              </label>

              <label className="field">
                <span>Category</span>
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Base</span>
                <select
                  value={form.baseId}
                  disabled={!isAdmin || Boolean(editingAsset)}
                  onChange={(e) => setForm((f) => ({ ...f, baseId: e.target.value }))}
                  required
                >
                  {bases.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Available Stock</span>
                <input
                  type="number"
                  min="0"
                  value={form.quantity}
                  onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
                  required
                />
              </label>

              <label className="field">
                <span>Unit</span>
                <input
                  type="text"
                  placeholder="units, rounds, sets"
                  value={form.unit}
                  onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                  required
                />
              </label>

              <label className="field">
                <span>Low Stock Threshold</span>
                <input
                  type="number"
                  min="0"
                  value={form.lowStockThreshold}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, lowStockThreshold: e.target.value }))
                  }
                  required
                />
              </label>

              <label className="field">
                <span>Notes</span>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </label>

              <div className="form-actions span-full">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary inline" disabled={submitting}>
                  {submitting ? 'Saving...' : editingAsset ? 'Save Changes' : 'Create Asset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
