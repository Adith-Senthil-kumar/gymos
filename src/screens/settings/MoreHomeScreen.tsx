import type { StackScreenProps } from '@react-navigation/stack';
import { MenuList, Screen } from '@/components/ui';
import type { IconName } from '@/types/icons';
import type { MoreStackParamList } from '@/types/navigation';

type Props = StackScreenProps<MoreStackParamList, 'MoreHome'>;

interface MenuItem {
  route: 'HealthAndRecovery' | 'Goals' | 'Settings';
  title: string;
  description: string;
  icon: IconName;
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
  return (
    <Screen scroll>
      <MenuList
        items={MENU.map(({ route, ...item }) => ({
          ...item,
          onPress: () => navigation.navigate(route),
        }))}
      />
    </Screen>
  );
}
