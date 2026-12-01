import {
  findPatientConflict,
  findSpecialistConflict,
  HOLD_DURATION_MINUTES,
  intervalsOverlap,
  isActiveConflictStatus,
  isPatientStayValid,
} from '../scheduling';
import { Patient, TimeRange } from '../types';
import { describe, expect, it } from '@jest/globals';

const stay: Patient = {
  id: 'patient-1',
  fullName: 'Иван Иванов',
  roomNumber: '101',
  phoneNumber: '+375291234567',
  checkInDate: '2026-12-01',
  checkOutDate: '2026-12-10',
  status: 'ACTIVE',
};

const candidate: TimeRange = {
  startsAt: '2026-12-02T10:00:00.000Z',
  endsAt: '2026-12-02T11:00:00.000Z',
};

describe('scheduling rules', () => {
  it('uses a 20-minute reservation hold', () => {
    expect(HOLD_DURATION_MINUTES).toBe(20);
  });

  it('detects overlapping intervals but allows adjacent boundaries', () => {
    expect(intervalsOverlap(candidate, {
      startsAt: '2026-12-02T10:30:00.000Z',
      endsAt: '2026-12-02T11:30:00.000Z',
    })).toBe(true);

    expect(intervalsOverlap(candidate, {
      startsAt: candidate.endsAt,
      endsAt: '2026-12-02T12:00:00.000Z',
    })).toBe(false);

    expect(intervalsOverlap(candidate, {
      startsAt: '2026-12-02T08:00:00.000Z',
      endsAt: '2026-12-02T09:00:00.000Z',
    })).toBe(false);
  });

  it('requires the full session to fit within the patient stay', () => {
    expect(isPatientStayValid(stay, candidate)).toBe(true);
    expect(isPatientStayValid(stay, {
      startsAt: '2026-11-30T10:00:00.000Z',
      endsAt: '2026-11-30T11:00:00.000Z',
    })).toBe(false);
    expect(isPatientStayValid(stay, {
      startsAt: '2026-12-10T19:00:00.000Z',
      endsAt: '2026-12-11T01:00:00.000Z',
    })).toBe(false);
  });

  it.each([
    ['ASSIGNED', true],
    ['RESERVED', true],
    ['PAID_CONFIRMED', true],
    ['FREE', false],
    ['UNAVAILABLE', false],
    ['CANCELLED_PATIENT', false],
    ['CANCELLED_SUPER_ADMIN', false],
    ['EXPIRED', false],
  ] as const)('treats %s as an active conflict: %s', (status, expected) => {
    expect(isActiveConflictStatus(status)).toBe(expected);
  });

  it('finds specialist and patient conflicts only when ranges overlap', () => {
    const overlapping = {
      startsAt: '2026-12-02T10:30:00.000Z',
      endsAt: '2026-12-02T11:30:00.000Z',
    };
    const separate = {
      startsAt: '2026-12-02T12:00:00.000Z',
      endsAt: '2026-12-02T13:00:00.000Z',
    };

    expect(findSpecialistConflict([overlapping], candidate)).toBe(true);
    expect(findSpecialistConflict([separate], candidate)).toBe(false);
    expect(findSpecialistConflict([], candidate)).toBe(false);
    expect(findPatientConflict([overlapping], candidate)).toBe(true);
    expect(findPatientConflict([separate], candidate)).toBe(false);
    expect(findPatientConflict([], candidate)).toBe(false);
  });
});
