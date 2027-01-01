// Yalnızca Android: PillTabBarView.java görünümü.
import { requireNativeView } from 'expo';
import { ComponentType } from 'react';
import { StyleProp, ViewStyle } from 'react-native';

type NativeProps = {
  items: string[];
  selected: number;
  onSelect: (event: { nativeEvent: { index: number } }) => void;
  style?: StyleProp<ViewStyle>;
};

const NativeView: ComponentType<NativeProps> = requireNativeView('Mirtv', 'PillTabBarView');

export function PillTabBar(props: {
  items: string[];
  selected: number;
  onSelect: (index: number) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <NativeView
      items={props.items}
      selected={props.selected}
      style={props.style}
      onSelect={({ nativeEvent }) => props.onSelect(nativeEvent.index)}
    />
  );
}
