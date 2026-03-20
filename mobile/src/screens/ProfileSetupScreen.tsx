import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView,
  KeyboardAvoidingView, Platform, TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Input } from '../components/UI';
import { profiles } from '../services/api';
import { colors, spacing, radius, typography } from '../theme';

const GENDER_OPTIONS = ['male', 'female', 'non_binary', 'other'] as const;
const GOAL_OPTIONS = ['casual', 'long_term', 'open'] as const;
const INTEREST_TAGS = [
  'Travel', 'Music', 'Cooking', 'Fitness', 'Art', 'Movies', 'Reading',
  'Photography', 'Wine', 'Dancing', 'Hiking', 'Gaming', 'Yoga', 'Foodie',
  'Sports', 'Tech', 'Fashion', 'Pets', 'Nature', 'Comedy',
];
const LANGUAGES = ['English', 'Dutch', 'French', 'German', 'Spanish', 'Arabic', 'Turkish', 'Other'];

export default function ProfileSetupScreen() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [genderPref, setGenderPref] = useState<string[]>([]);
  const [city, setCity] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);
  const [goal, setGoal] = useState('');
  const [agePrefMin, setAgePrefMin] = useState('18');
  const [agePrefMax, setAgePrefMax] = useState('45');
  const [interests, setInterests] = useState<string[]>([]);

  const [isEdit, setIsEdit] = useState(false);

  const toggleInArray = (arr: string[], item: string): string[] =>
    arr.includes(item) ? arr.filter((i) => i !== item) : [...arr, item];

  // Load existing profile if editing
  useEffect(() => {
    (async () => {
      try {
        const response = await profiles.getMe();
        const p = response.data;
        if (p) {
          setIsEdit(true);
          setAge(String(p.age));
          setGender(p.gender);
          setGenderPref(p.gender_preference || []);
          setCity(p.city);
          setLanguages(p.languages || []);
          setGoal(p.relationship_goal || '');
          setAgePrefMin(String(p.age_pref_min));
          setAgePrefMax(String(p.age_pref_max));
          setInterests(p.interests || []);
        }
      } catch {
        // No existing profile — create mode
      }
    })();
  }, []);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    const profileData = {
      age: parseInt(age),
      gender,
      gender_preference: genderPref,
      city,
      languages,
      relationship_goal: goal || undefined,
      age_pref_min: parseInt(agePrefMin) || 18,
      age_pref_max: parseInt(agePrefMax) || 99,
      interests,
    };
    try {
      if (isEdit) {
        await profiles.update(profileData);
      } else {
        await profiles.create(profileData);
      }
      router.replace('/(tabs)/events');
    } catch (err: any) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Progress */}
          <View style={styles.progressRow}>
            {[1, 2, 3].map((s) => (
              <View key={s} style={[styles.progressDot, s <= step && styles.progressDotActive]} />
            ))}
          </View>

          {step === 1 && (
            <View>
              <Text style={styles.title}>About you</Text>
              <Text style={styles.subtitle}>This stays completely private</Text>

              <Input label="Age" placeholder="25" value={age} onChangeText={setAge} keyboardType="number-pad" />
              <Input label="City" placeholder="Brussels" value={city} onChangeText={setCity} />

              <Text style={styles.fieldLabel}>Gender</Text>
              <View style={styles.chipRow}>
                {GENDER_OPTIONS.map((g) => (
                  <ChipButton key={g} label={g} selected={gender === g} onPress={() => setGender(g)} />
                ))}
              </View>

              <Text style={styles.fieldLabel}>I want to meet</Text>
              <View style={styles.chipRow}>
                {GENDER_OPTIONS.map((g) => (
                  <ChipButton
                    key={g}
                    label={g}
                    selected={genderPref.includes(g)}
                    onPress={() => setGenderPref(toggleInArray(genderPref, g))}
                  />
                ))}
              </View>

              <Button
                title="Next"
                onPress={() => setStep(2)}
                disabled={!age || !gender || genderPref.length === 0 || !city}
                size="lg"
                style={{ marginTop: spacing.lg }}
              />
            </View>
          )}

          {step === 2 && (
            <View>
              <Text style={styles.title}>Preferences</Text>
              <Text style={styles.subtitle}>Help us find your best matches</Text>

              <Text style={styles.fieldLabel}>Languages you speak</Text>
              <View style={styles.chipRow}>
                {LANGUAGES.map((l) => (
                  <ChipButton
                    key={l}
                    label={l}
                    selected={languages.includes(l)}
                    onPress={() => setLanguages(toggleInArray(languages, l))}
                  />
                ))}
              </View>

              <Text style={styles.fieldLabel}>Relationship goal</Text>
              <View style={styles.chipRow}>
                {GOAL_OPTIONS.map((g) => (
                  <ChipButton key={g} label={g} selected={goal === g} onPress={() => setGoal(g)} />
                ))}
              </View>

              <View style={styles.ageRow}>
                <Input
                  label="Age preference min"
                  value={agePrefMin}
                  onChangeText={setAgePrefMin}
                  keyboardType="number-pad"
                  containerStyle={styles.halfInput}
                />
                <Input
                  label="Age preference max"
                  value={agePrefMax}
                  onChangeText={setAgePrefMax}
                  keyboardType="number-pad"
                  containerStyle={styles.halfInput}
                />
              </View>

              <View style={styles.navRow}>
                <Button title="Back" onPress={() => setStep(1)} variant="outline" size="md" style={styles.halfBtn} />
                <Button
                  title="Next"
                  onPress={() => setStep(3)}
                  disabled={languages.length === 0}
                  size="md"
                  style={styles.halfBtn}
                />
              </View>
            </View>
          )}

          {step === 3 && (
            <View>
              <Text style={styles.title}>Interests</Text>
              <Text style={styles.subtitle}>Pick at least 3 that describe you</Text>

              <View style={styles.chipRow}>
                {INTEREST_TAGS.map((tag) => (
                  <ChipButton
                    key={tag}
                    label={tag}
                    selected={interests.includes(tag)}
                    onPress={() => setInterests(toggleInArray(interests, tag))}
                  />
                ))}
              </View>

              <View style={styles.navRow}>
                <Button title="Back" onPress={() => setStep(2)} variant="outline" size="md" style={styles.halfBtn} />
                <Button
                  title="Complete Profile"
                  onPress={handleSubmit}
                  loading={isSubmitting}
                  disabled={interests.length < 3}
                  size="md"
                  style={styles.halfBtn}
                />
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ChipButton({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
      activeOpacity={0.7}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label.replace('_', ' ')}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  progressRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.xl },
  progressDot: { flex: 1, height: 4, backgroundColor: colors.borderLight, borderRadius: 2 },
  progressDotActive: { backgroundColor: colors.primary },
  title: { ...typography.title1, color: colors.text, marginBottom: spacing.xs },
  subtitle: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.xl },
  fieldLabel: { ...typography.subhead, color: colors.text, fontWeight: '600', marginBottom: 8, marginTop: spacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.full,
    backgroundColor: colors.backgroundSecondary,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  chipSelected: { backgroundColor: '#FDE8EC', borderColor: colors.primary },
  chipText: { ...typography.subhead, color: colors.textSecondary },
  chipTextSelected: { color: colors.primary, fontWeight: '600' },
  ageRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  halfInput: { flex: 1 },
  navRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  halfBtn: { flex: 1 },
});
