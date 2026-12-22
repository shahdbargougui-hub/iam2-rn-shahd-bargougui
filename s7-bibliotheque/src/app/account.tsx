import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '@/features/auth/AuthContext';
import { authErrorMessage } from '@/features/auth/authErrors';

export default function AccountScreen() {
  const { user, available, signIn, signUp, signOut } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setPassword('');
    } catch (e) {
      setError(authErrorMessage(e));
    }
    setBusy(false);
  }

  if (!available) {
    return (
      <View style={styles.container}>
        <Text style={styles.text}>
          Firebase n’est pas configuré (fichier .env). Vos livres sont enregistrés sur ce téléphone
          uniquement.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {user ? (
        <>
          <Text style={styles.text}>Connecté : {user.email}</Text>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => run(signOut)}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Se déconnecter</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={styles.text}>
            Connectez-vous pour retrouver vos livres sur tous vos appareils.
          </Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="E-mail"
            placeholderTextColor="#6b7280"
            accessibilityLabel="E-mail"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            style={styles.input}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Mot de passe"
            placeholderTextColor="#6b7280"
            accessibilityLabel="Mot de passe"
            secureTextEntry
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => run(() => signIn(email.trim(), password))}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Se connecter</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => run(() => signUp(email.trim(), password))}
            style={styles.secondary}
          >
            <Text style={styles.secondaryText}>Créer un compte</Text>
          </Pressable>
        </>
      )}
      {error !== null && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12, backgroundColor: '#ffffff' },
  text: { fontSize: 16, color: '#111827' },
  input: { padding: 12, borderWidth: 1, borderColor: '#9ca3af', borderRadius: 8, fontSize: 16, color: '#111827' },
  button: { padding: 14, borderRadius: 8, alignItems: 'center', backgroundColor: '#1d4ed8' },
  buttonText: { color: '#ffffff', fontWeight: '600' },
  secondary: { padding: 14, alignItems: 'center' },
  secondaryText: { color: '#1d4ed8', fontWeight: '600' },
  error: { color: '#991b1b' },
});
