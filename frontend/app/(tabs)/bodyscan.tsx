import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Image,
  RefreshControl,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Card } from '../../src/components/Card';
import { Button } from '../../src/components/Button';
import { QualityBadge } from '../../src/components/QualityBadge';
import { bodyScanApi } from '../../src/services/api';
import { useAuthStore } from '../../src/stores/authStore';
import { colors, spacing, borderRadius, typography } from '../../src/constants/theme';
import { BodyScan } from '../../src/types';

export default function BodyScanScreen() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'current' | 'history'>('current');
  const [latestScan, setLatestScan] = useState<BodyScan | null>(null);
  const [scanHistory, setScanHistory] = useState<BodyScan[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  
  // AI Scan Modal
  const [aiModalVisible, setAiModalVisible] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [weight, setWeight] = useState(user?.weight_kg?.toString() || '');
  const [analyzing, setAnalyzing] = useState(false);
  const [scanResult, setScanResult] = useState<BodyScan | null>(null);
  
  // Navy Formula Modal
  const [navyModalVisible, setNavyModalVisible] = useState(false);
  const [waist, setWaist] = useState('');
  const [neck, setNeck] = useState('');
  const [hip, setHip] = useState('');
  const [navyLoading, setNavyLoading] = useState(false);

  const fetchData = async () => {
    try {
      const [latest, history] = await Promise.all([
        bodyScanApi.getLatest().catch(() => null),
        bodyScanApi.getAll().catch(() => []),
      ]);
      setLatestScan(latest);
      setScanHistory(history);
    } catch (error) {
      console.error('Error fetching scans:', error);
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

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please grant camera roll permissions');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setSelectedImage(result.assets[0].base64);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please grant camera permissions');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [3, 4],
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setSelectedImage(result.assets[0].base64);
    }
  };

  const handleAIScan = async () => {
    if (!selectedImage) {
      Alert.alert('Error', 'Please select an image');
      return;
    }
    if (!weight) {
      Alert.alert('Error', 'Please enter your weight');
      return;
    }

    setAnalyzing(true);
    try {
      const result = await bodyScanApi.aiScan(selectedImage, parseFloat(weight));
      setScanResult(result);
      await fetchData();
    } catch (error: any) {
      console.error('AI scan error:', error);
      Alert.alert('Analysis Failed', error.response?.data?.detail || 'Please try again');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleNavyScan = async () => {
    if (!waist || !neck) {
      Alert.alert('Error', 'Please enter waist and neck measurements');
      return;
    }
    if (user?.gender?.toLowerCase() === 'female' && !hip) {
      Alert.alert('Error', 'Hip measurement is required for females');
      return;
    }

    setNavyLoading(true);
    try {
      await bodyScanApi.navyScan({
        waist_cm: parseFloat(waist),
        neck_cm: parseFloat(neck),
        hip_cm: hip ? parseFloat(hip) : undefined,
        height_cm: user?.height_cm || 170,
        gender: user?.gender || 'male',
      });
      setNavyModalVisible(false);
      setWaist('');
      setNeck('');
      setHip('');
      await fetchData();
      Alert.alert('Success', 'Body composition calculated!');
    } catch (error: any) {
      console.error('Navy scan error:', error);
      Alert.alert('Error', error.response?.data?.detail || 'Calculation failed');
    } finally {
      setNavyLoading(false);
    }
  };

  const resetAIModal = () => {
    setSelectedImage(null);
    setScanResult(null);
    setAiModalVisible(false);
  };

  const getBodyFatCategory = (bf: number, gender: string): string => {
    const isMale = gender?.toLowerCase() === 'male';
    if (isMale) {
      if (bf < 6) return 'Essential';
      if (bf < 14) return 'Athletes';
      if (bf < 18) return 'Fitness';
      if (bf < 25) return 'Average';
      return 'Obese';
    } else {
      if (bf < 14) return 'Essential';
      if (bf < 21) return 'Athletes';
      if (bf < 25) return 'Fitness';
      if (bf < 32) return 'Average';
      return 'Obese';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Body Analysis</Text>
          <Text style={styles.subtitle}>
            {latestScan ? `Last scan: ${new Date(latestScan.created_at).toLocaleDateString()}` : 'No scans yet'}
          </Text>
        </View>
      </View>

      {/* Tab Toggle */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'current' && styles.tabActive]}
          onPress={() => setActiveTab('current')}
        >
          <Text style={[styles.tabText, activeTab === 'current' && styles.tabTextActive]}>
            Current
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
            {/* Latest Scan Result */}
            {latestScan && (
              <Card style={styles.resultCard}>
                <View style={styles.resultHeader}>
                  <Text style={styles.sectionTitle}>Body Composition</Text>
                  <QualityBadge grade={latestScan.quality_grade} />
                </View>
                
                <View style={styles.mainStats}>
                  <View style={styles.mainStat}>
                    <Text style={styles.mainStatValue}>{latestScan.body_fat_percentage}%</Text>
                    <Text style={styles.mainStatLabel}>Body Fat</Text>
                    <Text style={styles.mainStatCategory}>
                      {getBodyFatCategory(latestScan.body_fat_percentage, user?.gender || 'male')}
                    </Text>
                  </View>
                  <View style={styles.statsDivider} />
                  <View style={styles.sideStats}>
                    <View style={styles.sideStat}>
                      <Text style={styles.sideStatValue}>{latestScan.lean_mass_kg} kg</Text>
                      <Text style={styles.sideStatLabel}>Lean Mass</Text>
                    </View>
                    <View style={styles.sideStat}>
                      <Text style={styles.sideStatValue}>{latestScan.fat_mass_kg} kg</Text>
                      <Text style={styles.sideStatLabel}>Fat Mass</Text>
                    </View>
                  </View>
                </View>

                {/* Body Fat Range Indicator */}
                <View style={styles.rangeContainer}>
                  <View style={styles.rangeBar}>
                    <View
                      style={[
                        styles.rangeIndicator,
                        { left: `${Math.min(Math.max(latestScan.body_fat_percentage, 5), 40) * 2}%` },
                      ]}
                    />
                  </View>
                  <View style={styles.rangeLabels}>
                    <Text style={styles.rangeLabel}>5%</Text>
                    <Text style={styles.rangeLabel}>20%</Text>
                    <Text style={styles.rangeLabel}>35%</Text>
                  </View>
                </View>

                {/* Confidence */}
                <View style={styles.confidenceRow}>
                  <Ionicons name="shield-checkmark" size={16} color={colors.success} />
                  <Text style={styles.confidenceText}>
                    {Math.round(latestScan.confidence * 100)}% confidence • {latestScan.scan_method.toUpperCase()} scan
                  </Text>
                </View>
              </Card>
            )}

            {/* AI Insight */}
            {latestScan?.recommendations && latestScan.recommendations.length > 0 && (
              <Card style={styles.insightCard}>
                <View style={styles.insightHeader}>
                  <Ionicons name="sparkles" size={20} color={colors.primary} />
                  <Text style={styles.insightTitle}>Dr. Chen's Insights</Text>
                </View>
                {latestScan.recommendations.map((rec, index) => (
                  <View key={index} style={styles.insightItem}>
                    <Ionicons name="chevron-forward" size={14} color={colors.primary} />
                    <Text style={styles.insightText}>{rec}</Text>
                  </View>
                ))}
              </Card>
            )}

            {/* Scan Options */}
            <Text style={styles.sectionTitle}>New Scan</Text>
            <View style={styles.scanOptions}>
              <TouchableOpacity style={styles.scanOption} onPress={() => setAiModalVisible(true)}>
                <View style={[styles.scanOptionIcon, { backgroundColor: colors.primary + '20' }]}>
                  <Ionicons name="camera" size={28} color={colors.primary} />
                </View>
                <Text style={styles.scanOptionTitle}>AI Body Scan</Text>
                <Text style={styles.scanOptionDesc}>Photo-based analysis</Text>
                <View style={styles.scanOptionBadge}>
                  <Text style={styles.scanOptionBadgeText}>Ready</Text>
                </View>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.scanOption} onPress={() => setNavyModalVisible(true)}>
                <View style={[styles.scanOptionIcon, { backgroundColor: colors.info + '20' }]}>
                  <Ionicons name="calculator" size={28} color={colors.info} />
                </View>
                <Text style={styles.scanOptionTitle}>Navy Formula</Text>
                <Text style={styles.scanOptionDesc}>Measurement-based</Text>
                <View style={[styles.scanOptionBadge, { backgroundColor: colors.info + '20' }]}>
                  <Text style={[styles.scanOptionBadgeText, { color: colors.info }]}>Available</Text>
                </View>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          /* History Tab */
          <>
            {scanHistory.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="analytics-outline" size={64} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>No Scan History</Text>
                <Text style={styles.emptyText}>Your scan history will appear here</Text>
              </View>
            ) : (
              scanHistory.map((scan) => (
                <Card key={scan.scan_id} style={styles.historyCard}>
                  <View style={styles.historyHeader}>
                    <View>
                      <Text style={styles.historyDate}>
                        {new Date(scan.created_at).toLocaleDateString()}
                      </Text>
                      <Text style={styles.historyMethod}>{scan.scan_method.toUpperCase()}</Text>
                    </View>
                    <QualityBadge grade={scan.quality_grade} size="sm" />
                  </View>
                  <View style={styles.historyStats}>
                    <View style={styles.historyStat}>
                      <Text style={styles.historyStatValue}>{scan.body_fat_percentage}%</Text>
                      <Text style={styles.historyStatLabel}>Body Fat</Text>
                    </View>
                    <View style={styles.historyStat}>
                      <Text style={styles.historyStatValue}>{scan.lean_mass_kg} kg</Text>
                      <Text style={styles.historyStatLabel}>Lean</Text>
                    </View>
                    <View style={styles.historyStat}>
                      <Text style={styles.historyStatValue}>{scan.fat_mass_kg} kg</Text>
                      <Text style={styles.historyStatLabel}>Fat</Text>
                    </View>
                  </View>
                </Card>
              ))
            )}
          </>
        )}
      </ScrollView>

      {/* AI Scan Modal */}
      <Modal
        visible={aiModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={resetAIModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>AI Body Scan</Text>
              <TouchableOpacity onPress={resetAIModal}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {!scanResult ? (
                <>
                  {/* Photo Guidelines */}
                  <Card style={styles.guidelinesCard}>
                    <Ionicons name="information-circle" size={20} color={colors.info} />
                    <Text style={styles.guidelinesText}>
                      Stand in a well-lit area, wear form-fitting clothes, and capture a full-body front view for best results.
                    </Text>
                  </Card>

                  {/* Weight Input */}
                  <Text style={styles.inputLabel}>Current Weight (kg)</Text>
                  <TextInput
                    style={styles.input}
                    value={weight}
                    onChangeText={setWeight}
                    placeholder="e.g., 75"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="decimal-pad"
                  />

                  {/* Image Upload */}
                  {selectedImage ? (
                    <View style={styles.imagePreview}>
                      <Image
                        source={{ uri: `data:image/jpeg;base64,${selectedImage}` }}
                        style={styles.previewImage}
                      />
                      <TouchableOpacity
                        style={styles.removeImage}
                        onPress={() => setSelectedImage(null)}
                      >
                        <Ionicons name="close-circle" size={32} color={colors.error} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.uploadArea}>
                      <TouchableOpacity style={styles.uploadButton} onPress={takePhoto}>
                        <Ionicons name="camera" size={32} color={colors.primary} />
                        <Text style={styles.uploadText}>Take Photo</Text>
                      </TouchableOpacity>
                      <View style={styles.uploadDivider}>
                        <Text style={styles.uploadDividerText}>or</Text>
                      </View>
                      <TouchableOpacity style={styles.uploadButton} onPress={pickImage}>
                        <Ionicons name="images" size={32} color={colors.primary} />
                        <Text style={styles.uploadText}>Choose from Gallery</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <Button
                    title={analyzing ? 'Analyzing...' : 'Analyze Photo'}
                    onPress={handleAIScan}
                    loading={analyzing}
                    disabled={!selectedImage || !weight}
                    style={{ marginTop: spacing.lg }}
                  />
                </>
              ) : (
                /* Scan Results */
                <>
                  <View style={styles.resultDisplay}>
                    <View style={styles.resultBadge}>
                      <QualityBadge grade={scanResult.quality_grade} />
                    </View>
                    <Text style={styles.resultBfValue}>{scanResult.body_fat_percentage}%</Text>
                    <Text style={styles.resultBfLabel}>Body Fat Percentage</Text>
                    
                    <View style={styles.resultMasses}>
                      <View style={styles.resultMass}>
                        <Text style={styles.resultMassValue}>{scanResult.lean_mass_kg} kg</Text>
                        <Text style={styles.resultMassLabel}>Lean Mass</Text>
                      </View>
                      <View style={styles.resultMass}>
                        <Text style={styles.resultMassValue}>{scanResult.fat_mass_kg} kg</Text>
                        <Text style={styles.resultMassLabel}>Fat Mass</Text>
                      </View>
                    </View>

                    <View style={styles.resultConfidence}>
                      <Text style={styles.resultConfidenceText}>
                        Confidence: {Math.round(scanResult.confidence * 100)}%
                      </Text>
                    </View>
                  </View>

                  <Button
                    title="Done"
                    onPress={resetAIModal}
                    style={{ marginTop: spacing.lg }}
                  />
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Navy Formula Modal */}
      <Modal
        visible={navyModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setNavyModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Navy Formula</Text>
              <TouchableOpacity onPress={() => setNavyModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <Card style={styles.guidelinesCard}>
              <Ionicons name="information-circle" size={20} color={colors.info} />
              <Text style={styles.guidelinesText}>
                Measure at the narrowest point for waist, widest point for hips, and mid-neck.
              </Text>
            </Card>

            <Text style={styles.inputLabel}>Waist (cm)</Text>
            <TextInput
              style={styles.input}
              value={waist}
              onChangeText={setWaist}
              placeholder="Measured at navel level"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
            />

            <Text style={styles.inputLabel}>Neck (cm)</Text>
            <TextInput
              style={styles.input}
              value={neck}
              onChangeText={setNeck}
              placeholder="Measured at narrowest point"
              placeholderTextColor={colors.textMuted}
              keyboardType="decimal-pad"
            />

            {user?.gender?.toLowerCase() !== 'male' && (
              <>
                <Text style={styles.inputLabel}>Hip (cm) *Required for females</Text>
                <TextInput
                  style={styles.input}
                  value={hip}
                  onChangeText={setHip}
                  placeholder="Measured at widest point"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="decimal-pad"
                />
              </>
            )}

            <Button
              title="Calculate"
              onPress={handleNavyScan}
              loading={navyLoading}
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
  sectionTitle: {
    ...typography.h2,
    color: colors.textPrimary,
    marginBottom: spacing.md,
    marginTop: spacing.md,
  },
  resultCard: {
    marginBottom: spacing.md,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  mainStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mainStat: {
    flex: 1,
    alignItems: 'center',
  },
  mainStatValue: {
    fontSize: 42,
    fontWeight: '700',
    color: colors.primary,
  },
  mainStatLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  mainStatCategory: {
    ...typography.small,
    color: colors.success,
    marginTop: spacing.xs,
  },
  statsDivider: {
    width: 1,
    height: 60,
    backgroundColor: colors.border,
    marginHorizontal: spacing.md,
  },
  sideStats: {
    flex: 1,
    gap: spacing.md,
  },
  sideStat: {},
  sideStatValue: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  sideStatLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  rangeContainer: {
    marginTop: spacing.lg,
  },
  rangeBar: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
    overflow: 'visible',
  },
  rangeIndicator: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.primary,
    top: -4,
    marginLeft: -8,
  },
  rangeLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  rangeLabel: {
    ...typography.small,
    color: colors.textMuted,
  },
  confidenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  confidenceText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  insightCard: {
    marginBottom: spacing.md,
    backgroundColor: colors.primary + '10',
    borderColor: colors.primary + '30',
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  insightTitle: {
    ...typography.h3,
    color: colors.primary,
  },
  insightItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  insightText: {
    ...typography.body,
    color: colors.textSecondary,
    flex: 1,
  },
  scanOptions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  scanOption: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    alignItems: 'center',
  },
  scanOptionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  scanOptionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  scanOptionDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  scanOptionBadge: {
    backgroundColor: colors.success + '20',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  scanOptionBadgeText: {
    ...typography.small,
    color: colors.success,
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
  historyCard: {
    marginBottom: spacing.md,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  historyDate: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  historyMethod: {
    ...typography.small,
    color: colors.textMuted,
  },
  historyStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  historyStat: {
    alignItems: 'center',
  },
  historyStatValue: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  historyStatLabel: {
    ...typography.caption,
    color: colors.textSecondary,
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
    maxHeight: '90%',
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
  guidelinesCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.info + '10',
    borderColor: colors.info + '30',
    marginBottom: spacing.lg,
  },
  guidelinesText: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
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
  uploadArea: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    alignItems: 'center',
  },
  uploadButton: {
    alignItems: 'center',
    padding: spacing.md,
  },
  uploadText: {
    ...typography.body,
    color: colors.primary,
    marginTop: spacing.sm,
  },
  uploadDivider: {
    paddingVertical: spacing.sm,
  },
  uploadDividerText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  imagePreview: {
    position: 'relative',
    alignItems: 'center',
  },
  previewImage: {
    width: 200,
    height: 267,
    borderRadius: borderRadius.md,
  },
  removeImage: {
    position: 'absolute',
    top: -10,
    right: '25%',
  },
  resultDisplay: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  resultBadge: {
    marginBottom: spacing.md,
  },
  resultBfValue: {
    fontSize: 64,
    fontWeight: '700',
    color: colors.primary,
  },
  resultBfLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  resultMasses: {
    flexDirection: 'row',
    gap: spacing.xl,
    marginTop: spacing.lg,
  },
  resultMass: {
    alignItems: 'center',
  },
  resultMassValue: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  resultMassLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  resultConfidence: {
    marginTop: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.success + '20',
    borderRadius: borderRadius.full,
  },
  resultConfidenceText: {
    ...typography.caption,
    color: colors.success,
  },
});
