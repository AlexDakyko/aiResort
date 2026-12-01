export type UserRole = 'PATIENT' | 'SUPER_ADMIN' | 'ACCOUNTANT';

export type BookingStatus =
  | 'FREE'
  | 'ASSIGNED'
  | 'RESERVED'
  | 'PAID_CONFIRMED'
  | 'CANCELLED_PATIENT'
  | 'CANCELLED_SUPER_ADMIN'
  | 'EXPIRED'
  | 'UNAVAILABLE';

export type Actor =
  | { role: 'PATIENT'; userId: string; patientId: string }
  | { role: 'SUPER_ADMIN'; userId: string }
  | { role: 'ACCOUNTANT'; userId: string };

export interface Patient {
  id: string;
  fullName: string;
  roomNumber: string;
  phoneNumber: string;
  checkInDate: string;
  checkOutDate: string;
  accountId?: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface Procedure {
  id: string;
  name: string;
  description: string;
  benefit: string;
  durationMinutes: number;
  recommendedSessions: number;
  billingType: 'FREE' | 'PAID';
  pricePerSession?: number;
  mediaUrls: string[];
  status: 'ACTIVE' | 'INACTIVE';
}

export interface Specialist {
  id: string;
  fullName: string;
  photoUrl?: string;
  activityDirection: string;
  experienceYears: number;
  education: string;
  procedureIds: string[];
  locationId: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface Location {
  id: string;
  building: string;
  floor: number;
  roomNumber: string;
  label?: string;
}

export interface TimeRange {
  startsAt: string;
  endsAt: string;
}

export interface BookingSession extends TimeRange {
  id: string;
  bookingId: string;
  patientId: string;
  procedureId: string;
  specialistId: string;
  locationId: string;
  status: BookingStatus;
}

export interface Booking {
  id: string;
  patientId: string;
  procedureId: string;
  specialistId: string;
  locationId: string;
  sessionCount: number;
  pricePerSession: number;
  status: BookingStatus;
  holdExpiresAt?: string;
  paymentConfirmedAt?: string;
  cancelledAt?: string;
  createdAt: string;
  updatedAt: string;
  sessions: BookingSession[];
}

export interface Notification {
  id: string;
  recipientRole: 'PATIENT' | 'ACCOUNTANT';
  recipientUserId?: string;
  bookingId: string;
  type: 'RESERVATION_SUBMITTED' | 'PAYMENT_CONFIRMED';
  payload: Record<string, string>;
  createdAt: string;
  readAt?: string;
}
