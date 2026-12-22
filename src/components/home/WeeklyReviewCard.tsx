import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { Card } from '@/components/ui';
import { getWeekData, type WeekData } from '@/db/queries';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useSettingsStore } from '@/store/settingsStore';
import type { RootTabParamList } from '@/types/navigation';
import { addDays, toDateKey, weekStart } from '@/utils/date';

/** Home shortcut to last week's review, until it has been opened or closed. */
export function WeeklyReviewCard() {
  const t = useAppTheme();
  const navigation = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const seen = useSettingsStore((s) => s.lastReviewSeen);
  const markSeen = useSettingsStore((s) => s.markReviewSeen);
  const [week, setWeek] = useState<{ key: string; data: WeekData } | null>(null);

  useFocusEffect(
    useCallback(() => {
      const start = addDays(weekStart(new Date()), -7);
      getWeekData(start)
        .then((data) => setWeek({ key: toDateKey(start), data }))
        .catch(() => undefined);
    }, []),
  );

  if (!week || week.key === seen) return null;
  const { workouts, prs, foodDays } = week.data;
  if (workouts === 0 && foodDays === 0) return null;

  const parts = [
    `${workouts} workout${workouts === 1 ? '' : 's'}`,
    prs.length > 0 ? `${prs.length} new record${prs.length === 1 ? '' : 's'}` : null,
    foodDays > 0 ? `${foodDays} day${foodDays === 1 ? '' : 's'} of food logged` : null,
  ].filter(Boolean);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        navigation.navigate('AnalyticsTab', {
          screen: 'WeeklyReview',
          params: { week: week.key },
          initial: false,
        })
      }
    >
      <Card style={styles.row}>
        <MaterialCommunityIcons
          name="calendar-check"
          size={26}
          color={t.colors.primary}
        />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.colors.text, fontWeight: '700' }}>
            Your week in review
          </Text>
          <Text style={{ color: t.colors.textSecondary, fontSize: 13, marginTop: 2 }}>
            {parts.join(' · ')}
          </Text>
        </View>
        <IconButton
          icon="close"
          size={18}
          style={{ margin: 0 }}
          accessibilityLabel="Hide weekly review"
          onPress={() => markSeen(week.key)}
        />
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
