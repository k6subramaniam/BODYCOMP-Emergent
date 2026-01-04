import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { workoutApi, devApi } from '../../src/services/api';
import { colors, spacing, borderRadius, typography } from '../../src/constants/theme';
import { Workout } from '../../src/types';

export default function WorkoutsScreen() {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [selectedDay, setSelectedDay] = useState(1);
  const [activeTab, setActiveTab] = useState<'current' | 'history'>('current');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchWorkouts = async () => {
    try {
      const data = await workoutApi.getAll();
      setWorkouts(data);
    } catch (error) {
      console.error('Error fetching workouts:', error);
    }
  };

  useEffect(() => {
    fetchWorkouts();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchWorkouts();
    setRefreshing(false);
  };

  const selectedWorkout = workouts.find((w) => w.day_number === selectedDay);
  const completedWorkouts = workouts.filter((w) => w.completed);

  const handleSetComplete = async (workoutId: string, exerciseIndex: number, setIndex: number) => {
    const workout = workouts.find((w) => w.workout_id === workoutId);
    if (!workout) return;

    const updatedExercises = [...workout.exercises];
    updatedExercises[exerciseIndex].sets[setIndex].completed = 
      !updatedExercises[exerciseIndex].sets[setIndex].completed;

    try {
      await workoutApi.update(workoutId, { exercises: updatedExercises });
      await fetchWorkouts();
    } catch (error) {
      console.error('Error updating set:', error);
    }
  };

  const handleFinishWorkout = async () => {
    if (!selectedWorkout) return;
    
    setLoading(true);
    try {
      await workoutApi.update(selectedWorkout.workout_id, {
        completed: true,
        duration_minutes: 60,
        volume_kg: calculateVolume(selectedWorkout),
      });
      await fetchWorkouts();
      Alert.alert('Great job!', 'Workout completed successfully!');
    } catch (error) {
      console.error('Error finishing workout:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateVolume = (workout: Workout): number => {
    let volume = 0;
    workout.exercises.forEach((exercise) => {
      exercise.sets.forEach((set) => {
        if (set.completed) {
          volume += set.weight * set.reps;
        }
      });
    });
    return volume;
  };

  const handleSeedData = async () => {
    setLoading(true);
    try {
      await devApi.seedDemoData();
      await fetchWorkouts();
      Alert.alert('Success', 'Demo workouts created!');
    } catch (error) {
      console.error('Error seeding data:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Training</Text>
        <Text style={styles.subtitle}>
          {workouts.length > 0 ? `${workouts.length}-Day Program` : 'No program set'}
        </Text>
      </View>

      {/* Tab Toggle */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'current' && styles.tabActive]}
          onPress={() => setActiveTab('current')}
        >
          <Text style={[styles.tabText, activeTab === 'current' && styles.tabTextActive]}>
            Current Plan
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'history' && styles.tabActive]}
          onPress={() => setActiveTab('history')}
        >
          <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
            History
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'current' ? (
          <>
            {workouts.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="barbell-outline" size={64} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>No Workouts Yet</Text>
                <Text style={styles.emptyText}>Get started with demo workouts</Text>
                <Button
                  title="Load Demo Workouts"
                  onPress={handleSeedData}
                  loading={loading}
                  style={{ marginTop: spacing.md }}
                />
              </View>
            ) : (
              <>
                {/* Day Selector */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.daySelector}
                  contentContainerStyle={styles.daySelectorContent}
                >
                  {workouts.map((workout) => (
                    <TouchableOpacity
                      key={workout.workout_id}
                      style={[
                        styles.dayPill,
                        selectedDay === workout.day_number && styles.dayPillActive,
                        workout.completed && styles.dayPillCompleted,
                      ]}
                      onPress={() => setSelectedDay(workout.day_number)}
                    >
                      <Text
                        style={[
                          styles.dayPillText,
                          selectedDay === workout.day_number && styles.dayPillTextActive,
                        ]}
                      >
                        Day {workout.day_number}
                      </Text>
                      <Text style={styles.dayPillSubtext}>{workout.name.split(' ')[0]}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Selected Workout */}
                {selectedWorkout && (
                  <Card style={styles.workoutCard}>
                    <View style={styles.workoutHeader}>
                      <View>
                        <Text style={styles.workoutName}>{selectedWorkout.name}</Text>
                        <Text style={styles.workoutFocus}>{selectedWorkout.focus_area}</Text>
                      </View>
                      {selectedWorkout.completed && (
                        <View style={styles.completedBadge}>
                          <Ionicons name="checkmark" size={16} color={colors.success} />
                          <Text style={styles.completedText}>Done</Text>
                        </View>
                      )}
                    </View>

                    {/* Exercises */}
                    {selectedWorkout.exercises.map((exercise, exerciseIndex) => (
                      <View key={exerciseIndex} style={styles.exerciseContainer}>
                        <Text style={styles.exerciseName}>{exercise.name}</Text>
                        {exercise.sets.map((set, setIndex) => (
                          <View key={setIndex} style={styles.setRow}>
                            <Text style={styles.setNumber}>Set {setIndex + 1}</Text>
                            <View style={styles.setInputs}>
                              <TextInput
                                style={styles.setInput}
                                value={String(set.weight)}
                                keyboardType="number-pad"
                                placeholder="kg"
                                placeholderTextColor={colors.textMuted}
                              />
                              <Text style={styles.setX}>x</Text>
                              <TextInput
                                style={styles.setInput}
                                value={String(set.reps)}
                                keyboardType="number-pad"
                                placeholder="reps"
                                placeholderTextColor={colors.textMuted}
                              />
                            </View>
                            <TouchableOpacity
                              style={[
                                styles.checkButton,
                                set.completed && styles.checkButtonActive,
                              ]}
                              onPress={() =>
                                handleSetComplete(
                                  selectedWorkout.workout_id,
                                  exerciseIndex,
                                  setIndex
                                )
                              }
                            >
                              <Ionicons
                                name="checkmark"
                                size={20}
                                color={set.completed ? colors.textPrimary : colors.textMuted}
                              />
                            </TouchableOpacity>
                          </View>
                        ))}
                      </View>
                    ))}

                    {!selectedWorkout.completed && (
                      <Button
                        title="Finish Workout"
                        onPress={handleFinishWorkout}
                        loading={loading}
                        style={{ marginTop: spacing.md }}
                      />
                    )}
                  </Card>
                )}
              </>
            )}
          </>
        ) : (
          /* History Tab */
          <>
            {completedWorkouts.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="time-outline" size={64} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>No History Yet</Text>
                <Text style={styles.emptyText}>Complete workouts to see them here</Text>
              </View>
            ) : (
              completedWorkouts.map((workout) => (
                <Card key={workout.workout_id} style={styles.historyCard}>
                  <View style={styles.historyHeader}>
                    <Text style={styles.historyName}>{workout.name}</Text>
                    <Text style={styles.historyDate}>
                      {workout.completed_at
                        ? new Date(workout.completed_at).toLocaleDateString()
                        : '--'}
                    </Text>
                  </View>
                  <View style={styles.historyStats}>
                    <View style={styles.historyStat}>
                      <Ionicons name="barbell" size={16} color={colors.textSecondary} />
                      <Text style={styles.historyStatText}>{workout.volume_kg} kg</Text>
                    </View>
                    <View style={styles.historyStat}>
                      <Ionicons name="time" size={16} color={colors.textSecondary} />
                      <Text style={styles.historyStatText}>{workout.duration_minutes} min</Text>
                    </View>
                  </View>
                </Card>
              ))
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.card,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.xl * 2,
  },
  emptyTitle: {
    ...typography.h2,
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  daySelector: {
    marginBottom: spacing.md,
  },
  daySelectorContent: {
    gap: spacing.sm,
  },
  dayPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    minWidth: 80,
  },
  dayPillActive: {
    backgroundColor: colors.primary + '20',
    borderColor: colors.primary,
  },
  dayPillCompleted: {
    borderColor: colors.success,
  },
  dayPillText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  dayPillTextActive: {
    color: colors.primary,
    fontWeight: '600',
  },
  dayPillSubtext: {
    ...typography.small,
    color: colors.textMuted,
  },
  workoutCard: {
    marginBottom: spacing.md,
  },
  workoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  workoutName: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  workoutFocus: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.success + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  completedText: {
    ...typography.caption,
    color: colors.success,
  },
  exerciseContainer: {
    marginBottom: spacing.md,
  },
  exerciseName: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  setNumber: {
    ...typography.caption,
    color: colors.textSecondary,
    width: 50,
  },
  setInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.sm,
  },
  setInput: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    color: colors.textPrimary,
    width: 60,
    textAlign: 'center',
  },
  setX: {
    ...typography.body,
    color: colors.textMuted,
  },
  checkButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: spacing.sm,
  },
  checkButtonActive: {
    backgroundColor: colors.success,
  },
  historyCard: {
    marginBottom: spacing.md,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  historyName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  historyDate: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  historyStats: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  historyStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  historyStatText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
