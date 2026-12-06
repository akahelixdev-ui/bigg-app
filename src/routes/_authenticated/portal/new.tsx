import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Check, CheckCircle2 } from "lucide-react";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loading } from "@/components/dash/Shell";
import { DocumentList } from "@/components/dash/ProposalView";
import { Uploader } from "@/components/dash/Uploader";
import { CATEGORIES, deleteDocument, errMsg, fmtMoney, useProfile, useUser, type ProposalStatus } from "@/lib/portal";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/portal/new")({
  validateSearch: (s: Record<string, unknown>): { id?: string } => {
    const id = s["id"];
    return typeof id === "string" && /^[0-9a-f-]{36}$/.test(id) ? { id } : {};
  },
  component: NewProposal,
});

const STEPS = ["Personal & academic", "Affiliation", "Research", "Methods, budget & timeline", "Documents", "Review & submit"];

type Form = {
  applicant: { title: string; fullName: string; email: string; phone: string; position: string; degree: string; expertise: string; orcid: string };
  affiliation: { institution: string; department: string; type: string; city: string; country: string; supervisor: string };
  title: string; category: string; summary: string; objectives: string;
  methodology: string; budget_amount: string; budget_currency: string; budget_notes: string;
  duration_months: string; start_date: string; timeline_notes: string; revision_response: string;
};

const empty: Form = {
  applicant: { title: "", fullName: "", email: "", phone: "", position: "", degree: "", expertise: "", orcid: "" },
  affiliation: { institution: "", department: "", type: "University", city: "", country: "Bangladesh", supervisor: "" },
  title: "", category: "", summary: "", objectives: "",
  methodology: "", budget_amount: "", budget_currency: "BDT", budget_notes: "",
  duration_months: "", start_date: "", timeline_notes: "", revision_response: "",
};

const req = (label: string, min = 1, max = 300) => z.string().trim().min(min, min > 1 ? `${label}: at least ${min} characters` : `${label} is required`).max(max, `${label} is too long`);
const stepSchemas = [
  z.object({ applicant: z.object({
    fullName: req("Full name", 2, 120), email: z.string().trim().email("Enter a valid email"), phone: z.string().trim().max(40).regex(/^[+\d\s()-]*$/, "Phone can contain digits, spaces and + ( ) -"),
    position: req("Position", 2, 120), degree: req("Highest degree", 2, 120), expertise: z.string().max(200), orcid: z.string().trim().regex(/^$|^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/, "ORCID format: 0000-0000-0000-0000"),
  }).passthrough() }).passthrough(),
  z.object({ affiliation: z.object({ institution: req("Institution", 2, 200), department: req("Department", 2, 200), country: req("Country", 2, 80), city: z.string().max(80), supervisor: z.string().max(120) }).passthrough() }).passthrough(),
  z.object({ title: req("Research title", 5, 250), category: req("Category"), summary: req("Summary", 20, 3000), objectives: req("Objectives", 20, 5000) }).passthrough(),
  z.object({
    methodology: req("Methodology", 20, 10000),
    budget_amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Enter the estimated budget as a number"),
    duration_months: z.string().regex(/^\d+$/, "Enter the duration in whole months").refine((v) => Number(v) >= 1 && Number(v) <= 120, "Duration must be 1–120 months"),
    budget_notes: z.string().max(3000), timeline_notes: z.string().max(5000),
  }).passthrough(),
];

function NewProposal() {
  const { id: initialId } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: user } = useUser();
  const { data: profile } = useProfile();
  const [id, setId] = useState<string | undefined>(initialId);
  const [status, setStatus] = useState<ProposalStatus>("draft");
  const [revisionNote, setRevisionNote] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [step, setStep] = useState(0);
  const [loaded, setLoaded] = useState(!initialId);
  const [saving, setSaving] = useState(false);
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (!initialId) return;
    supabase.from("proposals").select("*").eq("id", initialId).maybeSingle().then(({ data, error }) => {
      if (error || !data) { toast.error("Proposal not found"); navigate({ to: "/portal/applications" }); return; }
      if (!["draft", "revision_requested"].includes(data.status)) { navigate({ to: "/portal/applications/$id", params: { id: data.id } }); return; }
      setStatus(data.status);
      setRevisionNote(data.revision_note);
      setForm({
        applicant: { ...empty.applicant, ...(data.applicant as Partial<Form["applicant"]>) },
        affiliation: { ...empty.affiliation, ...(data.affiliation as Partial<Form["affiliation"]>) },
        title: data.title ?? "", category: data.category ?? "", summary: data.summary ?? "", objectives: data.objectives ?? "",
        methodology: data.methodology ?? "", budget_amount: data.budget_amount != null ? String(data.budget_amount) : "",
        budget_currency: data.budget_currency, budget_notes: data.budget_notes ?? "",
        duration_months: data.duration_months != null ? String(data.duration_months) : "", start_date: data.start_date ?? "",
        timeline_notes: data.timeline_notes ?? "", revision_response: data.revision_response ?? "",
      });
      setStep(Math.min(data.current_step, STEPS.length - 1));
      setLoaded(true);
    });
  }, [initialId, navigate]);

  // Prefill applicant info from the profile for new proposals.
  useEffect(() => {
    if (initialId || !profile) return;
    setForm((f) => f.applicant.fullName ? f : {
      ...f,
      applicant: { ...f.applicant, fullName: profile.full_name ?? "", email: profile.email ?? user?.email ?? "", phone: profile.phone ?? "", position: profile.title ?? "", orcid: profile.orcid ?? "" },
      affiliation: { ...f.affiliation, institution: profile.institution ?? "", department: profile.department ?? "", country: profile.country || "Bangladesh" },
    });
  }, [profile, user, initialId]);

  const docs = useQuery({
    queryKey: ["proposal-docs", id],
    enabled: !!id,
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await supabase.from("documents").select("*").eq("proposal_id", id ?? "").order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setA = (k: keyof Form["applicant"], v: string) => setForm((f) => ({ ...f, applicant: { ...f.applicant, [k]: v } }));
  const setF = (k: keyof Form["affiliation"], v: string) => setForm((f) => ({ ...f, affiliation: { ...f.affiliation, [k]: v } }));

  async function save(nextStep = step, quiet = false): Promise<string | undefined> {
    if (!user) return;
    if (!isSupabaseConfigured()) {
      if (!quiet) toast.info("Preview mode — Neon database connection coming next");
      return id ?? "preview-draft";
    }
    setSaving(true);
    const payload = {
      applicant: form.applicant, affiliation: form.affiliation,
      title: form.title.trim(), category: form.category || null, summary: form.summary || null, objectives: form.objectives || null,
      methodology: form.methodology || null, budget_amount: form.budget_amount ? Number(form.budget_amount) : null,
      budget_currency: form.budget_currency, budget_notes: form.budget_notes || null,
      duration_months: form.duration_months ? Number(form.duration_months) : null, start_date: form.start_date || null,
      timeline_notes: form.timeline_notes || null, current_step: nextStep,
      ...(status === "revision_requested" ? { revision_response: form.revision_response || null } : {}),
    };
    try {
      if (id) {
        const { error } = await supabase.from("proposals").update(payload).eq("id", id);
        if (error) throw error;
        if (!quiet) toast.success("Draft saved");
        return id;
      }
      const { data, error } = await supabase.from("proposals").insert({ ...payload, researcher_id: user.id }).select("id").single();
      if (error) throw error;
      setId(data.id);
      navigate({ to: "/portal/new", search: { id: data.id }, replace: true });
      if (!quiet) toast.success("Draft saved");
      return data.id;
    } catch (e) {
      toast.error(errMsg(e));
      return undefined;
    } finally {
      setSaving(false);
      qc.invalidateQueries({ queryKey: ["my-proposals"] });
      qc.invalidateQueries({ queryKey: ["portal-overview"] });
    }
  }

  function validate(s: number) {
    const schema = stepSchemas[s];
    if (!schema) return true;
    const r = schema.safeParse(form);
    if (r.success) { setErrors([]); return true; }
    setErrors(r.error.issues.map((i) => i.message));
    return false;
  }

  async function next() {
    if (!validate(step)) return;
    const saved = await save(step + 1, true);
    if (saved) { setStep(step + 1); window.scrollTo({ top: 0 }); }
  }

  async function submit() {
    for (let s = 0; s < stepSchemas.length; s++) if (!validate(s)) { setStep(s); return; }
    if (status === "revision_requested" && form.revision_response.trim().length < 5) { setErrors(["Describe how you addressed the requested revisions"]); return; }
    if (!agree) { setErrors(["Please confirm the declaration"]); return; }
    const pid = await save(step, true);
    if (!pid) return;
    if (!isSupabaseConfigured()) {
      setDone("BIGG-PREVIEW");
      return;
    }
    setSaving(true);
    const { error } = await supabase.rpc("submit_proposal", { _id: pid });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries();
    const { data } = await supabase.from("proposals").select("reference").eq("id", pid).single();
    setDone(data?.reference ?? "your proposal");
  }

  if (!loaded || !user) return <Loading />;

  if (done) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">Proposal submitted</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Thank you. Your proposal <span className="font-medium text-foreground">{done}</span> has been received. Our scientific team will review it and you'll be notified of any updates here and in your notifications.
        </p>
        <div className="mt-8 flex justify-center gap-2">
          {id && <Button asChild><Link to="/portal/applications/$id" params={{ id }}>View application</Link></Button>}
          <Button variant="outline" asChild><Link to="/portal">Back to overview</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <aside>
        <p className="eyebrow text-primary">{status === "revision_requested" ? "Revision" : "New proposal"}</p>
        <p className="mt-1 text-xs text-muted-foreground">Step {step + 1} of {STEPS.length}</p>
        <div className="mt-3 h-1 rounded-full bg-secondary lg:hidden"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
        <ol className="mt-6 hidden space-y-1 lg:block">
          {STEPS.map((s, i) => (
            <li key={s}>
              <button type="button" disabled={i > step} onClick={() => setStep(i)}
                className={cn("flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px]", i === step ? "bg-secondary font-medium" : i < step ? "text-foreground hover:bg-secondary/60" : "text-muted-foreground")}>
                <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px]", i < step ? "border-primary bg-primary text-primary-foreground" : i === step ? "border-primary text-primary" : "border-border")}>
                  {i < step ? <Check className="h-3 w-3" /> : i + 1}
                </span>
                {s}
              </button>
            </li>
          ))}
        </ol>
      </aside>

      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{STEPS[step]}</h1>
        {revisionNote && status === "revision_requested" && (
          <div className="mt-4 rounded-md border border-warning/50 bg-warning/5 p-4 text-sm">
            <p className="font-medium">Revision requested by BIGG</p>
            <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{revisionNote}</p>
          </div>
        )}
        {errors.length > 0 && (
          <div role="alert" className="mt-4 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            <ul className="list-inside list-disc space-y-0.5">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
        )}

        <div className="mt-8 grid gap-5">
          {step === 0 && (
            <>
              <Row>
                <F label="Title" id="a-title"><select id="a-title" value={form.applicant.title} onChange={(e) => setA("title", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">{["", "Dr.", "Prof.", "Mr.", "Ms.", "Mx."].map((t) => <option key={t} value={t}>{t || "—"}</option>)}</select></F>
                <F label="Full name *" id="a-name"><Input id="a-name" value={form.applicant.fullName} onChange={(e) => setA("fullName", e.target.value)} /></F>
              </Row>
              <Row>
                <F label="Email *" id="a-email"><Input id="a-email" type="email" value={form.applicant.email} onChange={(e) => setA("email", e.target.value)} /></F>
                <F label="Phone" id="a-phone"><Input id="a-phone" value={form.applicant.phone} onChange={(e) => setA("phone", e.target.value)} /></F>
              </Row>
              <Row>
                <F label="Current position *" id="a-pos" hint="e.g. Associate Professor, PhD candidate"><Input id="a-pos" value={form.applicant.position} onChange={(e) => setA("position", e.target.value)} /></F>
                <F label="Highest degree *" id="a-deg"><Input id="a-deg" value={form.applicant.degree} onChange={(e) => setA("degree", e.target.value)} /></F>
              </Row>
              <Row>
                <F label="Field of expertise" id="a-exp"><Input id="a-exp" value={form.applicant.expertise} onChange={(e) => setA("expertise", e.target.value)} /></F>
                <F label="ORCID iD" id="a-orcid"><Input id="a-orcid" placeholder="0000-0000-0000-0000" value={form.applicant.orcid} onChange={(e) => setA("orcid", e.target.value)} /></F>
              </Row>
            </>
          )}
          {step === 1 && (
            <>
              <F label="University or institution *" id="f-inst"><Input id="f-inst" value={form.affiliation.institution} onChange={(e) => setF("institution", e.target.value)} /></F>
              <Row>
                <F label="Department / faculty *" id="f-dept"><Input id="f-dept" value={form.affiliation.department} onChange={(e) => setF("department", e.target.value)} /></F>
                <F label="Institution type" id="f-type"><select id="f-type" value={form.affiliation.type} onChange={(e) => setF("type", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm">{["University", "Hospital / clinical", "Government / public health", "Research institute", "Industry", "Non-profit", "Other"].map((t) => <option key={t}>{t}</option>)}</select></F>
              </Row>
              <Row>
                <F label="City" id="f-city"><Input id="f-city" value={form.affiliation.city} onChange={(e) => setF("city", e.target.value)} /></F>
                <F label="Country *" id="f-country"><Input id="f-country" value={form.affiliation.country} onChange={(e) => setF("country", e.target.value)} /></F>
              </Row>
              <F label="Supervisor or principal investigator" id="f-sup" hint="If you are a student or early-career researcher"><Input id="f-sup" value={form.affiliation.supervisor} onChange={(e) => setF("supervisor", e.target.value)} /></F>
            </>
          )}
          {step === 2 && (
            <>
              <F label="Research title *" id="r-title"><Input id="r-title" value={form.title} onChange={(e) => set("title", e.target.value)} /></F>
              <F label="Research category *" id="r-cat"><select id="r-cat" value={form.category} onChange={(e) => set("category", e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"><option value="">Select a category</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></F>
              <F label="Summary *" id="r-sum" hint={`${form.summary.length}/3000`}><Textarea id="r-sum" rows={5} value={form.summary} onChange={(e) => set("summary", e.target.value)} /></F>
              <F label="Research objectives *" id="r-obj" hint="List your primary and secondary objectives"><Textarea id="r-obj" rows={6} value={form.objectives} onChange={(e) => set("objectives", e.target.value)} /></F>
            </>
          )}
          {step === 3 && (
            <>
              <F label="Research methodology *" id="m-meth" hint="Study design, samples, laboratory and analytical methods"><Textarea id="m-meth" rows={8} value={form.methodology} onChange={(e) => set("methodology", e.target.value)} /></F>
              <Row>
                <F label="Estimated budget *" id="m-bud">
                  <div className="flex gap-2">
                    <select aria-label="Currency" value={form.budget_currency} onChange={(e) => set("budget_currency", e.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm">{["BDT", "USD", "EUR", "GBP"].map((c) => <option key={c}>{c}</option>)}</select>
                    <Input id="m-bud" inputMode="decimal" value={form.budget_amount} onChange={(e) => set("budget_amount", e.target.value.replace(/[^\d.]/g, ""))} />
                  </div>
                </F>
                <F label="Duration (months) *" id="m-dur"><Input id="m-dur" inputMode="numeric" value={form.duration_months} onChange={(e) => set("duration_months", e.target.value.replace(/\D/g, ""))} /></F>
              </Row>
              <Row>
                <F label="Proposed start date" id="m-start"><Input id="m-start" type="date" value={form.start_date} onChange={(e) => set("start_date", e.target.value)} /></F>
                <div />
              </Row>
              <F label="Budget breakdown" id="m-bn"><Textarea id="m-bn" rows={4} value={form.budget_notes} onChange={(e) => set("budget_notes", e.target.value)} /></F>
              <F label="Timeline & milestones" id="m-tl"><Textarea id="m-tl" rows={4} value={form.timeline_notes} onChange={(e) => set("timeline_notes", e.target.value)} /></F>
            </>
          )}
          {step === 4 && id && (
            <>
              <p className="text-sm text-muted-foreground">Upload your full proposal document and any supporting files, such as CVs, ethics approval, letters of support or budget sheets.</p>
              <Uploader ownerId={user.id} proposalId={id} kinds={["Full proposal", "CV", "Ethics approval", "Letter of support", "Budget sheet", "Supporting document"]} onDone={() => docs.refetch()} />
              <DocumentList docs={docs.data ?? []} onDelete={async (d) => { try { await deleteDocument(d); docs.refetch(); } catch (e) { toast.error(errMsg(e)); } }} />
            </>
          )}
          {step === 5 && (
            <div className="space-y-6 text-sm">
              <Summary title="Applicant" onEdit={() => setStep(0)} rows={[["Name", `${form.applicant.title} ${form.applicant.fullName}`], ["Email", form.applicant.email], ["Position", form.applicant.position]]} />
              <Summary title="Affiliation" onEdit={() => setStep(1)} rows={[["Institution", form.affiliation.institution], ["Department", form.affiliation.department], ["Country", form.affiliation.country]]} />
              <Summary title="Research" onEdit={() => setStep(2)} rows={[["Title", form.title], ["Category", form.category], ["Objectives", form.objectives]]} />
              <Summary title="Methods, budget & timeline" onEdit={() => setStep(3)} rows={[["Budget", form.budget_amount ? fmtMoney(Number(form.budget_amount), form.budget_currency) : ""], ["Duration", form.duration_months ? `${form.duration_months} months` : ""], ["Methodology", form.methodology]]} />
              <Summary title="Documents" onEdit={() => setStep(4)} rows={[["Files", (docs.data ?? []).map((d) => d.name).join(", ") || "None uploaded"]]} />
              {status === "revision_requested" && (
                <F label="Response to revision request *" id="rev"><Textarea id="rev" rows={5} value={form.revision_response} onChange={(e) => set("revision_response", e.target.value)} placeholder="Summarise the changes you made" /></F>
              )}
              <label className="flex items-start gap-3 rounded-md border border-border p-4">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span className="text-muted-foreground">I confirm the information in this proposal is accurate and that I am authorised to submit it on behalf of my institution.</span>
              </label>
            </div>
          )}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
          <Button variant="ghost" disabled={step === 0 || saving} onClick={() => { setErrors([]); setStep(step - 1); }}>Back</Button>
          <div className="flex gap-2">
            <Button variant="outline" disabled={saving} onClick={() => void save()}>Save draft</Button>
            {step < STEPS.length - 1 ? (
              <Button disabled={saving} onClick={() => void next()}>{saving ? "Saving…" : "Continue"}</Button>
            ) : (
              <Button disabled={saving} onClick={() => void submit()}>{saving ? "Submitting…" : status === "revision_requested" ? "Resubmit proposal" : "Submit proposal"}</Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-5 sm:grid-cols-2">{children}</div>;
}
function F({ label, id, hint, children }: { label: string; id: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-2"><Label htmlFor={id}>{label}</Label>{hint && <span className="text-xs text-muted-foreground">{hint}</span>}</div>
      {children}
    </div>
  );
}
function Summary({ title, rows, onEdit }: { title: string; rows: [string, string][]; onEdit: () => void }) {
  return (
    <section>
      <div className="mb-1 flex items-center justify-between"><h2 className="text-[13px] font-medium text-muted-foreground">{title}</h2><button type="button" onClick={onEdit} className="text-xs text-primary hover:underline">Edit</button></div>
      <dl className="divide-y divide-border border-y border-border">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 py-2.5 sm:grid-cols-[10rem_minmax(0,1fr)]"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="line-clamp-3 whitespace-pre-wrap">{v.trim() || <span className="text-destructive">Missing</span>}</dd></div>
        ))}
      </dl>
    </section>
  );
}
