import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../src/stores/authStore';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { colors, spacing, borderRadius, typography } from '../src/constants/theme';

export default function OnboardingScreen() {
  const router = useRouter();
  const { user, completeOnboarding } = useAuthStore();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  // Form state
  const [name, setName] = useState(user?.name || '');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [fitnessLevel, setFitnessLevel] = useState('');
  const [goal, setGoal] = useState('');
  const [backInjury, setBackInjury] = useState('');

  const totalSteps = 5;

  const handleNext = () => {
    if (step < totalSteps) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleComplete = async () => {
    setLoading(true);
    try {
      await completeOnboarding({
        name,
        age: age ? parseInt(age) : undefined,
        gender,
        height_cm: heightCm ? parseFloat(heightCm) : undefined,
        weight_kg: weightKg ? parseFloat(weightKg) : undefined,
        fitness_level: fitnessLevel,
        goal,
        back_injury_notes: backInjury || undefined,
      });
      router.replace('/(tabs)');
    } catch (error) {
      console.error('Onboarding error:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderProgressDots = () => (
    <View style={styles.progressContainer}>
      {Array.from({ length: totalSteps }).map((_, index) => (
        <View
          key={index}
          style={[
            styles.progressDot,
            index < step && styles.progressDotActive,
          ]}
        />
      ))}
    </View>
  );

  const renderStep1 = () => (
    <View style={styles.stepContent}>
      <View style={styles.logoContainer}>
        <View style={styles.logoCircle}>
          <Ionicons name="body" size={48} color={colors.primary} />
        </View>
      </View>
      <Text style={styles.stepTitle}>Welcome to Athletic Insights</Text>
      <Text style={styles.stepSubtitle}>Your AI-powered body composition coach</Text>
      
      <Card style={styles.coachCard}>
        <View style={styles.coachHeader}>
          <View style={styles.coachAvatar}>
            <Ionicons name="sparkles" size={24} color={colors.primary} />
          </View>
          <View>
            <Text style={styles.coachName}>Dr. Marcus Chen</Text>
            <Text style={styles.coachTitle}>PhD in Biomechanics</Text>
          </View>
        </View>
        <Text style={styles.coachText}>
          I'll guide you through personalized training, nutrition, and recovery protocols based on your body composition.
        </Text>
      </Card>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Let's get to know you</Text>
      <Text style={styles.stepSubtitle}>Basic information</Text>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Name</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Enter your name"
          placeholderTextColor={colors.textMuted}
        />
      </View>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Age</Text>
        <TextInput
          style={styles.input}
          value={age}
          onChangeText={setAge}
          placeholder="Enter your age"
          placeholderTextColor={colors.textMuted}
          keyboardType="number-pad"
        />
      </View>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Gender</Text>
        <View style={styles.pillContainer}>
          {['Male', 'Female', 'Other'].map((g) => (
            <TouchableOpacity
              key={g}
              style={[styles.pill, gender === g && styles.pillActive]}
              onPress={() => setGender(g)}
            >
              <Text style={[styles.pillText, gender === g && styles.pillTextActive]}>
                {g}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderStep3 = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Body Stats</Text>
      <Text style={styles.stepSubtitle}>For accurate analysis</Text>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Height (cm)</Text>
        <TextInput
          style={styles.input}
          value={heightCm}
          onChangeText={setHeightCm}
          placeholder="e.g., 175"
          placeholderTextColor={colors.textMuted}
          keyboardType="decimal-pad"
        />
      </View>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Weight (kg)</Text>
        <TextInput
          style={styles.input}
          value={weightKg}
          onChangeText={setWeightKg}
          placeholder="e.g., 70"
          placeholderTextColor={colors.textMuted}
          keyboardType="decimal-pad"
        />
      </View>
    </View>
  );

  const renderStep4 = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Fitness Profile</Text>
      <Text style={styles.stepSubtitle}>Help us personalize your experience</Text>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Fitness Level</Text>
        <View style={styles.pillContainer}>
          {['Beginner', 'Intermediate', 'Advanced'].map((level) => (
            <TouchableOpacity
              key={level}
              style={[styles.pill, fitnessLevel === level && styles.pillActive]}
              onPress={() => setFitnessLevel(level)}
            >
              <Text style={[styles.pillText, fitnessLevel === level && styles.pillTextActive]}>
                {level}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Primary Goal</Text>
        <View style={styles.goalsContainer}>
          {[
            { id: 'lose_fat', label: 'Lose Fat', icon: 'flame' },
            { id: 'build_muscle', label: 'Build Muscle', icon: 'barbell' },
            { id: 'maintain', label: 'Maintain', icon: 'shield-checkmark' },
            { id: 'performance', label: 'Performance', icon: 'trophy' },
          ].map((g) => (
            <TouchableOpacity
              key={g.id}
              style={[styles.goalCard, goal === g.id && styles.goalCardActive]}
              onPress={() => setGoal(g.id)}
            >
              <Ionicons
                name={g.icon as any}
                size={24}
                color={goal === g.id ? colors.primary : colors.textSecondary}
              />
              <Text style={[styles.goalText, goal === g.id && styles.goalTextActive]}>
                {g.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

  const renderStep5 = () => (
    <View style={styles.stepContent}>
      <Text style={styles.stepTitle}>Health Considerations</Text>
      <Text style={styles.stepSubtitle}>Any back issues or injuries?</Text>
      
      <Card style={styles.infoCard}>
        <Ionicons name="information-circle" size={20} color={colors.info} />
        <Text style={styles.infoText}>
          This helps us recommend spine-safe exercises and avoid movements that could aggravate any conditions.
        </Text>
      </Card>
      
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>Injury Notes (Optional)</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={backInjury}
          onChangeText={setBackInjury}
          placeholder="e.g., Lower back disc issue, avoid heavy deadlifts"
          placeholderTextColor={colors.textMuted}
          multiline
          numberOfLines={4}
        />
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {renderProgressDots()}
      
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
        {step === 4 && renderStep4()}
        {step === 5 && renderStep5()}
      </ScrollView>
      
      <View style={styles.buttonContainer}>
        {step > 1 && (
          <Button
            title="Back"
            variant="secondary"
            onPress={handleBack}
            style={styles.backButton}
          />
        )}
        {step < totalSteps ? (
          <Button
            title="Continue"
            onPress={handleNext}
            style={styles.continueButton}
          />
        ) : (
          <Button
            title="Complete Setup"
            onPress={handleComplete}
            loading={loading}
            style={styles.continueButton}
          />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xl * 2,
    paddingBottom: spacing.md,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  progressDotActive: {
    backgroundColor: colors.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  stepContent: {
    paddingTop: spacing.lg,
  },
  stepTitle: {
    ...typography.h1,
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  stepSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  coachCard: {
    marginTop: spacing.md,
  },
  coachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  coachAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  coachName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  coachTitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  coachText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  inputGroup: {
    marginBottom: spacing.lg,
  },
  inputLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    color: colors.textPrimary,
    ...typography.body,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  pillContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pill: {
    flex: 1,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  pillActive: {
    backgroundColor: colors.primary + '20',
    borderColor: colors.primary,
  },
  pillText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  pillTextActive: {
    color: colors.primary,
  },
  goalsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  goalCard: {
    width: '48%',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: spacing.sm,
  },
  goalCardActive: {
    backgroundColor: colors.primary + '20',
    borderColor: colors.primary,
  },
  goalText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  goalTextActive: {
    color: colors.primary,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.info + '10',
    borderColor: colors.info + '30',
    marginBottom: spacing.lg,
  },
  infoText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  backButton: {
    flex: 1,
  },
  continueButton: {
    flex: 2,
  },
});
