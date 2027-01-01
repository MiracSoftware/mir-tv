// Tek koyu tema: siyah zemin, az renk, tek vurgu.
import { TextStyle } from 'react-native';

export const colors = {
  bg: '#000000',
  surface: '#141416',
  surface2: '#232327',
  ink: '#F5F5F7',
  mute: '#8E8E93',
  accent: '#FFB23E',
  onAccent: '#231500',
};

export const space = 20;

// Harf aralığı boyuta göre: büyük başlıkta sıkı, küçük yazıda hafif açık.
export const type = {
  title: { color: colors.ink, fontSize: 34, fontWeight: '700', letterSpacing: -0.6 },
  heading: { color: colors.ink, fontSize: 20, fontWeight: '600', letterSpacing: -0.3 },
  body: { color: colors.ink, fontSize: 16, lineHeight: 23 },
  name: { color: colors.ink, fontSize: 14, fontWeight: '500' },
  note: { color: colors.mute, fontSize: 13, lineHeight: 19, letterSpacing: 0.1 },
} satisfies Record<string, TextStyle>;
