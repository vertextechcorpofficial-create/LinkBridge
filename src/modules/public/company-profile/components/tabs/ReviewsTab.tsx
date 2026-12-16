import { useState, useEffect, useId } from "react";
import { MessageSquare, Plus, CheckCircle, XCircle, Loader2, Flag } from "lucide-react";
import { RatingPicker, RatingStars } from "@/components/shared/RatingStars";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { averageRating, employmentLabels, reportReasonOptions, resolveOverallRating, reviewerByline } from "../../reviews";
import type { PublicCompanyProfile, CompanyReview } from "../../types";

const categories = [
  { key: "work_life_balance_rating", label: "Work-Life Balance", short: "Work-Life" },
  { key: "compensation_rating", label: "Compensation & Benefits", short: "Compensation" },
  { key: "management_rating", label: "Culture & Management", short: "Management" },
  { key: "career_growth_rating", label: "Career Opportunities", short: "Growth" },
] as const;
type Category = typeof categories[number]["key"];

interface ReviewsTabProps {
  company: PublicCompanyProfile;
}

export function ReviewsTab({ company }: ReviewsTabProps) {
  const reviewFormId = useId();
  const [reviews, setReviews] = useState<CompanyReview[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isWriteModalOpen, setIsWriteModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Pagination state
  const [page, setPage] = useState(1);
  const limit = 5;


  // Form State
  const [manualRating, setManualRating] = useState<number | null>(null);
  const [details, setDetails] = useState<Partial<Record<Category, number | null>>>({});
  const calculated = resolveOverallRating(details);
  const overallRating = manualRating ?? calculated;

  function rateCategory(key: Category, score: number | null) {
    setDetails(current => ({ ...current, [key]: score }));
  }

  const [employmentStatus, setEmploymentStatus] = useState<CompanyReview["employment_status"]>(null);
  const [jobTitle, setJobTitle] = useState("");
  const [reviewTitle, setReviewTitle] = useState("");
  const [pros, setPros] = useState("");
  const [cons, setCons] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(true);

  // Report State
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [selectedReviewId, setSelectedReviewId] = useState<number | null>(null);
  const [reasonCode, setReasonCode] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [reportingSubmitting, setReportingSubmitting] = useState(false);

  const refreshReviews = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/public/companies/${company.company_code}/reviews`);
      if (res.ok) {
        const json = await res.json();
        setReviews(json || []);
      }
    } catch (err) {
      console.error("Error fetching company reviews:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch(`/api/public/companies/${company.company_code}/reviews`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (active) {
          setReviews(data || []);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        console.error("Error fetching company reviews:", err);
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [company.company_code]);

  // Aggregate stats
  const totalReviews = reviews.length;
  const avgOverall = averageRating(reviews.map(review => review.overall_rating));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overallRating) {
      toast.error("Please provide an overall rating");
      return;
    }
    if (!reviewTitle.trim()) {
      toast.error("Please enter a review title");
      return;
    }
    if (!reviewText.trim()) {
      toast.error("Please fill in the review narrative");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/companies/${company.company_code}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employment_status: employmentStatus,
          job_title: jobTitle.trim() || null,
          overall_rating: overallRating,
          ...details,
          review_title: reviewTitle.trim(),
          pros: pros.trim() || null,
          cons: cons.trim() || null,
          review_text: reviewText.trim(),
          is_anonymous: isAnonymous,
        }),
      });

      if (res.status === 401) {
        toast.error("You must be logged in to post a review");
        return;
      }

      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || "Submission failed");
      }

      toast.success("Review submitted.");
      
      // Reset form
      setManualRating(null);
      setDetails({});
      setEmploymentStatus(null);
      setJobTitle("");
      setReviewTitle("");
      setPros("");
      setCons("");
      setReviewText("");
      setIsAnonymous(true);
      
      setIsWriteModalOpen(false);
      setPage(1);
      refreshReviews();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to submit review";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFlagClick = (reviewId: number) => {
    setSelectedReviewId(reviewId);
    setReasonCode("");
    setReportDetails("");
    setIsReportModalOpen(true);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReviewId || !reasonCode || reportingSubmitting) return;

    setReportingSubmitting(true);
    try {
      const res = await fetch(`/api/public/companies/${company.company_code}/reviews/${selectedReviewId}/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason_code: reasonCode,
          report_details: reportDetails.trim() || null,
        }),
      });

      if (res.status === 401) {
        toast.error("You must be logged in to report a review");
        return;
      }

      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || "Failed to submit report");
      }

      toast.success("Thank you. The review has been flagged and is undergoing moderator review.");
      setIsReportModalOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to submit report";
      toast.error(msg);
    } finally {
      setReportingSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 font-sans pb-16">
      {/* 1. Aggregated Summary Card */}
      <div className="bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-3xl p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-8 shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)]">
        {/* Overall Average */}
        <div className="flex flex-col items-center justify-center text-center md:border-r border-border md:pr-8 py-4">
          <span className="text-sm font-bold text-muted-foreground uppercase tracking-wide">
            Average Rating
          </span>
          <span className="text-5xl font-extrabold text-foreground mt-2">
            {avgOverall ? avgOverall.toFixed(1) : "0.0"}
          </span>
          <RatingStars allowHalf value={avgOverall} className="mt-2 gap-1 text-xl" />
          <span className="text-xs text-muted-foreground mt-3">
            Based on {totalReviews} {totalReviews === 1 ? "review" : "reviews"}
          </span>
        </div>

        {/* Sub-categories */}
        <div className="space-y-3.5 py-2 md:col-span-2 flex flex-col justify-center">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1">
            Workplace Ratings
          </h4>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
            {categories.map(({ key, label }) => {
              const average = averageRating(reviews.map(review => review[key]));
              return (
                <div key={key} className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-muted-foreground">{label}</span>
                  <div className="flex items-center gap-2">
                    <RatingStars value={average} />
                    <span className="w-6 text-right font-mono text-xs font-bold text-foreground">
                      {average ? average.toFixed(1) : "—"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 2. Controls / Actions */}
      <div className="flex items-center justify-between gap-4 flex-wrap border-b border-border pb-4 max-md:flex-col max-md:items-stretch max-md:gap-4 max-md:border-0 max-md:pb-0">
        <div className="max-md:border-b max-md:border-border max-md:pb-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-lg font-bold text-foreground">Employee Insight Reviews</h3>
            <Badge variant="secondary" className="px-2.5 py-0.5 text-xs font-bold rounded-lg bg-primary/10 text-primary border border-primary/20">
              {totalReviews} {totalReviews === 1 ? "Review" : "Reviews"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">Showing the most recent reviews first</p>
        </div>
        <Button
          onClick={() => setIsWriteModalOpen(true)}
          className="rounded-xl font-bold text-sm bg-primary hover:bg-primary/95 text-primary-foreground flex items-center gap-2 cursor-pointer shadow-xs max-md:w-full max-md:justify-center h-11 md:h-9"
        >
          <Plus className="w-4 h-4" />
          Write a Review
        </Button>
      </div>

      {/* 3. Reviews list */}
      <div className="space-y-6">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary mb-3" />
            <p className="text-sm text-muted-foreground">Loading employee insights...</p>
          </div>
        ) : reviews.length === 0 ? (
          <div className="border border-dashed rounded-3xl py-20 px-4 bg-muted/10 text-center max-w-md mx-auto">
            <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mx-auto mb-4 text-muted-foreground">
              <MessageSquare className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-foreground mb-2">No Reviews Yet</h3>
            <p className="text-sm text-muted-foreground leading-relaxed px-6 mb-6">
              Be the first to share workplace experiences, career growth insights, and culture feedback for this company.
            </p>
            <Button
              onClick={() => setIsWriteModalOpen(true)}
              variant="outline"
              className="rounded-xl font-semibold cursor-pointer"
            >
              Write First Review
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-6">
              {reviews.slice((page - 1) * limit, page * limit).map((rev) => {
                return (
                  <div
                    key={rev.review_id}
                    className="bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-3xl p-6 space-y-5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)] hover:border-primary/40 transition-all"
                  >
                    {/* Header info */}
                    <div className="flex items-start justify-between gap-4 flex-wrap border-b border-border/40 pb-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold px-2 py-0.5 rounded-lg text-xs">
                            <RatingStars allowHalf value={rev.overall_rating} className="text-xs" />
                            {Number(rev.overall_rating || 0).toFixed(1)}
                          </div>
                          {rev.review_title && (
                            <h4 className="font-bold text-foreground text-base">&ldquo;{rev.review_title}&rdquo;</h4>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground block">
                          {reviewerByline(rev)}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground font-mono">
                          {new Date(rev.created_at).toLocaleDateString()}
                        </span>
                        {!rev.is_own_review && (
                          <button
                            onClick={() => handleFlagClick(rev.review_id)}
                            className="text-muted-foreground hover:text-rose-500 transition-colors p-1.5 rounded-lg hover:bg-rose-500/10 cursor-pointer"
                            title="Report Review"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {categories.some(({ key }) => rev[key]) && (
                      <div className="grid grid-cols-2 gap-4 rounded-2xl border border-border/40 bg-muted/20 p-4 text-xs sm:grid-cols-4">
                        {categories.map(({ key, short }) => {
                          const rating = rev[key];
                          return rating ? (
                            <div key={key} className="space-y-1">
                              <span className="block text-[10px] font-semibold uppercase text-muted-foreground">{short}</span>
                              <RatingStars value={rating} />
                            </div>
                          ) : null;
                        })}
                      </div>
                    )}

                    {/* Review descriptions */}
                    <div className="space-y-3.5">
                      {rev.review_text && (
                        <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-line">
                          {rev.review_text}
                        </p>
                      )}

                      {(rev.pros || rev.cons) && (
                        <div className={`grid gap-4 border-t border-border/40 pt-4 text-xs leading-relaxed ${rev.pros && rev.cons ? "sm:grid-cols-2" : ""}`}>
                          {rev.pros && (
                            <div className="flex items-start gap-2 bg-emerald-50/20 dark:bg-emerald-950/10 p-3 rounded-xl border border-emerald-500/10">
                              <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-bold text-foreground">Pros:</span>{" "}
                                <span className="text-muted-foreground block mt-0.5">{rev.pros}</span>
                              </div>
                            </div>
                          )}
                          {rev.cons && (
                            <div className="flex items-start gap-2 bg-rose-50/20 dark:bg-rose-950/10 p-3 rounded-xl border border-rose-500/10">
                              <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-bold text-foreground">Cons:</span>{" "}
                                <span className="text-muted-foreground block mt-0.5">{rev.cons}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Reviews Pagination Controls */}
            {Math.ceil(reviews.length / limit) > 1 && (
              <div className="flex items-center justify-between border-t border-border pt-6 mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  className="rounded-xl font-medium cursor-pointer"
                >
                  Previous
                </Button>
                <span className="text-sm font-semibold text-muted-foreground">
                  Page {page} of {Math.ceil(reviews.length / limit)}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === Math.ceil(reviews.length / limit)}
                  onClick={() => setPage((p) => Math.min(p + 1, Math.ceil(reviews.length / limit)))}
                  className="rounded-xl font-medium cursor-pointer"
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>


      {/* 4. Write a Review Modal */}
      <Dialog open={isWriteModalOpen} onOpenChange={(open) => !open && setIsWriteModalOpen(false)}>
        <DialogContent className="sm:max-w-2xl w-[92vw] max-h-[90dvh] flex flex-col gap-0 p-0 overflow-hidden bg-white dark:bg-zinc-900 border shadow-2xl rounded-2xl">
          <DialogHeader className="pl-6 pr-16 py-4 border-b bg-muted/20 shrink-0 text-left">
            <div>
              <DialogTitle className="text-lg font-bold text-foreground">Write a Review</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Share your employee insights for {company.company_name}
              </DialogDescription>
            </div>
          </DialogHeader>

          {/* Form Content */}
          <form id={reviewFormId} onSubmit={handleSubmit} className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-6">
            <div className="space-y-1">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Overall Rating <span className="text-rose-500">*</span>
              </h4>
              <RatingPicker allowHalf label="Overall rating" value={overallRating} onChange={setManualRating}
                onClear={manualRating != null ? () => setManualRating(null) : undefined}
                clearLabel={calculated ? "Use average" : "Clear"} />
              <p className="text-xs text-muted-foreground">
                {manualRating != null
                  ? calculated ? `Manual rating selected. Workplace average is ${calculated.toFixed(1)} stars.` : "Your overall rating is set manually."
                  : calculated ? "Calculated from your workplace ratings. Select a star to override it."
                    : "Choose an overall rating in half stars or let the workplace ratings below set your average."}
              </p>
            </div>

            <div className="space-y-4 rounded-2xl border border-border bg-muted/20 p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Detailed Workplace Ratings (Optional)
              </h4>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {categories.map(({ key, label }) => (
                  <div key={key}>
                    <span className="block text-xs text-muted-foreground">{label}</span>
                    <RatingPicker label={label} value={details[key] ?? 0}
                      onChange={score => rateCategory(key, score)} onClear={() => rateCategory(key, null)} />
                  </div>
                ))}
              </div>
            </div>

            {/* Employment Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="review-employment" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Employment Status (Optional)
                </label>
                <Select
                  value={employmentStatus ?? "UNSPECIFIED"}
                  onValueChange={value => setEmploymentStatus(
                    value === "CURRENT_EMPLOYEE" || value === "FORMER_EMPLOYEE" ? value : null
                  )}
                >
                  <SelectTrigger id="review-employment" className="w-full rounded-xl bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value="UNSPECIFIED">Prefer not to say</SelectItem>
                    {Object.entries(employmentLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Job Title */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Job Title
                </label>
                <Input
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Software Engineer"
                  className="rounded-xl border border-border bg-background p-2.5 text-base md:text-sm text-foreground"
                />
              </div>
            </div>

            {/* Review Title */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Review Title <span className="text-rose-500">*</span>
              </label>
              <Input
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="e.g. Great working environment and mentorship"
                className="rounded-xl border border-border bg-background p-2.5 text-base md:text-sm text-foreground"
                required
              />
            </div>

            {/* Pros / Cons grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Pros */}
              <div className="space-y-2">
                <label htmlFor="review-pros" className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                  Pros (Optional)
                </label>
                <Textarea
                  id="review-pros"
                  value={pros}
                  onChange={(e) => setPros(e.target.value)}
                  placeholder="What do you like about this company?"
                  className="rounded-xl border border-border bg-background p-2.5 text-base md:text-sm text-foreground min-h-[90px]"
                />
              </div>

              {/* Cons */}
              <div className="space-y-2">
                <label htmlFor="review-cons" className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                  <XCircle className="w-3.5 h-3.5 text-rose-500" />
                  Cons (Optional)
                </label>
                <Textarea
                  id="review-cons"
                  value={cons}
                  onChange={(e) => setCons(e.target.value)}
                  placeholder="What could be improved?"
                  className="rounded-xl border border-border bg-background p-2.5 text-base md:text-sm text-foreground min-h-[90px]"
                />
              </div>
            </div>

            {/* Review Text */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Overall workplace feedback <span className="text-rose-500">*</span>
              </label>
              <Textarea
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Write your general thoughts about your workplace experience here..."
                className="rounded-xl border border-border bg-background p-2.5 text-base md:text-sm text-foreground min-h-[110px]"
                required
              />
            </div>

            {/* Anonymous Toggle */}
            <div className="flex items-center space-x-3 bg-muted/20 p-4 rounded-xl border border-border/40">
              <Checkbox
                id="isAnonymous"
                checked={isAnonymous}
                onCheckedChange={(checked) => setIsAnonymous(!!checked)}
              />
              <label
                htmlFor="isAnonymous"
                className="text-xs font-semibold text-muted-foreground cursor-pointer select-none leading-none"
              >
                Submit anonymously (Your job title will be shown but not your identity)
              </label>
            </div>

          </form>

          <footer className="flex shrink-0 items-center justify-end gap-3 border-t border-border/40 px-4 py-3 sm:px-6 sm:py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsWriteModalOpen(false)}
              className="rounded-xl font-bold text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form={reviewFormId}
              disabled={submitting}
              className="rounded-xl font-bold text-xs bg-primary hover:bg-primary/95 text-primary-foreground flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Submit Review
            </Button>
          </footer>
        </DialogContent>
      </Dialog>

      {/* Report Modal */}
      <Dialog open={isReportModalOpen} onOpenChange={setIsReportModalOpen}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2 text-foreground">
              <Flag className="w-5 h-5 text-rose-500 fill-rose-500/10" />
              Report Review
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Help us understand what is wrong with this review. Flagged reviews are sent to the moderation team.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleReportSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Reason for reporting <span className="text-rose-500">*</span>
              </label>
              <SearchableSelect
                ariaLabel="Reason for reporting"
                placeholder="Select a reason"
                searchPlaceholder="Search reasons…"
                options={reportReasonOptions}
                value={reasonCode}
                onValueChange={setReasonCode}
                disabled={reportingSubmitting}
                triggerClassName="h-10 rounded-xl bg-background"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Optional Details
              </label>
              <Textarea
                placeholder="Provide additional details or context (optional)..."
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                className="rounded-xl border border-border bg-background p-3 text-base md:text-sm focus:ring-1 focus:ring-rose-500 min-h-[100px]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setIsReportModalOpen(false)}
                className="rounded-xl font-semibold text-sm cursor-pointer"
                disabled={reportingSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={reportingSubmitting || !reasonCode}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm px-5 cursor-pointer shadow-sm flex items-center gap-1.5"
              >
                {reportingSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Submit Report
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
