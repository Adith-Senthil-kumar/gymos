import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Modal, Portal, Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { IconName } from '@/types/icons';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  icon?: IconName;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Use danger styling for the confirm action. */
  destructive?: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}

/** Themed confirmation dialog — replaces the generic native OS alert box. */
export function ConfirmDialog({
  visible,
  title,
  message,
  icon,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive,
  onConfirm,
  onDismiss,
}: ConfirmDialogProps) {
  const t = useAppTheme();
  const accent = destructive ? t.colors.danger : t.colors.primary;
  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={styles.wrap}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
          accessibilityLabel={cancelLabel}
        />
        <View
          style={[
            styles.card,
            { backgroundColor: t.colors.surface, borderRadius: t.radius.xl },
          ]}
        >
          {icon ? (
            <View style={[styles.iconWrap, { backgroundColor: `${accent}22` }]}>
              <MaterialCommunityIcons name={icon} size={28} color={accent} />
            </View>
          ) : null}
          <Text style={[styles.title, { color: t.colors.text }]}>{title}</Text>
          {message ? (
            <Text style={[styles.message, { color: t.colors.textSecondary }]}>
              {message}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Button
              mode="outlined"
              style={styles.btn}
              textColor={t.colors.text}
              onPress={onDismiss}
            >
              {cancelLabel}
            </Button>
            <Button
              mode="contained"
              style={styles.btn}
              buttonColor={accent}
              textColor="#fff"
              onPress={onConfirm}
            >
              {confirmLabel}
            </Button>
          </View>
        </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 },
  card: { width: '100%', maxWidth: 360, padding: 22, alignItems: 'center' },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  message: { fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 22, alignSelf: 'stretch' },
  btn: { flex: 1 },
});
