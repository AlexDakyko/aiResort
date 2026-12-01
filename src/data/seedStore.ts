import { BookingService, BookingServiceData } from '../domain/bookingService';
import { Location, Procedure, Specialist } from '../domain/types';

export const seedLocations: Location[] = [
  { id: 'location-1', building: 'Корпус 1', floor: 2, roomNumber: '204', label: 'Лечебный корпус' },
  { id: 'location-2', building: 'Корпус 2', floor: 1, roomNumber: '112', label: 'Воднооздоровительный корпус' },
];

export const seedProcedures: Procedure[] = [
  {
    id: 'procedure-1',
    name: 'Гидромассаж',
    description: 'Процедура с направленным воздействием водного потока.',
    benefit: 'Помогает расслабить мышцы и улучшить кровообращение.',
    durationMinutes: 30,
    recommendedSessions: 6,
    billingType: 'PAID',
    pricePerSession: 24,
    mediaUrls: [
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1000&q=80',
    ],
    status: 'ACTIVE',
  },
  {
    id: 'procedure-2',
    name: 'Массаж спины',
    description: 'Классический лечебный массаж спины.',
    benefit: 'Снимает мышечное напряжение и восстанавливает подвижность.',
    durationMinutes: 45,
    recommendedSessions: 5,
    billingType: 'FREE',
    mediaUrls: [
      'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=1000&q=80',
    ],
    status: 'ACTIVE',
  },
];

export const seedSpecialists: Specialist[] = [
  {
    id: 'specialist-1',
    fullName: 'Ирина Петрова',
    photoUrl: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=400&q=80',
    activityDirection: 'Физиотерапевт',
    experienceYears: 12,
    education: 'Белорусский государственный медицинский университет',
    procedureIds: ['procedure-1', 'procedure-2'],
    locationId: 'location-1',
    status: 'ACTIVE',
  },
  {
    id: 'specialist-2',
    fullName: 'Алексей Иванов',
    photoUrl: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=400&q=80',
    activityDirection: 'Массажист',
    experienceYears: 8,
    education: 'Минский государственный медицинский колледж',
    procedureIds: ['procedure-2'],
    locationId: 'location-2',
    status: 'ACTIVE',
  },
];

export const seedData: BookingServiceData = {
  patients: [
    {
      id: 'patient-1',
      fullName: 'Анна Сидорова',
      roomNumber: '204',
      phoneNumber: '+375 29 111-22-33',
      checkInDate: '2026-12-01',
      checkOutDate: '2026-12-15',
      status: 'ACTIVE',
    },
    {
      id: 'patient-2',
      fullName: 'Михаил Сидоров',
      roomNumber: '204',
      phoneNumber: '+375 29 444-55-66',
      checkInDate: '2026-12-01',
      checkOutDate: '2026-12-15',
      status: 'ACTIVE',
    },
  ],
  procedures: seedProcedures,
  specialists: seedSpecialists,
  bookings: [],
  notifications: [],
};

export const bookingService = new BookingService(seedData);
