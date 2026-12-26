import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const SAMPLE_ACCOUNTS = [
  { label: 'Admin (All Bases)', email: 'admin@mams.local', password: 'Admin@123' },
  { label: 'Base Commander (Alpha)', email: 'alpha@mams.local', password: 'Commander@123' },
  { label: 'Base Commander (Bravo)', email: 'bravo@mams.local', password: 'Commander@123' },
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function fillSample(account) {
    setEmail(account.email);
    setPassword(account.password);
    setError('');
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="brand-header">
          <div className="brand-icon">
            <ShieldCheck size={28} />
          </div>
          <div>
            <h1>MAMS Command</h1>
            <p className="muted">Military Asset Management System</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <label className="field">
            <span>Email Address</span>
            <div className="input-wrap">
              <Mail size={16} />
              <input
                type="email"
                placeholder="admin@mams.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </label>

          <label className="field">
            <span>Password</span>
            <div className="input-wrap">
              <Lock size={16} />
              <input
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </label>

          {error && <div className="alert-error">{error}</div>}

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="sample-box">
          <p className="sample-title">Sample Accounts (Demo Data)</p>
          <div className="sample-list">
            {SAMPLE_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                className="sample-chip"
                onClick={() => fillSample(acc)}
              >
                <strong>{acc.label}</strong>
                <span>{acc.email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
