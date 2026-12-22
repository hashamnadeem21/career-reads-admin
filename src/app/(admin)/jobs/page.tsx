import { Bot, Plus, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClasses } from "@/components/admin/Button";
import { GlassPanel, PageHeader } from "@/components/admin/Glass";
import { Notice } from "@/components/admin/Notice";
import { JobsTable } from "@/components/jobs/JobsTable";
import { ListToolbar } from "@/components/table/ListToolbar";
import { requireUser } from "@/lib/auth/require-user";
import { getCompany } from "@/lib/companies/queries";
import { jobState } from "@/lib/content-state";
import { getJobCategories, listJobs, parseJobListParams } from "@/lib/jobs/queries";

export const metadata: Metadata = { title: "Jobs" };

/** The current list's address with the job agent filter switched on or off (back to page 1). */
function agentToggle(sp: Record<string, string | string[] | undefined>, origin: "agent" | null): string {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (key === "origin" || key === "page" || value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value]) next.append(key, v);
  }
  if (origin) next.set("origin", origin);
  const qs = next.toString();
  return qs ? `/jobs?${qs}` : "/jobs";
}

/** Staff see every job; company accounts see only their own (enforced in the queries). */
export default async function JobsPage({ searchParams }: PageProps<"/jobs">) {
  const user = await requireUser();
  const isCompany = user.role === "company";
  const sp = await searchParams;
  const params = parseJobListParams(sp);
  const [list, categories, filterCompany] = await Promise.all([
    listJobs(user, params),
    getJobCategories(),
    !isCompany && params.company ? getCompany(params.company) : null,
  ]);
  const { counts } = list;
  const now = new Date();

  return (
    <>
      <Notice />
      <PageHeader
        title={isCompany ? "Your jobs" : "Jobs"}
        description={
          isCompany
            ? user.companyAutoPublish
              ? `Post, edit and close ${user.companyName}'s job listings.`
              : `Post, edit and close ${user.companyName}'s job listings. New and changed jobs are reviewed by Career Reads before they go live.`
            : "Post, edit and close job listings, and review jobs submitted by companies."
        }
        actions={
          <Link href="/jobs/new" className={buttonClasses({ variant: "primary" })}>
            <Plus /> New job
          </Link>
        }
      />
      {filterCompany && (
        <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted">
          Showing jobs for <strong className="text-ink">{filterCompany.name}</strong>
          <Link href="/jobs" className="inline-flex items-center gap-1 font-semibold text-link hover:underline">
            <X className="h-3.5 w-3.5" aria-hidden /> Show all
          </Link>
        </p>
      )}
      {!isCompany && (
        <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted">
          {params.origin === "agent" ? (
            <>
              <Bot className="h-4 w-4" aria-hidden /> Showing jobs added by the job agent
              <Link href={agentToggle(sp, null)} className="inline-flex items-center gap-1 font-semibold text-link hover:underline">
                <X className="h-3.5 w-3.5" aria-hidden /> Show all
              </Link>
            </>
          ) : (
            <Link href={agentToggle(sp, "agent")} className="inline-flex items-center gap-1.5 font-semibold text-link hover:underline">
              <Bot className="h-4 w-4" aria-hidden /> Only jobs added by the job agent
            </Link>
          )}
        </p>
      )}
      <GlassPanel className="rise-in">
        <ListToolbar
          placeholder={isCompany ? "Search title or city…" : "Search title, company or city…"}
          statuses={[
            { value: "", label: "All", count: counts.all },
            { value: "live", label: "Live", count: counts.live },
            { value: "review", label: "In review", count: counts.review },
            { value: "draft", label: "Drafts", count: counts.draft },
            { value: "scheduled", label: "Scheduled", count: counts.scheduled },
            { value: "expired", label: "Expired", count: counts.expired },
          ]}
          categories={categories.map((c) => ({ value: c.slug, label: c.name }))}
        />
        <JobsTable
          needsReview={isCompany && !user.companyAutoPublish}
          filtered={Boolean(params.q || params.status || params.category || params.company || params.origin)}
          pageInfo={{ page: list.page, pageSize: list.pageSize, total: list.total }}
          rows={list.rows.map(({ job, categoryName, accountName, applications }) => ({
            slug: job.slug,
            title: job.title,
            company: !isCompany && accountName ? `${job.company} · company account` : job.company,
            category: categoryName ?? job.category,
            location: job.city ? `${job.city}, ${job.country}` : job.workModel === "remote" ? `Remote · ${job.country}` : job.country,
            postedAt: job.postedAt.toISOString(),
            deadline: job.deadline?.toISOString() ?? null,
            state: jobState(job, now),
            featured: job.featured,
            sample: job.sample,
            onsiteApply: job.onsiteApply,
            applications,
          }))}
        />
      </GlassPanel>
    </>
  );
}
