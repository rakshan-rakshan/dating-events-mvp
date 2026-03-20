import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView,
  Image, TouchableOpacity, Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { format } from 'date-fns';
import { Button, Badge } from '../components/UI';
import { useEventStore } from '../store/eventStore';
import { useBookingStore } from '../store/bookingStore';
import { colors, spacing, radius, typography } from '../theme';

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { selectedEvent, isLoading, fetchEventById, clearSelected } = useEventStore();
  const { createBooking, isLoading: bookingLoading } = useBookingStore();
  const [seatCount, setSeatCount] = useState(1);

  useEffect(() => {
    if (id) fetchEventById(Number(id));
    return () => clearSelected();
  }, [id]);

  const event = selectedEvent;
  if (!event) return null;

  const date = new Date(event.event_date);
  const doorTime = new Date(event.door_time);

  const handleBook = async () => {
    try {
      const booking = await createBooking(event.id, seatCount);
      router.push(`/booking/${booking.id}`);
    } catch (err: any) {
      Alert.alert('Booking failed', err.message);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Back button */}
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>{'\u2190'} Back</Text>
        </TouchableOpacity>

        {/* Hero image */}
        {event.image_url && (
          <Image source={{ uri: event.image_url }} style={styles.heroImage} />
        )}

        {/* Header */}
        <View style={styles.headerRow}>
          <Badge
            text={event.event_type}
            variant={event.event_type === 'premium' ? 'primary' : 'neutral'}
          />
          <Badge
            text={event.available_seats === 0 ? 'Full' : `${event.available_seats} seats left`}
            variant={event.available_seats <= 5 ? 'error' : 'success'}
          />
        </View>

        <Text style={styles.title}>{event.title}</Text>

        {/* Venue */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Venue</Text>
          <Text style={styles.venueName}>{event.venues.name}</Text>
          <Text style={styles.venueAddress}>{event.venues.address}, {event.venues.city}</Text>
        </View>

        {/* Date & Time */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>When</Text>
          <Text style={styles.dateText}>{format(date, 'EEEE, d MMMM yyyy')}</Text>
          <Text style={styles.timeText}>
            Doors open at {format(doorTime, 'HH:mm')} {'\u00B7'} Event starts at {format(date, 'HH:mm')}
          </Text>
        </View>

        {/* Format */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Format</Text>
          <View style={styles.formatGrid}>
            <FormatItem label="Rounds" value={String(event.rounds)} />
            <FormatItem label="Per round" value={`${event.round_duration} min`} />
            <FormatItem label="You meet" value={`${event.rounds} people`} />
            <FormatItem label="Included" value={event.drink_included} />
          </View>
        </View>

        {/* Age range */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Age range</Text>
          <Text style={styles.bodyText}>{event.age_min} \u2013 {event.age_max} years</Text>
        </View>

        {/* Description */}
        {event.description && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>About this event</Text>
            <Text style={styles.bodyText}>{event.description}</Text>
          </View>
        )}

        {/* Seat selector */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Seats</Text>
          <View style={styles.seatRow}>
            {[1, 2, 3, 4].map((n) => (
              <TouchableOpacity
                key={n}
                style={[styles.seatBtn, seatCount === n && styles.seatBtnActive]}
                onPress={() => setSeatCount(n)}
              >
                <Text style={[styles.seatBtnText, seatCount === n && styles.seatBtnTextActive]}>
                  {n}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {seatCount > 1 && (
            <Text style={styles.groupNote}>
              Booking for a group of {seatCount}. Friends in your group won't be matched with each other.
            </Text>
          )}
        </View>
      </ScrollView>

      {/* Sticky footer */}
      <View style={styles.footer}>
        <View>
          <Text style={styles.priceLabel}>Total</Text>
          <Text style={styles.priceValue}>
            {event.currency === 'EUR' ? '\u20AC' : event.currency}
            {(event.price * seatCount).toFixed(2)}
          </Text>
        </View>
        <Button
          title={event.available_seats === 0 ? 'Join Waitlist' : 'Book Now'}
          onPress={handleBook}
          loading={bookingLoading}
          disabled={event.available_seats === 0}
          size="lg"
          style={styles.bookBtn}
        />
      </View>
    </SafeAreaView>
  );
}

function FormatItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.formatItem}>
      <Text style={styles.formatValue}>{value}</Text>
      <Text style={styles.formatLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: spacing.lg, paddingBottom: 120 },
  backBtn: { marginBottom: spacing.md },
  backText: { ...typography.body, color: colors.primary },
  heroImage: { width: '100%', height: 200, borderRadius: radius.lg, marginBottom: spacing.md },
  headerRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.sm },
  title: { ...typography.title1, color: colors.text, marginBottom: spacing.lg },
  section: { marginBottom: spacing.xl },
  sectionLabel: { ...typography.footnote, color: colors.textTertiary, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  venueName: { ...typography.headline, color: colors.text },
  venueAddress: { ...typography.subhead, color: colors.textSecondary, marginTop: 2 },
  dateText: { ...typography.headline, color: colors.text },
  timeText: { ...typography.subhead, color: colors.textSecondary, marginTop: 2 },
  formatGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  formatItem: {
    backgroundColor: colors.backgroundSecondary,
    borderRadius: radius.md,
    padding: spacing.md,
    flex: 1,
    minWidth: '45%',
    alignItems: 'center',
  },
  formatValue: { ...typography.title3, color: colors.text },
  formatLabel: { ...typography.caption1, color: colors.textSecondary, marginTop: 2 },
  bodyText: { ...typography.body, color: colors.textSecondary, lineHeight: 24 },
  seatRow: { flexDirection: 'row', gap: spacing.sm },
  seatBtn: {
    width: 48, height: 48, borderRadius: radius.md,
    backgroundColor: colors.backgroundSecondary,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'transparent',
  },
  seatBtnActive: { borderColor: colors.primary, backgroundColor: '#FDE8EC' },
  seatBtnText: { ...typography.headline, color: colors.textSecondary },
  seatBtnTextActive: { color: colors.primary },
  groupNote: { ...typography.footnote, color: colors.textTertiary, marginTop: spacing.sm },
  footer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    paddingBottom: spacing.xl,
    backgroundColor: colors.background,
    borderTopWidth: 1, borderTopColor: colors.borderLight,
  },
  priceLabel: { ...typography.caption1, color: colors.textTertiary },
  priceValue: { ...typography.title2, color: colors.text },
  bookBtn: { flex: 1, marginLeft: spacing.lg },
});
