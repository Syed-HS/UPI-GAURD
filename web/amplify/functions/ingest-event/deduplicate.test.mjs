import test from 'node:test';
import assert from 'node:assert/strict';
import { findDuplicateEvent, normalizeUtrRef } from './deduplicate.ts';

const baseTime = '2026-12-16T10:00:00.000Z';

test('normalizeUtrRef accepts only 12-digit numeric strings', () => {
  assert.equal(normalizeUtrRef('412345678901'), '412345678901');
  assert.equal(normalizeUtrRef(' 412345678901 '), '412345678901');
  assert.equal(normalizeUtrRef('12345678901'), null);
  assert.equal(normalizeUtrRef('41234567890A'), null);
  assert.equal(normalizeUtrRef(null), null);
});

test('deduplicates APPROVED events with matching 12-digit UTR', () => {
  const existing = [
    {
      id: 'evt-1',
      utr_ref: '412345678901',
      amount: 45,
      recipient: 'chai@okaxis',
      source_app: 'GPay',
      status: 'APPROVED',
      limit_applied: 50,
      timestamp: baseTime,
    },
  ];

  const incoming = {
    utr_ref: '412345678901',
    amount: 45,
    recipient: 'chai@okaxis',
    source_app: 'BankSMS',
    status: 'APPROVED',
    limit_applied: 50,
    timestamp: '2026-12-16T10:05:00.000Z',
  };

  const match = findDuplicateEvent(incoming, existing);
  assert.equal(match?.id, 'evt-1');
});

test('deduplicates APPROVED events with same amount within 60s window', () => {
  const existing = [
    {
      id: 'evt-2',
      utr_ref: null,
      amount: 35.5,
      recipient: 'store@ybl',
      source_app: 'PhonePe',
      status: 'APPROVED',
      limit_applied: 50,
      timestamp: baseTime,
    },
  ];

  const withinWindow = {
    utr_ref: '987654321098',
    amount: 35.5,
    recipient: 'store@ybl',
    source_app: 'BankSMS',
    status: 'APPROVED',
    limit_applied: 50,
    timestamp: '2026-12-16T10:00:45.000Z',
  };

  assert.equal(findDuplicateEvent(withinWindow, existing)?.id, 'evt-2');

  const exactBoundary = {
    ...withinWindow,
    timestamp: '2026-12-16T10:01:00.000Z',
  };
  assert.equal(findDuplicateEvent(exactBoundary, existing)?.id, 'evt-2');

  const outsideWindow = {
    ...withinWindow,
    timestamp: '2026-12-16T10:01:00.001Z',
  };
  assert.equal(findDuplicateEvent(outsideWindow, existing), null);

  const differentAmount = {
    ...withinWindow,
    amount: 40,
  };
  assert.equal(findDuplicateEvent(differentAmount, existing), null);
});

test('never deduplicates BLOCKED events or matches against BLOCKED records', () => {
  const existing = [
    {
      id: 'evt-blocked',
      utr_ref: '412345678901',
      amount: 500,
      recipient: 'merchant@okicici',
      source_app: 'GPay',
      status: 'BLOCKED',
      limit_applied: 50,
      timestamp: baseTime,
    },
  ];

  const incomingBlocked = {
    utr_ref: '412345678901',
    amount: 500,
    recipient: 'merchant@okicici',
    source_app: 'GPay',
    status: 'BLOCKED',
    limit_applied: 50,
    timestamp: baseTime,
  };

  assert.equal(findDuplicateEvent(incomingBlocked, existing), null);

  const incomingApproved = {
    ...incomingBlocked,
    status: 'APPROVED',
  };
  assert.equal(findDuplicateEvent(incomingApproved, existing), null);
});
