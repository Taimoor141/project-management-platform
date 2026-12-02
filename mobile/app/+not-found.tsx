import { Link, Stack } from "expo-router";
import { ActionButton, Heading, Screen } from "@/components/ui";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Not found" }} />
      <Screen>
        <Heading detail="The route may have moved or been removed.">Page not found</Heading>
        <Link href="/" asChild><ActionButton label="Go to home" onPress={() => {}} /></Link>
      </Screen>
    </>
  );
}
