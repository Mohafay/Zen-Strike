import { Suspense } from "react";
import { allConversations } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { resolveRange } from "@/lib/dates";
import { isCountable, isMeeting, isPositive, isReplied } from "@/lib/metrics";
import { RangeFilter } from "@/components/RangeFilter";
import { ConversationsTable, type Row } from "@/components/ConversationsTable";
import { ConvFilters } from "@/components/ConvFilters";

export const dynamic = "force-dynamic";

const PAGE = 100;

export default async function ConversationsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const s = getSettings();
  const range = resolveRange({ preset: sp.preset ?? "all", from: sp.from, to: sp.to });
  const status = sp.status ?? "all";
  const q = (sp.q ?? "").toLowerCase().trim();

  const filtered = allConversations()
    .filter((c) => {
      if (sp.channel && c.channel !== sp.channel) return false;
      if (status === "ignored") return c.initiatedBy === "them" || c.excluded || !isCountable(c, s);
      if (!isCountable(c, s)) return status === "all_incl";
      const at = c.firstOutboundAt ?? 0;
      if (at < range.from || at >= range.to) return false;
      if (sp.label === "none" ? !!c.label : sp.label && c.label !== sp.label) return false;
      if (status === "replied" && !isReplied(c)) return false;
      if (status === "no_reply" && isReplied(c)) return false;
      if (status === "positive" && !isPositive(c)) return false;
      if (status === "meeting" && !isMeeting(c)) return false;
      if (q && ![c.personName, c.company, c.headline, c.jobTitle].some((x) => x?.toLowerCase().includes(q))) return false;
      return true;
    })
    .sort((a, b) => (b.lastMessageAt ?? 0) - (a.lastMessageAt ?? 0));

  const page = Math.max(1, Number(sp.page ?? 1));
  const rows: Row[] = filtered.slice((page - 1) * PAGE, page * PAGE).map((c) => ({
    id: c.id,
    channel: c.channel,
    initiatedBy: c.initiatedBy,
    personName: c.personName,
    company: c.company,
    headline: c.headline,
    jobTitle: c.jobTitle,
    profileUrl: c.profileUrl,
    threadUrl: c.threadUrl,
    firstOutboundAt: c.firstOutboundAt,
    lastMessageAt: c.lastMessageAt,
    replied: isReplied(c),
    inboundCount: c.inboundCount,
    outboundCount: c.outboundCount,
    label: c.label,
    labelSource: c.labelSource,
    labelReason: c.labelReason,
    meetingAuto: c.meetingAuto,
    meetingOverride: c.meetingOverride,
    meetingEvidence: c.meetingEvidence,
    proposalStatus: c.proposalStatus,
    excluded: c.excluded,
    demo: c.source === "seed",
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Conversations</h1>
          <p className="text-sm text-ink-2">
            {filtered.length.toLocaleString()} matching · labels, meetings and Upwork status are editable; your edits override the automatic values.
          </p>
        </div>
        <Suspense>
          <RangeFilter preset={range.preset} from={sp.from} to={sp.to} />
        </Suspense>
      </div>
      <Suspense>
        <ConvFilters />
      </Suspense>
      <ConversationsTable rows={rows} />
      <Pager page={page} total={filtered.length} sp={sp} />
    </div>
  );
}

function Pager({ page, total, sp }: { page: number; total: number; sp: Record<string, string | undefined> }) {
  const pages = Math.ceil(total / PAGE);
  if (pages <= 1) return null;
  const href = (p: number) => {
    const u = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]);
    u.set("page", String(p));
    return `?${u}`;
  };
  return (
    <div className="flex items-center justify-end gap-2 text-sm">
      {page > 1 && <a className="btn" href={href(page - 1)}>Previous</a>}
      <span className="text-ink-2">
        Page {page} of {pages}
      </span>
      {page < pages && <a className="btn" href={href(page + 1)}>Next</a>}
    </div>
  );
}
