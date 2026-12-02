import { useCallback, useEffect, useState } from "react";
import { Link } from "expo-router";
import { Text } from "react-native";
import { ActionButton, Card, Heading, Muted, Notice, Row, Screen, useUiStyles } from "@/components/ui";
import { apiRequest, getErrorMessage } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";

type Activity = { id: string; actionType: string; actor?: { name: string | null } | null };
type PendingApprovals = { projects: { id: string; name: string }[]; tasks: { id: string; title: string }[] };
type Dashboard = {
  summary: {
    projects: number;
    tasks: number;
    inProgress: number;
    overdue: number;
    unreadNotifications: number;
    recentActivity: Activity[];
  };
  approvals: PendingApprovals;
};

export default function DashboardScreen() {
  const { token, user } = useSession();
  const { colors } = useTheme();
  const uiStyles = useUiStyles();
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      setDashboard(await apiRequest<Dashboard>("/api/mobile/dashboard", token));
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  const summary = dashboard?.summary;
  return (
    <Screen>
      <Heading detail={`Signed in as ${user?.name || user?.email || "ProjectFlow member"}`}>Your workspace</Heading>
      {error ? <Notice error>{error}</Notice> : null}
      <Row>
        {[
          ["Projects", summary?.projects],
          ["Tasks", summary?.tasks],
          ["In progress", summary?.inProgress],
          ["Overdue", summary?.overdue],
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <Text style={{ color: colors.primary, fontSize: 25, fontWeight: "800" }}>{value ?? "—"}</Text>
            <Muted>{label}</Muted>
          </Card>
        ))}
      </Row>
      <Card>
        <Text style={uiStyles.label}>Workspace overview</Text>
        <Muted>{summary ? `${summary.unreadNotifications} unread notifications` : "Loading your latest workspace activity."}</Muted>
        <Row>
          <Link href="/notifications" asChild><ActionButton label="Notifications" onPress={() => {}} variant="secondary" /></Link>
          <ActionButton label="Refresh" onPress={() => void load()} busy={busy} variant="secondary" />
        </Row>
      </Card>
      <Card>
        <Text style={uiStyles.label}>Recent activity</Text>
        {summary?.recentActivity?.length
          ? summary.recentActivity.map((item) => (
              <Muted key={item.id}>{item.actor?.name || "A teammate"} · {item.actionType.replace(/_/g, " ").toLowerCase()}</Muted>
            ))
          : <Muted>No recent activity to show.</Muted>}
      </Card>
      {dashboard?.approvals && (dashboard.approvals.projects.length + dashboard.approvals.tasks.length > 0) ? (
        <Card>
          <Text style={uiStyles.label}>Pending approvals</Text>
          <Muted>{dashboard.approvals.projects.length} projects · {dashboard.approvals.tasks.length} tasks</Muted>
          <Muted>Review submissions from the Projects tab.</Muted>
        </Card>
      ) : null}
    </Screen>
  );
}
