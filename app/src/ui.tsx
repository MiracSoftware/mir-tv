// Taslaktaki renkler ve ortak görünüm parçaları.
import { Image } from 'expo-image';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

export const colors = {
  bg: '#000000',
  card: '#121214',
  card2: '#1C1C20',
  ink: '#F2F0EA',
  mute: '#9B988F',
  accent: '#FFB23E',
  onAccent: '#231500',
};

export function Pill(props: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: props.selected ? colors.accent : colors.card2, opacity: pressed ? 0.7 : 1 },
        props.style,
      ]}>
      <Text style={[styles.pillText, { color: props.selected ? colors.onAccent : colors.ink }]}>
        {props.label}
      </Text>
    </Pressable>
  );
}

type Touch = { onPress: () => void; onLongPress?: () => void };

/** Yatay sıralardaki kapak kartı. */
export function Card(
  props: Touch & { name: string; image?: string; width: number; height: number; permille?: number },
) {
  return (
    <Pressable onPress={props.onPress} onLongPress={props.onLongPress} style={{ width: props.width, marginRight: 10 }}>
      <Image source={props.image} style={[styles.image, { width: props.width, height: props.height }]} />
      {props.permille !== undefined && (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${props.permille / 10}%` }]} />
        </View>
      )}
      <Text numberOfLines={1} style={styles.cardName}>
        {props.name}
      </Text>
    </Pressable>
  );
}

/** Küçük resim, ad ve bilgi satırı. */
export function Row(props: Touch & { name: string; info?: string; image?: string }) {
  return (
    <Pressable onPress={props.onPress} onLongPress={props.onLongPress} style={styles.row}>
      <Image source={props.image} recyclingKey={props.image} style={[styles.image, styles.rowImage]} />
      <View style={styles.rowText}>
        <Text numberOfLines={2} style={styles.rowName}>
          {props.name}
        </Text>
        {!!props.info && <Text style={styles.rowInfo}>{props.info}</Text>}
      </View>
    </Pressable>
  );
}

export const text = StyleSheet.create({
  title: { color: colors.ink, fontSize: 30, fontWeight: 'bold' },
  heading: { color: colors.ink, fontSize: 17, fontWeight: 'bold', marginTop: 22, marginBottom: 10 },
  note: { color: colors.mute, fontSize: 14, marginTop: 16 },
});

const styles = StyleSheet.create({
  pill: { borderRadius: 28, paddingHorizontal: 16, paddingVertical: 11, alignItems: 'center' },
  pillText: { fontSize: 14, fontWeight: 'bold' },
  image: { borderRadius: 14, backgroundColor: colors.card2 },
  track: { height: 3, backgroundColor: colors.card2, marginTop: 5, borderRadius: 2 },
  fill: { height: 3, backgroundColor: colors.accent, borderRadius: 2 },
  cardName: { color: colors.mute, fontSize: 12, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  rowImage: { width: 120, height: 70 },
  rowText: { flex: 1, marginLeft: 12 },
  rowName: { color: colors.ink, fontSize: 14 },
  rowInfo: { color: colors.mute, fontSize: 12, marginTop: 2 },
});
