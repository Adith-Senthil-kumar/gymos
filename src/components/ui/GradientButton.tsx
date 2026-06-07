import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from 'react-native-paper';
import { GRADIENTS } from '@/constants/colors';
import type { IconName } from '@/types/icons';

interface GradientButtonProps {
  label: string;
  onPress: () => void;
  icon?: IconName;
  colors?: readonly [string, string, ...string[]];
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Premium primary CTA: gradient fill + light haptic on press. */
export function GradientButton({
  label,
  onPress,
  icon,
  colors,
  disabled = false,
  style,
}: GradientButtonProps) {
  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
      () => undefined,
    );
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      style={[styles.wrap, disabled && styles.disabled, style]}
    >
      <LinearGradient
        colors={colors ?? GRADIENTS.primary}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.inner}
      >
        {icon ? (
          <MaterialCommunityIcons name={icon} size={20} color="#FFFFFF" />
        ) : null}
        <Text style={styles.label}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 16, overflow: 'hidden' },
  disabled: { opacity: 0.5 },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    paddingHorizontal: 20,
  },
  label: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
});
