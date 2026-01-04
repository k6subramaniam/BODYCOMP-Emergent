import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, borderRadius, spacing, typography } from '../constants/theme';

interface QualityBadgeProps {
  grade: string;
  size?: 'sm' | 'md';
}

export const QualityBadge: React.FC<QualityBadgeProps> = ({ grade, size = 'md' }) => {
  const getGradeColor = () => {
    switch (grade.toUpperCase()) {
      case 'A':
        return colors.gradeA;
      case 'B':
        return colors.gradeB;
      case 'C':
        return colors.gradeC;
      case 'D':
        return colors.gradeD;
      default:
        return colors.textMuted;
    }
  };

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: getGradeColor() + '20', borderColor: getGradeColor() },
        size === 'sm' && styles.badgeSm,
      ]}
    >
      <Text style={[styles.text, { color: getGradeColor() }, size === 'sm' && styles.textSm]}>
        Grade {grade.toUpperCase()}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  badgeSm: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  text: {
    ...typography.caption,
    fontWeight: '600',
  },
  textSm: {
    fontSize: 10,
  },
});
