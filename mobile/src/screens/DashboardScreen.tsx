import React, { useEffect } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView,
  TouchableOpacity, RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import { Button, Card, Badge } from '../components/UI';
import { useAuthStore } from '../store/authStore';
import { useBookingStore } from '../store/bookingStore';
import { colors, spacing, radius, typography } from '../theme';

export default function DashboardScreen() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { bookings, isLoading, fetchMyBookings } = useBookingStore();

  useEffect(() => {
    fetchMyBookings();
  }, []);

  const upcomingBookings = bookings.filter(
    (b) => b.status === 'confirmed' || b.status === 'pending'
  );
  const pastBookings = bookings.filter(
    (b) => b.status === 'completed' || b.status === 'cancelled'
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={fetchMyBookings} tintColor={colors.primary} />
        }
      >
        <Text style={styles.title}>My Events</Text>

        {/* Upcoming */}
        <Text style={styles.sectionTitle}>Upcoming</Text>
        {upcomingBookings.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>No upcoming bookings</Text>
            <Button
              title="Browse Events"
              onPress={() => router.push('/(tabs)/events')}
              variant="outline"
              size="sm"
              style={{ marginTop: spacing.sm }}
            />
          </Card>
        ) : (
          upcomingBookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              onPress={() => router.push(`/booking/${booking.id}`)}
            />
          ))
        )}

        {/* Past */}
        {pastBookings.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Past Events</Text>
            {pastBookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onPress={() => router.push(`/booking/${booking.id}`)}
              />
            ))}
          </>
        )}

        {/* Account */}
        <Text style={styles.sectionTitle}>Account</Text>
        <Card>
          <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/profile-setup')}>
            <Text style={styles.menuText}>Edit Profile</Text>
            <Text style={styles.menuArrow}>{'\u203A'}</Text>
          </TouchableOpacity>
          <View style={styles.menuDivider} />
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => {
              logout();
              router.replace('/');
            }}
          >
            <Text style={[styles.menuText, { color: colors.error }]}>Sign Out</Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function BookingCard({ booking, onPress }: { booking: any; onPress: () => void }) {
  const event = booking.events;
  const venue = event?.venues;
  const date = event ? new Date(event.event_date) : null;

  const statusVariant: Record<string, 'success' | 'warning' | 'error' | 'neutral'> = {
    pending: 'warning',
    confirmed: 'success',
    cancelled: 'error',
    completed: 'neutral',
  };

  return (
    <Card onPress={onPress} style={styles.bookingCard}>
      <View style={styles.bookingHeader}>
        <Text style={styles.bookingTitle} numberOfLines={1}>
          {event?.title || 'Event'}
        </Text>
        <Badge
          text={booking.status}
          variant={statusVariant[booking.status] || 'neutral'}
        />
      </View>
      {venue && <Text style={styles.bookingVenue}>{venue.name}, {venue.city}</Text>}
      {date && (
        <Text style={styles.bookingDate}>
          {format(date, 'EEE d MMM')} at {format(date, 'HH:mm')}
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { ...typography.largeTitle, color: colors.text, marginBottom: spacing.lg },
  sectionTitle: {
    ...typography.footnote, color: colors.textTertiary, fontWeight: '600',
    textTransform: 'uppercase', letterSpacing: 0.5,
    marginTop: spacing.xl, marginBottom: spacing.sm,
  },
  emptyCard: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyText: { ...typography.body, color: colors.textSecondary },
  bookingCard: { marginBottom: spacing.sm },
  bookingHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  bookingTitle: { ...typography.headline, color: colors.text, flex: 1, marginRight: 8 },
  bookingVenue: { ...typography.subhead, color: colors.textSecondary },
  bookingDate: { ...typography.subhead, color: colors.textTertiary, marginTop: 2 },
  menuItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14 },
  menuText: { ...typography.body, color: colors.text },
  menuArrow: { fontSize: 22, color: colors.textTertiary },
  menuDivider: { height: 1, backgroundColor: colors.borderLight },
});
