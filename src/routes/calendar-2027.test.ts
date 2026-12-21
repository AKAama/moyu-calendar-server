import assert from 'node:assert/strict';
import test from 'node:test';
import Fastify from 'fastify';
import { registerCalendarRoutes } from './calendar.js';

test('GET /api/calendar handles 2027 holidays and adjusted workdays', async (t) => {
  const app = Fastify();
  t.after(() => app.close());
  await app.register(registerCalendarRoutes);

  async function calendar(date: string) {
    const res = await app.inject({ method: 'GET', url: '/api/calendar', query: { date } });
    assert.equal(res.statusCode, 200);
    return res.json();
  }

  const eve = await calendar('2026-12-31');
  assert.equal(eve.holidayEveName, '元旦');
  assert.equal(eve.nextRestDate, '2027-01-01');
  assert.deepEqual(eve.nextHoliday, {
    name: '元旦', start: '2027-01-01', end: '2027-01-03', days: 1, active: false,
  });

  for (const date of ['2027-01-01', '2027-01-02', '2027-01-03']) {
    const holiday = await calendar(date);
    assert.equal(holiday.isWorkday, false);
    assert.equal(holiday.isRestDay, true);
    assert.equal(holiday.isHoliday, true);
    assert.equal(holiday.holidayEveName, null);
    assert.deepEqual(holiday.nextHoliday, {
      name: '元旦', start: '2027-01-01', end: '2027-01-03', days: 0, active: true,
    });
  }

  const jan4 = await calendar('2027-01-04');
  assert.equal(jan4.isWorkday, true);
  assert.equal(jan4.nextHoliday.name, '春节');
  assert.equal(jan4.monthlyWorkdays, 21);

  for (const date of ['2027-01-31', '2027-02-14', '2027-05-08', '2027-09-26', '2027-10-09']) {
    const adjusted = await calendar(date);
    assert.equal(adjusted.isTransferWorkday, true);
    assert.equal(adjusted.isWorkday, true);
    assert.equal(adjusted.isRestDay, false);
  }

  assert.equal((await calendar('2027-06-08')).holidayEveName, '端午节');
  assert.equal((await calendar('2027-06-09')).isHoliday, true);
  assert.equal((await calendar('2027-06-10')).isWorkday, true);

  const prior = await calendar('2026-10-01');
  assert.equal(prior.holidayName, '国庆节');
  assert.equal(prior.nextHoliday.end, '2026-10-07');
});
