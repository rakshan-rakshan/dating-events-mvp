import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView,
  Image, Alert, Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { format } from 'date-fns';
import { Button, Badge, Card } from '../components/UI';
import { bookings as bookingsApi, payments as paymentsApi } from '../services/api';
import { colors, spacing, radius, typography } from '../theme';

export default function BookingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [booking, setBooking] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [payingLoading, setPayingLoading] = useState(false);

  useEffect(() => {
    loadBooking();
  }, [id]);

  const loadBooking = async () => {
    try {
      const response = await bookingsApi.getById(Number(id));
      setBooking(response.data);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePayment = async () => {
    setPayingLoading(true);
    try {
      const intent = await paymentsApi.createIntent(booking.id);

      if (Platform.OS === 'web') {
        // Web: redirect to Stripe Checkout or show message
        Alert.alert(
          'Payment',
          'On web, you would be redirected to Stripe Checkout. For testing, confirm the payment in your Stripe dashboard, then refresh this page.',
          [{ text: 'OK', onPress: () => loadBooking() }]
        );
        return;
      }

      // Native iOS/Android: use Stripe PaymentSheet
      // This requires @stripe/stripe-react-native to be configured in the Expo app
      // The StripeProvider should wrap the app in _layout.tsx
      try {
        const { initPaymentSheet, presentPaymentSheet } = require('@stripe/stripe-react-native');

        const { error: initError } = await initPaymentSheet({
          paymentIntentClientSecret: intent.data.client_secret,
          merchantDisplayName: 'Dating Events',
          style: 'automatic', // matches iOS light/dark mode
          defaultBillingDetails: { email: undefined },
        });

        if (initError) {
          Alert.alert('Error', initError.message);
          return;
        }

        const { error: presentError } = await presentPaymentSheet();

        if (presentError) {
          if (presentError.code === 'Canceled') {
            // User cancelled — do nothing
            return;
          }
          Alert.alert('Payment Failed', presentError.message);
          return;
        }

        // Payment succeeded — Stripe webhook will confirm the booking
        // But we can optimistically update the UI
        Alert.alert(
          'Payment Successful!',
          'Your booking is confirmed. See you at the event!',
          [{ text: 'OK', onPress: () => loadBooking() }]
        );
      } catch {
        // @stripe/stripe-react-native not available — fallback
        Alert.alert(
          'Payment',
          'Stripe PaymentSheet requires the native Stripe SDK. For development, confirm the payment in your Stripe test dashboard, then pull to refresh.',
          [{ text: 'OK', onPress: () => loadBooking() }]
        );
      }
    } catch (err: any) {
      Alert.alert('Payment Error', err.message);
    } finally {
      setPayingLoading(false);
    }
  };

  if (isLoading || !booking) return null;

  const event = booking.events;
  const venue = event?.venues;
  const date = event ? new Date(event.event_date) : null;

  const statusVariant: Record<string, 'success' | 'warning' | 'error' | 'info' | 'neutral'> = {
    pending: 'warning',
    confirmed: 'success',
    checked_in: 'info',
    completed: 'neutral',
    cancelled: 'error',
    no_show: 'error',
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Your Booking</Text>

        <Badge
          text={booking.status.replace('_', ' ').toUpperCase()}
          variant={statusVariant[booking.status] || 'neutral'}
        />

        {/* QR Code */}
        {booking.qr_code && booking.status !== 'cancelled' && (
          <Card style={styles.qrCard}>
            <Image
              source={{ uri: booking.qr_code }}
              style={styles.qrImage}
              resizeMode="contain"
            />
            <Text style={styles.qrLabel}>Show this at the venue for check-in</Text>
          </Card>
        )}

        {/* Event Info */}
        {event && (
          <Card style={styles.infoCard}>
            <Text style={styles.eventTitle}>{event.title}</Text>
            {venue && (
              <Text style={styles.venue}>{venue.name} {'\u00B7'} {venue.city}</Text>
            )}
            {date && (
              <Text style={styles.date}>
                {format(date, 'EEEE, d MMMM')} at {format(date, 'HH:mm')}
              </Text>
            )}
          </Card>
        )}

        {/* Booking Details */}
        <Card style={styles.infoCard}>
          <DetailRow label="Seats" value={String(booking.seat_count)} />
          <DetailRow label="Total" value={`${booking.currency === 'EUR' ? '\u20AC' : booking.currency}${Number(booking.total_amount).toFixed(2)}`} />
          <DetailRow label="Booked on" value={format(new Date(booking.created_at), 'd MMM yyyy, HH:mm')} />
          {booking.cancelled_at && (
            <DetailRow label="Cancelled" value={format(new Date(booking.cancelled_at), 'd MMM yyyy, HH:mm')} />
          )}
        </Card>

        {/* Actions */}
        {booking.status === 'pending' && (
          <View style={styles.actions}>
            <Button
              title="Pay Now"
              onPress={handlePayment}
              loading={payingLoading}
              size="lg"
            />
            <Button
              title="Cancel Booking"
              onPress={() => {
                Alert.alert('Cancel Booking', 'Are you sure?', [
                  { text: 'No', style: 'cancel' },
                  {
                    text: 'Yes, cancel',
                    style: 'destructive',
                    onPress: async () => {
                      try {
                        await bookingsApi.cancel(booking.id);
                        loadBooking();
                      } catch (err: any) {
                        Alert.alert('Error', err.message);
                      }
                    },
                  },
                ]);
              }}
              variant="ghost"
              size="md"
            />
          </View>
        )}

        {booking.status === 'confirmed' && (
          <View style={styles.confirmedBanner}>
            <Text style={styles.confirmedText}>
              You're all set! See you at the event.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.backgroundSecondary },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  title: { ...typography.title1, color: colors.text, marginBottom: spacing.md },

  qrCard: { alignItems: 'center', marginVertical: spacing.lg },
  qrImage: { width: 220, height: 220 },
  qrLabel: { ...typography.footnote, color: colors.textSecondary, marginTop: spacing.sm },

  infoCard: { marginBottom: spacing.md },
  eventTitle: { ...typography.headline, color: colors.text, marginBottom: 4 },
  venue: { ...typography.subhead, color: colors.textSecondary },
  date: { ...typography.subhead, color: colors.textSecondary, marginTop: 2 },

  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  detailLabel: { ...typography.subhead, color: colors.textSecondary },
  detailValue: { ...typography.subhead, color: colors.text, fontWeight: '600' },

  actions: { gap: spacing.sm, marginTop: spacing.lg },

  confirmedBanner: {
    backgroundColor: '#D1FAE5',
    padding: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.lg,
  },
  confirmedText: { ...typography.callout, color: '#065F46', textAlign: 'center', fontWeight: '600' },
});
