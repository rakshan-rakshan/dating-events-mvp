import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '../components/UI';
import { colors, spacing, typography } from '../theme';

const { height } = Dimensions.get('window');

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.hero}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconEmoji}>{'\u2764\uFE0F'}</Text>
        </View>
        <Text style={styles.title}>Meet people{'\n'}in real life</Text>
        <Text style={styles.subtitle}>
          No swiping. No profiles. Just curated dating events at amazing venues in your city.
        </Text>
      </View>

      <View style={styles.steps}>
        <StepItem number="1" text="Book an event at a bar or restaurant near you" />
        <StepItem number="2" text="Meet 4 compatible people across 4 rounds" />
        <StepItem number="3" text="If it's mutual, connect after the event" />
      </View>

      <View style={styles.actions}>
        <Button
          title="Get Started"
          onPress={() => router.push('/register')}
          size="lg"
        />
        <Button
          title="I already have an account"
          onPress={() => router.push('/login')}
          variant="ghost"
          size="md"
        />
      </View>
    </SafeAreaView>
  );
}

function StepItem({ number, text }: { number: string; text: string }) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepCircle}>
        <Text style={styles.stepNumber}>{number}</Text>
      </View>
      <Text style={styles.stepText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
  },
  hero: {
    alignItems: 'center',
    paddingTop: height * 0.08,
    paddingBottom: spacing.xl,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FDE8EC',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  iconEmoji: { fontSize: 36 },
  title: {
    ...typography.largeTitle,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
    lineHeight: 24,
  },
  steps: {
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  stepCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumber: {
    ...typography.headline,
    color: colors.textInverse,
  },
  stepText: {
    ...typography.callout,
    color: colors.text,
    flex: 1,
  },
  actions: {
    marginTop: 'auto',
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
});
