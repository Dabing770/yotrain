import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daysUntil, examMonth, examSchedule, examTone, localDate } from '../src/lib/calendar.ts'

test('calendar countdown counts dates across DST, year boundaries and leap years', () => {
  for (const [today, exam, remaining] of [
    ['2027-03-28', '2027-03-29', 1],
    ['2027-10-30', '2027-11-01', 2],
    ['2027-12-31', '2028-01-01', 1],
    ['2028-02-28', '2028-03-01', 2],
    ['2027-02-28', '2027-03-01', 1],
    ['2027-03-04', '2027-03-04', 0],
    ['2027-03-04', '2027-03-03', -1],
  ]) {
    assert.equal(daysUntil(exam, today), remaining)
    const local = localDate(exam)
    assert.deepEqual([local.getFullYear(), local.getMonth() + 1, local.getDate()], exam.split('-').map(Number))
  }
})

test('month grid starts on Monday and rolls over between years', () => {
  assert.equal(examMonth('2027-03').offset, 0)
  assert.equal(examMonth('2027-08').offset, 6)
  assert.equal(examMonth('2027-02').days.length, 28)
  assert.equal(examMonth('2028-02').days.at(-1), '2028-02-29')
  assert.equal(examMonth('2027-12').next, '2028-01')
  assert.equal(examMonth('2028-01').prev, '2027-12')
})

test('the first exam remains active all day and same-day exams are counted', () => {
  const events = {
    c: { id: 'c', date: '2027-03-13' },
    b: { id: 'b', date: '2027-03-08' },
    a: { id: 'a', date: '2027-03-08' },
  }
  const current = examSchedule(events, '2027-03-08')
  assert.equal(current.remaining, 0)
  assert.equal(current.next.id, 'a')
  assert.equal(current.extra, 1)
  assert.deepEqual(current.byDay.get('2027-03-08'), [events.a, events.b])
  const after = examSchedule(events, '2027-03-09')
  assert.equal(after.next.id, 'c')
  assert.equal(after.remaining, 4)
  assert.equal(after.extra, 0)
  assert.equal(after.past.length, 2)
  assert.equal(examSchedule(events, '2027-03-14').remaining, null)
  assert.equal(examSchedule({}, '2027-03-08').remaining, null)
})

test('the thirty-day and seven-day warnings include their first day', () => {
  assert.deepEqual([null, 31, 30, 8, 7, 0].map(examTone), ['', '', 'exam-near', 'exam-near', 'exam-soon', 'exam-soon'])
})
