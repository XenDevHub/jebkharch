import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Clipboard,
  Share,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useQueryClient } from '@tanstack/react-query';
import { colors, spacing, typography, borderRadius } from '../theme/designSystem';
import { api } from '../api/client';
import { QUERY_KEYS } from '../hooks/useAppData';

export default function ReferralScreen({ navigation }: any) {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(true);
  const [referralData, setReferralData] = useState<any>(null);
  const [friendCode, setFriendCode] = useState('');
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    fetchReferral();
  }, []);

  const fetchReferral = async () => {
    try {
      const res = await api.referral.getMyCode();
      setReferralData(res.data);
    } catch (e) {
      console.log('Error fetching referral code', e);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCode = () => {
    const code = referralData?.code;
    if (!code) return;
    Clipboard.setString(code);
    Alert.alert('Copied! ✅', `Your referral code "${code}" has been copied to clipboard.`);
  };

  const handleShareCode = async () => {
    const code = referralData?.code;
    if (!code) return;
    const bonus = referralData?.bonusPerReferral ?? 5;
    try {
      await Share.share({
        message: `🎉 Join JebKharch & earn real cash playing quizzes!\n\nUse my referral code: ${code} to get ${bonus} FREE bonus coins!\n\nDownload now: https://jaibkharch.com`,
      });
    } catch (e) {
      console.log('Error sharing referral code', e);
    }
  };

  const handleApplyCode = async () => {
    const clean = friendCode.trim().toUpperCase();
    if (!clean || clean.length < 4) {
      Alert.alert('Invalid Code', 'Please enter a valid referral code.');
      return;
    }

    setApplying(true);
    try {
      const deviceId = Constants.installationId || undefined;
      const res = await api.referral.applyCode(clean, deviceId);
      Alert.alert('Success! 🎉', res.data?.message || 'Referral code applied! Bonus coins added.');
      setFriendCode('');
      await Promise.all([
        fetchReferral(),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.walletBalance }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile }),
      ]);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not apply referral code. Please check and try again.';
      Alert.alert('Error', msg);
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const bonusPerReferral = referralData?.bonusPerReferral ?? 5;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="chevron-back" size={24} color={colors.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Refer & Earn</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Invite Friends, Get Free Coins!</Text>
          <Text style={styles.cardDesc}>
            Share your code. When a friend signs up or applies it, you both get {bonusPerReferral} bonus coins instantly!
          </Text>

          <View style={styles.codeBox}>
            <Text style={styles.codeText}>{referralData?.code || 'UNAVAILABLE'}</Text>
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.copyBtn} onPress={handleCopyCode} activeOpacity={0.85}>
              <Ionicons name="copy-outline" size={18} color={colors.onPrimary} />
              <Text style={styles.shareBtnText}>Copy Code</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.shareBtn} onPress={handleShareCode} activeOpacity={0.85}>
              <Ionicons name="share-social-outline" size={18} color={colors.white} />
              <Text style={styles.shareBtnOutlineText}>Share</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{referralData?.totalReferrals || 0}</Text>
            <Text style={styles.statLabel}>Friends Invited</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{referralData?.totalRewardEarned || 0}</Text>
            <Text style={styles.statLabel}>Coins Earned</Text>
          </View>
        </View>

        {/* Apply Friend's Referral Code */}
        {referralData?.alreadyReferred ? (
          <View style={styles.appliedCard}>
            <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
            <Text style={styles.appliedText}>
              You have already claimed a friend's referral bonus!
            </Text>
          </View>
        ) : (
          <View style={styles.applyCard}>
            <Text style={styles.applyTitle}>Have a Friend's Code?</Text>
            <Text style={styles.applyDesc}>
              Enter their referral code below to claim {bonusPerReferral} bonus coins right now.
            </Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="e.g. JEB45892"
                placeholderTextColor={colors.onSurfaceMuted}
                value={friendCode}
                onChangeText={(t) => setFriendCode(t.toUpperCase())}
                autoCapitalize="characters"
                maxLength={20}
              />
              <TouchableOpacity
                style={[styles.applyBtn, (!friendCode.trim() || applying) && { opacity: 0.6 }]}
                onPress={handleApplyCode}
                disabled={!friendCode.trim() || applying}
                activeOpacity={0.85}
              >
                {applying ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  <Text style={styles.applyBtnText}>Apply</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 50, paddingHorizontal: spacing.md, paddingBottom: spacing.md,
    backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.glassBorder,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center', borderRadius: 20, backgroundColor: colors.surfaceCard },
  headerTitle: { ...typography.headlineSm, color: colors.white },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: 60 },
  card: {
    backgroundColor: colors.surfaceCard, padding: spacing.lg, borderRadius: borderRadius.xl,
    borderWidth: 1, borderColor: colors.glassBorder, alignItems: 'center',
  },
  cardTitle: { ...typography.headlineSm, color: colors.white, marginBottom: spacing.xs, textAlign: 'center' },
  cardDesc: { ...typography.bodyMd, color: colors.onSurfaceVariant, textAlign: 'center', marginBottom: spacing.lg },
  codeBox: {
    backgroundColor: `${colors.primary}15`, paddingHorizontal: 30, paddingVertical: 15,
    borderRadius: borderRadius.md, borderWidth: 1, borderColor: `${colors.primary}40`,
    marginBottom: spacing.md,
  },
  codeText: { ...typography.displaySm, color: colors.primary, letterSpacing: 2 },
  actionRow: { flexDirection: 'row', gap: spacing.sm },
  copyBtn: {
    backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 12, borderRadius: borderRadius.pill, gap: 8,
  },
  shareBtn: {
    backgroundColor: colors.surfaceVariant, flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 12, borderRadius: borderRadius.pill, gap: 8,
    borderWidth: 1, borderColor: colors.glassBorderBright,
  },
  shareBtnText: { ...typography.labelMd, color: colors.onPrimary },
  shareBtnOutlineText: { ...typography.labelMd, color: colors.white },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  statCard: {
    flex: 1, backgroundColor: colors.surfaceCard, padding: spacing.md,
    borderRadius: borderRadius.lg, borderWidth: 1, borderColor: colors.glassBorder, alignItems: 'center',
  },
  statValue: { ...typography.headlineMd, color: colors.secondary },
  statLabel: { ...typography.labelSm, color: colors.onSurfaceVariant, marginTop: 4 },
  appliedCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: `${colors.primary}15`, padding: spacing.md,
    borderRadius: borderRadius.lg, borderWidth: 1, borderColor: `${colors.primary}40`,
  },
  appliedText: { ...typography.bodyMd, color: colors.primary, flex: 1 },
  applyCard: {
    backgroundColor: colors.surfaceCard, padding: spacing.lg,
    borderRadius: borderRadius.xl, borderWidth: 1, borderColor: colors.glassBorder,
  },
  applyTitle: { ...typography.labelLg, color: colors.white, marginBottom: 4 },
  applyDesc: { ...typography.bodySm, color: colors.onSurfaceVariant, marginBottom: spacing.md },
  inputRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  input: {
    flex: 1, backgroundColor: colors.surface, color: colors.white,
    paddingHorizontal: spacing.md, paddingVertical: 12, borderRadius: borderRadius.md,
    borderWidth: 1, borderColor: colors.glassBorderBright, ...typography.labelLg, letterSpacing: 1,
  },
  applyBtn: {
    backgroundColor: colors.primary, paddingHorizontal: 20, paddingVertical: 13,
    borderRadius: borderRadius.md, justifyContent: 'center', alignItems: 'center',
  },
  applyBtnText: { ...typography.labelMd, color: colors.onPrimary, fontWeight: '700' },
});
