import { BookingStatus } from './types';

export type BookingTransition =
  | 'ASSIGN'
  | 'RESERVE'
  | 'CONFIRM_PAYMENT'
  | 'CANCEL_PATIENT'
  | 'CANCEL_SUPER_ADMIN'
  | 'EXPIRE';

const transitions: Record<BookingTransition, BookingStatus[]> = {
  ASSIGN: ['FREE'],
  RESERVE: ['FREE'],
  CONFIRM_PAYMENT: ['RESERVED'],
  CANCEL_PATIENT: ['RESERVED'],
  CANCEL_SUPER_ADMIN: ['ASSIGNED'],
  EXPIRE: ['RESERVED'],
};

export function canTransition(
  status: BookingStatus,
  transition: BookingTransition,
): boolean {
  return transitions[transition].includes(status);
}

export function getStatusAfterTransition(
  transition: BookingTransition,
): BookingStatus {
  switch (transition) {
    case 'ASSIGN':
      return 'ASSIGNED';
    case 'RESERVE':
      return 'RESERVED';
    case 'CONFIRM_PAYMENT':
      return 'PAID_CONFIRMED';
    case 'CANCEL_PATIENT':
      return 'CANCELLED_PATIENT';
    case 'CANCEL_SUPER_ADMIN':
      return 'CANCELLED_SUPER_ADMIN';
    case 'EXPIRE':
      return 'EXPIRED';
  }
}
