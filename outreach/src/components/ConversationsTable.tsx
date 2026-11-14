"use client";

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { getThread, updateConversation, type ConvPatch } from "@/app/actions";
import { LABELS, LABEL_NAMES, PROPOSAL_STATUSES, type Label, type ProposalStatus } from "@/lib/schema";
import { fmtDate } from "@/lib/dates";

export type Row = {
  id: number;
  channel: "linkedin" | "upwork";
  initiatedBy: "me" | "them";
  personName: string | null;
  company: string | null;
  headline: string | null;
  jobTitle: string | null;
  profileUrl: string | null;
  threadUrl: string | null;
  firstOutboundAt: number | null;
  lastMessageAt: number | null;
  replied: boolean;
  inboundCount: number;
  outboundCount: number;
  label: Label | null;
  labelSource: "ai" | "manual" | null;
  labelReason: string | null;
  meetingAuto: boolean;
  meetingOverride: boolean | null;
  meetingEvidence: string | null;
  proposalStatus: ProposalStatus | null;
  excluded: boolean;
  demo: boolean;
};

type Msg = { direction: "out" | "in"; sentAt: number; body: string; senderName: string | null };

export function ConversationsTable({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<number | null>(null);
  const [thread, setThread] = useState<Msg[] | null>(null);

  const patch = (id: number, p: ConvPatch) =>
    start(async () => {
      await updateConversation(id, p);
      router.refresh();
    });

  const toggle = async (id: number) => {
    if (open === id) return setOpen(null);
    setOpen(id);
    setThread(null);
    setThread(await getThread(id));
  };

  if (!rows.length) return <div className="card p-8 text-center text-sm text-muted">No conversations match these filters.</div>;

  return (
    <div className={`card overflow-x-auto ${pending ? "opacity-80" : ""}`}>
      <table className="w-full min-w-[980px] text-sm">
        <thead className="text-left text-ink-2">
          <tr className="border-b border-line">
            <th className="px-3 py-2 font-medium">Person</th>
            <th className="px-3 py-2 font-medium">First message</th>
            <th className="px-3 py-2 font-medium">Last message</th>
            <th className="px-3 py-2 font-medium">Reply</th>
            <th className="px-3 py-2 font-medium">Label</th>
            <th className="px-3 py-2 font-medium">Meeting</th>
            <th className="px-3 py-2 font-medium">Upwork status</th>
            <th className="px-3 py-2 font-medium">Exclude</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const meeting = r.meetingOverride ?? r.meetingAuto;
            return (
              <Fragment key={r.id}>
                <tr className={`border-b border-line align-top ${r.excluded ? "opacity-55" : ""}`}>
                  <td className="px-3 py-2.5">
                    <button className="flex items-start gap-2 text-left" onClick={() => toggle(r.id)} aria-expanded={open === r.id}>
                      <span className="mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: r.channel === "linkedin" ? "var(--li)" : "var(--up)" }} title={r.channel === "linkedin" ? "LinkedIn" : "Upwork"} />
                      <span>
                        <span className="font-medium hover:underline">{r.personName ?? "Unknown"}</span>
                        {r.demo && <span className="ml-1.5 rounded bg-surface-2 px-1 text-[11px] text-muted">demo</span>}
                        <span className="block max-w-[260px] truncate text-xs text-muted">{r.jobTitle ?? r.company ?? r.headline ?? ""}</span>
                      </span>
                    </button>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(r.firstOutboundAt)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(r.lastMessageAt)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {r.initiatedBy === "them" ? (
                      <span className="text-muted">Inbound · ignored</span>
                    ) : r.replied ? (
                      <span>
                        Yes <span className="text-muted">({r.inboundCount})</span>
                      </span>
                    ) : (
                      <span className="text-muted">No</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      className="input py-0.5"
                      value={r.label ?? ""}
                      onChange={(e) => patch(r.id, { label: (e.target.value || null) as Label | null })}
                      aria-label={`Label for ${r.personName}`}
                      title={r.labelReason ?? undefined}
                    >
                      <option value="">—</option>
                      {LABELS.map((l) => (
                        <option key={l} value={l}>
                          {LABEL_NAMES[l]}
                        </option>
                      ))}
                    </select>
                    {r.label && <div className="mt-0.5 text-[11px] text-muted">{r.labelSource === "manual" ? "set by you" : "by Claude"}</div>}
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      className="input py-0.5"
                      value={r.meetingOverride === null ? "auto" : r.meetingOverride ? "yes" : "no"}
                      onChange={(e) => patch(r.id, { meetingOverride: e.target.value === "auto" ? null : e.target.value === "yes" })}
                      aria-label={`Meeting for ${r.personName}`}
                    >
                      <option value="auto">Auto · {r.meetingAuto ? "held" : "none"}</option>
                      <option value="yes">Held</option>
                      <option value="no">Not held</option>
                    </select>
                    {meeting && <div className="mt-0.5 text-[11px]" style={{ color: "var(--good-text)" }}>✓ meeting</div>}
                  </td>
                  <td className="px-3 py-2.5">
                    {r.channel === "upwork" ? (
                      <select
                        className="input py-0.5"
                        value={r.proposalStatus ?? ""}
                        onChange={(e) => patch(r.id, { proposalStatus: (e.target.value || null) as ProposalStatus | null })}
                        aria-label={`Upwork status for ${r.personName}`}
                      >
                        <option value="">—</option>
                        {PROPOSAL_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <input type="checkbox" checked={r.excluded} onChange={(e) => patch(r.id, { excluded: e.target.checked })} aria-label={`Exclude ${r.personName}`} className="h-4 w-4 accent-[var(--accent)]" />
                  </td>
                </tr>
                {open === r.id && (
                  <tr className="border-b border-line bg-surface-2/50">
                    <td colSpan={8} className="px-6 py-4">
                      <div className="mb-3 flex flex-wrap gap-4 text-xs text-ink-2">
                        {r.headline && <span>{r.headline}</span>}
                        {r.threadUrl && (
                          <a className="underline" href={r.threadUrl} target="_blank" rel="noreferrer">
                            Open thread
                          </a>
                        )}
                        {r.profileUrl && (
                          <a className="underline" href={r.profileUrl} target="_blank" rel="noreferrer">
                            Profile
                          </a>
                        )}
                        {r.labelReason && <span>Label reason: {r.labelReason}</span>}
                        {r.meetingEvidence && <span>Meeting evidence: “{r.meetingEvidence}”</span>}
                      </div>
                      {!thread ? (
                        <p className="text-sm text-muted">Loading…</p>
                      ) : !thread.length ? (
                        <p className="text-sm text-muted">No messages stored{r.initiatedBy === "them" ? " (inbound conversations are not stored)" : ""}.</p>
                      ) : (
                        <ol className="max-w-3xl space-y-2">
                          {thread.map((m, i) => (
                            <li key={i} className={`rounded-lg px-3 py-2 text-sm ${m.direction === "out" ? "ml-12 bg-surface" : "mr-12 border border-line bg-surface"}`}>
                              <div className="mb-0.5 text-[11px] text-muted">
                                {m.direction === "out" ? "You" : (m.senderName ?? "Them")} · {new Date(m.sentAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                              </div>
                              <div className="whitespace-pre-wrap">{m.body}</div>
                            </li>
                          ))}
                        </ol>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
