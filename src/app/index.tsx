import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  BottomTabBar,
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import {
  CardStyleInterpolators,
  createStackNavigator,
  TransitionPresets,
  type StackNavigationOptions,
} from '@react-navigation/stack';
import { useHaptics } from '@/hooks/useHaptics';
import { useEffect, type ComponentProps } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { ErrorBoundary } from '@/components/ui';
import { ActiveWorkoutBanner } from '@/components/workout/ActiveWorkoutBanner';
import { useAppTheme } from '@/hooks/useAppTheme';
import AnalyticsHomeScreen from '@/screens/analytics/AnalyticsHomeScreen';
import BodyProgressScreen from '@/screens/analytics/BodyProgressScreen';
import MuscleMapScreen from '@/screens/analytics/MuscleMapScreen';
import StrengthProgressScreen from '@/screens/analytics/StrengthProgressScreen';
import WeeklyReviewScreen from '@/screens/analytics/WeeklyReviewScreen';
import WorkoutStatsScreen from '@/screens/analytics/WorkoutStatsScreen';
import BarcodeScannerScreen from '@/screens/diet/BarcodeScannerScreen';
import CustomFoodScreen from '@/screens/diet/CustomFoodScreen';
import DietHomeScreen from '@/screens/diet/DietHomeScreen';
import FoodDetailScreen from '@/screens/diet/FoodDetailScreen';
import FoodSearchScreen from '@/screens/diet/FoodSearchScreen';
import MealPlannerScreen from '@/screens/diet/MealPlannerScreen';
import NutritionHistoryScreen from '@/screens/diet/NutritionHistoryScreen';
import GoalsScreen from '@/screens/goals/GoalsScreen';
import HealthAndRecoveryScreen from '@/screens/health/HealthAndRecoveryScreen';
import HomeDashboardScreen from '@/screens/home/HomeDashboardScreen';
import MoreHomeScreen from '@/screens/settings/MoreHomeScreen';
import SettingsScreen from '@/screens/settings/SettingsScreen';
import ActiveWorkoutScreen from '@/screens/workout/ActiveWorkoutScreen';
import ExerciseLibraryScreen from '@/screens/workout/ExerciseLibraryScreen';
import RoutineBuilderScreen from '@/screens/workout/RoutineBuilderScreen';
import EditWorkoutScreen from '@/screens/workout/EditWorkoutScreen';
import WorkoutDetailScreen from '@/screens/workout/WorkoutDetailScreen';
import WorkoutHistoryScreen from '@/screens/workout/WorkoutHistoryScreen';
import WorkoutHomeScreen from '@/screens/workout/WorkoutHomeScreen';
import type {
  AnalyticsStackParamList,
  DietStackParamList,
  HomeStackParamList,
  MoreStackParamList,
  RootTabParamList,
  WorkoutStackParamList,
} from '@/types/navigation';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const HomeStack = createStackNavigator<HomeStackParamList>();
const WorkoutStack = createStackNavigator<WorkoutStackParamList>();
const DietStack = createStackNavigator<DietStackParamList>();
const AnalyticsStack = createStackNavigator<AnalyticsStackParamList>();
const MoreStack = createStackNavigator<MoreStackParamList>();
const Tab = createBottomTabNavigator<RootTabParamList>();

function useStackScreenOptions(): StackNavigationOptions {
  const t = useAppTheme();
  return {
    headerStyle: {
      backgroundColor: t.colors.surface,
      elevation: 0,
      shadowColor: 'transparent',
      borderBottomWidth: 0,
    },
    headerTitleStyle: { color: t.colors.text, fontWeight: '700' },
    headerTintColor: t.colors.primary,
    cardStyle: { backgroundColor: t.colors.background },
    ...TransitionPresets.SlideFromRightIOS,
  };
}

function HomeStackNavigator() {
  return (
    <ErrorBoundary label="Home">
      <HomeStack.Navigator screenOptions={useStackScreenOptions()}>
        <HomeStack.Screen
          name="HomeDashboard"
          component={HomeDashboardScreen}
          options={{ headerShown: false }}
        />
      </HomeStack.Navigator>
    </ErrorBoundary>
  );
}

function WorkoutStackNavigator() {
  return (
    <ErrorBoundary label="Workout">
      <WorkoutStack.Navigator screenOptions={useStackScreenOptions()}>
        <WorkoutStack.Screen
          name="WorkoutHome"
          component={WorkoutHomeScreen}
          options={{ title: 'Workout' }}
        />
        <WorkoutStack.Screen
          name="ExerciseLibrary"
          component={ExerciseLibraryScreen}
          options={{ title: 'Exercises' }}
        />
        <WorkoutStack.Screen
          name="RoutineBuilder"
          component={RoutineBuilderScreen}
          options={{ title: 'Routine' }}
        />
        <WorkoutStack.Screen
          name="ActiveWorkout"
          component={ActiveWorkoutScreen}
          options={{
            title: 'Active Workout',
            headerLeft: () => null,
            gestureEnabled: false,
          }}
        />
        <WorkoutStack.Screen
          name="WorkoutHistory"
          component={WorkoutHistoryScreen}
          options={{ title: 'History' }}
        />
        <WorkoutStack.Screen
          name="WorkoutDetail"
          component={WorkoutDetailScreen}
          options={{ title: 'Session' }}
        />
        <WorkoutStack.Screen
          name="EditWorkout"
          component={EditWorkoutScreen}
          options={{ title: 'Edit Workout' }}
        />
      </WorkoutStack.Navigator>
    </ErrorBoundary>
  );
}

function DietStackNavigator() {
  return (
    <ErrorBoundary label="Diet">
      <DietStack.Navigator screenOptions={useStackScreenOptions()}>
        <DietStack.Screen
          name="DietHome"
          component={DietHomeScreen}
          options={{ title: 'Diet' }}
        />
        <DietStack.Screen
          name="FoodSearch"
          component={FoodSearchScreen}
          options={{
            title: 'Add Food',
            cardStyleInterpolator: CardStyleInterpolators.forNoAnimation,
          }}
        />
        <DietStack.Screen
          name="FoodDetail"
          component={FoodDetailScreen}
          options={{
            title: 'Food',
            cardStyleInterpolator: CardStyleInterpolators.forNoAnimation,
          }}
        />
        <DietStack.Screen
          name="CustomFood"
          component={CustomFoodScreen}
          options={{
            title: 'Custom Food',
            cardStyleInterpolator: CardStyleInterpolators.forNoAnimation,
          }}
        />
        <DietStack.Screen
          name="BarcodeScanner"
          component={BarcodeScannerScreen}
          options={{ title: 'Scan', presentation: 'modal' }}
        />
        <DietStack.Screen
          name="MealPlanner"
          component={MealPlannerScreen}
          options={{ title: 'Meal Templates' }}
        />
        <DietStack.Screen
          name="NutritionHistory"
          component={NutritionHistoryScreen}
          options={{ title: 'Nutrition History' }}
        />
      </DietStack.Navigator>
    </ErrorBoundary>
  );
}

function AnalyticsStackNavigator() {
  return (
    <ErrorBoundary label="Analytics">
      <AnalyticsStack.Navigator screenOptions={useStackScreenOptions()}>
        <AnalyticsStack.Screen
          name="AnalyticsHome"
          component={AnalyticsHomeScreen}
          options={{ title: 'Analytics' }}
        />
        <AnalyticsStack.Screen
          name="StrengthProgress"
          component={StrengthProgressScreen}
          options={{ title: 'Strength Progress' }}
        />
        <AnalyticsStack.Screen
          name="BodyProgress"
          component={BodyProgressScreen}
          options={{ title: 'Body Progress' }}
        />
        <AnalyticsStack.Screen
          name="MuscleMap"
          component={MuscleMapScreen}
          options={{ title: 'Muscle Map' }}
        />
        <AnalyticsStack.Screen
          name="WorkoutStats"
          component={WorkoutStatsScreen}
          options={{ title: 'Workout Stats' }}
        />
        <AnalyticsStack.Screen
          name="WeeklyReview"
          component={WeeklyReviewScreen}
          options={{ title: 'Weekly Review' }}
        />
      </AnalyticsStack.Navigator>
    </ErrorBoundary>
  );
}

function MoreStackNavigator() {
  return (
    <ErrorBoundary label="More">
      <MoreStack.Navigator screenOptions={useStackScreenOptions()}>
        <MoreStack.Screen
          name="MoreHome"
          component={MoreHomeScreen}
          options={{ title: 'More' }}
        />
        <MoreStack.Screen
          name="HealthAndRecovery"
          component={HealthAndRecoveryScreen}
          options={{ title: 'Health & Recovery' }}
        />
        <MoreStack.Screen
          name="Goals"
          component={GoalsScreen}
          options={{ title: 'Goals' }}
        />
        <MoreStack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{ title: 'Settings' }}
        />
      </MoreStack.Navigator>
    </ErrorBoundary>
  );
}

const TAB_ICONS: Record<keyof RootTabParamList, IconName> = {
  HomeTab: 'home-variant',
  WorkoutTab: 'dumbbell',
  DietTab: 'food-apple',
  AnalyticsTab: 'chart-line',
  MoreTab: 'dots-horizontal',
};

function AnimatedTabIcon({
  name,
  color,
  focused,
}: {
  name: IconName;
  color: string;
  focused: boolean;
}) {
  const scale = useSharedValue(focused ? 1.15 : 1);
  useEffect(() => {
    scale.value = withSpring(focused ? 1.15 : 1, {
      damping: 12,
      stiffness: 180,
    });
  }, [focused, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      <MaterialCommunityIcons name={name} color={color} size={24} />
    </Animated.View>
  );
}

/** Standard tab bar with the running-workout banner stacked on top of it. */
function TabBarWithBanner(props: BottomTabBarProps) {
  const route = props.state.routes[props.state.index];
  const current = route
    ? (getFocusedRouteNameFromRoute(route) ?? route.name)
    : '';
  return (
    <>
      <ActiveWorkoutBanner
        currentRoute={current}
        onPress={() =>
          props.navigation.navigate('WorkoutTab', {
            screen: 'ActiveWorkout',
            initial: false,
          })
        }
      />
      <BottomTabBar {...props} />
    </>
  );
}

export function RootNavigator() {
  const t = useAppTheme();
  const haptic = useHaptics();
  return (
    <Tab.Navigator
      tabBar={TabBarWithBanner}
      screenListeners={{
        tabPress: () => {
          haptic();
        },
      }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: t.colors.primary,
        tabBarInactiveTintColor: t.colors.textMuted,
        tabBarStyle: {
          backgroundColor: t.colors.surface,
          borderTopColor: t.colors.border,
        },
        tabBarIcon: ({ color, focused }) => (
          <AnimatedTabIcon
            name={TAB_ICONS[route.name]}
            color={color}
            focused={focused}
          />
        ),
      })}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeStackNavigator}
        options={{ title: 'Home' }}
      />
      <Tab.Screen
        name="WorkoutTab"
        component={WorkoutStackNavigator}
        options={{ title: 'Workout' }}
      />
      <Tab.Screen
        name="DietTab"
        component={DietStackNavigator}
        options={{ title: 'Diet' }}
      />
      <Tab.Screen
        name="AnalyticsTab"
        component={AnalyticsStackNavigator}
        options={{ title: 'Analytics' }}
      />
      <Tab.Screen
        name="MoreTab"
        component={MoreStackNavigator}
        options={{ title: 'More' }}
      />
    </Tab.Navigator>
  );
}
