import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../components/AppButton';
import { Backdrop } from '../components/Backdrop';
import { Card } from '../components/Card';
import { Field } from '../components/Field';
import { Floating } from '../components/Floating';
import { authErrorMessage, logIn, register, resetPassword } from '../services/auth';
import { colors, glass, radius, spacing, typography } from '../theme';
import { uiAssets } from '../theme/assets';

type Step = 'welcome' | 'auth';
type Mode = 'login' | 'register';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function PasswordToggle({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
      onPress={onToggle}
      hitSlop={8}
      style={styles.toggle}
    >
      <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.textMuted} />
    </Pressable>
  );
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step>('welcome');
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'register';

  function openAuth(nextMode: Mode) {
    setMode(nextMode);
    setError('');
    setNotice('');
    setConfirm('');
    setStep('auth');
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError('');
    setNotice('');
    setConfirm('');
  }

  async function submit() {
    setError('');
    setNotice('');
    if (!emailPattern.test(email.trim())) {
      setError('Entrez une adresse email valide, par exemple exemple@email.com.');
      return;
    }
    if (password.length < 6) {
      setError('Utilisez au moins 6 caractères pour le mot de passe.');
      return;
    }
    if (isRegister && password !== confirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setBusy(true);
    try {
      if (isRegister) await register(email, password);
      else await logIn(email, password);
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function sendReset() {
    setError('');
    setNotice('');
    if (!emailPattern.test(email.trim())) {
      setError('Entrez d’abord votre adresse email ci-dessus, puis appuyez sur « Mot de passe oublié ? ».');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(email);
      setNotice(`Si un compte existe pour ${email.trim()}, un lien de réinitialisation vient d’être envoyé.`);
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  if (step === 'welcome') {
    return (
      <View
        style={[
          styles.welcomeScreen,
          { paddingTop: insets.top + spacing.xl, paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.md },
        ]}
      >
        <Backdrop intensity="vivid" />
        <View style={styles.welcomeHeader}>
          <View style={styles.logoMark}>
            <Image source={uiAssets.capsule} style={styles.logoCapsule} resizeMode="contain" />
            <Image source={uiAssets.plusBadge} style={styles.logoCross} resizeMode="contain" />
          </View>
          <Text style={styles.brand} accessibilityRole="header">
            Medika
          </Text>
          <Text style={styles.tagline}>Votre allié santé au quotidien</Text>
        </View>

        <View style={styles.heroWrap}>
          <View style={styles.heroDisc} />
          <Floating halo distance={12} duration={4200}>
            <Image source={uiAssets.heroBottle} style={styles.heroBottle} resizeMode="contain" />
          </Floating>
        </View>

        <View style={styles.welcomeActions}>
          <AppButton
            title="Commencer"
            onPress={() => openAuth('register')}
            style={styles.welcomeCta}
          />
          <AppButton
            title="J’ai déjà un compte"
            variant="ghost"
            onPress={() => openAuth('login')}
          />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Backdrop />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.md, paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.md },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.topNav}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retour à l’accueil"
            onPress={() => setStep('welcome')}
            style={({ pressed }) => [styles.backButton, pressed ? styles.backPressed : null]}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.authHero}>
          <View style={styles.authHeroText}>
            <Text style={styles.authTitle} accessibilityRole="header">
              {isRegister ? 'Bienvenue !' : 'Bonjour !'}
            </Text>
            <Text style={styles.authSubtitle}>
              {isRegister ? 'Créez votre compte personnel' : 'Connectez-vous à votre compte'}
            </Text>
          </View>

          <View style={styles.shieldCluster} importantForAccessibility="no-hide-descendants">
            <View style={styles.shieldBadge}>
              <Ionicons name="shield-checkmark" size={44} color={colors.primary} />
            </View>
            <Image source={uiAssets.capsule} style={styles.shieldCapsule} resizeMode="contain" />
          </View>
        </View>

        <Card tone="hero" style={styles.form}>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholder="exemple@email.com"
            returnKeyType="next"
          />
          <Field
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            textContentType={isRegister ? 'newPassword' : 'password'}
            placeholder="Au moins 6 caractères"
            returnKeyType={isRegister ? 'next' : 'go'}
            onSubmitEditing={isRegister ? undefined : submit}
            right={<PasswordToggle visible={showPassword} onToggle={() => setShowPassword((value) => !value)} />}
          />
          {isRegister ? (
            <Field
              label="Confirmer le mot de passe"
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder="Saisissez le mot de passe à nouveau"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          ) : (
            <View style={styles.forgotRow}>
              <Pressable
                accessibilityRole="button"
                onPress={sendReset}
                disabled={busy}
                hitSlop={8}
                style={({ pressed }) => [styles.forgotButton, pressed ? { opacity: 0.7 } : null]}
              >
                <Text style={styles.forgotText}>Mot de passe oublié ?</Text>
              </Pressable>
            </View>
          )}

          {error ? (
            <View style={styles.messageBox} accessibilityLiveRegion="assertive">
              <Ionicons name="alert-circle" size={20} color={colors.missed} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
          {notice ? (
            <View style={[styles.messageBox, styles.noticeBox]} accessibilityLiveRegion="polite">
              <Ionicons name="mail-outline" size={20} color={colors.primaryDeep} />
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          ) : null}

          <AppButton
            title={isRegister ? 'Créer mon compte' : 'Se connecter'}
            onPress={submit}
            loading={busy}
            style={styles.submitButton}
          />
        </Card>

        <View style={styles.switchRow}>
          <Text style={styles.switchHint}>
            {isRegister ? 'Vous avez déjà un compte ?' : 'Vous n’avez pas de compte ?'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => switchMode(isRegister ? 'login' : 'register')}
            hitSlop={8}
          >
            <Text style={styles.switchAction}>{isRegister ? 'Se connecter' : 'Créer un compte'}</Text>
          </Pressable>
        </View>

        <View style={styles.footer}>
          <Ionicons name="shield-checkmark-outline" size={19} color={colors.primaryDeep} />
          <Text style={styles.footerText}>
            Vos traitements et votre historique sont sauvegardés sur votre compte pour tout retrouver si vous changez de
            téléphone.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  welcomeScreen: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  welcomeHeader: {
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  logoMark: {
    width: 78,
    height: 78,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  logoCapsule: {
    width: 68,
    height: 68,
  },
  logoCross: {
    width: 28,
    height: 28,
    position: 'absolute',
    right: 2,
    bottom: 2,
  },
  brand: {
    fontSize: 38,
    lineHeight: 44,
    fontWeight: '800',
    letterSpacing: -1,
    color: colors.primaryDeep,
    textShadowColor: 'rgba(94, 226, 234, 0.65)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 16,
  },
  tagline: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  heroWrap: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    maxHeight: 310,
  },
  // A frosted glass disc the bottle hovers in front of.
  heroDisc: {
    position: 'absolute',
    width: 250,
    height: 250,
    borderRadius: 125,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    backgroundColor: 'rgba(255, 255, 255, 0.38)',
    backgroundImage:
      'radial-gradient(circle at 30% 22%, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0.25) 45%, rgba(127, 214, 242, 0.20) 100%)',
    boxShadow:
      '0px 30px 60px -20px rgba(8, 92, 104, 0.35), inset 0px 2px 0px rgba(255, 255, 255, 1), inset 0px -10px 24px rgba(25, 194, 201, 0.18)',
  },
  heroBottle: {
    width: 256,
    height: 256,
  },
  welcomeActions: {
    width: '100%',
    maxWidth: 480,
    gap: spacing.sm,
  },
  welcomeCta: {
    borderRadius: radius.pill,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.card,
  },
  backPressed: {
    backgroundColor: colors.glassPressed,
  },
  authHero: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  authHeroText: {
    flex: 1,
    gap: spacing.xs,
  },
  authTitle: {
    ...typography.display,
    fontSize: 32,
  },
  authSubtitle: {
    ...typography.body,
    color: colors.textMuted,
  },
  shieldCluster: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shieldBadge: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    ...glass.orb,
  },
  shieldCapsule: {
    width: 38,
    height: 38,
    position: 'absolute',
    right: -4,
    bottom: -2,
  },
  form: {
    gap: spacing.md,
  },
  toggle: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -spacing.xs,
  },
  forgotButton: {
    paddingVertical: 4,
  },
  forgotText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
  messageBox: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.missedSoft,
  },
  errorText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    color: colors.missed,
  },
  noticeBox: {
    backgroundColor: colors.primarySoft,
  },
  noticeText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    color: colors.primaryDeep,
  },
  submitButton: {
    marginTop: spacing.xs,
    borderRadius: radius.pill,
  },
  switchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  switchHint: {
    ...typography.caption,
    fontSize: 15,
  },
  switchAction: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    ...glass.subtle,
    marginTop: 'auto',
  },
  footerText: {
    ...typography.caption,
    flex: 1,
  },
});
