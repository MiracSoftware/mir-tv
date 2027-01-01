// Ayarlar: TMDB anahtarı ve güncellemeler.
import { useState } from 'react';
import { Alert, Linking, Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { Sheet } from '../kit/common';
import { ActionButton } from '../kit/controls';
import { colors, type } from '../theme';
import { saveKey } from '../tmdb';
import { addSource, VERSION } from '../update';

export function Settings(props: {
  tmdbKey: string;
  onKey: (key: string) => void;
  onCheckUpdate: () => void;
  onClose: () => void;
}) {
  const [key, setKey] = useState(props.tmdbKey);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await saveKey(key);
      props.onKey(key.trim());
      Alert.alert(key.trim() ? 'Anahtar kaydedildi' : 'Anahtar silindi');
    } catch {
      Alert.alert('Anahtar doğrulanamadı', 'Anahtarı ve bağlantını kontrol et.');
    }
    setBusy(false);
  };

  return (
    <Sheet onClose={props.onClose}>
      <View style={styles.body}>
        <Text style={type.title}>Ayarlar</Text>

        <View style={styles.group}>
          <Text style={type.heading}>Film kataloğu</Text>
          <Text style={type.note}>
            themoviedb.org'da ücretsiz hesap aç, Ayarlar › API bölümünden anahtarını al ve buraya yapıştır.
            Anahtar yalnızca bu telefonda saklanır.
          </Text>
          <TextInput
            value={key}
            onChangeText={setKey}
            placeholder="TMDB anahtarı"
            placeholderTextColor={colors.mute}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            keyboardAppearance="dark"
            style={styles.input}
          />
          <ActionButton primary wide label={busy ? 'Deneniyor…' : 'Kaydet'} onPress={() => !busy && save()} />
          <ActionButton
            wide
            label="Anahtar sayfasını aç"
            onPress={() => Linking.openURL('https://www.themoviedb.org/settings/api')}
          />
        </View>

        <View style={styles.group}>
          <Text style={type.heading}>Güncelleme</Text>
          <Text style={type.note}>Sürüm {VERSION}. Yeni sürümler GitHub'dan denetlenir.</Text>
          <ActionButton wide label="Şimdi denetle" onPress={props.onCheckUpdate} />
          {Platform.OS === 'ios' && (
            <>
              <Text style={type.note}>
                iPhone uygulamaları kendini kuramaz. SideStore kuruluysa güncelleme tek dokunuşla ona gönderilir;
                kaynağı da eklersen SideStore yeni sürümleri kendisi gösterir.
              </Text>
              <ActionButton wide label="Kaynağı SideStore'a ekle" onPress={addSource} />
            </>
          )}
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 28 },
  group: { gap: 12 },
  input: {
    backgroundColor: colors.surface2,
    color: colors.ink,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
});
