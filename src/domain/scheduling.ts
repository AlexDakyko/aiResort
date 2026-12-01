import { BookingStatus, Patient, TimeRange } from './types';

export const HOLD_DURATION_MINUTES = 20;

export function intervalsOverlap(left: TimeRange, right: TimeRange): boolean {
  return (
    new Date(left.startsAt).getTime() < new Date(right.endsAt).getTime()
    && new Date(right.startsAt).getTime() < new Date(left.endsAt).getTime()
  );
}

export function isPatientStayValid(patient: Patient, range: TimeRange): boolean {
  const start = new Date(range.startsAt);
  const checkIn = new Date(`${patient.checkInDate}T00:00:00`);
  const checkOut = new Date(`${patient.checkOutDate}T23:59:59`);
  return start >= checkIn && new Date(range.endsAt) <= checkOut;
}

export function isActiveConflictStatus(status: BookingStatus): boolean {
  return status === 'ASSIGNED'
    || status === 'RESERVED'
    || status === 'PAID_CONFIRMED';
}

export function findSpecialistConflict(
  existing: TimeRange[],
  candidate: TimeRange,
): boolean {
  return existing.some((range) => intervalsOverlap(range, candidate));
}

export function findPatientConflict(
  existing: TimeRange[],
  candidate: TimeRange,
): boolean {
  return existing.some((range) => intervalsOverlap(range, candidate));
}
