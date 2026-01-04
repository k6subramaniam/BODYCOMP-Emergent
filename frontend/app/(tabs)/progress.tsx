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
import { Ionicons } from '@expo/vector-icons';
import { Card } from '../../src/components/Card';
import { statsApi, bodyScanApi } from '../../src/services/api';
import { colors, spacing, borderRadius, typography } from '../../src/constants/theme';
import { StatsOverview, BodyScan } from '../../src/types';

export default function ProgressScreen() {
  const [activeTab, setActiveTab] = useState<'overview' | 'workouts' | 'body'>('overview');
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [weeklyVolume, setWeeklyVolume] = useState<any>(null);
  const [bodyScans, setBodyScans] = useState<BodyScan[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      const [statsData, volumeData, scansData] = await Promise.all([
        statsApi.getOverview().catch(() => null),
        statsApi.getWeeklyVolume().catch(() => null),
        bodyScanApi.getAll().catch(() => []),
      ]);
      setStats(statsData);
      setWeeklyVolume(volumeData);
      setBodyScans(scansData);
    } catch (error) {
      console.error('Error fetching progress data:', error);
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

  const maxVolume = weeklyVolume?.daily_volume
    ? Math.max(...weeklyVolume.daily_volume, 1)
    : 1;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Progress</Text>
        <Text style={styles.subtitle}>Track your fitness journey</Text>
      </View>

      {/* Tab Toggle */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'overview' && styles.tabActive]}
          onPress={() => setActiveTab('overview')}
        >
          <Text style={[styles.tabText, activeTab === 'overview' && styles.tabTextActive]}>
            Overview
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'workouts' && styles.tabActive]}
          onPress={() => setActiveTab('workouts')}
        >
          <Text style={[styles.tabText, activeTab === 'workouts' && styles.tabTextActive]}>
            Workouts
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'body' && styles.tabActive]}
          onPress={() => setActiveTab('body')}
        >
          <Text style={[styles.tabText, activeTab === 'body' && styles.tabTextActive]}>
            Body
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
        {activeTab === 'overview' && (
          <>
            {/* Stats Grid */}
            <View style={styles.statsGrid}>
              <Card style={styles.statCard}>
                <Ionicons name="flame" size={24} color={colors.primary} />
                <Text style={styles.statValue}>{stats?.streak || 0}</Text>
                <Text style={styles.statLabel}>Day Streak</Text>
              </Card>
              <Card style={styles.statCard}>
                <Ionicons name="fitness" size={24} color={colors.info} />
                <Text style={styles.statValue}>{stats?.total_workouts || 0}</Text>
                <Text style={styles.statLabel}>Workouts</Text>
              </Card>
              <Card style={styles.statCard}>
                <Ionicons name="barbell" size={24} color={colors.success} />
                <Text style={styles.statValue}>
                  {stats?.total_volume_kg ? `${(stats.total_volume_kg / 1000).toFixed(1)}k` : '0'}
                </Text>
                <Text style={styles.statLabel}>Total Volume</Text>
              </Card>
              <Card style={styles.statCard}>
                <Ionicons name="trophy" size={24} color={colors.warning} />
                <Text style={styles.statValue}>{bodyScans.length}</Text>
                <Text style={styles.statLabel}>Scans</Text>
              </Card>
            </View>

            {/* Weekly Volume Chart */}
            <Card style={styles.chartCard}>
              <Text style={styles.chartTitle}>Weekly Volume</Text>
              <View style={styles.barChart}>
                {weeklyVolume?.daily_volume?.map((volume: number, index: number) => (
                  <View key={index} style={styles.barContainer}>
                    <View style={styles.barWrapper}>
                      <View
                        style={[
                          styles.bar,
                          {
                            height: `${(volume / maxVolume) * 100}%`,
                            backgroundColor: volume > 0 ? colors.primary : colors.border,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.barLabel}>
                      {weeklyVolume?.labels?.[index] || ''}
                    </Text>
                  </View>
                )) || (
                  <Text style={styles.noDataText}>No workout data this week</Text>
                )}
              </View>
            </Card>

            {/* Body Composition Progress */}
            {stats?.body_stats && (
              <Card style={styles.progressCard}>
                <Text style={styles.chartTitle}>Body Composition Progress</Text>
                <View style={styles.progressRow}>
                  <View style={styles.progressItem}>
                    <Text style={styles.progressLabel}>Starting BF%</Text>
                    <Text style={styles.progressValue}>{stats.body_stats.starting_bf}%</Text>
                  </View>
                  <View style={styles.progressArrow}>
                    <Ionicons name="arrow-forward" size={24} color={colors.textMuted} />
                  </View>
                  <View style={styles.progressItem}>
                    <Text style={styles.progressLabel}>Current BF%</Text>
                    <Text style={styles.progressValue}>{stats.body_stats.current_bf}%</Text>
                  </View>
                  <View style={styles.progressChange}>
                    <Ionicons
                      name={stats.body_stats.change_bf <= 0 ? 'trending-down' : 'trending-up'}
                      size={20}
                      color={stats.body_stats.change_bf <= 0 ? colors.success : colors.error}
                    />
                    <Text
                      style={[
                        styles.changeText,
                        { color: stats.body_stats.change_bf <= 0 ? colors.success : colors.error },
                      ]}
                    >
                      {stats.body_stats.change_bf > 0 ? '+' : ''}
                      {stats.body_stats.change_bf.toFixed(1)}%
                    </Text>
                  </View>
                </View>
              </Card>
            )}
          </>
        )}

        {activeTab === 'workouts' && (
          <>
            {/* Workout Stats */}
            <Card style={styles.statsCard}>
              <View style={styles.workoutStat}>
                <Ionicons name="time" size={20} color={colors.textSecondary} />
                <Text style={styles.workoutStatLabel}>Total Time</Text>
                <Text style={styles.workoutStatValue}>
                  {stats?.total_duration_minutes
                    ? `${Math.round(stats.total_duration_minutes / 60)}h ${stats.total_duration_minutes % 60}m`
                    : '0h 0m'}
                </Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.workoutStat}>
                <Ionicons name="barbell" size={20} color={colors.textSecondary} />
                <Text style={styles.workoutStatLabel}>Total Volume</Text>
                <Text style={styles.workoutStatValue}>
                  {stats?.total_volume_kg ? `${stats.total_volume_kg.toLocaleString()} kg` : '0 kg'}
                </Text>
              </View>
            </Card>

            {/* Weekly Chart */}
            <Card style={styles.chartCard}>
              <Text style={styles.chartTitle}>This Week's Activity</Text>
              <View style={styles.barChart}>
                {weeklyVolume?.daily_volume?.map((volume: number, index: number) => (
                  <View key={index} style={styles.barContainer}>
                    <View style={styles.barWrapper}>
                      <View
                        style={[
                          styles.bar,
                          {
                            height: `${(volume / maxVolume) * 100}%`,
                            backgroundColor: volume > 0 ? colors.info : colors.border,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.barLabel}>
                      {weeklyVolume?.labels?.[index] || ''}
                    </Text>
                  </View>
                )) || (
                  <Text style={styles.noDataText}>Complete workouts to see data</Text>
                )}
              </View>
            </Card>
          </>
        )}

        {activeTab === 'body' && (
          <>
            {/* Body Stats Summary */}
            {stats?.body_stats && (
              <View style={styles.bodySummary}>
                <Card style={styles.bodySummaryCard}>
                  <Text style={styles.bodySummaryValue}>{stats.body_stats.starting_bf}%</Text>
                  <Text style={styles.bodySummaryLabel}>Starting BF%</Text>
                </Card>
                <Card style={styles.bodySummaryCard}>
                  <Text style={[styles.bodySummaryValue, { color: colors.primary }]}>
                    {stats.body_stats.current_bf}%
                  </Text>
                  <Text style={styles.bodySummaryLabel}>Current BF%</Text>
                </Card>
                <Card style={styles.bodySummaryCard}>
                  <Text
                    style={[
                      styles.bodySummaryValue,
                      { color: stats.body_stats.change_bf <= 0 ? colors.success : colors.error },
                    ]}
                  >
                    {stats.body_stats.change_bf > 0 ? '+' : ''}
                    {stats.body_stats.change_bf.toFixed(1)}%
                  </Text>
                  <Text style={styles.bodySummaryLabel}>Change</Text>
                </Card>
                <Card style={styles.bodySummaryCard}>
                  <Text style={styles.bodySummaryValue}>{stats.body_stats.total_scans}</Text>
                  <Text style={styles.bodySummaryLabel}>Scans</Text>
                </Card>
              </View>
            )}

            {/* Scan History */}
            <Text style={styles.sectionTitle}>Scan History</Text>
            {bodyScans.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name="body-outline" size={48} color={colors.textMuted} />
                <Text style={styles.emptyText}>No body scans yet</Text>
              </Card>
            ) : (
              bodyScans.map((scan) => (
                <Card key={scan.scan_id} style={styles.scanCard}>
                  <View style={styles.scanHeader}>
                    <Text style={styles.scanDate}>
                      {new Date(scan.created_at).toLocaleDateString()}
                    </Text>
                    <View style={[styles.gradeBadge, { backgroundColor: getGradeColor(scan.quality_grade) + '20' }]}>
                      <Text style={[styles.gradeText, { color: getGradeColor(scan.quality_grade) }]}>
                        {scan.quality_grade}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.scanStats}>
                    <View style={styles.scanStat}>
                      <Text style={styles.scanStatValue}>{scan.body_fat_percentage}%</Text>
                      <Text style={styles.scanStatLabel}>Body Fat</Text>
                    </View>
                    <View style={styles.scanStat}>
                      <Text style={styles.scanStatValue}>{scan.lean_mass_kg} kg</Text>
                      <Text style={styles.scanStatLabel}>Lean</Text>
                    </View>
                    <View style={styles.scanStat}>
                      <Text style={styles.scanStatValue}>{scan.fat_mass_kg} kg</Text>
                      <Text style={styles.scanStatLabel}>Fat</Text>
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

const getGradeColor = (grade: string): string => {
  switch (grade.toUpperCase()) {
    case 'A': return colors.gradeA;
    case 'B': return colors.gradeB;
    case 'C': return colors.gradeC;
    case 'D': return colors.gradeD;
    default: return colors.textMuted;
  }
};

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
    padding: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  statCard: {
    width: '48%',
    alignItems: 'center',
    padding: spacing.md,
  },
  statValue: {
    ...typography.h1,
    color: colors.textPrimary,
    marginTop: spacing.sm,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  chartCard: {
    marginBottom: spacing.md,
  },
  chartTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  barChart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    height: 120,
    alignItems: 'flex-end',
  },
  barContainer: {
    flex: 1,
    alignItems: 'center',
  },
  barWrapper: {
    width: '60%',
    height: 100,
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    borderRadius: borderRadius.sm,
    minHeight: 4,
  },
  barLabel: {
    ...typography.small,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  noDataText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    flex: 1,
  },
  progressCard: {
    marginBottom: spacing.md,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressItem: {
    alignItems: 'center',
  },
  progressLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  progressValue: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  progressArrow: {
    paddingHorizontal: spacing.sm,
  },
  progressChange: {
    alignItems: 'center',
  },
  changeText: {
    ...typography.h3,
  },
  statsCard: {
    flexDirection: 'row',
    marginBottom: spacing.md,
  },
  workoutStat: {
    flex: 1,
    alignItems: 'center',
  },
  workoutStatLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  workoutStatValue: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  statDivider: {
    width: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  bodySummary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  bodySummaryCard: {
    width: '48%',
    alignItems: 'center',
    padding: spacing.md,
  },
  bodySummaryValue: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  bodySummaryLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  emptyCard: {
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  scanCard: {
    marginBottom: spacing.sm,
  },
  scanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  scanDate: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  gradeBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  gradeText: {
    ...typography.small,
    fontWeight: '600',
  },
  scanStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  scanStat: {
    alignItems: 'center',
  },
  scanStatValue: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  scanStatLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
