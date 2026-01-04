import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { CircularProgress } from '../../src/components/CircularProgress';
import { nutritionApi } from '../../src/services/api';
import { colors, spacing, borderRadius, typography } from '../../src/constants/theme';
import { NutritionSummary, Meal } from '../../src/types';

export default function NutritionScreen() {
  const [summary, setSummary] = useState<NutritionSummary | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Form state
  const [mealType, setMealType] = useState('breakfast');
  const [foodName, setFoodName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');

  const today = new Date().toISOString().split('T')[0];

  const fetchData = async () => {
    try {
      const data = await nutritionApi.getSummary(today);
      setSummary(data);
    } catch (error) {
      console.error('Error fetching nutrition:', error);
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

  const handleAddMeal = async () => {
    if (!foodName || !calories) {
      Alert.alert('Error', 'Please fill in food name and calories');
      return;
    }

    setLoading(true);
    try {
      await nutritionApi.createMeal({
        meal_type: mealType,
        food_name: foodName,
        calories: parseInt(calories),
        protein_g: parseFloat(protein) || 0,
        carbs_g: parseFloat(carbs) || 0,
        fat_g: parseFloat(fat) || 0,
        date: today,
      });
      
      // Reset form
      setFoodName('');
      setCalories('');
      setProtein('');
      setCarbs('');
      setFat('');
      setModalVisible(false);
      
      await fetchData();
    } catch (error) {
      console.error('Error adding meal:', error);
      Alert.alert('Error', 'Failed to add meal');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMeal = async (mealId: string) => {
    Alert.alert('Delete Meal', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await nutritionApi.deleteMeal(mealId);
            await fetchData();
          } catch (error) {
            console.error('Error deleting meal:', error);
          }
        },
      },
    ]);
  };

  const getMealIcon = (type: string) => {
    switch (type) {
      case 'breakfast': return 'sunny';
      case 'lunch': return 'restaurant';
      case 'dinner': return 'moon';
      case 'snack': return 'cafe';
      default: return 'nutrition';
    }
  };

  const calorieProgress = summary ? (summary.totals.calories / summary.targets.calories) * 100 : 0;
  const proteinProgress = summary ? (summary.totals.protein_g / summary.targets.protein_g) * 100 : 0;
  const carbsProgress = summary ? (summary.totals.carbs_g / summary.targets.carbs_g) * 100 : 0;
  const fatProgress = summary ? (summary.totals.fat_g / summary.targets.fat_g) * 100 : 0;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Nutrition</Text>
          <Text style={styles.subtitle}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="add" size={24} color={colors.textPrimary} />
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
        {/* Calorie Progress */}
        <Card style={styles.calorieCard}>
          <CircularProgress
            progress={Math.min(calorieProgress, 100)}
            size={160}
            strokeWidth={12}
            color={colors.primary}
            value={`${summary?.totals.calories || 0}`}
            label={`/ ${summary?.targets.calories || 0}`}
          />
          <Text style={styles.calorieLabel}>Calories</Text>
        </Card>

        {/* Macro Progress */}
        <View style={styles.macroRow}>
          <Card style={styles.macroCard}>
            <CircularProgress
              progress={Math.min(proteinProgress, 100)}
              size={70}
              strokeWidth={6}
              color={colors.info}
              showPercentage={false}
            />
            <Text style={styles.macroValue}>{summary?.totals.protein_g || 0}g</Text>
            <Text style={styles.macroLabel}>Protein</Text>
          </Card>
          <Card style={styles.macroCard}>
            <CircularProgress
              progress={Math.min(carbsProgress, 100)}
              size={70}
              strokeWidth={6}
              color={colors.success}
              showPercentage={false}
            />
            <Text style={styles.macroValue}>{summary?.totals.carbs_g || 0}g</Text>
            <Text style={styles.macroLabel}>Carbs</Text>
          </Card>
          <Card style={styles.macroCard}>
            <CircularProgress
              progress={Math.min(fatProgress, 100)}
              size={70}
              strokeWidth={6}
              color={colors.warning}
              showPercentage={false}
            />
            <Text style={styles.macroValue}>{summary?.totals.fat_g || 0}g</Text>
            <Text style={styles.macroLabel}>Fat</Text>
          </Card>
        </View>

        {/* Today's Meals */}
        <Text style={styles.sectionTitle}>Today's Meals</Text>
        {summary?.meals.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="restaurant-outline" size={48} color={colors.textMuted} />
            <Text style={styles.emptyText}>No meals logged yet</Text>
            <Button
              title="Log Your First Meal"
              onPress={() => setModalVisible(true)}
              style={{ marginTop: spacing.md }}
            />
          </Card>
        ) : (
          summary?.meals.map((meal) => (
            <TouchableOpacity
              key={meal.meal_id}
              onLongPress={() => handleDeleteMeal(meal.meal_id)}
            >
              <Card style={styles.mealCard}>
                <View style={styles.mealIcon}>
                  <Ionicons name={getMealIcon(meal.meal_type) as any} size={24} color={colors.primary} />
                </View>
                <View style={styles.mealInfo}>
                  <Text style={styles.mealName}>{meal.food_name}</Text>
                  <Text style={styles.mealType}>{meal.meal_type}</Text>
                </View>
                <View style={styles.mealStats}>
                  <Text style={styles.mealCalories}>{meal.calories} cal</Text>
                  <Text style={styles.mealMacros}>
                    P:{meal.protein_g}g C:{meal.carbs_g}g F:{meal.fat_g}g
                  </Text>
                </View>
              </Card>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Add Meal Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Log Meal</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Meal Type */}
            <Text style={styles.inputLabel}>Meal Type</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mealTypeRow}>
              {['breakfast', 'lunch', 'dinner', 'snack'].map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[styles.mealTypePill, mealType === type && styles.mealTypePillActive]}
                  onPress={() => setMealType(type)}
                >
                  <Ionicons
                    name={getMealIcon(type) as any}
                    size={16}
                    color={mealType === type ? colors.primary : colors.textSecondary}
                  />
                  <Text style={[styles.mealTypePillText, mealType === type && styles.mealTypePillTextActive]}>
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Food Name */}
            <Text style={styles.inputLabel}>Food Name</Text>
            <TextInput
              style={styles.input}
              value={foodName}
              onChangeText={setFoodName}
              placeholder="e.g., Grilled Chicken Salad"
              placeholderTextColor={colors.textMuted}
            />

            {/* Macros */}
            <View style={styles.macroInputRow}>
              <View style={styles.macroInput}>
                <Text style={styles.inputLabel}>Calories</Text>
                <TextInput
                  style={styles.input}
                  value={calories}
                  onChangeText={setCalories}
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="number-pad"
                />
              </View>
              <View style={styles.macroInput}>
                <Text style={styles.inputLabel}>Protein (g)</Text>
                <TextInput
                  style={styles.input}
                  value={protein}
                  onChangeText={setProtein}
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            <View style={styles.macroInputRow}>
              <View style={styles.macroInput}>
                <Text style={styles.inputLabel}>Carbs (g)</Text>
                <TextInput
                  style={styles.input}
                  value={carbs}
                  onChangeText={setCarbs}
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.macroInput}>
                <Text style={styles.inputLabel}>Fat (g)</Text>
                <TextInput
                  style={styles.input}
                  value={fat}
                  onChangeText={setFat}
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            <Button
              title="Add Meal"
              onPress={handleAddMeal}
              loading={loading}
              style={{ marginTop: spacing.lg }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  calorieCard: {
    alignItems: 'center',
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  calorieLabel: {
    ...typography.h2,
    color: colors.textPrimary,
    marginTop: spacing.sm,
  },
  macroRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  macroCard: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.md,
  },
  macroValue: {
    ...typography.h3,
    color: colors.textPrimary,
    marginTop: spacing.sm,
  },
  macroLabel: {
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
  mealCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  mealIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  mealInfo: {
    flex: 1,
  },
  mealName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  mealType: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'capitalize',
  },
  mealStats: {
    alignItems: 'flex-end',
  },
  mealCalories: {
    ...typography.h3,
    color: colors.primary,
  },
  mealMacros: {
    ...typography.small,
    color: colors.textMuted,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.lg,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  modalTitle: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  inputLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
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
    marginBottom: spacing.md,
  },
  mealTypeRow: {
    marginBottom: spacing.md,
  },
  mealTypePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.card,
    marginRight: spacing.sm,
  },
  mealTypePillActive: {
    backgroundColor: colors.primary + '20',
  },
  mealTypePillText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  mealTypePillTextActive: {
    color: colors.primary,
  },
  macroInputRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  macroInput: {
    flex: 1,
  },
});
