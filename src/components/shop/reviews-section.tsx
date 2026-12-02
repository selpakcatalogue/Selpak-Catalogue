import { BadgeCheck } from "lucide-react";
import { formatDate } from "@/lib/format";
import type { Review, ReviewSummary } from "@/lib/types";
import { ReviewForm } from "./review-form";
import { ratingText, Stars } from "./stars";

const FIRST = 6;

function ReviewItem({ review }: { review: Review }) {
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars value={review.rating} />
        <span className="sr-only">{review.rating} out of 5 stars</span>
        <span className="text-sm font-semibold text-ink">{review.author_name}</span>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
          <BadgeCheck size={14} aria-hidden /> Verified buyer
        </span>
        <span className="tabular text-xs text-muted-foreground">{formatDate(review.created_at)}</span>
      </div>
      {review.body && <p className="mt-2 max-w-prose whitespace-pre-line text-[15px] leading-relaxed text-foreground/90">{review.body}</p>}
    </li>
  );
}

/** Ratings and reviews on a product page: the figures, the form for buyers, and what customers wrote. */
export function ReviewsSection({ productId, slug, summary }: { productId: number; slug: string; summary: ReviewSummary }) {
  const { count, average, stars, reviews } = summary;
  const first = reviews.slice(0, FIRST);
  const rest = reviews.slice(FIRST);

  return (
    <section id="reviews" className="mt-16 scroll-mt-28" aria-labelledby="reviews-heading">
      <h2 id="reviews-heading" className="mb-6 text-2xl font-bold">
        Ratings and reviews
      </h2>
      {/* With nothing to read yet, the two boxes sit side by side instead of leaving half the row empty. */}
      <div className={reviews.length > 0 ? "grid gap-8 lg:grid-cols-[20rem_1fr]" : undefined}>
        <div className={reviews.length > 0 ? "space-y-5" : "grid max-w-3xl items-start gap-5 sm:grid-cols-2"}>
          {count > 0 && average ? (
            <div className="panel p-5">
              <p className="flex items-end gap-2">
                <span className="tabular text-4xl font-bold leading-none text-ink">{ratingText(average)}</span>
                <span className="pb-0.5 text-sm text-muted-foreground">out of 5</span>
              </p>
              <Stars value={average} size={20} className="mt-2" />
              <p className="mt-1 text-sm text-muted-foreground">
                {count} {count === 1 ? "rating" : "ratings"} from customers who bought it
              </p>
              <dl className="mt-4 space-y-1.5 text-sm">
                {(["5", "4", "3", "2", "1"] as const).map((n) => (
                  <div key={n} className="flex items-center gap-2">
                    <dt className="tabular w-12 shrink-0 text-muted-foreground">
                      {n} {n === "1" ? "star" : "stars"}
                    </dt>
                    <dd className="flex flex-1 items-center gap-2">
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden>
                        <span className="block h-full rounded-full bg-[#E8A100]" style={{ width: `${(stars[n] / count) * 100}%` }} />
                      </span>
                      <span className="tabular w-7 text-right">{stars[n]}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : (
            <div className="panel p-5">
              <p className="font-heading text-lg font-semibold">No reviews yet</p>
              <p className="mt-1 text-sm text-muted-foreground">Customers who buy this product can rate it here.</p>
            </div>
          )}
          <ReviewForm productId={productId} slug={slug} />
        </div>

        <div>
          {reviews.length > 0 && (
            <>
              <ul className="divide-y border-y">
                {first.map((review) => (
                  <ReviewItem key={review.id} review={review} />
                ))}
              </ul>
              {rest.length > 0 && (
                <details className="group">
                  <summary className="mt-4 inline-flex h-10 cursor-pointer list-none items-center rounded-full border border-primary px-5 text-sm font-semibold text-primary hover:bg-secondary group-open:hidden">
                    Show {rest.length} more {rest.length === 1 ? "review" : "reviews"}
                  </summary>
                  <ul className="divide-y border-b">
                    {rest.map((review) => (
                      <ReviewItem key={review.id} review={review} />
                    ))}
                  </ul>
                </details>
              )}
              {count > reviews.length && <p className="mt-3 text-sm text-muted-foreground">Showing the newest {reviews.length} reviews.</p>}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
