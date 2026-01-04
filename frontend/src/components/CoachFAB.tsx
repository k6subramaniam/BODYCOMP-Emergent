import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  Animated,
  PanResponder,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bodyScanApi, coachApi, nutritionApi, statsApi, workoutApi } from '../services/api';
import { colors, spacing } from '../constants/theme';
import { useCoachFabStore } from '../stores/coachFabStore';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const FAB_SIZE = 56;
const EDGE_MARGIN = 18;
const TAB_BAR_APPROX_HEIGHT = 78;

type ScreenName = 'Home' | 'Training' | 'Nutrition' | 'BodyScan' | 'Progress' | 'Coach' | 'Other';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

function mapPathToScreen(pathname: string): ScreenName {
  if (!pathname) return 'Other';
  if (pathname.includes('workouts')) return 'Training';
  if (pathname.includes('bodyscan')) return 'BodyScan';
  if (pathname.includes('nutrition')) return 'Nutrition';
  if (pathname.includes('progress')) return 'Progress';
  if (pathname.includes('coach')) return 'Coach';
  // home tab is /(tabs) or /(tabs)/index
  if (pathname.includes('(tabs)')) return 'Home';
  return 'Other';
}

export const CoachFAB: React.FC = () => {
  const [modalVisible, setModalVisible] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  // Draggable position
  const pan = useRef(new Animated.ValueXY({ 
    x: SCREEN_WIDTH - FAB_SIZE - 20, 
    y: SCREEN_HEIGHT - FAB_SIZE - 180 
  })).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Only move if drag distance is significant
        return Math.abs(gestureState.dx) > 5 || Math.abs(gestureState.dy) > 5;
      },
      onPanResponderGrant: () => {
        pan.setOffset({
          x: (pan.x as any)._value,
          y: (pan.y as any)._value,
        });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, gestureState) => {
        pan.flattenOffset();
        
        // Snap to edges
        const currentX = (pan.x as any)._value;
        const currentY = (pan.y as any)._value;
        
        // Snap to left or right edge
        const snapX = currentX < SCREEN_WIDTH / 2 ? 20 : SCREEN_WIDTH - FAB_SIZE - 20;
        
        // Keep within vertical bounds
        const snapY = Math.max(100, Math.min(currentY, SCREEN_HEIGHT - FAB_SIZE - 180));
        
        Animated.spring(pan, {
          toValue: { x: snapX, y: snapY },
          useNativeDriver: false,
          friction: 5,
        }).start();

        // If minimal movement, treat as tap
        if (Math.abs(gestureState.dx) < 10 && Math.abs(gestureState.dy) < 10) {
          handleOpen();
        }
      },
    })
  ).current;

  const handleOpen = () => {
    // Add initial context message if no messages
    if (messages.length === 0) {
      const contextMessage = buildContextMessage();
      if (contextMessage) {
        setMessages([{
          id: 'context_' + Date.now(),
          role: 'assistant',
          content: contextMessage,
        }]);
      }
    }
    setModalVisible(true);
  };

  const buildContextMessage = (): string => {
    const { screenName, data } = screenContext;
    
    switch (screenName) {
      case 'Home':
        if (data?.latestScan) {
          return `I can see you're on the Home screen. Your latest body composition shows ${data.latestScan.body_fat_percentage}% body fat. ${data.stats?.streak ? `You're on a ${data.stats.streak}-day streak! ` : ''}What would you like to know?`;
        }
        return "I'm here to help! I can see your dashboard. What questions do you have about your fitness journey?";
      
      case 'Training':
        if (data?.selectedWorkout) {
          return `I see you're looking at "${data.selectedWorkout.name}" - focusing on ${data.selectedWorkout.focus_area}. Want tips on form, intensity, or alternatives for any exercises?`;
        }
        return "I'm here to help with your training! Ask me about exercises, programming, or recovery.";
      
      case 'Nutrition':
        if (data?.summary) {
          const { totals, targets } = data.summary;
          const calPercent = Math.round((totals.calories / targets.calories) * 100);
          return `Looking at today's nutrition - you're at ${totals.calories} calories (${calPercent}% of target) with ${totals.protein_g}g protein. Need help planning your next meal?`;
        }
        return "I can help with your nutrition! Ask about meal ideas, macros, or timing.";
      
      case 'BodyScan':
        if (data?.latestScan) {
          return `Your latest scan shows ${data.latestScan.body_fat_percentage}% body fat (Grade ${data.latestScan.quality_grade}). Want to understand these results or tips for a better scan?`;
        }
        return "Ready to help with body composition! Ask about scan tips, interpreting results, or tracking progress.";
      
      case 'Progress':
        if (data?.stats?.body_stats) {
          const change = data.stats.body_stats.change_bf;
          const direction = change <= 0 ? 'decreased' : 'increased';
          return `Great progress! Your body fat has ${direction} by ${Math.abs(change).toFixed(1)}% since you started. Want to analyze trends or set new goals?`;
        }
        return "I can help analyze your progress! Ask about trends, plateaus, or next steps.";
      
      default:
        return "Hi! I'm Dr. Chen. I can see the screen you're on and help answer questions about what you're viewing.";
    }
  };

  const buildScreenContext = (): string => {
    const { screenName, data } = screenContext;
    let context = `\n\n[SCREEN CONTEXT: User is on ${screenName} screen]\n`;
    
    switch (screenName) {
      case 'Home':
        if (data?.latestScan) {
          context += `Latest Scan: ${data.latestScan.body_fat_percentage}% BF, ${data.latestScan.lean_mass_kg}kg lean, ${data.latestScan.fat_mass_kg}kg fat\n`;
        }
        if (data?.stats) {
          context += `Stats: ${data.stats.streak || 0} day streak, ${data.stats.total_workouts || 0} total workouts\n`;
        }
        if (data?.todayWorkout) {
          context += `Next workout: ${data.todayWorkout.name} (${data.todayWorkout.focus_area})\n`;
        }
        break;
      
      case 'Training':
        if (data?.selectedWorkout) {
          context += `Viewing workout: ${data.selectedWorkout.name}\n`;
          context += `Focus: ${data.selectedWorkout.focus_area}\n`;
          context += `Exercises: ${data.selectedWorkout.exercises?.map((e: any) => e.name).join(', ')}\n`;
        }
        if (data?.workouts) {
          context += `Total workouts in program: ${data.workouts.length}\n`;
        }
        break;
      
      case 'Nutrition':
        if (data?.summary) {
          context += `Today's intake: ${data.summary.totals.calories} cal, ${data.summary.totals.protein_g}g protein, ${data.summary.totals.carbs_g}g carbs, ${data.summary.totals.fat_g}g fat\n`;
          context += `Targets: ${data.summary.targets.calories} cal, ${data.summary.targets.protein_g}g protein\n`;
          context += `Meals logged: ${data.summary.meals?.length || 0}\n`;
        }
        break;
      
      case 'BodyScan':
        if (data?.latestScan) {
          context += `Latest scan: ${data.latestScan.body_fat_percentage}% BF, Grade ${data.latestScan.quality_grade}, ${Math.round(data.latestScan.confidence * 100)}% confidence\n`;
        }
        if (data?.scanHistory) {
          context += `Total scans: ${data.scanHistory.length}\n`;
        }
        break;
      
      case 'Progress':
        if (data?.stats) {
          context += `Streak: ${data.stats.streak || 0} days\n`;
          context += `Total workouts: ${data.stats.total_workouts || 0}\n`;
          context += `Total volume: ${data.stats.total_volume_kg || 0}kg\n`;
        }
        if (data?.stats?.body_stats) {
          context += `Body fat change: ${data.stats.body_stats.change_bf > 0 ? '+' : ''}${data.stats.body_stats.change_bf.toFixed(1)}%\n`;
        }
        break;
    }
    
    return context;
  };

  const handleSend = async (text?: string) => {
    const messageText = text || inputText.trim();
    if (!messageText || loading) return;

    setInputText('');
    const userMsg: Message = {
      id: 'user_' + Date.now(),
      role: 'user',
      content: messageText,
    };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      // Add screen context to the message
      const contextEnhancedMessage = messageText + buildScreenContext();
      const response = await coachApi.chat(contextEnhancedMessage);
      
      const assistantMsg: Message = {
        id: 'assistant_' + Date.now(),
        role: 'assistant',
        content: response.message,
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (error) {
      console.error('Chat error:', error);
      const errorMsg: Message = {
        id: 'error_' + Date.now(),
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const suggestedQuestions = screenContext.suggestedQuestions || [
    'What should I focus on?',
    'How can I improve?',
  ];

  return (
    <>
      {/* Draggable FAB */}
      <Animated.View
        style={[styles.fab, { transform: pan.getTranslateTransform() }]}
        {...panResponder.panHandlers}
      >
        <View style={styles.fabInner}>
          <Ionicons name="sparkles" size={24} color={colors.textPrimary} />
        </View>
      </Animated.View>

      {/* Chat Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView 
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={styles.headerLeft}>
                <View style={styles.coachAvatar}>
                  <Ionicons name="sparkles" size={18} color={colors.primary} />
                </View>
                <View>
                  <Text style={styles.coachName}>Dr. Chen</Text>
                  <Text style={styles.screenBadge}>{screenContext.screenName}</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeButton}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Messages */}
            <ScrollView
              ref={scrollViewRef}
              style={styles.messagesContainer}
              contentContainerStyle={styles.messagesContent}
              showsVerticalScrollIndicator={false}
            >
              {messages.map((msg) => (
                <View
                  key={msg.id}
                  style={[
                    styles.messageRow,
                    msg.role === 'user' && styles.messageRowUser,
                  ]}
                >
                  {msg.role === 'assistant' && (
                    <View style={styles.avatarSmall}>
                      <Ionicons name="sparkles" size={12} color={colors.primary} />
                    </View>
                  )}
                  <View
                    style={[
                      styles.messageBubble,
                      msg.role === 'user' ? styles.userBubble : styles.assistantBubble,
                    ]}
                  >
                    <Text style={styles.messageText}>{msg.content}</Text>
                  </View>
                </View>
              ))}
              {loading && (
                <View style={styles.messageRow}>
                  <View style={styles.avatarSmall}>
                    <Ionicons name="sparkles" size={12} color={colors.primary} />
                  </View>
                  <View style={styles.typingBubble}>
                    <ActivityIndicator size="small" color={colors.primary} />
                  </View>
                </View>
              )}
            </ScrollView>

            {/* Quick Questions */}
            {messages.length <= 1 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.quickQuestions}
                contentContainerStyle={styles.quickQuestionsContent}
              >
                {suggestedQuestions.map((q, i) => (
                  <TouchableOpacity
                    key={i}
                    style={styles.quickQuestion}
                    onPress={() => handleSend(q)}
                  >
                    <Text style={styles.quickQuestionText}>{q}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* Input */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                value={inputText}
                onChangeText={setInputText}
                placeholder="Ask about this screen..."
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={300}
              />
              <TouchableOpacity
                style={[styles.sendButton, inputText.trim() && styles.sendButtonActive]}
                onPress={() => handleSend()}
                disabled={!inputText.trim() || loading}
              >
                <Ionicons
                  name="send"
                  size={18}
                  color={inputText.trim() ? colors.textPrimary : colors.textMuted}
                />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    zIndex: 1000,
  },
  fabInner: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '75%',
    minHeight: '50%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  coachAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  coachName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  screenBadge: {
    fontSize: 11,
    color: colors.primary,
    fontWeight: '500',
  },
  closeButton: {
    padding: spacing.xs,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: spacing.md,
    paddingBottom: spacing.sm,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
    alignItems: 'flex-end',
  },
  messageRowUser: {
    justifyContent: 'flex-end',
  },
  avatarSmall: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  messageBubble: {
    maxWidth: '80%',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  userBubble: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    backgroundColor: colors.card,
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  typingBubble: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  quickQuestions: {
    maxHeight: 44,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  quickQuestionsContent: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  quickQuestion: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: spacing.sm,
  },
  quickQuestionText: {
    fontSize: 12,
    color: colors.textPrimary,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    color: colors.textPrimary,
    fontSize: 14,
    maxHeight: 80,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  sendButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
});

export default CoachFAB;
