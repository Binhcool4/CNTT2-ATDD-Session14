import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

async function withServer(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'laundry-bug7-'));
  const dbPath = join(dir, 'test.db');
  const port = 4391;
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
    rmSync(dir, {recursive: true, force: true});
  }
}

async function createOrder(baseUrl, payload) {
  const res = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify(payload),
  });
  assert.equal(res.status, 201);
  return res.json();
}

test('Bug #7: 5 kg orders receive 10% discount matching the price sheet and UI preview', async () => {
  await withServer(async (baseUrl) => {
    const washDry5 = await createOrder(baseUrl, {
      customer: 'Chị Hạnh',
      phone: '0901000444',
      service: 'wash_dry',
      weight: 5,
    });
    assert.equal(washDry5.total, 90000);

    const wash5 = await createOrder(baseUrl, {
      customer: 'Khách Giặt 5kg',
      phone: '0901000555',
      service: 'wash',
      weight: 5,
    });
    assert.equal(wash5.total, 67500);

    const washIron5 = await createOrder(baseUrl, {
      customer: 'Khách Giặt Ủi 5kg',
      phone: '0901000666',
      service: 'wash_iron',
      weight: 5,
    });
    assert.equal(washIron5.total, 135000);

    const washDryBelow5 = await createOrder(baseUrl, {
      customer: 'Khách Dưới 5kg',
      phone: '0901000777',
      service: 'wash_dry',
      weight: 4.9,
    });
    assert.equal(washDryBelow5.total, 98000);

    const washDryAbove5 = await createOrder(baseUrl, {
      customer: 'Khách Trên 5kg',
      phone: '0901000888',
      service: 'wash_dry',
      weight: 6,
    });
    assert.equal(washDryAbove5.total, 108000);
  });
});
