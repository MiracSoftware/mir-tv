// Ortak görünüm parçaları: basınca tepki veren kutu, kapak, satır, başlık ve yerel sayfa.
import { Image } from 'expo-image';
import { ReactNode, useRef } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { colors, space, type } from '../theme';
import { ActionButton } from './controls';
import { useReduceMotion, useScreenInsets } from './insets';

type PressProps = {
  onPress: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  label?: string;
};

/** Parmak değer değmez küçülür, bırakınca yaylanarak döner. */
export function Press(props: PressProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const still = useReduceMotion();
  const to = (value: number) =>
    Animated.spring(scale, { toValue: value, speed: 40, bounciness: 0, useNativeDriver: true }).start();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      onLongPress={props.onLongPress}
      onPressIn={() => !still && to(0.96)}
      onPressOut={() => to(1)}
      style={props.style}>
      <Animated.View style={{ transform: [{ scale }] }}>{props.children}</Animated.View>
    </Pressable>
  );
}

/** Kapak resmi ve altında ad. */
export function Poster(props: {
  name: string;
  image?: string;
  info?: string;
  ratio: number;
  permille?: number;
  badge?: string;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  return (
    <Press onPress={props.onPress} onLongPress={props.onLongPress} label={props.name}>
      <View style={[styles.frame, { aspectRatio: props.ratio }]}>
        <Image source={props.image} recyclingKey={props.image} style={StyleSheet.absoluteFill} contentFit="cover" />
        {!!props.badge && <Text style={styles.badge}>{props.badge}</Text>}
        {props.permille !== undefined && (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${props.permille / 10}%` }]} />
          </View>
        )}
      </View>
      <Text numberOfLines={1} style={styles.posterName}>
        {props.name}
      </Text>
      {!!props.info && <Text numberOfLines={1} style={type.note}>{props.info}</Text>}
    </Press>
  );
}

/** Küçük resimli liste satırı. */
export function Row(props: {
  name: string;
  info?: string;
  image?: string;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  return (
    <Press onPress={props.onPress} onLongPress={props.onLongPress} label={props.name}>
      <View style={styles.row}>
        <Image source={props.image} recyclingKey={props.image} style={styles.rowImage} />
        <View style={styles.rowText}>
          <Text numberOfLines={2} style={type.name}>
            {props.name}
          </Text>
          {!!props.info && <Text style={type.note}>{props.info}</Text>}
        </View>
      </View>
    </Press>
  );
}

/** Boş ya da henüz hazır olmayan bölüm için kısa açıklama ve tek eylem. */
export function Empty(props: { text: string; action?: string; onPress?: () => void }) {
  return (
    <View style={styles.empty}>
      <Text style={[type.note, styles.center]}>{props.text}</Text>
      {props.action && props.onPress && <ActionButton primary label={props.action} onPress={props.onPress} />}
    </View>
  );
}

/** Sistemin kendi sayfa geçişi: iPhone'da aşağı çekerek, Android'de geri ile kapanır. */
export function Sheet(props: { onClose: () => void; children: ReactNode }) {
  const insets = useScreenInsets();
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="pageSheet"
      allowSwipeDismissal
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={props.onClose}>
      <View style={styles.sheet}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{
            padding: space,
            paddingTop: Platform.OS === 'ios' ? space : insets.top + 8,
            paddingBottom: insets.bottom + 32,
          }}>
          <View style={styles.close}>
            <ActionButton label="Kapat" onPress={props.onClose} />
          </View>
          {props.children}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surface },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.65)',
    color: colors.ink,
    fontSize: 11,
    fontWeight: '600',
  },
  track: { position: 'absolute', left: 8, right: 8, bottom: 8, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)' },
  fill: { height: 3, borderRadius: 2, backgroundColor: colors.accent },
  posterName: { ...type.name, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  rowImage: { width: 112, height: 63, borderRadius: 10, backgroundColor: colors.surface },
  rowText: { flex: 1, marginLeft: 14, gap: 2 },
  empty: { alignItems: 'center', gap: 16, paddingVertical: 40, paddingHorizontal: 24 },
  center: { textAlign: 'center' },
  sheet: { flex: 1, backgroundColor: colors.bg },
  close: { alignSelf: 'flex-end', marginBottom: 8 },
});
