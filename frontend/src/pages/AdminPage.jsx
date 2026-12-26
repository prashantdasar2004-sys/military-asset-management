import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminPage() {
  const { user: currentUser } = useAuth();
  const [bases, setBases] = useState([]);
  const [users, setUsers] = useState([]);
  const [baseForm, setBaseForm] = useState({ name: '', code: '', location: '' });
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'base_commander',
    baseId: '',
  });
  const [message, setMessage] = useState(null);

  async function loadAll() {
    const [bRes, uRes] = await Promise.all([apiFetch('/bases'), apiFetch('/users')]);
    setBases(bRes.bases);
    setUsers(uRes.users);
    if (!userForm.baseId && bRes.bases[0]) {
      setUserForm((f) => ({ ...f, baseId: bRes.bases[0]._id }));
    }
  }

  useEffect(() => {
    loadAll().catch((err) => setMessage({ ok: false, text: err.message }));
  }, []);

  async function createBase(e) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiFetch('/bases', {
        method: 'POST',
        body: JSON.stringify(baseForm),
      });
      setBaseForm({ name: '', code: '', location: '' });
      setMessage({ ok: true, text: 'Base created.' });
      await loadAll();
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
  }

  async function deleteBase(id) {
    setMessage(null);
    try {
      await apiFetch(`/bases/${id}`, { method: 'DELETE' });
      setMessage({ ok: true, text: 'Base deleted.' });
      await loadAll();
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
  }

  async function createUser(e) {
    e.preventDefault();
    setMessage(null);
    try {
      await apiFetch('/users', {
        method: 'POST',
        body: JSON.stringify(userForm),
      });
      setUserForm((f) => ({ ...f, name: '', email: '', password: '' }));
      setMessage({ ok: true, text: 'User created with hashed password.' });
      await loadAll();
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
  }

  async function deleteUser(id) {
    setMessage(null);
    try {
      await apiFetch(`/users/${id}`, { method: 'DELETE' });
      setMessage({ ok: true, text: 'User deleted.' });
      await loadAll();
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    }
  }

  return (
    <div className="page-stack">
      <header className="topbar">
        <div>
          <h2>Bases &amp; Users</h2>
          <p className="muted">Admin-only management of military bases and user accounts.</p>
        </div>
      </header>

      {message && (
        <div className={message.ok ? 'alert-success' : 'alert-error'}>{message.text}</div>
      )}

      <div className="split-grid">
        <section className="card">
          <h3>Add Base</h3>
          <form onSubmit={createBase} className="login-form">
            <label className="field">
              <span>Base Name</span>
              <input
                type="text"
                placeholder="Base Delta"
                value={baseForm.name}
                onChange={(e) => setBaseForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </label>
            <label className="field">
              <span>Code</span>
              <input
                type="text"
                placeholder="DELTA"
                value={baseForm.code}
                onChange={(e) => setBaseForm((f) => ({ ...f, code: e.target.value }))}
                required
              />
            </label>
            <label className="field">
              <span>Location</span>
              <input
                type="text"
                placeholder="Eastern Sector"
                value={baseForm.location}
                onChange={(e) => setBaseForm((f) => ({ ...f, location: e.target.value }))}
                required
              />
            </label>
            <button type="submit" className="btn-primary inline">
              <Plus size={16} /> Add Base
            </button>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Code</th>
                  <th>Location</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {bases.map((b) => (
                  <tr key={b._id}>
                    <td>
                      <strong>{b.name}</strong>
                    </td>
                    <td>{b.code}</td>
                    <td className="muted">{b.location}</td>
                    <td>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => deleteBase(b._id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h3>Add User</h3>
          <form onSubmit={createUser} className="login-form">
            <label className="field">
              <span>Full Name</span>
              <input
                type="text"
                placeholder="Maj. Sameer Khan"
                value={userForm.name}
                onChange={(e) => setUserForm((f) => ({ ...f, name: e.target.value }))}
                required
              />
            </label>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                placeholder="delta@mams.local"
                value={userForm.email}
                onChange={(e) => setUserForm((f) => ({ ...f, email: e.target.value }))}
                required
              />
            </label>
            <label className="field">
              <span>Password (min 6 chars)</span>
              <input
                type="password"
                minLength={6}
                value={userForm.password}
                onChange={(e) => setUserForm((f) => ({ ...f, password: e.target.value }))}
                required
              />
            </label>
            <label className="field">
              <span>Role</span>
              <select
                value={userForm.role}
                onChange={(e) => setUserForm((f) => ({ ...f, role: e.target.value }))}
              >
                <option value="base_commander">Base Commander</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            {userForm.role === 'base_commander' && (
              <label className="field">
                <span>Assigned Base</span>
                <select
                  value={userForm.baseId}
                  onChange={(e) => setUserForm((f) => ({ ...f, baseId: e.target.value }))}
                  required
                >
                  {bases.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button type="submit" className="btn-primary inline">
              <Plus size={16} /> Create User
            </button>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Base</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <strong>{u.name}</strong>
                      <div className="muted small-text">{u.email}</div>
                    </td>
                    <td>
                      <span className={`role-badge ${u.role === 'admin' ? 'admin' : 'commander'}`}>
                        {u.role === 'admin' ? 'Admin' : 'Commander'}
                      </span>
                    </td>
                    <td className="muted">{u.base?.name || 'All'}</td>
                    <td>
                      {u._id !== currentUser.id && (
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => deleteUser(u._id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
