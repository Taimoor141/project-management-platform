import { useCallback, useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import { ActionButton, Card, Heading, Muted, Notice, Screen, useUiStyles } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";

type Notification = { id: string; message: string; isRead: boolean; createdAt: string; type: string };

export default function NotificationsScreen() {
  const { token } = useSession();
  const uiStyles = useUiStyles();
  const [items, setItems] = useState<Notification[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const result = await apiRequest<{ notifications: Notification[] }>("/api/notifications", token);
      setItems(result.notifications);
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }, [token]);
  useEffect(() => { void load(); }, [load]);

  async function markRead(id: string) {
    if (!token) return;
    try {
      await apiRequest("/api/notifications", token, { method: "PATCH", body: { notificationId: id } });
      setItems((current) => current.map((item) => item.id === id ? { ...item, isRead: true } : item));
    } catch (reason) {
      setError(getErrorMessage(reason));
    }
  }

  return (
    <Screen>
      <Heading detail="Updates from your projects and organization.">Notifications</Heading>
      {error ? <Notice error>{error}</Notice> : null}
      <ActionButton label="Refresh" onPress={() => void load()} variant="secondary" />
      {items.map((item) => (
        <Pressable key={item.id} onPress={() => !item.isRead && void markRead(item.id)}>
          <Card>
            <Text style={uiStyles.label}>{item.message}</Text>
            <Muted>{item.type.replace(/_/g, " ")} · {new Date(item.createdAt).toLocaleString()}</Muted>
            <Muted>{item.isRead ? "Read" : "Tap to mark read"}</Muted>
          </Card>
        </Pressable>
      ))}
      {!items.length && !error ? <Muted>You are all caught up.</Muted> : null}
    </Screen>
  );
}
