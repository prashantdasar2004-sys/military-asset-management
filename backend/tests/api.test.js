import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import Base from '../models/Base.js';
import User from '../models/User.js';
import Asset from '../models/Asset.js';
import Transfer from '../models/Transfer.js';
import StockHistory from '../models/StockHistory.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-mams';
const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/military_asset_management_test';

let server;
let baseUrl;
let alpha;
let bravo;
let charlie;
let alphaAsset;
let adminToken;
let alphaToken;
let bravoToken;

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

before(async () => {
  await mongoose.connect(TEST_MONGO_URI);
  await mongoose.connection.dropDatabase();

  // Seed isolated test data
  [alpha, bravo, charlie] = await Base.insertMany([
    { name: 'Base Alpha', code: 'ALPHA', location: 'North' },
    { name: 'Base Bravo', code: 'BRAVO', location: 'West' },
    { name: 'Base Charlie', code: 'CHARLIE', location: 'Coast' },
  ]);

  await User.create({
    name: 'Test Admin',
    email: 'admin@test.local',
    password: 'Password@123',
    role: 'admin',
    base: null,
  });
  await User.create({
    name: 'Alpha Cmd',
    email: 'alpha@test.local',
    password: 'Password@123',
    role: 'base_commander',
    base: alpha._id,
  });
  await User.create({
    name: 'Bravo Cmd',
    email: 'bravo@test.local',
    password: 'Password@123',
    role: 'base_commander',
    base: bravo._id,
  });

  alphaAsset = await Asset.create({
    name: 'Test Rifle',
    sku: 'TST-RFL-01',
    category: 'Weapons',
    base: alpha._id,
    unit: 'units',
    quantity: 50,
    lowStockThreshold: 10,
  });

  const app = createApp();
  server = app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;
});

after(async () => {
  if (server) server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('Login & Authentication', () => {
  it('rejects login with missing fields', async () => {
    const res = await api('/auth/login', { method: 'POST', body: { email: 'admin@test.local' } });
    assert.equal(res.status, 400);
  });

  it('rejects login with wrong password', async () => {
    const res = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@test.local', password: 'WrongPassword' },
    });
    assert.equal(res.status, 401);
  });

  it('logs in Admin and Base Commanders with JWT and hides password', async () => {
    const adminRes = await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin@test.local', password: 'Password@123' },
    });
    assert.equal(adminRes.status, 200);
    assert.ok(adminRes.data.token);
    assert.equal(adminRes.data.user.role, 'admin');
    assert.equal(adminRes.data.user.password, undefined);
    adminToken = adminRes.data.token;

    const alphaRes = await api('/auth/login', {
      method: 'POST',
      body: { email: 'alpha@test.local', password: 'Password@123' },
    });
    assert.equal(alphaRes.status, 200);
    assert.equal(alphaRes.data.user.role, 'base_commander');
    alphaToken = alphaRes.data.token;

    const bravoRes = await api('/auth/login', {
      method: 'POST',
      body: { email: 'bravo@test.local', password: 'Password@123' },
    });
    assert.equal(bravoRes.status, 200);
    bravoToken = bravoRes.data.token;
  });

  it('blocks protected routes when token is missing', async () => {
    const res = await api('/assets');
    assert.equal(res.status, 401);
  });
});

describe('Role-Based Access Control & Non-Negative Stock', () => {
  it('blocks Base Commander from Admin-only /users endpoint', async () => {
    const res = await api('/users', { token: alphaToken });
    assert.equal(res.status, 403);
  });

  it('allows Admin to access /users endpoint', async () => {
    const res = await api('/users', { token: adminToken });
    assert.equal(res.status, 200);
    assert.equal(res.data.users.length, 3);
  });

  it('scopes Base Commander asset list to their own base only', async () => {
    const bravoRes = await api('/assets', { token: bravoToken });
    assert.equal(bravoRes.status, 200);
    assert.equal(bravoRes.data.assets.length, 0);

    const alphaRes = await api('/assets', { token: alphaToken });
    assert.equal(alphaRes.status, 200);
    assert.equal(alphaRes.data.assets.length, 1);
  });

  it('prevents Base Commander from editing another base asset', async () => {
    const res = await api(`/assets/${alphaAsset._id}`, {
      method: 'PUT',
      token: bravoToken,
      body: { quantity: 10 },
    });
    assert.equal(res.status, 403);
  });

  it('rejects negative stock updates', async () => {
    const res = await api(`/assets/${alphaAsset._id}`, {
      method: 'PUT',
      token: adminToken,
      body: { quantity: -5 },
    });
    assert.equal(res.status, 400);
  });
});

describe('Transfer Workflow (Request, Approve, Reject)', () => {
  let transferId;

  it('rejects transfer request exceeding available stock', async () => {
    const res = await api('/transfers', {
      method: 'POST',
      token: bravoToken,
      body: {
        sourceAssetId: alphaAsset._id,
        toBaseId: bravo._id,
        quantity: 999,
      },
    });
    assert.equal(res.status, 400);
  });

  it('creates a pending transfer WITHOUT moving stock yet', async () => {
    const res = await api('/transfers', {
      method: 'POST',
      token: bravoToken,
      body: {
        sourceAssetId: alphaAsset._id,
        toBaseId: bravo._id,
        quantity: 12,
        notes: 'Unit test transfer',
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.transfer.status, 'pending');
    transferId = res.data.transfer._id;

    // Confirm stock did NOT move yet
    const refreshed = await Asset.findById(alphaAsset._id);
    assert.equal(refreshed.quantity, 50);
  });

  it('blocks destination base commander from approving a transfer', async () => {
    const res = await api(`/transfers/${transferId}/approve`, {
      method: 'PATCH',
      token: bravoToken,
    });
    assert.equal(res.status, 403);

    const refreshed = await Asset.findById(alphaAsset._id);
    assert.equal(refreshed.quantity, 50);
  });

  it('allows source base commander to approve and moves stock atomically', async () => {
    const res = await api(`/transfers/${transferId}/approve`, {
      method: 'PATCH',
      token: alphaToken,
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.transfer.status, 'approved');

    const sourceAfter = await Asset.findById(alphaAsset._id);
    assert.equal(sourceAfter.quantity, 38);

    const destAfter = await Asset.findOne({ base: bravo._id, sku: 'TST-RFL-01' });
    assert.ok(destAfter);
    assert.equal(destAfter.quantity, 12);

    const history = await StockHistory.find({
      action: { $in: ['transfer_out', 'transfer_in'] },
    });
    assert.equal(history.length, 2);
  });

  it('rejects approving an already-approved transfer', async () => {
    const res = await api(`/transfers/${transferId}/approve`, {
      method: 'PATCH',
      token: adminToken,
    });
    assert.equal(res.status, 400);
  });

  it('allows Admin to reject a pending transfer without moving stock', async () => {
    const reqRes = await api('/transfers', {
      method: 'POST',
      token: adminToken,
      body: {
        sourceAssetId: alphaAsset._id,
        toBaseId: charlie._id,
        quantity: 5,
      },
    });
    assert.equal(reqRes.status, 201);

    const rejectRes = await api(`/transfers/${reqRes.data.transfer._id}/reject`, {
      method: 'PATCH',
      token: adminToken,
      body: { decisionNote: 'Not needed' },
    });
    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.data.transfer.status, 'rejected');

    const sourceAfter = await Asset.findById(alphaAsset._id);
    assert.equal(sourceAfter.quantity, 38);

    const remaining = await Transfer.countDocuments({ status: 'pending' });
    assert.equal(remaining, 0);
  });
});
