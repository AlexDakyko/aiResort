import {
  intervalsOverlap,
  isActiveConflictStatus,
  isPatientStayValid,
  HOLD_DURATION_MINUTES,
} from './scheduling';
import { canTransition, getStatusAfterTransition } from './state';
import {
  Actor,
  Booking,
  BookingSession,
  Notification,
  Patient,
  Procedure,
  Specialist,
  TimeRange,
} from './types';

export type BookingServiceErrorCode =
  | 'FORBIDDEN'
  | 'PATIENT_NOT_FOUND'
  | 'PROCEDURE_NOT_FOUND'
  | 'INVALID_PROCEDURE_FLOW'
  | 'SPECIALIST_NOT_FOUND'
  | 'OUTSIDE_STAY'
  | 'PATIENT_CONFLICT'
  | 'SPECIALIST_CONFLICT'
  | 'BOOKING_NOT_FOUND'
  | 'INVALID_TRANSITION'
  | 'HOLD_EXPIRED';

export interface BookingServiceError {
  code: BookingServiceErrorCode;
  message: string;
}

export type BookingServiceResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: BookingServiceError };

export interface BookingServiceData {
  patients: Patient[];
  procedures: Procedure[];
  specialists: Specialist[];
  bookings: Booking[];
  notifications: Notification[];
}

function nowIso(now: Date): string {
  return now.toISOString();
}

function makeSession(
  bookingId: string,
  booking: Omit<Booking, 'id' | 'createdAt' | 'updatedAt' | 'sessions'>,
  range: TimeRange,
  id: string,
): BookingSession {
  return {
    id,
    bookingId,
    patientId: booking.patientId,
    procedureId: booking.procedureId,
    specialistId: booking.specialistId,
    locationId: booking.locationId,
    startsAt: range.startsAt,
    endsAt: range.endsAt,
    status: booking.status,
  };
}

export class BookingService {
  constructor(
    private readonly data: BookingServiceData,
  ) {}

  assign(
    actor: Actor,
    patientId: string,
    procedureId: string,
    specialistId: string,
    locationId: string,
    ranges: TimeRange[],
    now = new Date(),
  ): BookingServiceResult<Booking> {
    if (actor.role !== 'SUPER_ADMIN') {
      return this.error('FORBIDDEN', 'Назначение доступно только Суперадминистратору.');
    }

    const patient = this.data.patients.find((item) => item.id === patientId);
    if (!patient) {
      return this.error('PATIENT_NOT_FOUND', 'Пациент не найден.');
    }

    const procedure = this.data.procedures.find((item) => item.id === procedureId);
    if (!procedure) {
      return this.error('PROCEDURE_NOT_FOUND', 'Процедура не найдена.');
    }
    if (procedure.billingType === 'PAID') {
      return this.error(
        'INVALID_PROCEDURE_FLOW',
        'Платную процедуру пациент бронирует самостоятельно.',
      );
    }

    const specialist = this.data.specialists.find((item) => item.id === specialistId);
    if (!specialist) {
      return this.error('SPECIALIST_NOT_FOUND', 'Специалист не найден.');
    }

    if (!ranges.length) {
      return this.error('SPECIALIST_CONFLICT', 'Не выбран ни один слот.');
    }

    for (const range of ranges) {
      if (!isPatientStayValid(patient, range)) {
        return this.error('OUTSIDE_STAY', 'Слот находится вне периода пребывания пациента.');
      }

      if (this.findPatientConflict(patientId, range)) {
        return this.error('PATIENT_CONFLICT', 'У пациента есть пересекающееся назначение.');
      }

      if (this.findSpecialistConflict(specialistId, range)) {
        return this.error('SPECIALIST_CONFLICT', 'Слот специалиста уже занят.');
      }
    }

    const id = `booking-${this.data.bookings.length + 1}`;
    const timestamp = nowIso(now);
    const bookingBase: Omit<Booking, 'id' | 'createdAt' | 'updatedAt' | 'sessions'> = {
      patientId,
      procedureId,
      specialistId,
      locationId,
      sessionCount: ranges.length,
      pricePerSession: 0,
      status: 'ASSIGNED',
    };

    const booking: Booking = {
      id,
      ...bookingBase,
      createdAt: timestamp,
      updatedAt: timestamp,
      sessions: ranges.map((range, index) =>
        makeSession(id, bookingBase, range, `session-${id}-${index + 1}`)),
    };

    this.data.bookings.push(booking);
    return { ok: true, value: booking };
  }

  reserve(
    actor: Actor,
    patientId: string,
    procedureId: string,
    specialistId: string,
    locationId: string,
    ranges: TimeRange[],
    now = new Date(),
  ): BookingServiceResult<Booking> {
    if (actor.role !== 'PATIENT' || actor.patientId !== patientId) {
      return this.error('FORBIDDEN', 'Пациент может бронировать только свою карточку.');
    }

    const patient = this.data.patients.find((item) => item.id === patientId);
    if (!patient) {
      return this.error('PATIENT_NOT_FOUND', 'Пациент не найден.');
    }

    const procedure = this.data.procedures.find((item) => item.id === procedureId);
    if (!procedure) {
      return this.error('PROCEDURE_NOT_FOUND', 'Процедура не найдена.');
    }

    if (procedure.billingType !== 'PAID') {
      return this.error(
        'INVALID_PROCEDURE_FLOW',
        'Пациент может бронировать только платную процедуру.',
      );
    }

    if (!this.data.specialists.some((item) => item.id === specialistId)) {
      return this.error('SPECIALIST_NOT_FOUND', 'Специалист не найден.');
    }

    if (!ranges.length) {
      return this.error('SPECIALIST_CONFLICT', 'Не выбран ни один слот.');
    }

    for (const range of ranges) {
      if (!isPatientStayValid(patient, range)) {
        return this.error('OUTSIDE_STAY', 'Слот находится вне периода пребывания пациента.');
      }
      if (this.findPatientConflict(patientId, range)) {
        return this.error('PATIENT_CONFLICT', 'У пациента есть пересекающееся назначение.');
      }
      if (this.findSpecialistConflict(specialistId, range)) {
        return this.error('SPECIALIST_CONFLICT', 'Слот специалиста уже занят.');
      }
    }

    const id = `booking-${this.data.bookings.length + 1}`;
    const timestamp = nowIso(now);
    const holdExpiresAt = new Date(now.getTime() + HOLD_DURATION_MINUTES * 60_000).toISOString();
    const bookingBase: Omit<Booking, 'id' | 'createdAt' | 'updatedAt' | 'sessions'> = {
      patientId,
      procedureId,
      specialistId,
      locationId,
      sessionCount: ranges.length,
      pricePerSession: procedure.pricePerSession ?? 0,
      status: 'RESERVED',
      holdExpiresAt,
    };

    const booking: Booking = {
      id,
      ...bookingBase,
      createdAt: timestamp,
      updatedAt: timestamp,
      sessions: ranges.map((range, index) =>
        makeSession(id, bookingBase, range, `session-${id}-${index + 1}`)),
    };

    this.data.bookings.push(booking);
    this.data.notifications.push({
      id: `notification-${this.data.notifications.length + 1}`,
      recipientRole: 'ACCOUNTANT',
      bookingId: id,
      type: 'RESERVATION_SUBMITTED',
      payload: {
        patientId,
        procedureId,
        holdExpiresAt,
      },
      createdAt: timestamp,
    });

    return { ok: true, value: booking };
  }

  cancelByPatient(
    actor: Actor,
    bookingId: string,
    now = new Date(),
  ): BookingServiceResult<Booking> {
    if (actor.role !== 'PATIENT') {
      return this.error('FORBIDDEN', 'Отмена временной брони доступна только пациенту.');
    }

    const booking = this.data.bookings.find((item) => item.id === bookingId);
    if (!booking) {
      return this.error('BOOKING_NOT_FOUND', 'Бронь не найдена.');
    }
    if (booking.patientId !== actor.patientId) {
      return this.error('FORBIDDEN', 'Пациент может отменить только свою бронь.');
    }
    if (!booking.holdExpiresAt || new Date(booking.holdExpiresAt).getTime() <= now.getTime()) {
      this.expireBooking(booking, now);
      return this.error('HOLD_EXPIRED', 'Время оплаты истекло, бронь освобождена.');
    }
    if (!canTransition(booking.status, 'CANCEL_PATIENT')) {
      return this.error('INVALID_TRANSITION', 'Текущая бронь уже нельзя отменить.');
    }

    return {
      ok: true,
      value: this.applyBookingTransition(booking, 'CANCEL_PATIENT', now),
    };
  }

  cancelBySuperAdmin(
    actor: Actor,
    bookingId: string,
    now = new Date(),
  ): BookingServiceResult<Booking> {
    if (actor.role !== 'SUPER_ADMIN') {
      return this.error('FORBIDDEN', 'Отмена назначения доступна только Суперадминистратору.');
    }

    const booking = this.data.bookings.find((item) => item.id === bookingId);
    if (!booking) {
      return this.error('BOOKING_NOT_FOUND', 'Бронь не найдена.');
    }
    if (!canTransition(booking.status, 'CANCEL_SUPER_ADMIN')) {
      return this.error('INVALID_TRANSITION', 'Назначение уже нельзя отменить в текущем состоянии.');
    }

    return {
      ok: true,
      value: this.applyBookingTransition(booking, 'CANCEL_SUPER_ADMIN', now),
    };
  }

  confirmPayment(
    actor: Actor,
    bookingId: string,
    now = new Date(),
  ): BookingServiceResult<Booking> {
    if (actor.role !== 'ACCOUNTANT') {
      return this.error('FORBIDDEN', 'Подтверждение оплаты доступно только Админом (Бухгалтером).');
    }

    const booking = this.data.bookings.find((item) => item.id === bookingId);
    if (!booking) {
      return this.error('BOOKING_NOT_FOUND', 'Бронь не найдена.');
    }
    if (!booking.holdExpiresAt || new Date(booking.holdExpiresAt).getTime() <= now.getTime()) {
      this.expireBooking(booking, now);
      return this.error('HOLD_EXPIRED', 'Время оплаты истекло, бронь освобождена.');
    }
    if (!canTransition(booking.status, 'CONFIRM_PAYMENT')) {
      return this.error('INVALID_TRANSITION', 'Оплату можно подтвердить только для временной брони.');
    }

    this.applyBookingTransition(booking, 'CONFIRM_PAYMENT', now);
    booking.paymentConfirmedAt = nowIso(now);
    this.data.notifications.push({
      id: `notification-${this.data.notifications.length + 1}`,
      recipientRole: 'PATIENT',
      recipientUserId: booking.patientId,
      bookingId,
      type: 'PAYMENT_CONFIRMED',
      payload: {
        bookingId,
        procedureId: booking.procedureId,
      },
      createdAt: nowIso(now),
    });
    return { ok: true, value: booking };
  }

  expireReservations(now = new Date()): number {
    let expiredCount = 0;
    for (const booking of this.data.bookings) {
      if (
        booking.status === 'RESERVED'
        && booking.holdExpiresAt
        && new Date(booking.holdExpiresAt).getTime() <= now.getTime()
      ) {
        this.expireBooking(booking, now);
        expiredCount += 1;
      }
    }
    return expiredCount;
  }

  searchPatients(query: string): Patient[] {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return [];
    }

    return this.data.patients.filter((patient) =>
      patient.fullName.toLowerCase().includes(normalized)
      || patient.phoneNumber.includes(normalized)
      || patient.roomNumber.toLowerCase().includes(normalized));
  }

  private findPatientConflict(patientId: string, candidate: TimeRange): boolean {
    const existing = this.data.bookings
      .filter((booking) => booking.patientId === patientId)
      .flatMap((booking) => booking.sessions)
      .filter((session) => isActiveConflictStatus(session.status));

    return existing.some((session) => intervalsOverlap(session, candidate));
  }

  private findSpecialistConflict(specialistId: string, candidate: TimeRange): boolean {
    const existing = this.data.bookings
      .filter((booking) => booking.specialistId === specialistId)
      .flatMap((booking) => booking.sessions)
      .filter((session) => isActiveConflictStatus(session.status));

    return existing.some((session) => intervalsOverlap(session, candidate));
  }

  private applyBookingTransition(
    booking: Booking,
    transition: 'CONFIRM_PAYMENT' | 'CANCEL_PATIENT' | 'CANCEL_SUPER_ADMIN',
    now: Date,
  ): Booking {
    const status = getStatusAfterTransition(transition);
    booking.status = status;
    booking.updatedAt = nowIso(now);
    if (transition !== 'CONFIRM_PAYMENT') {
      booking.cancelledAt = nowIso(now);
    }
    for (const session of booking.sessions) {
      session.status = status;
    }

    return booking;
  }

  private expireBooking(booking: Booking, now: Date): void {
    if (!canTransition(booking.status, 'EXPIRE')) {
      return;
    }

    const status = getStatusAfterTransition('EXPIRE');
    booking.status = status;
    booking.cancelledAt = nowIso(now);
    booking.updatedAt = nowIso(now);
    for (const session of booking.sessions) {
      session.status = status;
    }
  }

  private error<T>(
    code: BookingServiceErrorCode,
    message: string,
  ): BookingServiceResult<T> {
    return { ok: false, error: { code, message } };
  }
}
