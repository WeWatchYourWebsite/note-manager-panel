import { Router, type IRouter } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, type AuthenticatedRequest } from "../middlewares/auth";
import {
  CreateNoteBody,
  UpdateNoteBody,
  UpdateNoteParams,
  DeleteNoteParams,
  GetNoteParams,
  ListNotesResponse,
  GetNoteResponse,
  GetNoteStatsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/notes", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;

  const { data, error } = await supabaseAdmin
    .from("notes")
    .select("*")
    .eq("user_id", userId)
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  if (error) {
    req.log.error({ error }, "Failed to list notes");
    res.status(500).json({ error: "Failed to fetch notes" });
    return;
  }

  res.json(ListNotesResponse.parse(data ?? []));
});

router.post("/notes", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const parsed = CreateNoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const userId = req.userId!;
  const now = new Date().toISOString();

  const { data, error } = await supabaseAdmin
    .from("notes")
    .insert({
      user_id: userId,
      title: parsed.data.title,
      content: parsed.data.content,
      pinned: parsed.data.pinned ?? false,
      created_at: now,
      updated_at: now,
    })
    .select()
    .single();

  if (error) {
    req.log.error({ error }, "Failed to create note");
    res.status(500).json({ error: "Failed to create note" });
    return;
  }

  res.status(201).json(GetNoteResponse.parse(data));
});

router.get("/notes/stats", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const userId = req.userId!;
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [allNotes, pinnedNotes, weekNotes] = await Promise.all([
    supabaseAdmin.from("notes").select("id", { count: "exact", head: true }).eq("user_id", userId),
    supabaseAdmin.from("notes").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("pinned", true),
    supabaseAdmin.from("notes").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", weekAgo),
  ]);

  res.json(GetNoteStatsResponse.parse({
    total: allNotes.count ?? 0,
    pinned: pinnedNotes.count ?? 0,
    this_week: weekNotes.count ?? 0,
  }));
});

router.get("/notes/:id", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const params = GetNoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const userId = req.userId!;

  const { data, error } = await supabaseAdmin
    .from("notes")
    .select("*")
    .eq("id", params.data.id)
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Note not found" });
    return;
  }

  res.json(GetNoteResponse.parse(data));
});

router.patch("/notes/:id", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const params = UpdateNoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateNoteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const userId = req.userId!;

  const { data, error } = await supabaseAdmin
    .from("notes")
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq("id", params.data.id)
    .eq("user_id", userId)
    .select()
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Note not found" });
    return;
  }

  res.json(GetNoteResponse.parse(data));
});

router.delete("/notes/:id", requireAuth, async (req: AuthenticatedRequest, res): Promise<void> => {
  const params = DeleteNoteParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const userId = req.userId!;

  const { data, error } = await supabaseAdmin
    .from("notes")
    .delete()
    .eq("id", params.data.id)
    .eq("user_id", userId)
    .select()
    .single();

  if (error || !data) {
    res.status(404).json({ error: "Note not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
