import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Eye, Loader2, Pencil, Plus, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { validateDeck, type Deck } from "@/lib/slideDeck";
import { SlideDeckEditor } from "@/components/SlideDeckEditor";
import { Card, Loading } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnnouncementCard } from "@/components/AnnouncementPopup";
import { useIsAdmin, isSafeUrl } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin — Quran From Scratch" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

type Lesson = Database["public"]["Tables"]["lessons"]["Row"];
type Test = Database["public"]["Tables"]["tests"]["Row"];
type Question = Database["public"]["Tables"]["questions"]["Row"];
type Ann = Database["public"]["Tables"]["announcements"]["Row"];

const confirmDel = (what: string) => window.confirm(`Delete ${what}? This cannot be undone.`);

function Admin() {
  const { data: isAdmin, isLoading } = useIsAdmin();
  if (isLoading) return <Loading />;
  if (!isAdmin)
    return (
      <div className="mx-auto max-w-lg p-10 text-center">
        <h1 className="text-3xl font-bold">Administrators only</h1>
        <p className="mt-2 text-muted-foreground">Your account does not have access to this area.</p>
        <Button asChild className="mt-4"><Link to="/dashboard">Go to dashboard</Link></Button>
      </div>
    );
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
      <h1 className="text-4xl font-bold">Admin dashboard</h1>
      <Tabs defaultValue="lessons" className="mt-6">
        <TabsList className="flex h-auto flex-wrap gap-1 bg-muted p-1">
          <TabsTrigger value="lessons">Lessons</TabsTrigger>
          <TabsTrigger value="tests">Tests</TabsTrigger>
          <TabsTrigger value="announcements">Announcements</TabsTrigger>
          <TabsTrigger value="settings">Website settings</TabsTrigger>
          <TabsTrigger value="activity">Test activity</TabsTrigger>
          <TabsTrigger value="messages">Messages</TabsTrigger>
        </TabsList>
        <TabsContent value="lessons"><LessonsAdmin /></TabsContent>
        <TabsContent value="tests"><TestsAdmin /></TabsContent>
        <TabsContent value="announcements"><AnnouncementsAdmin /></TabsContent>
        <TabsContent value="settings"><SettingsAdmin /></TabsContent>
        <TabsContent value="activity"><ActivityAdmin /></TabsContent>
        <TabsContent value="messages"><MessagesAdmin /></TabsContent>
      </Tabs>
    </div>
  );
}

function useLessons() {
  return useQuery({
    queryKey: ["admin-lessons"],
    queryFn: async () => {
      const { data, error } = await supabase.from("lessons").select("*").order("sort_order").order("created_at");
      if (error) throw error;
      return data;
    },
  });
}

/* ---------------- Lessons ---------------- */
function LessonsAdmin() {
  const { data, isLoading } = useLessons();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Partial<Lesson> | null>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-lessons"] }); qc.invalidateQueries({ queryKey: ["public-lessons"] }); };

  const move = async (i: number, dir: -1 | 1) => {
    if (!data) return;
    const j = i + dir;
    if (j < 0 || j >= data.length) return;
    const list = [...data];
    [list[i], list[j]] = [list[j], list[i]];
    const results = await Promise.all(list.map((l, n) => supabase.from("lessons").update({ sort_order: n + 1 }).eq("id", l.id)));
    if (results.some((r) => r.error)) toast.error("Could not reorder lessons.");
    refresh();
  };
  const togglePub = async (l: Lesson) => {
    const { error } = await supabase.from("lessons").update({ published: !l.published }).eq("id", l.id);
    if (error) toast.error(error.message); else toast.success(l.published ? "Lesson unpublished" : "Lesson published");
    refresh();
  };
  const del = async (l: Lesson) => {
    if (!confirmDel(`"${l.title}" and its tests`)) return;
    const { error } = await supabase.from("lessons").delete().eq("id", l.id);
    if (error) toast.error(error.message); else toast.success("Lesson deleted");
    refresh();
  };

  if (isLoading) return <Loading />;
  return (
    <div className="mt-4 space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing({ title: "", description: "", objectives: "", published: false, is_sample: false, sort_order: (data?.length ?? 0) + 1 })}><Plus /> Add lesson</Button>
      </div>
      {editing && <LessonForm initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />}
      {data?.map((l, i) => (
        <Card key={l.id} className="flex flex-wrap items-center gap-4 p-4">
          <div className="flex flex-col">
            <Button size="icon" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
            <Button size="icon" variant="ghost" aria-label="Move down" disabled={i === data.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-teal">Lesson {i + 1}{l.is_sample ? " · Sample" : ""}</p>
            <p className="truncate text-lg font-semibold text-brown">{l.title}</p>
            <p className="text-xs text-muted-foreground">
              Video: {l.video_url ? "✓" : "—"} · Slides: {l.slides_url || l.slides_file_path ? "✓" : "—"} · Download: {l.download_file_path ? "✓" : "—"}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm"><Switch checked={l.published} onCheckedChange={() => togglePub(l)} /> {l.published ? "Published" : "Draft"}</label>
          <Button asChild size="sm" variant="outline"><Link to="/learn/$lessonId" params={{ lessonId: l.id }}><Eye /> Preview</Link></Button>
          <Button size="sm" variant="outline" onClick={() => setEditing(l)}><Pencil /> Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => del(l)} aria-label="Delete lesson"><Trash2 className="text-destructive" /></Button>
        </Card>
      ))}
    </div>
  );
}

const ALLOWED_FILES = ["application/pdf", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/vnd.ms-powerpoint"];

function FileField({ label, path, onChange }: { label: string; path: string | null | undefined; onChange: (p: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => {
    if (!ALLOWED_FILES.includes(file.type)) return toast.error("Only PDF or PowerPoint files are allowed.");
    if (file.size > 25 * 1024 * 1024) return toast.error("Files must be 25 MB or smaller.");
    setBusy(true);
    const safe = file.name.replace(/[^\w.-]+/g, "_");
    const p = `${crypto.randomUUID()}/${safe}`;
    const { error } = await supabase.storage.from("lesson-files").upload(p, file, { contentType: file.type });
    setBusy(false);
    if (error) return toast.error(`Upload failed: ${error.message}`);
    onChange(p);
    toast.success("File uploaded");
  };
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        {path ? <span className="truncate rounded bg-muted px-2 py-1 text-xs">{path.split("/").pop()}</span> : <span className="text-xs text-muted-foreground">No file</span>}
        <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-gold/60 bg-card px-3 py-1.5 text-xs font-semibold text-brown hover:bg-accent">
          {busy ? <Loader2 className="size-3 animate-spin" /> : <Upload className="size-3" />} Upload PDF / PPT
          <input type="file" className="sr-only" accept=".pdf,.ppt,.pptx" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
        {path && <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}><X /> Remove</Button>}
      </div>
    </div>
  );
}

function LessonForm({ initial, onClose, onSaved }: { initial: Partial<Lesson>; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Partial<Lesson>>(initial);
  const [deck, setDeck] = useState<Deck | null>(initial.slide_deck ? (initial.slide_deck as unknown as Deck) : null);
  const [saving, setSaving] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title?.trim()) return toast.error("Title is required.");
    for (const [k, v] of [["Video URL", f.video_url], ["Slides URL", f.slides_url]] as const)
      if (v && !isSafeUrl(v)) return toast.error(`${k} must be a full https:// link.`);
    let slide_deck: Json | null = null;
    if (deck) {
      const r = validateDeck(deck);
      if (!r.ok) return toast.error(`Slide deck: ${r.error}`);
      slide_deck = r.deck as unknown as Json;
    }
    setSaving(true);
    const payload = {
      title: f.title.trim(), description: f.description ?? "", objectives: f.objectives ?? "", lesson_date: f.lesson_date || null,
      video_url: f.video_url?.trim() || null, slides_url: f.slides_url?.trim() || null, slides_file_path: f.slides_file_path ?? null,
      download_file_path: f.download_file_path ?? null, published: !!f.published, is_sample: !!f.is_sample, sort_order: f.sort_order ?? 0, slide_deck,
    };
    const { error } = f.id ? await supabase.from("lessons").update(payload).eq("id", f.id) : await supabase.from("lessons").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Lesson saved");
    onSaved();
  };
  return (
    <Card className="border-gold">
      <form onSubmit={save} className="space-y-4">
        <h2 className="text-2xl font-bold">{f.id ? "Edit lesson" : "New lesson"}</h2>
        <div><Label htmlFor="lt">Title</Label><Input id="lt" value={f.title ?? ""} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        <div><Label htmlFor="ld">Short description</Label><Textarea id="ld" rows={2} value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        <div><Label htmlFor="lo">Learning objectives (one per line)</Label><Textarea id="lo" rows={3} value={f.objectives ?? ""} onChange={(e) => setF({ ...f, objectives: e.target.value })} /></div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><Label htmlFor="ldt">Lesson date</Label><Input id="ldt" type="date" value={f.lesson_date ?? ""} onChange={(e) => setF({ ...f, lesson_date: e.target.value })} /></div>
          <div className="sm:col-span-2"><Label htmlFor="lv">YouTube video URL</Label><Input id="lv" placeholder="https://www.youtube.com/watch?v=…" value={f.video_url ?? ""} onChange={(e) => setF({ ...f, video_url: e.target.value })} /></div>
        </div>
        <div><Label htmlFor="ls">Google Slides / slides URL</Label><Input id="ls" placeholder="https://docs.google.com/presentation/d/…" value={f.slides_url ?? ""} onChange={(e) => setF({ ...f, slides_url: e.target.value })} />
          <p className="mt-1 text-xs text-muted-foreground">Note: anyone with a public Google Slides link can open it, even without logging in here. For private material, upload a file instead.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FileField label="Slides file (shown to logged-in students)" path={f.slides_file_path} onChange={(p) => setF({ ...f, slides_file_path: p })} />
          <FileField label="Downloadable materials" path={f.download_file_path} onChange={(p) => setF({ ...f, download_file_path: p })} />
        </div>
        <div><Label>Slide deck</Label>
          <div className="mt-1"><SlideDeckEditor deck={deck} onChange={setDeck} /></div>
          <p className="mt-1 text-xs text-muted-foreground">When set, students see the in-site slide player instead of the slides link or file. Saved with "Save lesson".</p></div>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm"><Switch checked={!!f.published} onCheckedChange={(v) => setF({ ...f, published: v })} /> Published</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={!!f.is_sample} onCheckedChange={(v) => setF({ ...f, is_sample: v })} /> Mark as sample (needs review)</label>
        </div>
        <div className="flex gap-2">
          <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />} Save lesson</Button>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}

/* ---------------- Tests ---------------- */
function TestsAdmin() {
  const { data: lessons } = useLessons();
  const qc = useQueryClient();
  const { data: tests, isLoading } = useQuery({
    queryKey: ["admin-tests"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tests").select("*").order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const [open, setOpen] = useState<string | null>(null);
  const [newLesson, setNewLesson] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-tests"] });

  const create = async () => {
    const l = lessons?.find((x) => x.id === newLesson);
    if (!l) return toast.error("Choose a lesson first.");
    const { data, error } = await supabase.from("tests").insert({ lesson_id: l.id, title: `${l.title} Test`, published: false }).select().single();
    if (error) return toast.error(error.message);
    toast.success("Test created");
    setOpen(data.id);
    refresh();
  };
  const update = async (t: Test, patch: Partial<Test>) => {
    const { error } = await supabase.from("tests").update(patch).eq("id", t.id);
    if (error) toast.error(error.message);
    refresh();
  };
  const del = async (t: Test) => {
    if (!confirmDel(`the test "${t.title}" and all its questions and attempts`)) return;
    const { error } = await supabase.from("tests").delete().eq("id", t.id);
    if (error) toast.error(error.message); else toast.success("Test deleted");
    refresh();
  };

  if (isLoading) return <Loading />;
  const lessonTitle = new Map(lessons?.map((l) => [l.id, l.title]));
  return (
    <div className="mt-4 space-y-4">
      <Card className="flex flex-wrap items-end gap-3 p-4">
        <div className="flex-1">
          <Label htmlFor="nl">Create a test for lesson</Label>
          <select id="nl" value={newLesson} onChange={(e) => setNewLesson(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm">
            <option value="">Select a lesson</option>
            {lessons?.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
          </select>
        </div>
        <Button onClick={create}><Plus /> Create test</Button>
      </Card>
      {tests?.map((t) => (
        <Card key={t.id} className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-teal">{lessonTitle.get(t.lesson_id)}</p>
              <Input defaultValue={t.title} onBlur={(e) => e.target.value !== t.title && update(t, { title: e.target.value })} aria-label="Test title" className="mt-1 font-semibold" />
            </div>
            <label className="flex items-center gap-2 text-sm"><Switch checked={t.published} onCheckedChange={(v) => update(t, { published: v })} /> {t.published ? "Published" : "Draft"}</label>
            <label className="flex items-center gap-2 text-sm"><Switch checked={t.allow_retake} onCheckedChange={(v) => update(t, { allow_retake: v })} /> Retakes</label>
            <Button size="sm" variant="outline" onClick={() => setOpen(open === t.id ? null : t.id)}>{open === t.id ? "Close" : "Questions"}</Button>
            <Button size="sm" variant="ghost" onClick={() => del(t)} aria-label="Delete test"><Trash2 className="text-destructive" /></Button>
          </div>
          {open === t.id && (
            <>
              <div className="mt-3"><Label>Instructions</Label><Textarea rows={2} defaultValue={t.instructions} onBlur={(e) => e.target.value !== t.instructions && update(t, { instructions: e.target.value })} /></div>
              <QuestionsEditor testId={t.id} />
            </>
          )}
        </Card>
      ))}
    </div>
  );
}

const QTYPES = [
  ["multiple_choice", "Multiple choice"],
  ["letter_recognition", "Arabic letter recognition"],
  ["letter_name", "Match letter to its name"],
  ["vowel_mark", "Match letter / vowel mark"],
  ["vowel_recognition", "Recognise Fatha / Kasrah / Damma"],
  ["sound", "Correct sound with vowel mark"],
] as const;

function QuestionsEditor({ testId }: { testId: string }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-questions", testId],
    queryFn: async () => {
      const { data, error } = await supabase.from("questions").select("*").eq("test_id", testId).order("sort_order").order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const [editing, setEditing] = useState<Partial<Question> | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-questions", testId] });
  const move = async (i: number, dir: -1 | 1) => {
    if (!data) return;
    const j = i + dir;
    if (j < 0 || j >= data.length) return;
    const list = [...data];
    [list[i], list[j]] = [list[j], list[i]];
    await Promise.all(list.map((q, n) => supabase.from("questions").update({ sort_order: n + 1 }).eq("id", q.id)));
    refresh();
  };
  const del = async (q: Question) => {
    if (!confirmDel("this question")) return;
    const { error } = await supabase.from("questions").delete().eq("id", q.id);
    if (error) toast.error(error.message);
    refresh();
  };
  if (isLoading) return <Loading />;
  return (
    <div className="mt-4 space-y-2 border-t border-border pt-4">
      {data?.map((q, i) => (
        <div key={q.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background p-3">
          <Button size="icon" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
          <Button size="icon" variant="ghost" aria-label="Move down" disabled={i === data.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{i + 1}. {q.prompt} {q.prompt_arabic && <span className="arabic text-lg" lang="ar">{q.prompt_arabic}</span>}</p>
            <p className="text-xs text-muted-foreground">{QTYPES.find((t) => t[0] === q.question_type)?.[1]}{q.published ? "" : " · hidden"}</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setEditing(q)}><Pencil /> Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => del(q)} aria-label="Delete question"><Trash2 className="text-destructive" /></Button>
        </div>
      ))}
      {editing ? (
        <QuestionForm initial={editing} testId={testId} onDone={() => { setEditing(null); refresh(); }} />
      ) : (
        <Button size="sm" onClick={() => setEditing({ question_type: "multiple_choice", prompt: "", options: ["", ""], correct_index: 0, explanation: "", published: true, sort_order: (data?.length ?? 0) + 1 })}><Plus /> Add question</Button>
      )}
    </div>
  );
}

function QuestionForm({ initial, testId, onDone }: { initial: Partial<Question>; testId: string; onDone: () => void }) {
  const [f, setF] = useState(initial);
  const [opts, setOpts] = useState<string[]>(Array.isArray(initial.options) ? (initial.options as string[]) : ["", ""]);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    const clean = opts.map((o) => o.trim());
    if (!f.prompt?.trim()) return toast.error("Question text is required.");
    if (clean.length < 2 || clean.some((o) => !o)) return toast.error("Add at least two options and fill them all in.");
    const ci = f.correct_index ?? 0;
    if (ci < 0 || ci >= clean.length) return toast.error("Choose the correct answer.");
    setSaving(true);
    const payload = { test_id: testId, question_type: f.question_type ?? "multiple_choice", prompt: f.prompt.trim(), prompt_arabic: f.prompt_arabic?.trim() || null, options: clean, correct_index: ci, explanation: f.explanation ?? "", published: f.published ?? true, sort_order: f.sort_order ?? 0 };
    const { error } = f.id ? await supabase.from("questions").update(payload).eq("id", f.id) : await supabase.from("questions").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Question saved");
    onDone();
  };
  return (
    <div className="space-y-3 rounded-xl border border-gold bg-card p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Question type</Label>
          <select value={f.question_type ?? "multiple_choice"} onChange={(e) => setF({ ...f, question_type: e.target.value })} className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm">
            {QTYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select></div>
        <div><Label>Arabic shown large (optional)</Label><Input dir="rtl" lang="ar" className="arabic text-xl" value={f.prompt_arabic ?? ""} onChange={(e) => setF({ ...f, prompt_arabic: e.target.value })} /></div>
      </div>
      <div><Label>Question / instruction</Label><Input value={f.prompt ?? ""} onChange={(e) => setF({ ...f, prompt: e.target.value })} /></div>
      <div className="space-y-2">
        <Label>Options — select the correct one</Label>
        {opts.map((o, n) => (
          <div key={n} className="flex items-center gap-2">
            <input type="radio" name="correct" checked={(f.correct_index ?? 0) === n} onChange={() => setF({ ...f, correct_index: n })} aria-label={`Option ${n + 1} is correct`} className="size-4 accent-primary" />
            <Input value={o} onChange={(e) => setOpts(opts.map((x, k) => (k === n ? e.target.value : x)))} placeholder={`Option ${n + 1}`} />
            {opts.length > 2 && <Button type="button" size="icon" variant="ghost" aria-label="Remove option" onClick={() => { setOpts(opts.filter((_, k) => k !== n)); if ((f.correct_index ?? 0) >= n && (f.correct_index ?? 0) > 0) setF({ ...f, correct_index: (f.correct_index ?? 0) - 1 }); }}><X /></Button>}
          </div>
        ))}
        {opts.length < 6 && <Button type="button" size="sm" variant="outline" onClick={() => setOpts([...opts, ""])}><Plus /> Option</Button>}
      </div>
      <div><Label>Explanation (shown after submission when wrong)</Label><Textarea rows={2} value={f.explanation ?? ""} onChange={(e) => setF({ ...f, explanation: e.target.value })} /></div>
      <label className="flex items-center gap-2 text-sm"><Switch checked={f.published ?? true} onCheckedChange={(v) => setF({ ...f, published: v })} /> Published</label>
      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={saving}>{saving && <Loader2 className="animate-spin" />} Save question</Button>
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  );
}

/* ---------------- Announcements ---------------- */
const toLocalInput = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");

function AnnouncementsAdmin() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-ann"],
    queryFn: async () => {
      const { data, error } = await supabase.from("announcements").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const [editing, setEditing] = useState<Partial<Ann> | null>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-ann"] }); qc.invalidateQueries({ queryKey: ["active-announcement"] }); };
  const toggle = async (a: Ann) => {
    const { error } = await supabase.from("announcements").update({ enabled: !a.enabled }).eq("id", a.id);
    if (error) toast.error(error.message);
    refresh();
  };
  const del = async (a: Ann) => {
    if (!confirmDel(`the announcement "${a.title}"`)) return;
    await supabase.from("announcements").delete().eq("id", a.id);
    refresh();
  };
  if (isLoading) return <Loading />;
  return (
    <div className="mt-4 space-y-4">
      <div className="flex justify-end"><Button onClick={() => setEditing({ title: "We're Live!", message: "", platform: "YouTube", button_text: "Watch Live", time_zone: "Europe/London", frequency: "session", enabled: false })}><Plus /> New announcement</Button></div>
      {editing && <AnnForm initial={editing} onDone={() => { setEditing(null); refresh(); }} />}
      {data?.length === 0 && !editing && <p className="text-muted-foreground">No announcements yet.</p>}
      {data?.map((a) => (
        <Card key={a.id} className="flex flex-wrap items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-brown">{a.title}</p>
            <p className="text-xs text-muted-foreground">
              {a.platform} · {a.start_at ? new Date(a.start_at).toLocaleString() : "no start"} → {a.end_at ? new Date(a.end_at).toLocaleString() : "no end"} · {a.frequency === "session" ? "once per session" : "every visit"}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm"><Switch checked={a.enabled} onCheckedChange={() => toggle(a)} /> {a.enabled ? "Enabled" : "Disabled"}</label>
          <Button size="sm" variant="outline" onClick={() => setEditing(a)}><Pencil /> Edit</Button>
          <Button size="sm" variant="ghost" onClick={() => del(a)} aria-label="Delete announcement"><Trash2 className="text-destructive" /></Button>
        </Card>
      ))}
    </div>
  );
}

function AnnForm({ initial, onDone }: { initial: Partial<Ann>; onDone: () => void }) {
  const [f, setF] = useState(initial);
  const [start, setStart] = useState(toLocalInput(initial.start_at ?? null));
  const [end, setEnd] = useState(toLocalInput(initial.end_at ?? null));
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  // datetime-local values are interpreted as UTC so they round-trip predictably; the chosen time zone is used for display.
  const toIso = (v: string) => (v ? new Date(`${v}:00Z`).toISOString() : null);
  const save = async () => {
    if (!f.title?.trim()) return toast.error("Title is required.");
    if (f.destination_url && !isSafeUrl(f.destination_url)) return toast.error("Destination must be a full https:// link.");
    if (start && end && toIso(end)! <= toIso(start)!) return toast.error("End must be after start.");
    setSaving(true);
    const payload = { title: f.title.trim(), message: f.message ?? "", platform: f.platform ?? "", start_at: toIso(start), end_at: toIso(end), time_zone: f.time_zone || "Europe/London", destination_url: f.destination_url?.trim() || null, button_text: f.button_text || "Open", enabled: !!f.enabled, frequency: f.frequency ?? "session" };
    const { error } = f.id ? await supabase.from("announcements").update(payload).eq("id", f.id) : await supabase.from("announcements").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Announcement saved");
    onDone();
  };
  return (
    <Card className="space-y-3 border-gold">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Title</Label><Input value={f.title ?? ""} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        <div><Label>Platform name</Label><Input value={f.platform ?? ""} onChange={(e) => setF({ ...f, platform: e.target.value })} /></div>
      </div>
      <div><Label>Message</Label><Textarea rows={2} value={f.message ?? ""} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><Label>Start (UTC)</Label><Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></div>
        <div><Label>End (UTC, optional)</Label><Input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></div>
        <div><Label>Display time zone</Label><Input value={f.time_zone ?? ""} placeholder="Europe/London" onChange={(e) => setF({ ...f, time_zone: e.target.value })} /></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Destination URL</Label><Input placeholder="https://…" value={f.destination_url ?? ""} onChange={(e) => setF({ ...f, destination_url: e.target.value })} /></div>
        <div><Label>Button text</Label><Input value={f.button_text ?? ""} onChange={(e) => setF({ ...f, button_text: e.target.value })} /></div>
      </div>
      <div className="flex flex-wrap items-center gap-6">
        <label className="flex items-center gap-2 text-sm"><Switch checked={!!f.enabled} onCheckedChange={(v) => setF({ ...f, enabled: v })} /> Enabled</label>
        <label className="flex items-center gap-2 text-sm">Show
          <select value={f.frequency ?? "session"} onChange={(e) => setF({ ...f, frequency: e.target.value })} className="h-9 rounded-md border border-input bg-card px-2">
            <option value="session">once per browser session</option>
            <option value="every_visit">on every visit</option>
          </select>
        </label>
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={saving}>{saving && <Loader2 className="animate-spin" />} Save</Button>
        <Button size="sm" variant="outline" onClick={() => setPreview(true)}><Eye /> Preview</Button>
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brown/40 p-4" onClick={() => setPreview(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md">
            <AnnouncementCard a={{ title: f.title ?? "", message: f.message ?? "", platform: f.platform ?? "", start_at: toIso(start), time_zone: f.time_zone || "Europe/London", destination_url: f.destination_url ?? null, button_text: f.button_text ?? "" }} onClose={() => setPreview(false)} />
          </div>
        </div>
      )}
    </Card>
  );
}

/* ---------------- Settings ---------------- */
const SETTINGS = [
  ["youtube_channel_url", "YouTube channel URL", "input"],
  ["hero_heading", "Homepage heading", "input"],
  ["hero_text", "Homepage introduction", "textarea"],
  ["about_text", "About page text (blank line between paragraphs)", "textarea"],
  ["contact_intro", "Contact page welcome message", "textarea"],
] as const;

function SettingsAdmin() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("*");
      return Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) as Record<string, string>;
    },
  });
  const [vals, setVals] = useState<Record<string, string> | null>(null);
  const [saving, setSaving] = useState(false);
  if (isLoading || !data) return <Loading />;
  const v = vals ?? data;
  const save = async () => {
    if (v.youtube_channel_url && !isSafeUrl(v.youtube_channel_url)) return toast.error("YouTube link must start with https://");
    setSaving(true);
    const { error } = await supabase.from("site_settings").upsert(SETTINGS.map(([k]) => ({ key: k, value: v[k] ?? "", updated_at: new Date().toISOString() })));
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Settings saved");
    qc.invalidateQueries({ queryKey: ["settings"] });
    qc.invalidateQueries({ queryKey: ["admin-settings"] });
  };
  return (
    <Card className="mt-4 space-y-4">
      {SETTINGS.map(([k, label, kind]) => (
        <div key={k}>
          <Label htmlFor={k}>{label}</Label>
          {kind === "input" ? (
            <Input id={k} value={v[k] ?? ""} onChange={(e) => setVals({ ...v, [k]: e.target.value })} />
          ) : (
            <Textarea id={k} rows={k === "about_text" ? 6 : 3} value={v[k] ?? ""} onChange={(e) => setVals({ ...v, [k]: e.target.value })} />
          )}
        </div>
      ))}
      <Button onClick={save} disabled={saving}>{saving && <Loader2 className="animate-spin" />} Save settings</Button>
    </Card>
  );
}

/* ---------------- Activity ---------------- */
type AttemptRow = { id: string; percentage: number; correct_count: number; total: number; created_at: string; user_id: string; tests: { title: string } | null; name: string };

function ActivityAdmin() {
  const [open, setOpen] = useState<string | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ["admin-activity"],
    queryFn: async () => {
      const { data, error } = await supabase.from("test_attempts").select("id,percentage,correct_count,total,created_at,user_id,tests(title)").order("created_at", { ascending: true }).limit(500);
      if (error) throw error;
      const ids = [...new Set(data.map((a) => a.user_id))];
      const { data: profiles } = ids.length ? await supabase.from("profiles").select("id,first_name,surname").in("id", ids) : { data: [] };
      const names = new Map((profiles ?? []).map((p) => [p.id, `${p.first_name} ${p.surname}`.trim()]));
      return data.map((a) => ({ ...a, name: names.get(a.user_id) || "Student" })) as AttemptRow[];
    },
  });
  if (isLoading) return <Loading />;
  if (!data?.length) return <Card className="mt-4"><p className="text-muted-foreground">No test attempts yet.</p></Card>;

  // Group attempts by student + test, oldest first.
  const groups = new Map<string, AttemptRow[]>();
  for (const a of data) {
    const key = `${a.user_id}|${a.tests?.title ?? "Test"}`;
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }

  return (
    <div className="mt-4 space-y-3">
      {[...groups.entries()].map(([key, attempts]) => {
        const first = attempts[0];
        const latest = attempts[attempts.length - 1];
        const best = Math.max(...attempts.map((a) => a.percentage));
        const change = latest.percentage - first.percentage;
        const isOpen = open === key;
        return (
          <Card key={key} className="p-4">
            <button className="flex w-full flex-wrap items-center justify-between gap-2 text-left" onClick={() => setOpen(isOpen ? null : key)} aria-expanded={isOpen}>
              <div>
                <p className="font-semibold text-brown">{first.name}</p>
                <p className="text-sm text-muted-foreground">{first.tests?.title}</p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <span>{attempts.length} attempt{attempts.length === 1 ? "" : "s"}</span>
                <span>Best: <strong className="text-teal">{best}%</strong></span>
                <span>Latest: <strong>{latest.percentage}%</strong></span>
                {attempts.length > 1 && (
                  <span className={change > 0 ? "text-success" : change < 0 ? "text-destructive" : "text-muted-foreground"}>
                    {change > 0 ? `+${change}% improvement` : change < 0 ? `${change}%` : "No change"}
                  </span>
                )}
                <Eye className="size-4 text-muted-foreground" />
              </div>
            </button>
            {isOpen && (
              <table className="mt-3 w-full border-t border-border text-sm">
                <thead className="text-left text-muted-foreground"><tr><th className="p-2">Attempt</th><th className="p-2">Score</th><th className="p-2">Date</th><th className="p-2"></th></tr></thead>
                <tbody>
                  {attempts.map((a, n) => (
                    <tr key={a.id} className="border-t border-border">
                      <td className="p-2">{n + 1}</td>
                      <td className="p-2 font-semibold">{a.percentage}% ({a.correct_count}/{a.total})</td>
                      <td className="p-2 text-muted-foreground">{new Date(a.created_at).toLocaleString()}</td>
                      <td className="p-2 text-right"><Button asChild size="sm" variant="outline"><Link to="/results/$attemptId" params={{ attemptId: a.id }}>View answers</Link></Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        );
      })}
    </div>
  );
}

/* ---------------- Messages ---------------- */
function MessagesAdmin() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-messages"],
    queryFn: async () => {
      const { data, error } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-messages"] });
  if (isLoading) return <Loading />;
  return (
    <div className="mt-4 space-y-3">
      {data?.length === 0 && <p className="text-muted-foreground">No messages yet.</p>}
      {data?.map((m) => (
        <Card key={m.id} className={`p-4 ${m.handled ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-brown">{m.name} · <a href={`mailto:${m.email}`} className="text-primary underline">{m.email}</a></p>
            <p className="text-xs text-muted-foreground">{new Date(m.created_at).toLocaleString()}</p>
          </div>
          <p className="mt-2 whitespace-pre-line text-sm">{m.message}</p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="outline" onClick={async () => { await supabase.from("contact_messages").update({ handled: !m.handled }).eq("id", m.id); refresh(); }}>{m.handled ? "Mark as new" : "Mark as handled"}</Button>
            <Button size="sm" variant="ghost" onClick={async () => { if (!confirmDel("this message")) return; await supabase.from("contact_messages").delete().eq("id", m.id); refresh(); }}><Trash2 className="text-destructive" /></Button>
          </div>
        </Card>
      ))}
    </div>
  );
}
