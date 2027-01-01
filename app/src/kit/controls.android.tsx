// Android denetimleri: Compose düğmeleri ve modülümüzdeki sürüklenen hap.
import { Button, FilledTonalButton, Host, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';

import { PillTabBar } from '../../modules/mirtv/PillTabBar';
import { colors } from '../theme';
import { ActionProps, SegmentedProps } from './types';

/** Süzgeçler de alt menüyle aynı haptır: dokun ya da parmağını kaydır. */
export function Segmented<T extends string>(props: SegmentedProps<T>) {
  return (
    <PillTabBar
      items={props.options.map((option) => option.label)}
      selected={props.options.findIndex((option) => option.id === props.value)}
      onSelect={(index) => props.onChange(props.options[index].id)}
      style={{ alignSelf: 'stretch', height: 46 }}
    />
  );
}

export function ActionButton(props: ActionProps) {
  const Component = props.primary ? Button : FilledTonalButton;
  return (
    <Host
      matchContents={props.wide ? { vertical: true } : true}
      colorScheme="dark"
      seedColor={colors.accent}>
      <Component
        onClick={props.onPress}
        colors={
          props.primary
            ? { containerColor: colors.accent, contentColor: colors.onAccent }
            : { containerColor: colors.surface2, contentColor: colors.ink }
        }
        modifiers={props.wide ? [fillMaxWidth()] : []}>
        <Text>{props.label}</Text>
      </Component>
    </Host>
  );
}
