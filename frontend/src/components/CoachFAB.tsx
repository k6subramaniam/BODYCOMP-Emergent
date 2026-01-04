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
const TAB_BAR_APPROX_HEIGHT = 78; // used for snapping bounds only

// eslint-disable-next-line @typescript-eslint/no-unused-vars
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
  if (pathname.includes('(tabs)')) return 'Home';
  return 'Other';
}

function todayISODate(): string {
  return new Date().toISOString().split('T')[0];
}

export default function CoachFAB() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();

  const { isVisible, hydrated, position, setPosition, hydrate } = useCoachFabStore();

  const screenName = useMemo(() => mapPathToScreen(pathname), [pathname]);
  const [screenData, setScreenData] = useState<any>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);

  const scrollViewRef = useRef<ScrollView>(null);

  // Defaults are set after hydrate() so we can snap safely to visible area.
  const defaultX = SCREEN_WIDTH - FAB_SIZE - EDGE_MARGIN;
  const defaultY = Math.max(EDGE_MARGIN + insets.top + 80, SCREEN_HEIGHT - FAB_SIZE - (TAB_BAR_APPROX_HEIGHT + insets.bottom + 24));

  const pan = useRef(new Animated.ValueXY({ x: defaultX, y: defaultY })).current;

  // Hydrate saved FAB position.
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Apply hydrated position to Animated value.
  useEffect(() => {
    if (!hydrated) return;

    const x = typeof position?.x === 'number' ? position.x : defaultX;
    const y = typeof position?.y === 'number' ? position.y : defaultY;

    pan.setValue({ x, y });
  }, [hydrated, position?.x, position?.y, defaultX, defaultY, pan]);

  // Load lightweight context for the current screen (best-effort).
  useEffect(() => {
    let cancelled = false;

    const fetchContext = async () => {
      try {
        if (!pathname?.includes('(tabs)')) {
          setScreenData(null);
          return;
        }

        if (screenName === 'Home') {
          const [latestScan, stats, workouts] = await Promise.all([
            bodyScanApi.getLatest().catch(() => null),
            statsApi.getOverview().catch(() => null),
            workoutApi.getAll().catch(() => []),
          ]);
          const todayWorkout = Array.isArray(workouts) ? workouts.find((w: any) => !w.completed) : null;
          if (!cancelled) setScreenData({ latestScan, stats, todayWorkout });
          return;
        }

        if (screenName === 'Training') {
          const workouts = await workoutApi.getAll().catch(() => []);
          const selectedWorkout = Array.isArray(workouts) ? workouts.find((w: any) => !w.completed) || workouts[0] : null;
          if (!cancelled) setScreenData({ workouts, selectedWorkout });
          return;
        }

        if (screenName === 'Nutrition') {
          const summary = await nutritionApi.getSummary(todayISODate()).catch(() => null);
          if (!cancelled) setScreenData({ summary });
          return;
        }

        if (screenName === 'BodyScan') {
          const [latestScan, scanHistory] = await Promise.all([
            bodyScanApi.getLatest().catch(() => null),
            bodyScanApi.getAll().catch(() => []),
          ]);
          if (!cancelled) setScreenData({ latestScan, scanHistory });
          return;
        }

        if (screenName === 'Progress') {
          const stats = await statsApi.getOverview().catch(() => null);
          if (!cancelled) setScreenData({ stats });
          return;
        }

        if (!cancelled) setScreenData(null);
      } catch {
        if (!cancelled) setScreenData(null);
      }
    };

    fetchContext();

    return () => {
      cancelled = true;
    };
  }, [pathname, screenName]);

  // Decide visibility: show on tabs screens except Coach tab.
  const shouldShow = useMemo(() => {
    if (!isVisible) return false;
    if (!pathname) return false;
    if (!pathname.includes('(tabs)')) return false; // hide on auth + onboarding
    if (screenName === 'Coach') return false;
    return true;
  }, [isVisible, pathname, screenName]);

  const verticalBounds = useMemo(() => {
    const minY = EDGE_MARGIN + insets.top;
    const maxY = SCREEN_HEIGHT - FAB_SIZE - (TAB_BAR_APPROX_HEIGHT + insets.bottom);
    return { minY, maxY };
  }, [insets.bottom, insets.top]);

  const snapToEdgeAndPersist = async (currentX: number, currentY: number) => {
    const snapX = currentX < SCREEN_WIDTH / 2 ? EDGE_MARGIN : SCREEN_WIDTH - FAB_SIZE - EDGE_MARGIN;
    const snapY = Math.max(verticalBounds.minY, Math.min(currentY, verticalBounds.maxY));

    Animated.spring(pan, {
      toValue: { x: snapX, y: snapY },
      useNativeDriver: false,
      friction: 6,
    }).start();

    await setPosition({ x: snapX, y: snapY });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dx) > 6 || Math.abs(gestureState.dy) > 6;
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
      onPanResponderRelease: async (_, gestureState) => {
        pan.flattenOffset();

        const currentX = (pan.x as any)._value;
        const currentY = (pan.y as any)._value;

        // Treat tiny movement as tap.
        if (Math.abs(gestureState.dx) < 10 && Math.abs(gestureState.dy) < 10) {
          handleOpen();
          return;
        }

        await snapToEdgeAndPersist(currentX, currentY);
      },
    })
  ).current;

  const buildContextMessage = (): string => {
    switch (screenName) {
      case 'Home':
        if (screenData?.latestScan) {
          return `I can see you're on Home. Latest scan: ${screenData.latestScan.body_fat_percentage}% body fat. What would you like to work on today?`;
        }
        return "I'm here. Ask me about workouts, nutrition, or your body composition.";

      case 'Training':
        if (screenData?.selectedWorkout) {
          return `You're viewing Training. Want help executing "${screenData.selectedWorkout.name}" (form cues, substitutions, intensity)?`;
        }
        return "You're in Training. Ask me about exercise form, programming, or recovery.";

      case 'Nutrition':
        if (screenData?.summary) {
          const totals = screenData.summary?.totals;
          const targets = screenData.summary?.targets;
          if (totals && targets) {
            const pct = targets.calories ? Math.round((totals.calories / targets.calories) * 100) : 0;
            return `You're on Nutrition. Today: ${totals.calories} cal (${pct}% of target), ${totals.protein_g}g protein. Want meal ideas to hit your macros?`;
          }
        }
        return "You're on Nutrition. Ask me for meals/macros that match your goal.";

      case 'BodyScan':
        if (screenData?.latestScan) {
          return `You're on Body Scan. Latest: ${screenData.latestScan.body_fat_percentage}% BF (Grade ${screenData.latestScan.quality_grade}). Want help interpreting it or improving scan quality?`;
        }
        return "You're on Body Scan. Ask me for scan tips or how to interpret results.";

      case 'Progress':
        if (screenData?.stats?.body_stats) {
          const change = screenData.stats.body_stats.change_bf;
          const dir = change <= 0 ? 'down' : 'up';
          return `You're on Progress. Body fat is ${dir} ${Math.abs(change).toFixed(1)}% since start. Want help diagnosing what's working (or not)?`;
        }
        return "You're on Progress. Ask me to analyze trends and suggest next steps.";

      default:
        return "Hi — I'm Dr. Chen. Ask me anything about what you're doing right now.";
    }
  };

  const buildScreenContextForPrompt = (): string => {
    let context = `\n\n[SCREEN CONTEXT: ${screenName} | route=${pathname}]\n`;

    if (screenName === 'Home') {
      if (screenData?.latestScan) {
        context += `Latest scan: ${screenData.latestScan.body_fat_percentage}% BF, ${screenData.latestScan.lean_mass_kg}kg lean, ${screenData.latestScan.fat_mass_kg}kg fat\n`;
      }
      if (screenData?.stats) {
        context += `Stats: streak=${screenData.stats.streak || 0}, total_workouts=${screenData.stats.total_workouts || 0}\n`;
      }
      if (screenData?.todayWorkout) {
        context += `Next workout: ${screenData.todayWorkout.name} (${screenData.todayWorkout.focus_area})\n`;
      }
    }

    if (screenName === 'Training') {
      if (screenData?.selectedWorkout) {
        context += `Workout: ${screenData.selectedWorkout.name} | focus=${screenData.selectedWorkout.focus_area}\n`;
        if (Array.isArray(screenData.selectedWorkout.exercises)) {
          const names = screenData.selectedWorkout.exercises.map((e: any) => e.name).filter(Boolean);
          if (names.length) context += `Exercises: ${names.join(', ')}\n`;
        }
      }
    }

    if (screenName === 'Nutrition') {
      const totals = screenData?.summary?.totals;
      const targets = screenData?.summary?.targets;
      if (totals && targets) {
        context += `Today intake: ${totals.calories} cal | P ${totals.protein_g}g | C ${totals.carbs_g}g | F ${totals.fat_g}g\n`;
        context += `Targets: ${targets.calories} cal | P ${targets.protein_g}g | C ${targets.carbs_g}g | F ${targets.fat_g}g\n`;
      }
    }

    if (screenName === 'BodyScan') {
      if (screenData?.latestScan) {
        context += `Latest scan: ${screenData.latestScan.body_fat_percentage}% BF | grade=${screenData.latestScan.quality_grade} | confidence=${Math.round((screenData.latestScan.confidence || 0) * 100)}%\n`;
      }
      if (Array.isArray(screenData?.scanHistory)) {
        context += `Total scans: ${screenData.scanHistory.length}\n`;
      }
    }

    if (screenName === 'Progress') {
      if (screenData?.stats) {
        context += `Stats: streak=${screenData.stats.streak || 0}, total_workouts=${screenData.stats.total_workouts || 0}, total_volume_kg=${screenData.stats.total_volume_kg || 0}\n`;
      }
      if (screenData?.stats?.body_stats) {
        context += `BF change: ${screenData.stats.body_stats.change_bf > 0 ? '+' : ''}${screenData.stats.body_stats.change_bf.toFixed(1)}%\n`;
      }
    }

    return context;
  };

  const handleOpen = () => {
    // Prime chat with a contextual assistant message.
    if (messages.length === 0) {
      setMessages([
        {
          id: 'context_' + Date.now(),
          role: 'assistant',
          content: buildContextMessage(),
        },
      ]);
    }
    setModalVisible(true);
  };

  const handleSend = async (text?: string) => {
    const messageText = (text ?? inputText).trim();
    if (!messageText || loading) return;

    setInputText('');
    const userMsg: Message = { id: 'user_' + Date.now(), role: 'user', content: messageText };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const prompt = messageText + buildScreenContextForPrompt();
      const response = await coachApi.chat(prompt);
      const assistantMsg: Message = { id: 'assistant_' + Date.now(), role: 'assistant', content: response.message };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (error) {
      console.error('CoachFAB chat error:', error);
      setMessages((prev) => [
        ...prev,
        { id: 'error_' + Date.now(), role: 'assistant', content: 'Sorry — I hit an error. Please try again.' },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 120);
    }
  };

  useEffect(() => {
    if (!modalVisible) return;
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 80);
  }, [modalVisible, messages.length]);

  const suggestedQuestions = useMemo(() => {
    switch (screenName) {
      case 'Home':
        return ['Plan my week based on my latest scan', 'What should I focus on today?'];
      case 'Training':
        return ['Review this workout for optimal results', 'Suggest substitutions for equipment limits'];
      case 'Nutrition':
        return ['Help me hit my protein target today', 'Suggest a meal that fits my remaining macros'];
      case 'BodyScan':
        return ['How do I get an A-grade scan?', 'What does my BF% mean for my goal?'];
      case 'Progress':
        return ['Why might my progress be stalling?', 'Suggest next 2-week plan adjustments'];
      default:
        return ['What should I focus on?', 'How can I improve?'];
    }
  }, [screenName]);

  if (!shouldShow) return null;

  return (
    <>
      {/* Draggable FAB */}
      <Animated.View style={[styles.fab, { transform: pan.getTranslateTransform() }]} {...panResponder.panHandlers}>
        <View style={styles.fabInner}>
          <Ionicons name="sparkles" size={24} color={colors.textPrimary} />
        </View>
      </Animated.View>

      {/* Chat Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.modalContent, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={styles.headerLeft}>
                <View style={styles.coachAvatar}>
                  <Ionicons name="sparkles" size={18} color={colors.primary} />
                </View>
                <View>
                  <Text style={styles.coachName}>Dr. Chen</Text>
                  <Text style={styles.screenBadge}>{screenName}</Text>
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
                <View key={msg.id} style={[styles.messageRow, msg.role === 'user' && styles.messageRowUser]}>
                  {msg.role === 'assistant' && (
                    <View style={styles.avatarSmall}>
                      <Ionicons name="sparkles" size={12} color={colors.primary} />
                    </View>
                  )}
                  <View style={[styles.messageBubble, msg.role === 'user' ? styles.userBubble : styles.assistantBubble]}>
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
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickQuestions} contentContainerStyle={styles.quickQuestionsContent}>
                {suggestedQuestions.map((q) => (
                  <TouchableOpacity key={q} style={styles.quickQuestion} onPress={() => handleSend(q)}>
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
                maxLength={400}
              />
              <TouchableOpacity
                style={[styles.sendButton, inputText.trim() && styles.sendButtonActive]}
                onPress={() => handleSend()}
                disabled={!inputText.trim() || loading}
              >
                <Ionicons name="send" size={18} color={inputText.trim() ? colors.textPrimary : colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    zIndex: 1000,
    left: 0,
    top: 0,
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
    maxHeight: '78%',
    minHeight: '55%',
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
    paddingTop: spacing.sm,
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
    maxHeight: 92,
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
    marginBottom: 2,
  },
  sendButtonActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
});
