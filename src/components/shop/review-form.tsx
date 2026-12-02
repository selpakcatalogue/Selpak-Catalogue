"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { useShop } from "@/components/providers/shop-provider";
import { removeMyReview, submitReview } from "@/lib/actions/reviews";
import { createClient } from "@/lib/supabase/client";
import type { MyReviewState } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { FormState } from "@/lib/validation";

const initial: FormState = { ok: false };
const WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/**
 * "Rate this product". Who may write is decided by the database (customers who received the
 * product); this only asks it and shows the right thing. It is loaded in the browser after the
 * page, so the product page itself stays the same for everyone and loads fast.
 */
export function ReviewForm({ productId, slug }: { productId: number; slug: string }) {
  const { ready, userId } = useShop();
  const [mine, setMine] = useState<MyReviewState | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!ready || !userId) return;
    let live = true;
    createClient()
      .rpc("my_review_state", { p_product_id: productId })
      .then(({ data }) => {
        if (live) setMine((data as unknown as MyReviewState | null) ?? { can_review: false, reason: "not_found" });
      });
    return () => {
      live = false;
    };
  }, [ready, userId, productId, round]);

  // After saving or removing: ask the database again, so the form shows exactly what is stored.
  const reload = useCallback(() => {
    setMine(null);
    setRound((n) => n + 1);
  }, []);

  const box = "panel p-5";
  if (!ready) return <div className={cn(box, "min-h-28")} aria-hidden />;

  if (!userId) {
    return (
      <div className={box}>
        <h3 className="text-base font-bold">Bought this product?</h3>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to rate it. Reviews are written only by customers who received the product.</p>
        <Link href={`/login?next=${encodeURIComponent(`/product/${slug}`)}`} className="mt-3 inline-flex h-10 items-center rounded-full border border-primary bg-card px-5 text-sm font-semibold text-primary hover:bg-secondary hover:no-underline">
          Sign in to write a review
        </Link>
      </div>
    );
  }

  if (!mine) {
    return (
      <div className={cn(box, "min-h-28 text-sm text-muted-foreground")} role="status">
        Checking your orders
      </div>
    );
  }

  if (!mine.can_review) {
    return (
      <div className={box}>
        <h3 className="text-base font-bold">Rate this product</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {mine.reason === "not_bought"
            ? "You can rate this product once an order of yours with it has been delivered."
            : "Reviews are not open for this product right now."}
        </p>
      </div>
    );
  }

  return <Editor key={round} productId={productId} mine={mine} onSaved={reload} />;
}

function Editor({ productId, mine, onSaved }: { productId: number; mine: MyReviewState; onSaved: () => void }) {
  // Each action tells the customer what happened and then reloads the form from the database.
  const finish = (result: FormState) => {
    if (result.ok) {
      if (result.message) toast.success(result.message);
      onSaved();
    }
    return result;
  };
  const [state, action, pending] = useActionState(async (prev: FormState, formData: FormData) => finish(await submitReview(prev, formData)), initial);
  const [removal, removeAction, removing] = useActionState(async (prev: FormState, formData: FormData) => finish(await removeMyReview(prev, formData)), initial);
  const [rating, setRating] = useState(mine.rating ?? 0);
  const [hover, setHover] = useState(0);
  const existing = Boolean(mine.rating);
  const shown = hover || rating;

  const problem = state.message && !state.ok ? state.message : removal.message && !removal.ok ? removal.message : null;

  return (
    <div className="panel p-5">
      <h3 className="text-base font-bold">{existing ? "Your review" : "Rate this product"}</h3>
      {mine.is_hidden && (
        <p role="status" className="mt-2 rounded-md bg-warning-soft p-2.5 text-sm text-warning">
          The store has hidden this review, so other shoppers do not see it.
        </p>
      )}
      <form action={action} noValidate className="mt-3 space-y-3">
        <input type="hidden" name="product_id" value={productId} />
        <fieldset>
          <legend className="mb-1 text-[13px] font-semibold text-ink">Your rating</legend>
          <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="cursor-pointer rounded-md p-1 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary" onMouseEnter={() => setHover(n)}>
                <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" aria-label={`${n} ${n === 1 ? "star" : "stars"}: ${WORDS[n]}`} />
                <Star size={30} fill="currentColor" strokeWidth={0} className={n <= shown ? "text-[#E8A100]" : "text-[#D5DCE8]"} aria-hidden />
              </label>
            ))}
            <span className="ml-2 text-sm font-semibold text-ink" aria-hidden>
              {WORDS[shown]}
            </span>
          </div>
          {state.errors?.rating && (
            <p id="review-rating-error" className="mt-1 text-sm text-destructive">
              {state.errors.rating}
            </p>
          )}
        </fieldset>
        <div>
          <label htmlFor="review-body" className="mb-1 block text-[13px] font-semibold text-ink">
            Your review <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <textarea
            id="review-body"
            name="body"
            rows={3}
            maxLength={1000}
            defaultValue={mine.body ?? ""}
            placeholder="What did you like or not like about it?"
            aria-invalid={state.errors?.body ? true : undefined}
            aria-describedby={state.errors?.body ? "review-body-error" : undefined}
            className="h-auto min-h-20 w-full rounded-md border-[1.5px] border-input bg-card px-3.5 py-2.5 text-[15px] placeholder:text-[#94A2BA] aria-invalid:border-destructive"
          />
          {state.errors?.body && (
            <p id="review-body-error" className="mt-1 text-sm text-destructive">
              {state.errors.body}
            </p>
          )}
        </div>
        {problem && (
          <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
            {problem}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={pending || removing} className="h-11 rounded-full bg-primary px-6 text-[15px] font-semibold text-primary-foreground hover:bg-blue-700 disabled:opacity-60">
            {pending ? "Saving" : existing ? "Update review" : "Post review"}
          </button>
          {existing && (
            <button type="submit" formAction={removeAction} formNoValidate disabled={pending || removing} className="text-sm font-semibold text-destructive hover:underline disabled:opacity-60">
              {removing ? "Removing" : "Remove my review"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
