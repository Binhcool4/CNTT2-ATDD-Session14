import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

function dayOffset(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function withServer(dbPath, port, fn) {
  const proc = spawn(process.execPath, [join(root, 'server.js')], {
    env: {...process.env, PORT: String(port), DB_PATH: dbPath},
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server start timeout')), 5000);
    proc.stdout.on('data', (chunk) => {
      if (String(chunk).includes('Dang chay')) {
        clearTimeout(timer);
        resolve();
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited early with code ${code}`));
    });
  });

  try {
    await fn(`http://localhost:${port}`);
  } finally {
    proc.kill();
    await new Promise((r) => proc.on('exit', r));
  }
}

test('Express laundry: pricing, pickup dates, default, and validation', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'laundry-express-'));
  const dbPath = join(dir, 'test.db');

  try {
    await withServer(dbPath, 4392, async (baseUrl) => {
      const today = dayOffset(0);
      const inTwoDays = dayOffset(2);

      // 3 kg wash_dry express = 20000 * 3 * 1.3 = 78000
      const res3 = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({
          customer: 'Khách Gấp 3kg',
          phone: '0902000111',
          service: 'wash_dry',
          weight: 3,
          express: true,
        }),
      });
      assert.equal(res3.status, 201);
      const order3 = await res3.json();
      assert.equal(order3.total, 78000);
      assert.equal(order3.express, true);
      assert.equal(order3.pickupDate, today);

      // 5 kg wash_dry express = 20000 * 5 * 0.9 * 1.3 = 117000
      const res5 = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({
          customer: 'Khách Gấp 5kg',
          phone: '0902000222',
          service: 'wash_dry',
          weight: 5,
          express: true,
        }),
      });
      assert.equal(res5.status, 201);
      const order5 = await res5.json();
      assert.equal(order5.total, 117000);
      assert.equal(order5.express, true);
      assert.equal(order5.pickupDate, today);

      // Omitted express defaults to false and pickupDate is +2 days
      const resNormal = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({
          customer: 'Khách Thường',
          phone: '0902000333',
          service: 'wash_dry',
          weight: 5,
        }),
      });
      assert.equal(resNormal.status, 201);
      const orderNormal = await resNormal.json();
      assert.equal(orderNormal.total, 90000);
      assert.equal(orderNormal.express, false);
      assert.equal(orderNormal.pickupDate, inTwoDays);

      // Invalid express type is rejected
      const resBad = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({
          customer: 'Khách Lỗi',
          phone: '0902000444',
          service: 'wash',
          weight: 2,
          express: 'yes',
        }),
      });
      assert.equal(resBad.status, 400);
    });
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('Migration: legacy database without express column keeps old orders and totals', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'laundry-migrate-'));
  const dbPath = join(dir, 'legacy.db');

  try {
    const legacyDb = new DatabaseSync(dbPath);
    legacyDb.exec(`CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer TEXT, phone TEXT, service TEXT, weight REAL, total INTEGER,
      status TEXT, received_date TEXT, pickup_date TEXT, delivered_date TEXT
    )`);
    legacyDb.prepare(
      'INSERT INTO orders (customer,phone,service,weight,total,status,received_date,pickup_date,delivered_date) VALUES (?,?,?,?,?,?,?,?,?)'
    ).run('Chị Hạnh', '0901000444', 'wash_dry', 5, 100000, 'received', '2026-12-30', '2027-01-01', null);
    legacyDb.close();

    await withServer(dbPath, 4393, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/orders`);
      assert.equal(res.status, 200);
      const orders = await res.json();
      assert.equal(orders.length, 1);
      assert.equal(orders[0].customer, 'Chị Hạnh');
      assert.equal(orders[0].total, 100000);
      assert.equal(orders[0].express, false);
    });
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});
