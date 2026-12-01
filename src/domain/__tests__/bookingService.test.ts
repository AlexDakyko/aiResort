import { BookingService, BookingServiceData, BookingServiceResult } from '../bookingService';
import { Actor, Booking, BookingStatus, Patient, Procedure, TimeRange } from '../types';
import { describe, expect, it } from '@jest/globals';

const now = new Date('2026-12-01T10:00:00.000Z');
const sessionRange: TimeRange = {
  startsAt: '2026-12-02T10:00:00.000Z',
  endsAt: '2026-12-02T11:00:00.000Z',
};
const patient: Patient = {
  id: 'patient-1',
  fullName: 'Иван Иванов',
  roomNumber: '101',
  phoneNumber: '+375291234567',
  checkInDate: '2026-12-01',
  checkOutDate: '2026-12-10',
  status: 'ACTIVE',
};
const paidProcedure: Procedure = {
  id: 'procedure-paid',
  name: 'Массаж',
  description: 'Описание',
  benefit: 'Польза',
  durationMinutes: 60,
  recommendedSessions: 1,
  billingType: 'PAID',
  pricePerSession: 75,
  mediaUrls: [],
  status: 'ACTIVE',
};
const freeProcedure: Procedure = {
  ...paidProcedure,
  id: 'procedure-free',
  billingType: 'FREE',
};
const patientActor: Actor = {
  role: 'PATIENT',
  userId: 'user-patient-1',
  patientId: patient.id,
};
const otherPatientActor: Actor = {
  role: 'PATIENT',
  userId: 'user-patient-2',
  patientId: 'patient-2',
};
const superAdminActor: Actor = { role: 'SUPER_ADMIN', userId: 'user-admin' };
const accountantActor: Actor = { role: 'ACCOUNTANT', userId: 'user-accountant' };

function makeBooking(
  status: BookingStatus = 'ASSIGNED',
  holdExpiresAt?: string,
  overrides: Partial<Booking> = {},
): Booking {
  const booking: Booking = {
    id: 'booking-existing',
    patientId: patient.id,
    procedureId: paidProcedure.id,
    specialistId: 'specialist-1',
    locationId: 'location-1',
    sessionCount: 1,
    pricePerSession: 75,
    status,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    sessions: [{
      id: 'session-existing',
      bookingId: 'booking-existing',
      patientId: patient.id,
      procedureId: paidProcedure.id,
      specialistId: 'specialist-1',
      locationId: 'location-1',
      startsAt: sessionRange.startsAt,
      endsAt: sessionRange.endsAt,
      status,
    }],
    ...(holdExpiresAt ? { holdExpiresAt } : {}),
    ...overrides,
  };
  return booking;
}

function makeData(overrides: Partial<BookingServiceData> = {}): BookingServiceData {
  return {
    patients: [patient],
    procedures: [paidProcedure, freeProcedure],
    specialists: [{
      id: 'specialist-1',
      fullName: 'Мария Петрова',
      activityDirection: 'Массаж',
      experienceYears: 10,
      education: 'Медицинское образование',
      procedureIds: [paidProcedure.id],
      locationId: 'location-1',
      status: 'ACTIVE',
    }],
    bookings: [],
    notifications: [],
    ...overrides,
  };
}

function expectError<T>(
  result: BookingServiceResult<T>,
  code: string,
): void {
  expect(result).toMatchObject({ ok: false, error: { code } });
}

function assign(
  service: BookingService,
  args: {
    actor?: Actor;
    patientId?: string;
    procedureId?: string;
    specialistId?: string;
    ranges?: TimeRange[];
  } = {},
): BookingServiceResult<Booking> {
  return service.assign(
    args.actor ?? superAdminActor,
    args.patientId ?? patient.id,
    args.procedureId ?? freeProcedure.id,
    args.specialistId ?? 'specialist-1',
    'location-1',
    args.ranges ?? [sessionRange],
    now,
  );
}

function reserve(
  service: BookingService,
  args: {
    actor?: Actor;
    patientId?: string;
    procedureId?: string;
    specialistId?: string;
    ranges?: TimeRange[];
  } = {},
): BookingServiceResult<Booking> {
  return service.reserve(
    args.actor ?? patientActor,
    args.patientId ?? patient.id,
    args.procedureId ?? paidProcedure.id,
    args.specialistId ?? 'specialist-1',
    'location-1',
    args.ranges ?? [sessionRange],
    now,
  );
}

describe('BookingService.assign', () => {
  it('rejects non-admin actors and missing records', () => {
    expectError(assign(new BookingService(makeData()), { actor: patientActor }), 'FORBIDDEN');
    expectError(assign(new BookingService(makeData({ patients: [] })), {}), 'PATIENT_NOT_FOUND');
    expectError(assign(new BookingService(makeData({ procedures: [] })), {}), 'PROCEDURE_NOT_FOUND');
    expectError(assign(new BookingService(makeData({ specialists: [] })), {}), 'SPECIALIST_NOT_FOUND');
  });

  it('requires at least one slot', () => {
    expectError(assign(new BookingService(makeData()), { ranges: [] }), 'SPECIALIST_CONFLICT');
  });

  it('rejects sessions outside the patient stay', () => {
    expectError(assign(new BookingService(makeData()), {
      ranges: [{
        startsAt: '2026-11-30T10:00:00.000Z',
        endsAt: '2026-11-30T11:00:00.000Z',
      }],
    }), 'OUTSIDE_STAY');
  });

  it('rejects patient and specialist conflicts', () => {
    const overlappingSession = {
      ...makeBooking('ASSIGNED').sessions[0],
      startsAt: '2026-12-02T10:30:00.000Z',
      endsAt: '2026-12-02T11:30:00.000Z',
    };
    const patientConflict = makeBooking('ASSIGNED', undefined, { sessions: [overlappingSession] });
    expectError(assign(new BookingService(makeData({ bookings: [patientConflict] }))), 'PATIENT_CONFLICT');

    const specialistConflict = makeBooking('ASSIGNED', undefined, {
      patientId: 'patient-2',
      sessions: [{ ...overlappingSession, patientId: 'patient-2' }],
    });
    expectError(assign(new BookingService(makeData({ bookings: [specialistConflict] }))), 'SPECIALIST_CONFLICT');
  });

  it('creates sessions with a price snapshot and generated identifiers', () => {
    const data = makeData({ procedures: [freeProcedure] });
    const service = new BookingService(data);
    const secondRange = {
      startsAt: '2026-12-02T12:00:00.000Z',
      endsAt: '2026-12-02T13:00:00.000Z',
    };

    const result = assign(service, {
      procedureId: freeProcedure.id,
      ranges: [sessionRange, secondRange],
    });

    expect(result).toMatchObject({
      ok: true,
      value: {
        id: 'booking-1',
        sessionCount: 2,
        pricePerSession: 0,
        status: 'ASSIGNED',
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
        sessions: [
          { id: 'session-booking-1-1', status: 'ASSIGNED', startsAt: sessionRange.startsAt },
          { id: 'session-booking-1-2', status: 'ASSIGNED', startsAt: secondRange.startsAt },
        ],
      },
    });
    expect(data.bookings).toHaveLength(1);
  });

  it('requires paid procedures to use the patient reservation flow', () => {
    const data = makeData();
    expectError(assign(new BookingService(data), { procedureId: paidProcedure.id }), 'INVALID_PROCEDURE_FLOW');
    expect(data.bookings).toHaveLength(0);
  });

  it('ignores cancelled overlapping sessions and allows a touching boundary', () => {
    const cancelled = makeBooking('CANCELLED_PATIENT');
    const adjacent = makeBooking('ASSIGNED', undefined, {
      patientId: 'patient-2',
      specialistId: 'specialist-2',
      sessions: [{
        ...makeBooking('ASSIGNED').sessions[0],
        patientId: 'patient-2',
        specialistId: 'specialist-2',
        startsAt: '2026-12-02T11:00:00.000Z',
      }],
    });

    expect(assign(new BookingService(makeData({ bookings: [cancelled, adjacent] }))).ok).toBe(true);
  });
});

describe('BookingService.reserve', () => {
  it('requires a patient actor booking their own card', () => {
    expectError(reserve(new BookingService(makeData()), { actor: superAdminActor }), 'FORBIDDEN');
    expectError(reserve(new BookingService(makeData()), { actor: otherPatientActor }), 'FORBIDDEN');
  });

  it('rejects missing records, free procedures, and empty slot selections', () => {
    expectError(reserve(new BookingService(makeData({ patients: [] }))), 'PATIENT_NOT_FOUND');
    expectError(reserve(new BookingService(makeData({ procedures: [] }))), 'PROCEDURE_NOT_FOUND');
    expectError(reserve(new BookingService(makeData({ procedures: [freeProcedure] })), {
      procedureId: freeProcedure.id,
    }), 'INVALID_PROCEDURE_FLOW');
    expectError(reserve(new BookingService(makeData({ specialists: [] }))), 'SPECIALIST_NOT_FOUND');
    expectError(reserve(new BookingService(makeData()), { ranges: [] }), 'SPECIALIST_CONFLICT');
  });

  it('rejects sessions outside the patient stay and conflicting slots', () => {
    expectError(reserve(new BookingService(makeData()), {
      ranges: [{
        startsAt: '2026-12-10T19:00:00.000Z',
        endsAt: '2026-12-11T01:00:00.000Z',
      }],
    }), 'OUTSIDE_STAY');

    const overlapping = {
      ...makeBooking('PAID_CONFIRMED').sessions[0],
      startsAt: '2026-12-02T10:30:00.000Z',
      endsAt: '2026-12-02T11:30:00.000Z',
    };
    const patientConflict = makeBooking('PAID_CONFIRMED', undefined, { sessions: [overlapping] });
    expectError(reserve(new BookingService(makeData({ bookings: [patientConflict] }))), 'PATIENT_CONFLICT');

    const specialistConflict = makeBooking('RESERVED', '2026-12-01T10:20:00.000Z', {
      patientId: 'patient-2',
      sessions: [{ ...overlapping, patientId: 'patient-2' }],
    });
    expectError(reserve(new BookingService(makeData({ bookings: [specialistConflict] }))), 'SPECIALIST_CONFLICT');
  });

  it('creates a timed hold and notifies the accountant', () => {
    const data = makeData({
      procedures: [{ ...paidProcedure, pricePerSession: undefined }],
    });

    const result = reserve(new BookingService(data));

    expect(result).toMatchObject({
      ok: true,
      value: {
        id: 'booking-1',
        status: 'RESERVED',
        pricePerSession: 0,
        holdExpiresAt: '2026-12-01T10:20:00.000Z',
        sessions: [{ id: 'session-booking-1-1', status: 'RESERVED' }],
      },
    });
    expect(data.notifications).toMatchObject([{
      id: 'notification-1',
      recipientRole: 'ACCOUNTANT',
      bookingId: 'booking-1',
      type: 'RESERVATION_SUBMITTED',
      payload: {
        patientId: patient.id,
        procedureId: paidProcedure.id,
        holdExpiresAt: '2026-12-01T10:20:00.000Z',
      },
      createdAt: now.toISOString(),
    }]);
  });
});

describe('BookingService.cancelByPatient', () => {
  it('rejects unauthorized actors, missing bookings, and another patient’s booking', () => {
    const service = new BookingService(makeData());
    expectError(service.cancelByPatient(superAdminActor, 'missing', now), 'FORBIDDEN');
    expectError(service.cancelByPatient(patientActor, 'missing', now), 'BOOKING_NOT_FOUND');

    const otherBooking = makeBooking('RESERVED', '2026-12-01T10:20:00.000Z', {
      patientId: 'patient-2',
    });
    expectError(new BookingService(makeData({ bookings: [otherBooking] }))
      .cancelByPatient(patientActor, otherBooking.id, now), 'FORBIDDEN');
  });

  it('expires holds that are missing or have reached their deadline', () => {
    const missingDeadline = makeBooking('RESERVED');
    const missingDeadlineData = makeData({ bookings: [missingDeadline] });
    expectError(new BookingService(missingDeadlineData)
      .cancelByPatient(patientActor, missingDeadline.id, now), 'HOLD_EXPIRED');
    expect(missingDeadline.status).toBe('EXPIRED');

    const expired = makeBooking('RESERVED', now.toISOString());
    expectError(new BookingService(makeData({ bookings: [expired] }))
      .cancelByPatient(patientActor, expired.id, now), 'HOLD_EXPIRED');
    expect(expired.status).toBe('EXPIRED');
  });

  it('does not cancel a non-reserved booking and cancels a valid hold', () => {
    const assigned = makeBooking('ASSIGNED', '2026-12-01T10:20:00.000Z');
    expectError(new BookingService(makeData({ bookings: [assigned] }))
      .cancelByPatient(patientActor, assigned.id, now), 'INVALID_TRANSITION');

    const reserved = makeBooking('RESERVED', '2026-12-01T10:20:00.000Z');
    const result = new BookingService(makeData({ bookings: [reserved] }))
      .cancelByPatient(patientActor, reserved.id, now);
    expect(result).toMatchObject({
      ok: true,
      value: {
        status: 'CANCELLED_PATIENT',
        cancelledAt: now.toISOString(),
        updatedAt: now.toISOString(),
        sessions: [{ status: 'CANCELLED_PATIENT' }],
      },
    });
  });

  it('does not expire an assigned booking when its hold deadline is missing', () => {
    const assigned = makeBooking('ASSIGNED');
    expectError(new BookingService(makeData({ bookings: [assigned] }))
      .cancelByPatient(patientActor, assigned.id, now), 'HOLD_EXPIRED');
    expect(assigned.status).toBe('ASSIGNED');
  });
});

describe('BookingService.cancelBySuperAdmin', () => {
  it('rejects unauthorized actors, missing bookings, and invalid transitions', () => {
    expectError(new BookingService(makeData())
      .cancelBySuperAdmin(patientActor, 'missing', now), 'FORBIDDEN');
    expectError(new BookingService(makeData())
      .cancelBySuperAdmin(superAdminActor, 'missing', now), 'BOOKING_NOT_FOUND');

    const paid = makeBooking('PAID_CONFIRMED');
    expectError(new BookingService(makeData({ bookings: [paid] }))
      .cancelBySuperAdmin(superAdminActor, paid.id, now), 'INVALID_TRANSITION');
  });

  it('cancels assigned sessions and records the timestamp', () => {
    const assigned = makeBooking('ASSIGNED');
    const result = new BookingService(makeData({ bookings: [assigned] }))
      .cancelBySuperAdmin(superAdminActor, assigned.id, now);

    expect(result).toMatchObject({
      ok: true,
      value: {
        status: 'CANCELLED_SUPER_ADMIN',
        cancelledAt: now.toISOString(),
        updatedAt: now.toISOString(),
        sessions: [{ status: 'CANCELLED_SUPER_ADMIN' }],
      },
    });
  });
});

describe('BookingService.confirmPayment', () => {
  it('rejects unauthorized actors and missing bookings', () => {
    expectError(new BookingService(makeData())
      .confirmPayment(patientActor, 'missing', now), 'FORBIDDEN');
    expectError(new BookingService(makeData())
      .confirmPayment(accountantActor, 'missing', now), 'BOOKING_NOT_FOUND');
  });

  it('expires bookings without an active hold', () => {
    const missingDeadline = makeBooking('RESERVED');
    expectError(new BookingService(makeData({ bookings: [missingDeadline] }))
      .confirmPayment(accountantActor, missingDeadline.id, now), 'HOLD_EXPIRED');
    expect(missingDeadline.status).toBe('EXPIRED');

    const expired = makeBooking('RESERVED', now.toISOString());
    expectError(new BookingService(makeData({ bookings: [expired] }))
      .confirmPayment(accountantActor, expired.id, now), 'HOLD_EXPIRED');
    expect(expired.status).toBe('EXPIRED');
  });

  it('rejects confirmation for a non-reserved booking', () => {
    const assigned = makeBooking('ASSIGNED', '2026-12-01T10:20:00.000Z');
    expectError(new BookingService(makeData({ bookings: [assigned] }))
      .confirmPayment(accountantActor, assigned.id, now), 'INVALID_TRANSITION');
  });

  it('confirms payment, updates sessions, and notifies the patient', () => {
    const reserved = makeBooking('RESERVED', '2026-12-01T10:20:00.000Z');
    const data = makeData({ bookings: [reserved] });

    const result = new BookingService(data).confirmPayment(accountantActor, reserved.id, now);

    expect(result).toMatchObject({
      ok: true,
      value: {
        status: 'PAID_CONFIRMED',
        paymentConfirmedAt: now.toISOString(),
        updatedAt: now.toISOString(),
        sessions: [{ status: 'PAID_CONFIRMED' }],
      },
    });
    expect(data.notifications).toMatchObject([{
      id: 'notification-1',
      recipientRole: 'PATIENT',
      recipientUserId: patient.id,
      bookingId: reserved.id,
      type: 'PAYMENT_CONFIRMED',
      payload: { bookingId: reserved.id, procedureId: paidProcedure.id },
      createdAt: now.toISOString(),
    }]);
  });
});

describe('BookingService.expireReservations and searchPatients', () => {
  it('expires only reserved bookings at or before their deadline', () => {
    const expired = makeBooking('RESERVED', now.toISOString());
    const active = makeBooking('RESERVED', '2026-12-01T10:20:00.000Z', { id: 'booking-active' });
    const noDeadline = makeBooking('RESERVED', undefined, { id: 'booking-no-deadline' });
    const assigned = makeBooking('ASSIGNED', now.toISOString(), { id: 'booking-assigned' });
    const data = makeData({ bookings: [expired, active, noDeadline, assigned] });

    expect(new BookingService(data).expireReservations(now)).toBe(1);
    expect(expired.status).toBe('EXPIRED');
    expect(active.status).toBe('RESERVED');
    expect(noDeadline.status).toBe('RESERVED');
    expect(assigned.status).toBe('ASSIGNED');
  });

  it('searches by name, phone, and room, and ignores blank queries', () => {
    const secondPatient: Patient = {
      ...patient,
      id: 'patient-2',
      fullName: 'Анна Смирнова',
      roomNumber: '205',
      phoneNumber: '+375291112233',
    };
    const service = new BookingService(makeData({ patients: [patient, secondPatient] }));

    expect(service.searchPatients('   ')).toEqual([]);
    expect(service.searchPatients('иван')).toEqual([patient]);
    expect(service.searchPatients('1112233')).toEqual([secondPatient]);
    expect(service.searchPatients('205')).toEqual([secondPatient]);
    expect(service.searchPatients('not found')).toEqual([]);
  });
});

describe('BookingService default timestamps', () => {
  it('uses the current time when callers omit now', () => {
    const broadStay = {
      ...patient,
      checkInDate: '2000-01-01',
      checkOutDate: '2999-12-31',
    };

    const assigned = new BookingService(makeData({ patients: [broadStay] }))
      .assign(superAdminActor, broadStay.id, freeProcedure.id, 'specialist-1', 'location-1', [sessionRange]);
    expect(assigned.ok).toBe(true);

    const reserved = new BookingService(makeData({ patients: [broadStay] }))
      .reserve(patientActor, broadStay.id, paidProcedure.id, 'specialist-1', 'location-1', [sessionRange]);
    expect(reserved.ok).toBe(true);

    const patientCancellation = makeBooking('RESERVED', '2999-12-31T23:59:59.000Z');
    expect(new BookingService(makeData({ bookings: [patientCancellation] }))
      .cancelByPatient(patientActor, patientCancellation.id).ok).toBe(true);

    const adminCancellation = makeBooking('ASSIGNED');
    expect(new BookingService(makeData({ bookings: [adminCancellation] }))
      .cancelBySuperAdmin(superAdminActor, adminCancellation.id).ok).toBe(true);

    const paymentConfirmation = makeBooking('RESERVED', '2999-12-31T23:59:59.000Z');
    expect(new BookingService(makeData({ bookings: [paymentConfirmation] }))
      .confirmPayment(accountantActor, paymentConfirmation.id).ok).toBe(true);

    const expired = makeBooking('RESERVED', '2000-01-01T00:00:00.000Z');
    expect(new BookingService(makeData({ bookings: [expired] })).expireReservations()).toBe(1);
  });
});
