import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { List } from 'react-native-paper';
import { Screen } from '@/components/ui/Screen';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { MoreStackParamList } from '@/types/navigation';

type Props = NativeStackScreenProps<MoreStackParamList, 'MoreHome'>;

interface MenuItem {
  route: 'HealthAndRecovery' | 'Goals' | 'Settings';
  title: string;
  description: string;
  icon: string;
}

const MENU: MenuItem[] = [
  {
    route: 'HealthAndRecovery',
    title: 'Health & Recovery',
    description: 'Daily check-in, sleep, readiness score',
    icon: 'heart-pulse',
  },
  {
    route: 'Goals',
    title: 'Goals',
    description: 'Track weight, strength, and habit goals',
    icon: 'target',
  },
  {
    route: 'Settings',
    title: 'Settings',
    description: 'Units, goals, notifications, theme, export',
    icon: 'cog',
  },
];

export default function MoreHomeScreen({ navigation }: Props) {
  const t = useAppTheme();
  return (
    <Screen scroll padded={false}>
      <List.Section>
        {MENU.map((item) => (
          <List.Item
            key={item.route}
            title={item.title}
            description={item.description}
            titleStyle={{ color: t.colors.text }}
            descriptionStyle={{ color: t.colors.textSecondary }}
            left={(props) => (
              <List.Icon {...props} icon={item.icon} color={t.colors.primary} />
            )}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
            onPress={() => navigation.navigate(item.route)}
          />
        ))}
      </List.Section>
    </Screen>
  );
}
