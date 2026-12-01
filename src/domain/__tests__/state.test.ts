import { canTransition, getStatusAfterTransition, BookingTransition } from '../state';
import { BookingStatus } from '../types';
import { describe, expect, it } from '@jest/globals';

describe('booking state machine', () => {
  it.each([
    ['FREE', 'ASSIGN', true],
    ['FREE', 'RESERVE', true],
    ['RESERVED', 'CONFIRM_PAYMENT', true],
    ['RESERVED', 'CANCEL_PATIENT', true],
    ['RESERVED', 'EXPIRE', true],
    ['ASSIGNED', 'CANCEL_SUPER_ADMIN', true],
    ['PAID_CONFIRMED', 'CONFIRM_PAYMENT', false],
    ['CANCELLED_PATIENT', 'CANCEL_PATIENT', false],
    ['CANCELLED_SUPER_ADMIN', 'CANCEL_SUPER_ADMIN', false],
    ['EXPIRED', 'EXPIRE', false],
    ['UNAVAILABLE', 'RESERVE', false],
  ] as [BookingStatus, BookingTransition, boolean][])(
    'allows %s -> %s: %s',
    (status, transition, expected) => {
      expect(canTransition(status, transition)).toBe(expected);
    },
  );

  it.each([
    ['ASSIGN', 'ASSIGNED'],
    ['RESERVE', 'RESERVED'],
    ['CONFIRM_PAYMENT', 'PAID_CONFIRMED'],
    ['CANCEL_PATIENT', 'CANCELLED_PATIENT'],
    ['CANCEL_SUPER_ADMIN', 'CANCELLED_SUPER_ADMIN'],
    ['EXPIRE', 'EXPIRED'],
  ] as [BookingTransition, BookingStatus][])(
    'maps %s to %s',
    (transition, expected) => {
      expect(getStatusAfterTransition(transition)).toBe(expected);
    },
  );
});
