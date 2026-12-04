// The location's server folder: only the Excel copy and the ticket list go there (setup.ps1 puts
// createTickets.ps1 there once), and nothing is lost while the server can't be reached.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ConfigError, loadConfig } from '../lib/config.js';
import { startApp, tempDir, waitFor } from './helpers.js';

async function returnItem(app, details) {
  const item = await app.checkOut(details);
  assert.equal((await app.post(`/api/checkouts/${item.id}/return`)).status, 200);
}

test('the server folder gets the Excel copy and the ticket list, and nothing else', async (t) => {
  const app = await startApp();
  t.after(() => app.close());
  await returnItem(app, { asset: 'OPS-1' });
  await Promise.all([app.excel.runNow(), app.tickets.sendNow()]);

  assert.deepEqual(readdirSync(app.serverFolder).sort(), ['checkouts.xlsx', 'ticketList.json']);
  // The records, and the tickets waiting to go to the server, stay on this computer.
  assert.ok(existsSync(join(app.home, 'checkouts.db')));
  assert.ok(existsSync(join(app.home, 'pending-tickets.json')));
});

test("the server's createTickets.ps1 is never touched: its server folder is filled in by hand", async (t) => {
  const server = tempDir();
  const script = join(server, 'createTickets.ps1');
  writeFileSync(script, "$ServerFolder = '\\\\server\\share\\46-water-street'\r\n");
  const app = await startApp({ server });
  t.after(() => app.close());
  await returnItem(app, { asset: 'OPS-1' });
  await Promise.all([app.excel.runNow(), app.tickets.sendNow()]);
  assert.equal(readFileSync(script, 'utf8'), "$ServerFolder = '\\\\server\\share\\46-water-street'\r\n");
});

test("while the server can't be reached, tickets wait on this computer, and everything is saved once it's back", async (t) => {
  const server = join(tempDir(), 'not-there-yet');
  const app = await startApp({ server });
  t.after(() => app.close());
  await returnItem(app, { asset: 'OPS-1' });
  await assert.rejects(app.excel.runNow());
  await assert.rejects(app.tickets.sendNow());
  assert.equal(JSON.parse(readFileSync(join(app.home, 'pending-tickets.json'), 'utf8')).length, 1);
  const status = await (await app.get('/api/status')).json();
  assert.equal(status.tickets.waiting, 1);
  assert.ok(status.excel.lastError);

  mkdirSync(server); // the server is back
  await waitFor(() => app.tickets.waiting() === 0 && app.excel.status().lastSuccessAt, { message: 'the retries' });
  assert.deepEqual(JSON.parse(readFileSync(app.ticketListPath, 'utf8')).map((t) => t.asset), ['OPS-1']);
  assert.deepEqual(readdirSync(server).sort(), ['checkouts.xlsx', 'ticketList.json']);
});

test('config.json: serverFolder is read, and is optional', () => {
  const home = tempDir();
  assert.deepEqual(loadConfig(home), { location: '', serverFolder: '' });

  // Written by PowerShell 5.1: with a BOM, and \ written as \\.
  writeFileSync(join(home, 'config.json'), '﻿{ "location": " 46 Water Street ", "serverFolder": "\\\\\\\\server\\\\share\\\\46-water-street" }');
  const expected = process.platform === 'win32' ? '\\\\server\\share\\46-water-street' : join(home, '\\\\server\\share\\46-water-street');
  assert.deepEqual(loadConfig(home), { location: '46 Water Street', serverFolder: expected });

  writeFileSync(join(home, 'config.json'), '{ "location": "46 Water Street", "serverFolder": " " }');
  assert.equal(loadConfig(home).serverFolder, '');

  writeFileSync(join(home, 'config.json'), '{ "location": "46 Water Street", "serverFolder": 5 }');
  assert.throws(() => loadConfig(home), (err) => err instanceof ConfigError && /serverFolder/.test(err.message));
});
