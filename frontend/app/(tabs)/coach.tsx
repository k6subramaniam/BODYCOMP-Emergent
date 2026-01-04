import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { coachApi, plansApi } from '../../src/services/api';
import { colors, spacing, borderRadius, typography } from '../../src/constants/theme';
import { ChatMessage, SavedPlan } from '../../src/types';

const QUICK_PROMPTS = [
  { icon: 'barbell', text: 'Suggest a workout', prompt: 'Suggest a workout for me today based on my goals', type: 'workout' },
  { icon: 'nutrition', text: 'Nutrition tips', prompt: 'Give me nutrition tips to reach my body composition goals', type: 'nutrition' },
  { icon: 'bed', text: 'Recovery advice', prompt: 'What recovery protocols should I follow?', type: 'recovery' },
  { icon: 'body', text: 'Analyze progress', prompt: 'Analyze my body composition progress and suggest improvements', type: 'general' },
];

export default function CoachScreen() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [savedPlans, setSavedPlans] = useState<SavedPlan[]>([]);
  const [plansModalVisible, setPlansModalVisible] = useState(false);
  const [savingPlan, setSavingPlan] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);

  const copyToClipboard = async (text: string, messageId: string) => {
    try {
      await Clipboard.setStringAsync(text);
      setCopiedMessageId(messageId);
      // Reset copied state after 2 seconds
      setTimeout(() => setCopiedMessageId(null), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
      Alert.alert('Error', 'Failed to copy to clipboard');
    }
  };

  const fetchHistory = async () => {
    try {
      const history = await coachApi.getHistory();
      setMessages(history);
    } catch (error) {
      console.error('Error fetching chat history:', error);
    } finally {
      setInitialLoading(false);
    }
  };

  const fetchPlans = async () => {
    try {
      const plans = await plansApi.getAll();
      setSavedPlans(plans);
    } catch (error) {
      console.error('Error fetching plans:', error);
    }
  };

  useEffect(() => {
    fetchHistory();
    fetchPlans();
  }, []);

  useEffect(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages]);

  const handleSend = async (text?: string, promptType?: string) => {
    const messageText = text || inputText.trim();
    if (!messageText) return;

    setInputText('');
    setLoading(true);

    const userMessage: ChatMessage = {
      message_id: `temp_${Date.now()}`,
      user_id: '',
      role: 'user',
      content: messageText,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);

    try {
      const response = await coachApi.chat(messageText);
      
      const assistantMessage: ChatMessage = {
        message_id: `msg_${Date.now()}_assistant`,
        user_id: '',
        role: 'assistant',
        content: response.message,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Chat error:', error);
      const errorMessage: ChatMessage = {
        message_id: `temp_${Date.now()}_error`,
        user_id: '',
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleSavePlan = async (message: ChatMessage, planType: 'workout' | 'nutrition' | 'recovery' | 'general') => {
    setSavingPlan(message.message_id);

    // Generate title from first line or first 50 chars
    const firstLine = message.content.split('\n')[0].replace(/[*#]/g, '').trim();
    const title = firstLine.length > 50 ? firstLine.substring(0, 47) + '...' : firstLine;

    try {
      await plansApi.save({
        title,
        plan_type: planType,
        content: message.content,
        source_message_id: message.message_id,
      });
      await fetchPlans();
      Alert.alert('Plan Saved', `Your ${planType} plan has been saved to your collection.`);
    } catch (error) {
      console.error('Error saving plan:', error);
      Alert.alert('Error', 'Failed to save plan. Please try again.');
    } finally {
      setSavingPlan(null);
    }
  };

  const handleDeletePlan = async (planId: string) => {
    Alert.alert('Delete Plan', 'Are you sure you want to delete this plan?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await plansApi.delete(planId);
            await fetchPlans();
          } catch (error) {
            console.error('Error deleting plan:', error);
          }
        },
      },
    ]);
  };

  const handleClearHistory = async () => {
    try {
      await coachApi.clearHistory();
      setMessages([]);
    } catch (error) {
      console.error('Error clearing history:', error);
    }
  };

  const getPlanTypeIcon = (type: string) => {
    switch (type) {
      case 'workout': return 'barbell';
      case 'nutrition': return 'nutrition';
      case 'recovery': return 'bed';
      default: return 'document-text';
    }
  };

  // Check if message contains a comprehensive plan worth saving
  const isComprehensivePlan = (content: string): { isPlan: boolean; type: 'workout' | 'nutrition' | 'recovery' | 'general' } => {
    const lowerContent = content.toLowerCase();
    
    // Workout plan detection - needs exercises with sets/reps/rest details
    const workoutIndicators = [
      /\d+\s*(sets?|x)\s*\d+\s*(reps?|repetitions?)/i,  // "3 sets x 10 reps" or "3x10"
      /sets?:\s*\d+/i,                                    // "Sets: 3"
      /reps?:\s*\d+/i,                                    // "Reps: 10"
      /rest:\s*\d+\s*(sec|min|seconds?|minutes?)/i,      // "Rest: 60 sec"
      /(\d+\s*-\s*\d+)\s*reps?/i,                        // "8-12 reps"
    ];
    
    const hasExerciseStructure = (
      (lowerContent.includes('exercise') || lowerContent.includes('workout')) &&
      workoutIndicators.some(regex => regex.test(content))
    );
    
    // Check for multiple exercises listed (numbered or bulleted)
    const exerciseListPattern = /(\d+\.|•|-)\s*[A-Za-z]+.*(sets?|reps?|x\d)/gi;
    const exerciseMatches = content.match(exerciseListPattern);
    const hasMultipleExercises = exerciseMatches && exerciseMatches.length >= 2;
    
    if (hasExerciseStructure || hasMultipleExercises) {
      return { isPlan: true, type: 'workout' };
    }
    
    // Nutrition plan detection - needs calories/macros with specific numbers
    const nutritionIndicators = [
      /\d+\s*(cal|kcal|calories)/i,                      // "2000 calories"
      /protein:\s*\d+\s*g/i,                              // "Protein: 150g"
      /carbs?:\s*\d+\s*g/i,                               // "Carbs: 200g"
      /fat:\s*\d+\s*g/i,                                  // "Fat: 60g"
      /\d+g\s*(protein|carbs?|fat)/i,                    // "150g protein"
      /macros?/i,                                          // mentions macros
    ];
    
    const hasMacroDetails = nutritionIndicators.filter(regex => regex.test(content)).length >= 2;
    const hasMealStructure = (
      (lowerContent.includes('meal') || lowerContent.includes('breakfast') || 
       lowerContent.includes('lunch') || lowerContent.includes('dinner')) &&
      hasMacroDetails
    );
    
    if (hasMealStructure || (hasMacroDetails && content.length > 300)) {
      return { isPlan: true, type: 'nutrition' };
    }
    
    // Recovery plan detection - needs specific protocols
    const recoveryIndicators = [
      /\d+\s*(hours?|hrs?)\s*(of\s*)?(sleep|rest)/i,     // "8 hours of sleep"
      /\d+\s*(min|minutes?)\s*(of\s*)?(stretching|foam rolling|mobility)/i,
      /recovery\s*(day|protocol|routine)/i,
      /active\s*recovery/i,
    ];
    
    const hasRecoveryDetails = recoveryIndicators.filter(regex => regex.test(content)).length >= 2;
    
    if (hasRecoveryDetails && content.length > 200) {
      return { isPlan: true, type: 'recovery' };
    }
    
    return { isPlan: false, type: 'general' };
  };

  const renderMessage = (message: ChatMessage, index: number) => {
    const isUser = message.role === 'user';
    const isAlreadySaved = savedPlans.some(p => p.source_message_id === message.message_id);
    const planCheck = !isUser ? isComprehensivePlan(message.content) : { isPlan: false, type: 'general' as const };
    const isCopied = copiedMessageId === message.message_id;
    
    return (
      <View key={message.message_id || index} style={styles.messageContainer}>
        <View style={[styles.messageRow, isUser && styles.messageRowUser]}>
          {!isUser && (
            <View style={styles.avatarSmall}>
              <Ionicons name="sparkles" size={14} color={colors.primary} />
            </View>
          )}
          <View style={[styles.messageBubble, isUser ? styles.userBubble : styles.assistantBubble]}>
            <Text style={styles.messageText}>{message.content}</Text>
          </View>
        </View>
        
        {/* Action buttons row */}
        <View style={[styles.messageActions, isUser && styles.messageActionsUser]}>
          {/* Copy Button */}
          <TouchableOpacity
            style={[styles.actionButton, isCopied && styles.actionButtonActive]}
            onPress={() => copyToClipboard(message.content, message.message_id)}
          >
            <Ionicons 
              name={isCopied ? "checkmark" : "copy-outline"} 
              size={14} 
              color={isCopied ? colors.success : colors.textMuted} 
            />
            <Text style={[styles.actionButtonText, isCopied && styles.actionButtonTextActive]}>
              {isCopied ? 'Copied!' : 'Copy'}
            </Text>
          </TouchableOpacity>

          {/* Save Plan Button - only for comprehensive plans */}
          {!isUser && planCheck.isPlan && (
            <TouchableOpacity
              style={[styles.actionButton, isAlreadySaved && styles.actionButtonSaved]}
              onPress={() => !isAlreadySaved && handleSavePlan(message, planCheck.type)}
              disabled={isAlreadySaved || savingPlan === message.message_id}
            >
              {savingPlan === message.message_id ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <>
                  <Ionicons 
                    name={isAlreadySaved ? "checkmark-circle" : "bookmark-outline"} 
                    size={14} 
                    color={isAlreadySaved ? colors.success : colors.primary} 
                  />
                  <Text style={[styles.actionButtonText, isAlreadySaved ? styles.actionButtonTextSaved : styles.actionButtonTextPrimary]}>
                    {isAlreadySaved ? 'Saved' : 'Save Plan'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.coachAvatar}>
            <Ionicons name="sparkles" size={20} color={colors.primary} />
          </View>
          <View>
            <View style={styles.nameRow}>
              <Text style={styles.coachName}>Dr. Marcus Chen</Text>
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>AI</Text>
              </View>
            </View>
            <Text style={styles.coachTitle}>PhD in Biomechanics</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={() => setPlansModalVisible(true)} style={styles.headerButton}>
            <Ionicons name="bookmark" size={18} color={colors.primary} />
            {savedPlans.length > 0 && (
              <View style={styles.badgeCount}>
                <Text style={styles.badgeCountText}>{savedPlans.length}</Text>
              </View>
            )}
          </TouchableOpacity>
          {messages.length > 0 && (
            <TouchableOpacity onPress={handleClearHistory} style={styles.headerButton}>
              <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.chatContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        {/* Chat Area */}
        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
        >
          {initialLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : messages.length === 0 ? (
            /* Empty State */
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>How can I help you today?</Text>
              <Text style={styles.emptySubtitle}>
                Ask me about workouts, nutrition, recovery, or body composition
              </Text>
              
              {/* Quick Prompts as List Items */}
              <View style={styles.promptsList}>
                {QUICK_PROMPTS.map((prompt, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.promptItem}
                    onPress={() => handleSend(prompt.prompt, prompt.type)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.promptIcon}>
                      <Ionicons name={prompt.icon as any} size={18} color={colors.primary} />
                    </View>
                    <Text style={styles.promptText}>{prompt.text}</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            /* Messages */
            <>
              {messages.map(renderMessage)}
              {loading && (
                <View style={styles.typingRow}>
                  <View style={styles.avatarSmall}>
                    <Ionicons name="sparkles" size={14} color={colors.primary} />
                  </View>
                  <View style={styles.typingBubble}>
                    <ActivityIndicator size="small" color={colors.primary} />
                  </View>
                </View>
              )}
            </>
          )}
        </ScrollView>

        {/* Quick Prompts Bar (when chat has messages) */}
        {messages.length > 0 && !loading && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.promptsBar}
            contentContainerStyle={styles.promptsBarContent}
          >
            {QUICK_PROMPTS.map((prompt, index) => (
              <TouchableOpacity
                key={index}
                style={styles.promptPill}
                onPress={() => handleSend(prompt.prompt, prompt.type)}
              >
                <Ionicons name={prompt.icon as any} size={14} color={colors.primary} />
                <Text style={styles.promptPillText}>{prompt.text}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Input Area */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Ask Dr. Chen anything..."
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={500}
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
        <Text style={styles.poweredBy}>Powered by Gemini AI</Text>
      </KeyboardAvoidingView>

      {/* Saved Plans Modal */}
      <Modal
        visible={plansModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setPlansModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Saved Plans</Text>
              <TouchableOpacity onPress={() => setPlansModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.plansList} showsVerticalScrollIndicator={false}>
              {savedPlans.length === 0 ? (
                <View style={styles.emptyPlans}>
                  <Ionicons name="bookmark-outline" size={48} color={colors.textMuted} />
                  <Text style={styles.emptyPlansText}>No saved plans yet</Text>
                  <Text style={styles.emptyPlansSubtext}>
                    Chat with Dr. Chen and tap "Save Plan" on helpful responses
                  </Text>
                </View>
              ) : (
                savedPlans.map((plan) => (
                  <View key={plan.plan_id} style={styles.planCard}>
                    <View style={styles.planHeader}>
                      <View style={[styles.planTypeIcon, { backgroundColor: colors.primary + '20' }]}>
                        <Ionicons name={getPlanTypeIcon(plan.plan_type) as any} size={16} color={colors.primary} />
                      </View>
                      <View style={styles.planInfo}>
                        <Text style={styles.planTitle} numberOfLines={1}>{plan.title}</Text>
                        <Text style={styles.planMeta}>
                          {plan.plan_type.charAt(0).toUpperCase() + plan.plan_type.slice(1)} • {new Date(plan.created_at).toLocaleDateString()}
                        </Text>
                      </View>
                      <TouchableOpacity 
                        style={styles.deleteButton}
                        onPress={() => handleDeletePlan(plan.plan_id)}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.error} />
                      </TouchableOpacity>
                    </View>
                    <Text style={styles.planContent} numberOfLines={3}>{plan.content}</Text>
                  </View>
                ))
              )}
            </ScrollView>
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
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  headerButton: {
    padding: spacing.sm,
    position: 'relative',
  },
  badgeCount: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: colors.primary,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeCountText: {
    fontSize: 10,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  coachAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  coachName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  aiBadge: {
    backgroundColor: colors.success,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  aiBadgeText: {
    fontSize: 9,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  coachTitle: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  chatContainer: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: spacing.md,
    paddingBottom: spacing.lg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.xl * 2,
  },
  emptyState: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  promptsList: {
    gap: spacing.sm,
  },
  promptItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  promptIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primary + '15',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  promptText: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  messageContainer: {
    marginBottom: spacing.sm,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  messageRowUser: {
    justifyContent: 'flex-end',
  },
  avatarSmall: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.xs,
  },
  messageBubble: {
    maxWidth: '78%',
    padding: spacing.md,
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
  messageActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 32,
    marginTop: 6,
    gap: 8,
  },
  messageActionsUser: {
    marginLeft: 0,
    marginRight: 0,
    justifyContent: 'flex-end',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  actionButtonActive: {
    backgroundColor: colors.success + '15',
    borderColor: colors.success + '30',
  },
  actionButtonSaved: {
    backgroundColor: colors.success + '15',
    borderColor: colors.success + '30',
  },
  actionButtonText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  actionButtonTextActive: {
    color: colors.success,
  },
  actionButtonTextPrimary: {
    color: colors.primary,
  },
  actionButtonTextSaved: {
    color: colors.success,
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  typingBubble: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    padding: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  promptsBar: {
    maxHeight: 50,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  promptsBarContent: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  promptPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: spacing.sm,
  },
  promptPillText: {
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
    maxHeight: 100,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
  poweredBy: {
    fontSize: 10,
    color: colors.textMuted,
    textAlign: 'center',
    paddingBottom: spacing.sm,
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
    fontSize: 20,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  plansList: {
    flex: 1,
  },
  emptyPlans: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emptyPlansText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  emptyPlansSubtext: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  planCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  planTypeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  planInfo: {
    flex: 1,
  },
  deleteButton: {
    padding: spacing.sm,
    marginLeft: spacing.sm,
  },
  planTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  planMeta: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  planContent: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
});
