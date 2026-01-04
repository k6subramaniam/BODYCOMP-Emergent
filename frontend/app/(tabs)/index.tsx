import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../src/stores/authStore';
import { Card } from '../../src/components/Card';
import { CircularProgress } from '../../src/components/CircularProgress';
import { QualityBadge } from '../../src/components/QualityBadge';
import { bodyScanApi, statsApi, workoutApi } from '../../src/services/api';
import { colors, spacing, borderRadius, typography } from '../../src/constants/theme';
import { BodyScan, StatsOverview, Workout } from '../../src/types';

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [latestScan, setLatestScan] = useState<BodyScan | null>(null);
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [todayWorkout, setTodayWorkout] = useState<Workout | null>(null);

  const fetchData = async () => {
    try {
      const [scanData, statsData, workoutsData] = await Promise.all([
        bodyScanApi.getLatest().catch(() => null),
        statsApi.getOverview().catch(() => null),
        workoutApi.getAll().catch(() => []),
      ]);
      
      setLatestScan(scanData);
      setStats(statsData);
      
      // Find first incomplete workout
      const incomplete = workoutsData.find((w: Workout) => !w.completed);
      setTodayWorkout(incomplete || null);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{getGreeting()},</Text>
            <Text style={styles.userName}>{user?.name || 'Athlete'}</Text>
          </View>
          <TouchableOpacity
            style={styles.avatarContainer}
            onPress={() => router.push('/(tabs)/settings')}
          >
            <Ionicons name="person" size={24} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Quick Stats */}
        <View style={styles.quickStats}>
          <Card style={styles.statCard}>
            <Ionicons name="flame" size={20} color={colors.primary} />
            <Text style={styles.statValue}>{stats?.streak || 0}</Text>
            <Text style={styles.statLabel}>Streak</Text>
          </Card>
          <Card style={styles.statCard}>
            <Ionicons name="fitness" size={20} color={colors.info} />
            <Text style={styles.statValue}>{stats?.total_workouts || 0}</Text>
            <Text style={styles.statLabel}>Workouts</Text>
          </Card>
          <Card style={styles.statCard}>
            <Ionicons name="trophy" size={20} color={colors.warning} />
            <Text style={styles.statValue}>
              {stats?.body_stats ? `${Math.abs(stats.body_stats.change_bf).toFixed(1)}%` : '--'}
            </Text>
            <Text style={styles.statLabel}>BF Change</Text>
          </Card>
        </View>

        {/* Body Composition Card */}
        {latestScan && (
          <TouchableOpacity onPress={() => router.push('/(tabs)/bodyscan')}>
            <Card style={styles.bodyCard}>
              <View style={styles.bodyCardHeader}>
                <Text style={styles.sectionTitle}>Body Composition</Text>
                <QualityBadge grade={latestScan.quality_grade} size="sm" />
              </View>
              <View style={styles.bodyStats}>
                <View style={styles.bodyStat}>
                  <Text style={styles.bodyStatValue}>{latestScan.body_fat_percentage}%</Text>
                  <Text style={styles.bodyStatLabel}>Body Fat</Text>
                </View>
                <View style={styles.bodyStat}>
                  <Text style={styles.bodyStatValue}>{latestScan.lean_mass_kg} kg</Text>
                  <Text style={styles.bodyStatLabel}>Lean Mass</Text>
                </View>
                <View style={styles.bodyStat}>
                  <Text style={styles.bodyStatValue}>{latestScan.fat_mass_kg} kg</Text>
                  <Text style={styles.bodyStatLabel}>Fat Mass</Text>
                </View>
              </View>
            </Card>
          </TouchableOpacity>
        )}

        {/* Today's Workout */}
        {todayWorkout && (
          <Card style={styles.workoutCard}>
            <TouchableOpacity onPress={() => router.push('/(tabs)/workouts')}>
              <View style={styles.workoutHeader}>
                <Ionicons name="barbell" size={24} color={colors.primary} />
                <View style={styles.workoutInfo}>
                  <Text style={styles.workoutName}>{todayWorkout.name}</Text>
                  <Text style={styles.workoutFocus}>{todayWorkout.focus_area}</Text>
                </View>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.startButton} onPress={() => router.push('/(tabs)/workouts')}>
              <Text style={styles.startButtonText}>Start Workout</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.textPrimary} />
            </TouchableOpacity>
          </Card>
        )}

        {/* AI Coach Quick Access */}
        <TouchableOpacity onPress={() => router.push('/(tabs)/coach')}>
          <Card style={styles.coachCard}>
            <View style={styles.coachHeader}>
              <View style={styles.coachAvatar}>
                <Ionicons name="sparkles" size={24} color={colors.primary} />
              </View>
              <View>
                <Text style={styles.coachName}>Ask Dr. Chen</Text>
                <Text style={styles.coachSubtitle}>AI-powered coaching</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </Card>
        </TouchableOpacity>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/(tabs)/bodyscan')}
          >
            <View style={[styles.actionIcon, { backgroundColor: colors.primary + '20' }]}>
              <Ionicons name="camera" size={24} color={colors.primary} />
            </View>
            <Text style={styles.actionText}>Body Scan</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push('/(tabs)/nutrition')}
          >
            <View style={[styles.actionIcon, { backgroundColor: colors.success + '20' }]}>
              <Ionicons name="restaurant" size={24} color={colors.success} />
            </View>
            <Text style={styles.actionText}>Log Meal</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  greeting: {
    ...typography.body,
    color: colors.textSecondary,
  },
  userName: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  avatarContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickStats: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.md,
  },
  statValue: {
    ...typography.h2,
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  bodyCard: {
    marginBottom: spacing.md,
  },
  bodyCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  bodyStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  bodyStat: {
    alignItems: 'center',
  },
  bodyStatValue: {
    ...typography.h1,
    color: colors.primary,
  },
  bodyStatLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  workoutCard: {
    marginBottom: spacing.md,
  },
  workoutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  workoutInfo: {
    flex: 1,
  },
  workoutName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  workoutFocus: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  startButtonText: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  coachCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  coachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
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
  coachSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  quickActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  actionButton: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
  },
  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  actionText: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '500',
  },
});
