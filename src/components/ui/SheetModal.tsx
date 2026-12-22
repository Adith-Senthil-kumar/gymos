import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Modal, Portal, Text } from 'react-native-paper';
import { useAppTheme } from '@/hooks/useAppTheme';

interface SheetModalProps {
  visible: boolean;
  onDismiss: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/**
 * Bottom-anchored sheet modal with a grab handle, title row + close button, and
 * a scrollable body. The consistent "create" surface used across the app.
 */
export function SheetModal({
  visible,
  onDismiss,
  title,
  subtitle,
  children,
}: SheetModalProps) {
  const t = useAppTheme();
  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={styles.fill}
      >
        {/* The content fills the screen, so it needs its own backdrop. */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
          accessibilityLabel={`Close ${title}`}
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: t.colors.surface,
              borderTopLeftRadius: t.radius.xl,
              borderTopRightRadius: t.radius.xl,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: t.colors.border }]} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text variant="titleLarge" style={{ color: t.colors.text, fontWeight: '800' }}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={{ color: t.colors.textMuted, fontSize: 12, marginTop: 2 }}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={onDismiss}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={[styles.close, { backgroundColor: t.colors.surfaceVariant }]}
            >
              <MaterialCommunityIcons
                name="close"
                size={20}
                color={t.colors.textSecondary}
              />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end', margin: 0 },
  sheet: { padding: 20, paddingBottom: 32, maxHeight: '90%' },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
