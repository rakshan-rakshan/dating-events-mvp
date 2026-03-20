import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { format } from 'date-fns';
import { Card, Badge } from './UI';
import { colors, spacing, radius, typography } from '../theme';

interface EventCardProps {
  event: {
    id: number;
    title: string;
    event_date: string;
    price: number;
    currency: string;
    available_seats: number;
    total_seats: number;
    event_type: string;
    drink_included: string;
    age_min: number;
    age_max: number;
    image_url: string | null;
    venues: {
      name: string;
      city: string;
    };
  };
  onPress: () => void;
}

export function EventCard({ event, onPress }: EventCardProps) {
  const date = new Date(event.event_date);
  const seatsLeft = event.available_seats;
  const seatPercent = seatsLeft / event.total_seats;

  return (
    <Card onPress={onPress} style={styles.card}>
      {event.image_url && (
        <Image source={{ uri: event.image_url }} style={styles.image} />
      )}

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Badge
            text={event.event_type}
            variant={event.event_type === 'premium' ? 'primary' : 'neutral'}
          />
          <Text style={styles.price}>
            {event.currency === 'EUR' ? '\u20AC' : event.currency}{event.price}
          </Text>
        </View>

        <Text style={styles.title} numberOfLines={2}>{event.title}</Text>

        <View style={styles.detailRow}>
          <Text style={styles.venue}>{event.venues.name}</Text>
          <Text style={styles.dot}>{'\u00B7'}</Text>
          <Text style={styles.city}>{event.venues.city}</Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.date}>
            {format(date, 'EEE d MMM')} {'\u00B7'} {format(date, 'HH:mm')}
          </Text>
        </View>

        <View style={styles.bottomRow}>
          <View style={styles.metaRow}>
            <Text style={styles.meta}>{event.age_min}\u2013{event.age_max} yrs</Text>
            <Text style={styles.dot}>{'\u00B7'}</Text>
            <Text style={styles.meta}>{event.drink_included}</Text>
          </View>

          <View style={[
            styles.seatsBadge,
            seatPercent <= 0.2 && styles.seatsBadgeLow,
          ]}>
            <Text style={[
              styles.seatsText,
              seatPercent <= 0.2 && styles.seatsTextLow,
            ]}>
              {seatsLeft === 0 ? 'Full' : `${seatsLeft} seats left`}
            </Text>
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  image: {
    height: 160,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    marginTop: -spacing.md,
    marginHorizontal: -spacing.md,
    marginBottom: spacing.md,
  },
  content: { gap: 8 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { ...typography.title3, color: colors.text },
  price: { ...typography.title3, color: colors.primary },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  venue: { ...typography.subhead, color: colors.text, fontWeight: '500' },
  city: { ...typography.subhead, color: colors.textSecondary },
  dot: { color: colors.textTertiary, fontSize: 14 },
  date: { ...typography.subhead, color: colors.textSecondary },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { ...typography.footnote, color: colors.textTertiary },
  seatsBadge: {
    backgroundColor: colors.backgroundTertiary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  seatsBadgeLow: { backgroundColor: '#FEE2E2' },
  seatsText: { ...typography.caption1, fontWeight: '600', color: colors.textSecondary },
  seatsTextLow: { color: '#991B1B' },
});
