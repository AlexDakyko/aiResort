import { useEffect, useMemo, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { bookingService, seedData, seedLocations, seedProcedures, seedSpecialists } from './src/data/seedStore';
import { intervalsOverlap } from './src/domain/scheduling';
import { Actor, Booking, BookingStatus, TimeRange } from './src/domain/types';

type Role = 'PATIENT' | 'SUPER_ADMIN' | 'ACCOUNTANT';

const roleLabels: Record<Role, string> = {
  PATIENT: 'Пациент',
  SUPER_ADMIN: 'Суперадминистратор',
  ACCOUNTANT: 'Админ (Бухгалтер)',
};

const statusLabels: Record<BookingStatus, string> = {
  FREE: 'Свободно',
  ASSIGNED: 'Назначена',
  RESERVED: 'Забронировано',
  PAID_CONFIRMED: 'Оплата подтверждена',
  CANCELLED_PATIENT: 'Отменена пациентом',
  CANCELLED_SUPER_ADMIN: 'Отменена суперадминистратором',
  EXPIRED: 'Истекла',
  UNAVAILABLE: 'Недоступно',
};

const statusColors: Record<BookingStatus, string> = {
  FREE: '#FFFFFF',
  ASSIGNED: '#DDF4E4',
  RESERVED: '#D9DDE0',
  PAID_CONFIRMED: '#F5CACA',
  CANCELLED_PATIENT: '#EEF0F1',
  CANCELLED_SUPER_ADMIN: '#EEF0F1',
  EXPIRED: '#EEF0F1',
  UNAVAILABLE: '#F5CACA',
};

function getStatusColor(status: BookingStatus, viewerRole: Role): string {
  if (status === 'PAID_CONFIRMED' && viewerRole === 'PATIENT') {
    return '#DDF4E4';
  }
  return statusColors[status];
}

const calendarHours = [9, 10, 11, 12, 14, 15];
const calendarDates = Array.from({ length: 7 }, (_, index) => {
  const date = new Date(Date.UTC(2026, 11, 2 + index));
  return date.toISOString().slice(0, 10);
});

function formatRange(booking: Booking): string {
  const start = booking.sessions[0]?.startsAt;
  if (!start) {
    return 'Время не выбрано';
  }
  return new Date(start).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Minsk',
  });
}

function makeSlotRange(date: string, hour: number): TimeRange {
  const startsAt = new Date(`${date}T${String(hour).padStart(2, '0')}:00:00+03:00`);
  const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
  return { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() };
}

function formatSlotTime(startsAt: string): string {
  return new Date(startsAt).toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Minsk',
  });
}

function remainingTime(booking: Booking, now: Date): string {
  if (!booking.holdExpiresAt) {
    return '';
  }
  const seconds = Math.max(0, Math.floor((new Date(booking.holdExpiresAt).getTime() - now.getTime()) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function App() {
  const [role, setRole] = useState<Role>('PATIENT');
  const [patientId, setPatientId] = useState('patient-1');
  const [roomQuery, setRoomQuery] = useState('');
  const [selectedRoomPatientId, setSelectedRoomPatientId] = useState('patient-1');
  const [patientView, setPatientView] = useState<'catalog' | 'procedure' | 'calendar'>('catalog');
  const [selectedProcedureId, setSelectedProcedureId] = useState('procedure-1');
  const [selectedSpecialistId, setSelectedSpecialistId] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<TimeRange | null>(null);
  const [message, setMessage] = useState('');
  const [now, setNow] = useState(new Date());
  const [version, setVersion] = useState(0);
  const { width } = useWindowDimensions();
  const compact = width < 700;

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
      bookingService.expireReservations(new Date());
      setVersion((value) => value + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const actor = useMemo<Actor>(() =>
    role === 'PATIENT'
      ? { role: 'PATIENT', userId: 'account-patient', patientId }
      : role === 'SUPER_ADMIN'
        ? { role: 'SUPER_ADMIN', userId: 'account-doctor' }
        : { role: 'ACCOUNTANT', userId: 'account-accountant' },
  [role, patientId]);

  const roomResults = roomQuery
    ? bookingService.searchPatients(roomQuery).filter((patient) => patient.roomNumber === roomQuery)
    : [];

  const assignSlot = (selectedPatientId: string) => {
    const procedure = seedProcedures[0];
    const specialist = seedSpecialists[0];
    const location = seedLocations[0];
    const startsAt = '2026-12-02T10:00:00.000Z';
    const endsAt = '2026-12-02T10:30:00.000Z';
    const result = bookingService.assign(
      actor,
      selectedPatientId,
      procedure.id,
      specialist.id,
      location.id,
      [{ startsAt, endsAt }],
    );
    setMessage(result.ok ? 'Процедура назначена.' : result.error.message);
    setVersion((value) => value + 1);
  };

  const reserveSlot = (range: TimeRange) => {
    const procedure = seedProcedures.find((item) => item.id === selectedProcedureId);
    const specialist = seedSpecialists.find((item) => item.id === selectedSpecialistId);
    if (!procedure || !specialist) {
      setMessage('Сначала выберите процедуру и специалиста.');
      return;
    }
    const location = seedLocations.find((item) => item.id === specialist.locationId);
    if (!location) {
      setMessage('Для специалиста не указано место проведения.');
      return;
    }
    const result = bookingService.reserve(
      actor,
      patientId,
      procedure.id,
      specialist.id,
      location.id,
      [range],
    );
    setMessage(result.ok ? 'Бронь создана на 20 минут. Администратор получил уведомление.' : result.error.message);
    if (result.ok) {
      setPatientView('catalog');
      setSelectedSlot(null);
    }
    setVersion((value) => value + 1);
  };

  const cancelReservation = (bookingId: string) => {
    const result = bookingService.cancelByPatient(actor, bookingId);
    setMessage(result.ok ? 'Бронь отменена пациентом.' : result.error.message);
    setVersion((value) => value + 1);
  };

  const confirmPayment = (bookingId: string) => {
    const result = bookingService.confirmPayment(actor, bookingId);
    setMessage(result.ok ? 'Оплата подтверждена. Слот занят.' : result.error.message);
    setVersion((value) => value + 1);
  };

  const patientBookings = seedData.bookings.filter((booking) =>
    role === 'PATIENT' ? booking.patientId === patientId : true);
  const selectedProcedure = seedProcedures.find((item) => item.id === selectedProcedureId);
  const procedureSpecialists = seedSpecialists.filter((specialist) =>
    specialist.procedureIds.includes(selectedProcedureId));

  const getCalendarSlotStatus = (specialistId: string, range: TimeRange): BookingStatus => {
    const conflictingBooking = seedData.bookings.find((booking) =>
      booking.specialistId === specialistId
      && booking.sessions.some((session) =>
        intervalsOverlap(session, range)
        && ['ASSIGNED', 'RESERVED', 'PAID_CONFIRMED'].includes(session.status)));
    if (!conflictingBooking) {
      return 'FREE';
    }
    if (conflictingBooking.patientId === patientId) {
      return conflictingBooking.status;
    }
    if (conflictingBooking.status === 'RESERVED') {
      return 'RESERVED';
    }
    return 'UNAVAILABLE';
  };

  void version;

  return (
    <View style={styles.app}>
      <StatusBar style="auto" />
      <View style={[styles.shell, compact && styles.shellCompact]}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>aiResort</Text>
            <Text style={styles.brandSubtitle}>План процедур санатория</Text>
          </View>
          <View style={styles.roleSwitch}>
            {(Object.keys(roleLabels) as Role[]).map((item) => (
              <Pressable
                key={item}
                style={[styles.roleButton, role === item && styles.roleButtonActive]}
                onPress={() => {
                  setRole(item);
                  setMessage('');
                }}
              >
                <Text style={[styles.roleButtonText, role === item && styles.roleButtonTextActive]}>
                  {roleLabels[item]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {message ? <Text style={styles.message}>{message}</Text> : null}

          {role === 'PATIENT' ? (
            <View style={styles.sections}>
              {patientView === 'catalog' ? (
                <>
                  <View style={[styles.section, styles.mainSection]}>
                    <Text style={styles.sectionTitle}>Моё расписание</Text>
                    {patientBookings.length === 0 ? (
                      <View style={styles.emptyCard}>
                        <Text style={styles.emptyTitle}>Назначений пока нет</Text>
                        <Text style={styles.muted}>Дополнительные платные процедуры доступны ниже.</Text>
                      </View>
                    ) : patientBookings.map((booking) => {
                      const procedure = seedProcedures.find((item) => item.id === booking.procedureId);
                      return (
                        <View
                          key={booking.id}
                          style={[styles.bookingCard, { backgroundColor: getStatusColor(booking.status, role) }]}
                          accessibilityLabel={`${statusLabels[booking.status]}: ${
                            booking.status === 'ASSIGNED'
                              ? 'Назначено Суперадминистратором'
                              : booking.status === 'RESERVED'
                                ? 'Ожидает оплаты в течение 20 минут'
                                : 'Оплата подтверждена, процедура назначена'
                          }`}
                        >
                          <View style={styles.bookingHeader}>
                            <View>
                              <Text style={styles.bookingName}>{procedure?.name}</Text>
                              <Text style={styles.bookingMeta}>{formatRange(booking)}</Text>
                            </View>
                            <Text style={styles.statusText}>{statusLabels[booking.status]}</Text>
                          </View>
                          <Pressable
                            style={styles.textButton}
                            onPress={() => {
                              setSelectedProcedureId(booking.procedureId);
                              setPatientView('procedure');
                            }}
                          >
                            <Text style={styles.textButtonText}>Подробнее о процедуре</Text>
                          </Pressable>
                          {booking.status === 'RESERVED' ? (
                            <View style={styles.bookingActions}>
                              <Text style={styles.timer}>До оплаты: {remainingTime(booking, now)}</Text>
                              <Pressable style={styles.secondaryButton} onPress={() => cancelReservation(booking.id)}>
                                <Text style={styles.secondaryButtonText}>Отменить бронь</Text>
                              </Pressable>
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>

                  <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Дополнительные процедуры</Text>
                    {seedProcedures.filter((item) => item.billingType === 'PAID').map((procedure) => (
                      <View key={procedure.id} style={styles.catalogCard}>
                        {procedure.mediaUrls[0] ? (
                          <Image
                            source={{ uri: procedure.mediaUrls[0] }}
                            style={styles.procedureImage}
                            accessibilityLabel={`Фото процедуры ${procedure.name}`}
                          />
                        ) : (
                          <View style={styles.mediaPlaceholder}>
                            <Text style={styles.mediaInitial}>Фото процедуры</Text>
                          </View>
                        )}
                        <Text style={styles.cardTitle}>{procedure.name}</Text>
                        <Text style={styles.muted}>{procedure.description}</Text>
                        <Text style={styles.price}>{procedure.pricePerSession} BYN / сеанс</Text>
                        <Pressable
                          style={styles.primaryButton}
                          onPress={() => {
                            setSelectedProcedureId(procedure.id);
                            setPatientView('procedure');
                          }}
                        >
                          <Text style={styles.primaryButtonText}>Подробнее и фото</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </>
              ) : null}

              {patientView === 'procedure' && selectedProcedure ? (
                <View style={[styles.section, styles.detailSection]}>
                  <Pressable style={styles.backButton} onPress={() => setPatientView('catalog')}>
                    <Text style={styles.backButtonText}>‹ Назад к расписанию</Text>
                  </Pressable>
                  <Text style={styles.sectionTitle}>{selectedProcedure.name}</Text>
                  {selectedProcedure.mediaUrls.map((uri) => (
                    <Image
                      key={uri}
                      source={{ uri }}
                      style={styles.detailImage}
                      accessibilityLabel={`Фото процедуры ${selectedProcedure.name}`}
                    />
                  ))}
                  <Text style={styles.detailLabel}>О процедуре</Text>
                  <Text style={styles.muted}>{selectedProcedure.description}</Text>
                  <Text style={styles.detailLabel}>Польза</Text>
                  <Text style={styles.muted}>{selectedProcedure.benefit}</Text>
                  <Text style={styles.muted}>
                    Длительность: {selectedProcedure.durationMinutes} минут · Рекомендуемый курс: {selectedProcedure.recommendedSessions} сеансов
                  </Text>
                  <Text style={styles.sectionTitle}>Специалисты процедуры</Text>
                  {procedureSpecialists.map((specialist) => (
                    <View key={specialist.id} style={styles.specialistCard}>
                      {specialist.photoUrl ? (
                        <Image
                          source={{ uri: specialist.photoUrl }}
                          style={styles.specialistPhoto}
                          accessibilityLabel={`Фото специалиста ${specialist.fullName}`}
                        />
                      ) : (
                        <View style={styles.avatar}><Text style={styles.avatarText}>СП</Text></View>
                      )}
                      <View style={styles.specialistInfo}>
                        <Text style={styles.cardTitle}>{specialist.fullName}</Text>
                        <Text style={styles.muted}>{specialist.activityDirection}</Text>
                        <Text style={styles.muted}>Стаж: {specialist.experienceYears} лет</Text>
                        <Text style={styles.muted}>{specialist.education}</Text>
                        <Pressable
                          style={styles.primaryButton}
                          onPress={() => {
                            setSelectedSpecialistId(specialist.id);
                            setSelectedSlot(null);
                            setPatientView('calendar');
                          }}
                        >
                          <Text style={styles.primaryButtonText}>Посмотреть календарь</Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}

              {patientView === 'calendar' && selectedProcedure && selectedSpecialistId ? (
                <View style={[styles.section, styles.detailSection]}>
                  <Pressable style={styles.backButton} onPress={() => setPatientView('procedure')}>
                    <Text style={styles.backButtonText}>‹ Назад к процедуре</Text>
                  </Pressable>
                  <Text style={styles.sectionTitle}>Календарь специалиста</Text>
                  <Text style={styles.muted}>
                    {seedSpecialists.find((item) => item.id === selectedSpecialistId)?.fullName} · {selectedProcedure.name}
                  </Text>
                  <View style={styles.legend}>
                    {(['FREE', 'UNAVAILABLE', 'RESERVED', 'ASSIGNED'] as BookingStatus[]).map((status) => (
                      <View key={status} style={styles.legendItem}>
                        <View style={[styles.legendSwatch, { backgroundColor: statusColors[status] }]} />
                        <Text style={styles.legendText}>{statusLabels[status]}</Text>
                      </View>
                    ))}
                  </View>
                  {calendarDates.map((date) => (
                    <View key={date} style={styles.dayRow}>
                      <View style={styles.dayHeading}>
                        <Text style={styles.dayName}>
                          {new Date(`${date}T12:00:00Z`).toLocaleDateString('ru-RU', {
                            weekday: 'long',
                            timeZone: 'UTC',
                          })}
                        </Text>
                        <Text style={styles.muted}>
                          {new Date(`${date}T12:00:00Z`).toLocaleDateString('ru-RU', {
                            day: 'numeric',
                            month: 'long',
                            timeZone: 'UTC',
                          })}
                        </Text>
                      </View>
                      <View style={styles.slotsRow}>
                        {calendarHours.map((hour) => {
                          const range = makeSlotRange(date, hour);
                          const status = getCalendarSlotStatus(selectedSpecialistId, range);
                          const isSelected = selectedSlot?.startsAt === range.startsAt;
                          const available = status === 'FREE';
                          return (
                            <Pressable
                              key={`${date}-${hour}`}
                              disabled={!available}
                              accessibilityLabel={`${statusLabels[status]}, ${formatSlotTime(range.startsAt)}`}
                              accessibilityHint={available ? 'Нажмите, чтобы выбрать это время' : 'Время недоступно'}
                              style={[
                                styles.slotButton,
                                { backgroundColor: getStatusColor(status, 'PATIENT') },
                                isSelected && styles.selectedSlot,
                                !available && styles.disabledSlot,
                              ]}
                              onPress={() => setSelectedSlot(range)}
                            >
                              <Text style={styles.slotTime}>{formatSlotTime(range.startsAt)}</Text>
                              <Text style={styles.slotStatus}>{statusLabels[status]}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                  <Pressable
                    disabled={!selectedSlot}
                    style={[styles.primaryButton, !selectedSlot && styles.disabledAction]}
                    onPress={() => selectedSlot && reserveSlot(selectedSlot)}
                  >
                    <Text style={styles.primaryButtonText}>
                      {selectedSlot
                        ? `Забронировать ${formatSlotTime(selectedSlot.startsAt)}`
                        : 'Выберите свободное время'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}

          {role === 'SUPER_ADMIN' ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Поиск пациента</Text>
              <TextInput
                value={roomQuery}
                onChangeText={setRoomQuery}
                placeholder="Номер комнаты, ФИО или телефон"
                style={styles.input}
              />
              {roomQuery ? (
                <View style={styles.roomResults}>
                  {roomResults.map((patient) => (
                    <Pressable
                      key={patient.id}
                      style={[
                        styles.roomOption,
                        selectedRoomPatientId === patient.id && styles.roomOptionActive,
                      ]}
                      onPress={() => setSelectedRoomPatientId(patient.id)}
                    >
                      <Text style={styles.cardTitle}>{patient.fullName}</Text>
                      <Text style={styles.muted}>Комната {patient.roomNumber} · {patient.phoneNumber}</Text>
                    </Pressable>
                  ))}
                  {roomResults.length === 0 ? <Text style={styles.muted}>Совпадений нет.</Text> : null}
                </View>
              ) : null}
              {roomResults.length > 0 ? (
                <>
                  <Text style={styles.selectedTitle}>Выбранная карточка</Text>
                  {(() => {
                    const selected = roomResults.find((patient) => patient.id === selectedRoomPatientId);
                    return selected ? (
                      <Text style={styles.muted}>
                        {selected.fullName}, {selected.phoneNumber}
                      </Text>
                    ) : null;
                  })()}
                  <Pressable style={styles.primaryButton} onPress={() => assignSlot(selectedRoomPatientId)}>
                    <Text style={styles.primaryButtonText}>Назначить гидромассаж на 02.12, 10:00</Text>
                  </Pressable>
                </>
              ) : null}
            </View>
          ) : null}

          {role === 'ACCOUNTANT' ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Брони и слоты</Text>
              {seedData.bookings.filter((booking) => booking.status === 'RESERVED').length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>Новых броней нет</Text>
                  <Text style={styles.muted}>Пациент может создать бронь в личном кабинете.</Text>
                </View>
              ) : seedData.bookings
                .filter((booking) => booking.status === 'RESERVED')
                .sort((left, right) =>
                  new Date(left.holdExpiresAt ?? 0).getTime() - new Date(right.holdExpiresAt ?? 0).getTime())
                .map((booking) => {
                  const patient = seedData.patients.find((item) => item.id === booking.patientId);
                  const specialist = seedSpecialists.find((item) => item.id === booking.specialistId);
                  return (
                    <View
                      key={booking.id}
                      style={[styles.bookingCard, { backgroundColor: statusColors[booking.status] }]}
                    >
                      <Text style={styles.bookingName}>{patient?.fullName}</Text>
                      <Text style={styles.bookingMeta}>
                        {seedProcedures.find((item) => item.id === booking.procedureId)?.name}
                      </Text>
                      <Text style={styles.muted}>Специалист: {specialist?.fullName}</Text>
                      <Text style={styles.timer}>До истечения: {remainingTime(booking, now)}</Text>
                      <Pressable style={styles.primaryButton} onPress={() => confirmPayment(booking.id)}>
                        <Text style={styles.primaryButtonText}>Подтвердить оплату</Text>
                      </Pressable>
                    </View>
                  );
                })}
            </View>
          ) : null}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: '#EDF3F0' },
  shell: { flex: 1, width: '100%', maxWidth: 1180, alignSelf: 'center' },
  shellCompact: { maxWidth: 520 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#DDE7E2',
  },
  brand: { color: '#173F35', fontSize: 26, fontWeight: '800' },
  brandSubtitle: { color: '#6A7E76', fontSize: 12, marginTop: 2 },
  roleSwitch: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6 },
  roleButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#EEF3F0' },
  roleButtonActive: { backgroundColor: '#1E6B57' },
  roleButtonText: { color: '#4C6259', fontSize: 12, fontWeight: '700' },
  roleButtonTextActive: { color: '#FFFFFF' },
  content: { padding: 24, gap: 16 },
  sections: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 16 },
  section: { flexGrow: 1, flexBasis: 300, gap: 12 },
  mainSection: { flexGrow: 2, flexBasis: 520 },
  sectionTitle: { color: '#173F35', fontSize: 20, fontWeight: '800', marginBottom: 4 },
  specialistsTitle: { marginTop: 12 },
  message: {
    backgroundColor: '#FFF5D9',
    color: '#6B5520',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20 },
  emptyTitle: { color: '#173F35', fontSize: 16, fontWeight: '700', marginBottom: 6 },
  muted: { color: '#668078', fontSize: 13, lineHeight: 19 },
  bookingCard: { borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#D9E4DF' },
  bookingHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  bookingName: { color: '#173F35', fontSize: 16, fontWeight: '800' },
  bookingMeta: { color: '#668078', fontSize: 13, marginTop: 4 },
  statusText: { color: '#285445', fontSize: 12, fontWeight: '800' },
  bookingActions: { marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  timer: { color: '#7A4A20', fontSize: 14, fontWeight: '800', marginVertical: 10 },
  catalogCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#D9E4DF' },
  procedureImage: { width: '100%', height: 150, borderRadius: 12, marginBottom: 12, backgroundColor: '#DDECE6' },
  detailImage: { width: '100%', height: 240, borderRadius: 16, backgroundColor: '#DDECE6' },
  detailSection: { flexBasis: '100%', maxWidth: 860, alignSelf: 'center', width: '100%' },
  detailLabel: { color: '#315F50', fontSize: 15, fontWeight: '800', marginTop: 8 },
  textButton: { alignSelf: 'flex-start', marginTop: 10, paddingVertical: 6 },
  textButtonText: { color: '#1E6B57', fontWeight: '800', fontSize: 13 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 6 },
  backButtonText: { color: '#1E6B57', fontWeight: '800', fontSize: 14 },
  mediaPlaceholder: {
    height: 120,
    borderRadius: 12,
    backgroundColor: '#DDECE6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  mediaInitial: { color: '#2A715C', fontSize: 24, fontWeight: '800' },
  cardTitle: { color: '#173F35', fontSize: 15, fontWeight: '800', marginBottom: 4 },
  price: { color: '#B06A34', fontSize: 14, fontWeight: '800', marginVertical: 10 },
  primaryButton: {
    backgroundColor: '#1E6B57',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  secondaryButton: { borderRadius: 10, borderWidth: 1, borderColor: '#8BA69C', paddingHorizontal: 12, paddingVertical: 8 },
  secondaryButtonText: { color: '#4D685F', fontWeight: '700', fontSize: 12 },
  specialistCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: '#D9E4DF',
  },
  specialistPhoto: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#E4EFEA' },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#E4EFEA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#31705D', fontWeight: '800' },
  specialistInfo: { flex: 1 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBDAD4',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  roomResults: { gap: 8 },
  roomOption: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#D9E4DF' },
  roomOptionActive: { borderColor: '#1E6B57', backgroundColor: '#F1F8F5' },
  selectedTitle: { color: '#173F35', fontWeight: '800', marginTop: 8 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4, paddingRight: 8 },
  legendSwatch: { width: 14, height: 14, borderRadius: 4, borderWidth: 1, borderColor: '#CDDAD4' },
  legendText: { color: '#536E64', fontSize: 11 },
  dayRow: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#D9E4DF', gap: 8 },
  dayHeading: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  dayName: { color: '#173F35', fontSize: 15, fontWeight: '800', textTransform: 'capitalize' },
  slotsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotButton: { flexGrow: 1, flexBasis: 105, minHeight: 54, borderRadius: 10, borderWidth: 1, borderColor: '#D1DDD7', padding: 8, alignItems: 'center', justifyContent: 'center' },
  selectedSlot: { borderWidth: 2, borderColor: '#1E6B57' },
  disabledSlot: { opacity: 0.85 },
  slotTime: { color: '#173F35', fontSize: 13, fontWeight: '800' },
  slotStatus: { color: '#536E64', fontSize: 10, marginTop: 2 },
  disabledAction: { opacity: 0.55 },
});
