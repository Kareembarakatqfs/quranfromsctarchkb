import { useState } from "react";
import { Copy, GripVertical, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  ARABIC_ALPHABET,
  LAYOUTS,
  circleToPct,
  rectToPct,
  validateDeck,
  type CellBlock,
  type Deck,
  type Interactive,
  type LayoutName,
  type Slide,
} from "@/lib/slideDeck";

/* ---------- constructors ---------- */

export function emptyDeck(): Deck {
  return { slides: [newSlide("two-wide")] };
}

function newSlide(layout: LayoutName): Slide {
  return { layout, banner: { title: "New slide" }, cells: [{ type: "line", p: "Edit me" }] };
}

function newCell(type: CellBlock["type"]): CellBlock {
  switch (type) {
    case "line":
      return { type: "line", p: "" };
    case "cols":
      return { type: "cols", items: [{ h: "" }] };
    case "word":
      return { type: "word", ar: "" };
    case "demo":
      return { type: "demo", ar: "" };
    default:
      return { type, ar: "" };
  }
}

const CELL_TYPES: CellBlock["type"][] = ["big", "letter", "phrase", "head", "word", "line", "demo", "cols"];
const LAYOUT_NAMES: LayoutName[] = ["two-wide", "six-boxes", "grid-3x4"];
const INTERACTIVE_KINDS: Interactive["kind"][] = ["alphabet-overview", "tap-identify", "read-aloud-quiz", "recite-order"];
const KIND_LABEL: Record<Interactive["kind"], string> = {
  "alphabet-overview": "Alphabet overview (circled letters)",
  "tap-identify": "Tap-to-identify (green/red)",
  "read-aloud-quiz": "Read aloud (recorded, one by one)",
  "recite-order": "Recite in order (recorded, memory)",
};

/* ---------- small layout-aware preview, reimplemented from slideDeck.ts (not LessonPlayer's
 * runtime-coupled SlideView) just well enough to click and edit cells visually ---------- */

function pos(b: { left: number; top: number; width: number; height: number }): React.CSSProperties {
  return { position: "absolute", left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%` };
}

function cellPreviewText(c: CellBlock): string {
  switch (c.type) {
    case "line":
      return c.p || "(empty line)";
    case "cols":
      return c.items.map((i) => i.h).filter(Boolean).join(" · ") || "(empty columns)";
    case "word":
      return c.ar || "(empty)";
    case "demo":
      return (c.ar || "(empty)").replace(/[[\]]/g, "");
    default:
      return c.ar || "(empty)";
  }
}

/* ---------- main editor ---------- */

export function SlideDeckEditor({ deck, onChange }: { deck: Deck | null; onChange: (d: Deck | null) => void }) {
  const [tab, setTab] = useState<"visual" | "json">("visual");
  const [jsonText, setJsonText] = useState(deck ? JSON.stringify(deck, null, 2) : "");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [selected, setSelected] = useState(0);
  const [dragFrom, setDragFrom] = useState<number | null>(null);

  const d = deck;
  const slide = d?.slides[selected];

  const update = (next: Deck) => {
    onChange(next);
    setJsonText(JSON.stringify(next, null, 2));
  };
  const updateSlide = (i: number, patch: Partial<Slide>) => {
    if (!d) return;
    const slides = d.slides.map((s, n) => (n === i ? { ...s, ...patch } : s));
    update({ ...d, slides });
  };

  const addSlide = () => {
    if (!d) {
      update({ slides: [newSlide("two-wide")] });
      setSelected(0);
      return;
    }
    const slides = [...d.slides, newSlide(d.slides[selected]?.layout ?? "two-wide")];
    update({ ...d, slides });
    setSelected(slides.length - 1);
  };
  const duplicateSlide = (i: number) => {
    if (!d) return;
    const copy = JSON.parse(JSON.stringify(d.slides[i])) as Slide;
    const slides = [...d.slides.slice(0, i + 1), copy, ...d.slides.slice(i + 1)];
    update({ ...d, slides });
    setSelected(i + 1);
  };
  const deleteSlide = (i: number) => {
    if (!d) return;
    if (d.slides.length <= 1) {
      if (!window.confirm("Delete the last slide? This removes the whole slide deck from this lesson.")) return;
      onChange(null);
      setJsonText("");
      return;
    }
    const slides = d.slides.filter((_, n) => n !== i);
    update({ ...d, slides });
    setSelected(Math.max(0, Math.min(selected, slides.length - 1)));
  };
  const moveSlide = (from: number, to: number) => {
    if (!d || from === to || to < 0 || to >= d.slides.length) return;
    const slides = [...d.slides];
    const [m] = slides.splice(from, 1);
    slides.splice(to, 0, m);
    update({ ...d, slides });
    setSelected(to);
  };

  const applyJson = () => {
    const r = validateDeck(jsonText.trim() || "{}");
    if (!r.ok) return setJsonError(r.error);
    setJsonError(null);
    onChange(r.deck);
    setSelected(0);
    setTab("visual");
  };

  if (!d) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center">
        <p className="text-sm text-muted-foreground">This lesson has no slide deck yet. Students see the slides link or file instead.</p>
        <Button type="button" className="mt-3" onClick={addSlide}><Plus /> Create a slide deck</Button>
      </div>
    );
  }

  return (
    <div>
      <Tabs value={tab} onValueChange={(v) => setTab(v as "visual" | "json")}>
        <div className="flex items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="visual">Visual editor</TabsTrigger>
            <TabsTrigger value="json">JSON (advanced)</TabsTrigger>
          </TabsList>
          <Button type="button" size="sm" variant="ghost" onClick={() => { if (window.confirm("Remove the whole slide deck from this lesson?")) { onChange(null); setJsonText(""); } }}>
            <Trash2 className="text-destructive" /> Remove deck
          </Button>
        </div>

        <TabsContent value="visual" className="mt-3 space-y-3">
          {/* filmstrip */}
          <div className="flex gap-2 overflow-x-auto rounded-lg border border-border bg-muted/40 p-2">
            {d.slides.map((s, i) => (
              <button
                key={i}
                type="button"
                draggable
                onDragStart={() => setDragFrom(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (dragFrom !== null) moveSlide(dragFrom, i); setDragFrom(null); }}
                onClick={() => setSelected(i)}
                className={cn(
                  "group relative flex h-16 w-24 shrink-0 flex-col items-center justify-center rounded-md border-2 bg-card text-[10px] font-medium",
                  i === selected ? "border-primary" : "border-border hover:border-primary/50",
                )}
                title={s.banner?.title || `Slide ${i + 1}`}
              >
                <GripVertical className="absolute left-0.5 top-0.5 size-3 text-muted-foreground/50" />
                <span className="px-1 text-center leading-tight text-foreground/80">{i + 1}. {slideKindLabel(s)}</span>
                <span className="mt-0.5 truncate px-1 text-muted-foreground">{s.banner?.title || "—"}</span>
              </button>
            ))}
            <Button type="button" variant="outline" size="icon" className="h-16 w-12 shrink-0" onClick={addSlide} aria-label="Add slide"><Plus /></Button>
          </div>

          {slide && (
            <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => duplicateSlide(selected)}><Copy /> Duplicate</Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => deleteSlide(selected)}><Trash2 className="text-destructive" /> Delete slide</Button>
                </div>
                <SlideCanvas slide={slide} onPatch={(patch) => updateSlide(selected, patch)} />
              </div>
              <SlideEditPanel slide={slide} onPatch={(patch) => updateSlide(selected, patch)} />
            </div>
          )}
        </TabsContent>

        <TabsContent value="json" className="mt-3 space-y-2">
          <Textarea rows={16} className="font-mono text-xs" value={jsonText} onChange={(e) => setJsonText(e.target.value)} />
          {jsonError && <p className="text-sm text-destructive">{jsonError}</p>}
          <Button type="button" size="sm" onClick={applyJson}>Apply JSON to visual editor</Button>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function slideKindLabel(s: Slide): string {
  if (s.quiz) return "Quiz";
  if (s.results) return "Results";
  if (s.interactive) return "Interactive";
  return "Content";
}

/* ---------- visual canvas ---------- */

function SlideCanvas({ slide, onPatch }: { slide: Slide; onPatch: (p: Partial<Slide>) => void }) {
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const layout = LAYOUTS[slide.layout];
  const banner = rectToPct(layout.banner, layout.w, layout.h);
  const left = circleToPct(layout.left, layout.w, layout.h);
  const right = circleToPct(layout.right, layout.w, layout.h);

  const kind = slide.quiz ? "quiz" : slide.results ? "results" : slide.interactive ? "interactive" : "content";

  const moveCell = (from: number, to: number) => {
    const cells = [...(slide.cells ?? [])];
    if (to < 0 || to >= layout.cells.length) return;
    while (cells.length <= Math.max(from, to)) cells.push(newCell("line"));
    const tmp = cells[from];
    cells[from] = cells[to];
    cells[to] = tmp;
    onPatch({ cells: cells.filter((c, i) => i === cells.length - 1 || c || i < cells.length) });
  };

  return (
    <div className="relative mx-auto w-full overflow-hidden rounded-lg border border-border bg-[#faf6ee]" style={{ aspectRatio: `${layout.w} / ${layout.h}` }}>
      {slide.banner && (
        <div style={pos(banner)} className="flex flex-col items-center justify-center rounded-md border border-gold/40 bg-gold/10 px-2 text-center">
          <p className="truncate text-[2.2cqw] font-bold text-brown" style={{ fontSize: "min(2.6cqw, 18px)" }}>{slide.banner.title || "(banner title)"}</p>
          {slide.banner.sub && <p className="truncate text-muted-foreground" style={{ fontSize: "min(1.8cqw, 12px)" }}>{slide.banner.sub}</p>}
        </div>
      )}
      <div style={pos(left)} className="flex items-center justify-center rounded-full border border-teal/40 bg-teal/10 text-[10px] text-teal">◐</div>
      <div style={pos(right)} className="flex items-center justify-center rounded-full border border-teal/40 bg-teal/10 text-[10px] text-teal">◑</div>

      {kind === "content" &&
        layout.cells.map((rect, i) => {
          const box = rectToPct(rect, layout.w, layout.h);
          const cell = slide.cells?.[i];
          return (
            <button
              key={i}
              type="button"
              draggable={!!cell}
              onDragStart={() => setDragFrom(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (dragFrom !== null) moveCell(dragFrom, i); setDragFrom(null); }}
              onClick={() => setSelectedCell(i)}
              style={pos(box)}
              className={cn(
                "flex items-center justify-center overflow-hidden rounded-md border-2 border-dashed p-1 text-center",
                cell ? "border-brown/30 bg-card" : "border-muted-foreground/20 bg-muted/20 text-muted-foreground",
                selectedCell === i && "border-primary border-solid ring-1 ring-primary",
              )}
            >
              <span dir="auto" className="truncate" style={{ fontSize: "min(2.2cqw, 14px)" }}>{cell ? cellPreviewText(cell) : "+ empty"}</span>
            </button>
          );
        })}

      {kind === "quiz" && (
        <div className="absolute inset-x-[14%] top-[40%] bottom-[6%] flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-brown/30 bg-card p-2 text-center">
          <p className="font-semibold" style={{ fontSize: "min(2cqw,13px)" }}>{slide.quiz?.prompt || "(quiz prompt)"}</p>
          <p className="text-muted-foreground" style={{ fontSize: "min(1.6cqw,11px)" }}>{(slide.quiz?.options ?? []).length} options</p>
        </div>
      )}
      {kind === "interactive" && (
        <div className="absolute inset-x-[14%] top-[40%] bottom-[6%] flex flex-col items-center justify-center gap-1 rounded-md border border-dashed border-brown/30 bg-card p-2 text-center">
          <p className="font-semibold" style={{ fontSize: "min(2cqw,13px)" }}>{slide.interactive ? KIND_LABEL[slide.interactive.kind] : "(interactive)"}</p>
          <p dir="rtl" lang="ar" className="arabic" style={{ fontSize: "min(2.4cqw,15px)" }}>{slide.interactive?.targets.join(" ") || "—"}</p>
        </div>
      )}
      {kind === "results" && (
        <div className="absolute inset-x-[14%] top-[40%] bottom-[6%] flex items-center justify-center rounded-md border border-dashed border-brown/30 bg-card text-muted-foreground" style={{ fontSize: "min(2cqw,13px)" }}>
          Results / score summary slide
        </div>
      )}
    </div>
  );
}

/* ---------- side edit panel ---------- */

function SlideEditPanel({ slide, onPatch }: { slide: Slide; onPatch: (p: Partial<Slide>) => void }) {
  const kind = slide.quiz ? "quiz" : slide.results ? "results" : slide.interactive ? "interactive" : "content";

  const setKind = (k: "content" | "quiz" | "interactive" | "results") => {
    if (k === "content") onPatch({ quiz: undefined, interactive: undefined, results: undefined, cells: slide.cells ?? [] });
    else if (k === "quiz") onPatch({ quiz: { prompt: "", options: [{ label: "", correct: true }, { label: "" }] }, interactive: undefined, results: undefined, layout: "two-wide" });
    else if (k === "interactive") onPatch({ interactive: { kind: "alphabet-overview", targets: [] }, quiz: undefined, results: undefined, layout: "two-wide" });
    else onPatch({ results: true, quiz: undefined, interactive: undefined });
  };

  return (
    <div className="space-y-4 rounded-lg border border-border bg-card p-3">
      <div>
        <Label>Slide type</Label>
        <RadioGroup value={kind} onValueChange={(v) => setKind(v as typeof kind)} className="mt-1 grid-cols-2">
          {(["content", "quiz", "interactive", "results"] as const).map((k) => (
            <label key={k} className="flex items-center gap-2 text-sm capitalize"><RadioGroupItem value={k} /> {k}</label>
          ))}
        </RadioGroup>
      </div>

      <div>
        <Label>Layout</Label>
        <Select value={slide.layout} onValueChange={(v) => onPatch({ layout: v as LayoutName })} disabled={kind !== "content"}>
          <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>{LAYOUT_NAMES.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
        </Select>
        {kind !== "content" && <p className="mt-1 text-xs text-muted-foreground">Quiz and interactive slides always use two-wide.</p>}
      </div>

      <div className="flex items-center gap-2">
        <Switch checked={!!slide.banner} onCheckedChange={(v) => onPatch({ banner: v ? { title: slide.banner?.title || "" } : undefined })} />
        <Label className="!mt-0">Show a banner</Label>
      </div>
      {slide.banner && (
        <div className="space-y-2 rounded-md border border-border p-2">
          <Input placeholder="Banner title" value={slide.banner.title} onChange={(e) => onPatch({ banner: { ...slide.banner!, title: e.target.value } })} />
          <Input placeholder="Subtitle (optional)" value={slide.banner.sub ?? ""} onChange={(e) => onPatch({ banner: { ...slide.banner!, sub: e.target.value || undefined } })} />
          <label className="flex items-center gap-2 text-xs"><Switch checked={!!slide.banner.ar} onCheckedChange={(v) => onPatch({ banner: { ...slide.banner!, ar: v || undefined } })} /> Title is Arabic</label>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm"><Switch checked={!!slide.rtl} onCheckedChange={(v) => onPatch({ rtl: v || undefined })} /> Fill cells right-to-left</label>

      {kind === "content" && <CellsEditor slide={slide} onPatch={onPatch} />}
      {kind === "quiz" && <QuizEditor slide={slide} onPatch={onPatch} />}
      {kind === "interactive" && <InteractiveEditor slide={slide} onPatch={onPatch} />}
    </div>
  );
}

function CellsEditor({ slide, onPatch }: { slide: Slide; onPatch: (p: Partial<Slide>) => void }) {
  const cells = slide.cells ?? [];
  const max = LAYOUTS[slide.layout].cells.length;
  const setCell = (i: number, c: CellBlock) => onPatch({ cells: cells.map((x, n) => (n === i ? c : x)) });
  const addCell = () => { if (cells.length < max) onPatch({ cells: [...cells, newCell("line")] }); };
  const removeCell = (i: number) => onPatch({ cells: cells.filter((_, n) => n !== i) });

  return (
    <div className="space-y-3">
      <Label>Cells ({cells.length}/{max})</Label>
      {cells.map((c, i) => (
        <div key={i} className="space-y-2 rounded-md border border-border p-2">
          <div className="flex items-center gap-2">
            <Select value={c.type} onValueChange={(v) => setCell(i, { ...newCell(v as CellBlock["type"]), reveal: c.reveal })}>
              <SelectTrigger className="h-8 flex-1 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>{CELL_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
            <Button type="button" size="icon" variant="ghost" onClick={() => removeCell(i)} aria-label="Remove cell"><X className="size-4" /></Button>
          </div>
          <CellFields cell={c} onChange={(nc) => setCell(i, nc)} />
          <label className="flex items-center gap-2 text-xs">
            <Switch checked={c.reveal !== undefined} onCheckedChange={(v) => setCell(i, { ...c, reveal: v ? 1 : undefined })} />
            Click to reveal
            {c.reveal !== undefined && (
              <Input type="number" min={1} className="h-7 w-16" value={c.reveal} onChange={(e) => setCell(i, { ...c, reveal: Math.max(1, Number(e.target.value) || 1) })} />
            )}
          </label>
        </div>
      ))}
      {cells.length < max && <Button type="button" size="sm" variant="outline" onClick={addCell}><Plus /> Add cell</Button>}
    </div>
  );
}

function CellFields({ cell, onChange }: { cell: CellBlock; onChange: (c: CellBlock) => void }) {
  if (cell.type === "line") {
    return <Input placeholder="Text" value={cell.p} onChange={(e) => onChange({ ...cell, p: e.target.value })} />;
  }
  if (cell.type === "cols") {
    const items = cell.items;
    return (
      <div className="space-y-1">
        {items.map((it, i) => (
          <div key={i} className="flex gap-1">
            <Input placeholder="Label" className="h-8 text-xs" value={it.h} onChange={(e) => onChange({ ...cell, items: items.map((x, n) => (n === i ? { ...x, h: e.target.value } : x)) })} />
            <Input placeholder="ar" dir="rtl" lang="ar" className="arabic h-8 w-20 text-xs" value={it.ar ?? ""} onChange={(e) => onChange({ ...cell, items: items.map((x, n) => (n === i ? { ...x, ar: e.target.value || undefined } : x)) })} />
            <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={() => onChange({ ...cell, items: items.filter((_, n) => n !== i) })}><X className="size-3" /></Button>
          </div>
        ))}
        <Button type="button" size="sm" variant="outline" onClick={() => onChange({ ...cell, items: [...items, { h: "" }] })}><Plus /> Row</Button>
      </div>
    );
  }
  if (cell.type === "demo") {
    return (
      <div className="space-y-1">
        <Input placeholder="Arabic (wrap red part in [brackets])" dir="rtl" lang="ar" className="arabic" value={cell.ar} onChange={(e) => onChange({ ...cell, ar: e.target.value })} />
        <Input placeholder="Caption (optional)" value={cell.p ?? ""} onChange={(e) => onChange({ ...cell, p: e.target.value || undefined })} />
      </div>
    );
  }
  if (cell.type === "word") {
    return (
      <div className="space-y-1">
        <Input placeholder="Arabic word" dir="rtl" lang="ar" className="arabic" value={cell.ar} onChange={(e) => onChange({ ...cell, ar: e.target.value })} />
        <div className="flex gap-1">
          <Input placeholder="Surah (optional)" className="h-8 text-xs" value={cell.ref?.surah ?? ""} onChange={(e) => onChange({ ...cell, ref: { surah: e.target.value, ayah: cell.ref?.ayah ?? "" } })} />
          <Input placeholder="Ayah (optional)" className="h-8 text-xs" value={cell.ref?.ayah ?? ""} onChange={(e) => onChange({ ...cell, ref: { surah: cell.ref?.surah ?? "", ayah: e.target.value } })} />
        </div>
      </div>
    );
  }
  return <Input placeholder="Arabic text" dir="rtl" lang="ar" className="arabic" value={cell.ar} onChange={(e) => onChange({ ...cell, ar: e.target.value })} />;
}

function QuizEditor({ slide, onPatch }: { slide: Slide; onPatch: (p: Partial<Slide>) => void }) {
  const q = slide.quiz!;
  const set = (patch: Partial<NonNullable<Slide["quiz"]>>) => onPatch({ quiz: { ...q, ...patch } });
  const setOpt = (i: number, patch: Partial<(typeof q.options)[number]>) => set({ options: q.options.map((o, n) => (n === i ? { ...o, ...patch } : o)) });
  const setCorrect = (i: number) => set({ options: q.options.map((o, n) => ({ ...o, correct: n === i })) });

  return (
    <div className="space-y-2">
      <div><Label>Prompt</Label><Textarea rows={2} value={q.prompt} onChange={(e) => set({ prompt: e.target.value })} /></div>
      <div><Label>Show (text displayed / played, optional)</Label><Input dir="auto" value={q.show ?? ""} onChange={(e) => set({ show: e.target.value || undefined })} /></div>
      <label className="flex items-center gap-2 text-sm"><Switch checked={!!q.showWord} onCheckedChange={(v) => set({ showWord: v || undefined })} /> Show as a large word</label>
      <label className="flex items-center gap-2 text-sm"><Switch checked={!!q.listen} onCheckedChange={(v) => set({ listen: v || undefined })} /> Play "show" aloud (listen-and-pick)</label>
      <div className="space-y-1">
        <Label>Options — select the correct one</Label>
        {q.options.map((o, i) => (
          <div key={i} className="flex items-center gap-1">
            <input type="radio" name="qcorrect" checked={!!o.correct} onChange={() => setCorrect(i)} className="size-4 accent-primary" aria-label={`Option ${i + 1} correct`} />
            <Input placeholder={`Option ${i + 1}`} value={o.label} onChange={(e) => setOpt(i, { label: e.target.value })} />
            <Input placeholder="ar" dir="rtl" lang="ar" className="arabic w-20" value={o.ar ?? ""} onChange={(e) => setOpt(i, { ar: e.target.value || undefined })} />
            {q.options.length > 2 && <Button type="button" size="icon" variant="ghost" onClick={() => set({ options: q.options.filter((_, n) => n !== i) })}><X className="size-4" /></Button>}
          </div>
        ))}
        {q.options.length < 4 && <Button type="button" size="sm" variant="outline" onClick={() => set({ options: [...q.options, { label: "" }] })}><Plus /> Option</Button>}
      </div>
    </div>
  );
}

function InteractiveEditor({ slide, onPatch }: { slide: Slide; onPatch: (p: Partial<Slide>) => void }) {
  const it = slide.interactive!;
  const set = (patch: Partial<Interactive>) => onPatch({ interactive: { ...it, ...patch } });
  const toggleTarget = (letter: string) => {
    const has = it.targets.includes(letter);
    set({ targets: has ? it.targets.filter((x) => x !== letter) : [...it.targets, letter] });
  };

  return (
    <div className="space-y-2">
      <div>
        <Label>Exercise kind</Label>
        <Select value={it.kind} onValueChange={(v) => set({ kind: v as Interactive["kind"] })}>
          <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
          <SelectContent>{INTERACTIVE_KINDS.map((k) => <SelectItem key={k} value={k}>{KIND_LABEL[k]}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div>
        <Label>Target letters (tap to toggle)</Label>
        <div dir="rtl" className="mt-1 grid grid-cols-7 gap-1">
          {ARABIC_ALPHABET.map((letter) => (
            <button
              key={letter}
              type="button"
              onClick={() => toggleTarget(letter)}
              className={cn(
                "arabic rounded-md border py-1 text-lg",
                it.targets.includes(letter) ? "border-primary bg-primary/15 font-bold" : "border-border text-muted-foreground hover:bg-accent",
              )}
            >
              {letter}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
