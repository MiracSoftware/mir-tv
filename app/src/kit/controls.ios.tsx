// iPhone denetimleri: SwiftUI bileşenleri.
import { Button, Host, Picker, Text } from '@expo/ui/swift-ui';
import {
  buttonStyle,
  controlSize,
  foregroundStyle,
  frame,
  pickerStyle,
  tag,
  tint,
} from '@expo/ui/swift-ui/modifiers';

import { colors } from '../theme';
import { ActionProps, SegmentedProps } from './types';

export function Segmented<T extends string>(props: SegmentedProps<T>) {
  return (
    <Host matchContents={{ vertical: true }} colorScheme="dark">
      <Picker selection={props.value} onSelectionChange={props.onChange} modifiers={[pickerStyle('segmented')]}>
        {props.options.map((option) => (
          <Text key={option.id} modifiers={[tag(option.id)]}>
            {option.label}
          </Text>
        ))}
      </Picker>
    </Host>
  );
}

export function ActionButton(props: ActionProps) {
  const modifiers = [
    buttonStyle(props.primary ? 'borderedProminent' : 'bordered'),
    controlSize(props.wide ? 'large' : 'regular'),
    tint(props.primary ? colors.accent : colors.ink),
  ];
  return (
    <Host matchContents={props.wide ? { vertical: true } : true} colorScheme="dark">
      <Button onPress={props.onPress} modifiers={modifiers}>
        <Text
          modifiers={[
            ...(props.wide ? [frame({ maxWidth: 10000 })] : []),
            ...(props.primary ? [foregroundStyle(colors.onAccent)] : []),
          ]}>
          {props.label}
        </Text>
      </Button>
    </Host>
  );
}
