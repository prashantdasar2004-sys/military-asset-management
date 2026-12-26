// Uses VITE_API_URL in production (e.g. Render URL + /api), falls back to Vite proxy '/api' locally
const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

// Helper to call backend APIs and automatically include the saved JWT token
export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('mams_token');

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error('Cannot reach backend server. Make sure the backend is running on http://localhost:5000.');
  }

  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!response.ok) {
    const fallback =
      response.status >= 500 && !data.message
        ? 'Backend server is not reachable (port 5000). Run "npm run dev" inside the backend folder.'
        : 'Request failed';
    throw new Error(data.message || fallback);
  }

  return data;
}
