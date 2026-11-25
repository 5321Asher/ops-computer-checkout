// Making tickets.txt again from the records, for any dates, from the admin page.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { formatTicketTime, ticketsText } from '../lib/tickets.js';
import { startApp, tempDir } from './helpers.js';

// A time on this computer, stored the way the program stores times (UTC).
const local = (...parts) => new Date(...parts).toISOString();

// Checks an item out and returns it at the given times on this computer.
function returnAt(app, asset, checkout, returned) {
  const item = app.store.checkOut({ name: `Customer ${asset}`, asset, location: 'Courtroom 3' }, new Date(...checkout));
  app.store.checkIn(item.id, new Date(...returned));
}

const recreate = (app, body) => app.post('/api/tickets/recreate', { start: '2026-11-17', end: '2026-11-18', rso: 'Sam Lee', ...body });

test('tickets.txt is written exactly as createTickets.ps1 writes it', () => {
  const ticket = { asset: 'OPS-1234', location: 'Courtroom 3', user: 'Jane Doe', checkout: local(2026, 10, 17, 9, 0), return: local(2026, 10, 17, 14, 5) };
  const block = [
    'Please assign ticket to JC -> MAG DISTRIBUTED SUPPORT -> JUS MAG CS RSO TORONTO -> Sam Lee.',
    'Machine Name: OPS-1234',
    'Courtroom: Courtroom 3',
    'DESCRIPTION: Client Jane Doe requested equipment at 2026-11-17 9:00 AM',
    'Resolution: Equipment returned at 2026-11-17 2:05 PM',
  ].join('\r\n');
  assert.equal(ticketsText([ticket], 'Sam Lee'), `${block}\r\n`);
  assert.equal(ticketsText([ticket, ticket], 'Sam Lee'), `${block}\r\n\r\n${block}\r\n`);

  assert.equal(formatTicketTime(local(2026, 0, 5, 0, 7)), '2026-01-05 12:07 AM');
  assert.equal(formatTicketTime(local(2026, 0, 5, 12, 30)), '2026-01-05 12:30 PM');
  assert.equal(formatTicketTime(local(2026, 0, 5, 23, 59)), '2026-01-05 11:59 PM');
  assert.equal(formatTicketTime('not a time'), 'not a time');
  assert.equal(formatTicketTime(null), '');
});

test('tickets.txt gets every item returned from the start of the start date to the end of the end date, oldest first', async (t) => {
  const app = await startApp();
  t.after(() => app.close());
  returnAt(app, 'OPS-LAST', [2026, 10, 18, 9, 0], [2026, 10, 18, 23, 59]);
  returnAt(app, 'OPS-BEFORE', [2026, 10, 16, 9, 0], [2026, 10, 16, 23, 59]);
  returnAt(app, 'OPS-FIRST', [2026, 10, 16, 22, 0], [2026, 10, 17, 0, 0]);
  returnAt(app, 'OPS-AFTER', [2026, 10, 18, 9, 0], [2026, 10, 19, 0, 0]);
  app.store.checkOut({ name: 'Still Out', asset: 'OPS-OUT', location: 'Room' }, new Date(2026, 10, 17, 10, 0));
  writeFileSync(app.ticketsTxtPath, 'tickets made before\r\n');
  writeFileSync(app.ticketListPath, '[]\r\n');

  const res = await recreate(app, { rso: '  Sam   Lee ' });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { message: `2 ticket(s) written to ${app.ticketsTxtPath}`, count: 2 });

  const history = app.store.history();
  const ticket = (asset) => {
    const row = history.find((r) => r.asset === asset);
    return { asset, location: row.location, user: row.name, checkout: row.checkout, return: row.returned_at };
  };
  assert.equal(readFileSync(app.ticketsTxtPath, 'utf8'), ticketsText([ticket('OPS-FIRST'), ticket('OPS-LAST')], 'Sam Lee'));
  // The ticket list is left alone.
  assert.equal(readFileSync(app.ticketListPath, 'utf8'), '[]\r\n');
});

test('a single day can be picked', async (t) => {
  const app = await startApp();
  t.after(() => app.close());
  returnAt(app, 'OPS-1', [2026, 10, 17, 9, 0], [2026, 10, 17, 10, 0]);
  returnAt(app, 'OPS-2', [2026, 10, 18, 9, 0], [2026, 10, 18, 10, 0]);
  const res = await recreate(app, { start: '2026-11-18', end: '2026-11-18' });
  assert.equal(res.status, 200);
  assert.match(readFileSync(app.ticketsTxtPath, 'utf8'), /^Please assign[^]*Machine Name: OPS-2\r\n[^]*returned at 2026-11-18 10:00 AM\r\n$/);
  assert.doesNotMatch(readFileSync(app.ticketsTxtPath, 'utf8'), /OPS-1/);
});

test('missing or wrong dates and names are refused, and nothing is written', async (t) => {
  const app = await startApp();
  t.after(() => app.close());
  returnAt(app, 'OPS-1', [2026, 10, 17, 9, 0], [2026, 10, 17, 10, 0]);
  const refused = async (body, message) => {
    const res = await recreate(app, body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.match((await res.json()).error, message);
  };
  await refused({ start: '' }, /pick a start date/);
  await refused({ start: undefined }, /pick a start date/);
  await refused({ start: '17/11/2026' }, /pick a start date/);
  await refused({ start: '2026-02-30' }, /pick a start date/);
  await refused({ end: 20261118 }, /pick an end date/);
  await refused({ end: '2026-13-01' }, /pick an end date/);
  await refused({ start: '2026-11-18', end: '2026-11-17' }, /end date must be on or after the start date/);
  await refused({ rso: '' }, /enter the RSO name/);
  await refused({ rso: '  \r\n ' }, /enter the RSO name/);
  await refused({ rso: 5 }, /enter the RSO name/);
  await refused({ rso: 'x'.repeat(101) }, /100 characters or fewer/);
  assert.equal(existsSync(app.ticketsTxtPath), false);
});

test('dates with no returns leave tickets.txt as it was', async (t) => {
  const app = await startApp();
  t.after(() => app.close());
  returnAt(app, 'OPS-1', [2026, 10, 17, 9, 0], [2026, 10, 17, 10, 0]);
  writeFileSync(app.ticketsTxtPath, 'tickets made before\r\n');
  const res = await recreate(app, { start: '2026-11-18', end: '2026-11-20' });
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error, 'No items were returned from 2026-11-18 to 2026-11-20, so tickets.txt was not changed.');
  assert.equal(readFileSync(app.ticketsTxtPath, 'utf8'), 'tickets made before\r\n');
});

test("a server folder that can't be reached is reported", async (t) => {
  const app = await startApp({ server: join(tempDir(), 'not-there') });
  t.after(() => app.close());
  returnAt(app, 'OPS-1', [2026, 10, 17, 9, 0], [2026, 10, 17, 10, 0]);
  const res = await recreate(app);
  assert.equal(res.status, 503);
  assert.match((await res.json()).error, /^Could not write .*tickets\.txt .*Check that the server can be reached/);
});
