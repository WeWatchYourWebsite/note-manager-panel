import { Router, type IRouter } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAdmin, type AuthenticatedRequest } from "../middlewares/auth";
import {
  AdminListUsersResponse,
  AdminGetStatsResponse,
  AdminDeleteUserParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/admin/users", requireAdmin, async (req: AuthenticatedRequest, res): Promise<void> => {
  const { data: usersData, error: usersError } = await supabaseAdmin.auth.admin.listUsers();

  if (usersError) {
    req.log.error({ error: usersError }, "Failed to list users");
    res.status(500).json({ error: "Failed to fetch users" });
    return;
  }

  const users = usersData?.users ?? [];

  const noteCountsResult = await supabaseAdmin
    .from("notes")
    .select("user_id")
    .in("user_id", users.map((u) => u.id));

  const noteCountMap: Record<string, number> = {};
  for (const row of noteCountsResult.data ?? []) {
    noteCountMap[row.user_id] = (noteCountMap[row.user_id] ?? 0) + 1;
  }

  const result = users.map((user) => ({
    id: user.id,
    email: user.email ?? "",
    created_at: user.created_at,
    note_count: noteCountMap[user.id] ?? 0,
    last_sign_in_at: user.last_sign_in_at ?? null,
  }));

  res.json(AdminListUsersResponse.parse(result));
});

router.delete("/admin/users/:userId", requireAdmin, async (req: AuthenticatedRequest, res): Promise<void> => {
  const params = AdminDeleteUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { userId } = params.data;

  await supabaseAdmin.from("notes").delete().eq("user_id", userId);

  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);

  if (error) {
    req.log.error({ error }, "Failed to delete user");
    res.status(404).json({ error: "User not found or could not be deleted" });
    return;
  }

  res.sendStatus(204);
});

router.get("/admin/stats", requireAdmin, async (req: AuthenticatedRequest, res): Promise<void> => {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const { data: usersData } = await supabaseAdmin.auth.admin.listUsers();
  const users = usersData?.users ?? [];
  const totalUsers = users.length;
  const activeToday = users.filter(
    (u) => (u as { last_sign_in_at?: string }).last_sign_in_at && new Date((u as { last_sign_in_at: string }).last_sign_in_at) >= todayStart,
  ).length;

  const [allNotes, weekNotes] = await Promise.all([
    supabaseAdmin.from("notes").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("notes").select("id", { count: "exact", head: true }).gte("created_at", weekAgo),
  ]);

  res.json(AdminGetStatsResponse.parse({
    total_users: totalUsers,
    total_notes: allNotes.count ?? 0,
    notes_this_week: weekNotes.count ?? 0,
    active_users_today: activeToday,
  }));
});

export default router;
