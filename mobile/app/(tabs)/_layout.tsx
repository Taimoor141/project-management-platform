import { Tabs } from "expo-router";
import { colors } from "@/lib/theme";

export default function TabLayout() {
  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: colors.surface },
      headerTintColor: colors.primary,
      tabBarActiveTintColor: colors.primary,
      tabBarStyle: { backgroundColor: colors.surface },
    }}>
      <Tabs.Screen name="index" options={{ title: "Home", tabBarLabel: "Home" }} />
      <Tabs.Screen name="projects" options={{ title: "Projects", tabBarLabel: "Projects" }} />
      <Tabs.Screen name="channels" options={{ title: "Channels", tabBarLabel: "Channels" }} />
      <Tabs.Screen name="account" options={{ title: "Account", tabBarLabel: "Account" }} />
    </Tabs>
  );
}
