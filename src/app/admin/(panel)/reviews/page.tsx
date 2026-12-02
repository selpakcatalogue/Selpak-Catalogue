import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmSubmit } from "@/components/admin/ui";
import { Stars } from "@/components/shop/stars";
import { deleteReview, setReviewHidden } from "@/lib/actions/admin-reviews";
import { requireStaffPage } from "@/lib/admin";
import { formatDateTime, productTitle } from "@/lib/format";

export const metadata: Metadata = { title: "Reviews" };

export default async function AdminReviews() {
  const { supabase } = await requireStaffPage();
  const { data: reviews, error } = await supabase
    .from("product_reviews")
    .select("id, product_id, user_id, rating, body, author_name, is_hidden, created_at, products(name, size_label, slug)")
    .order("created_at", { ascending: false })
    .limit(200);

  // Who wrote each review (the store shows only "Asha V."; staff see the full name and phone).
  const userIds = [...new Set((reviews ?? []).map((r) => r.user_id))];
  const { data: profiles } = userIds.length ? await supabase.from("profiles").select("id, full_name, phone").in("id", userIds) : { data: [] };
  const people = new Map((profiles ?? []).map((p) => [p.id, p]));

  const hidden = (reviews ?? []).filter((r) => r.is_hidden).length;

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Reviews</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Written by customers whose order was delivered. A review shows on the product page straight away; hide or delete one that should not be there.
          {hidden > 0 ? ` ${hidden} hidden.` : ""}
        </p>
      </div>

      {error ? (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not load reviews. Reload the page to try again.
        </p>
      ) : (reviews ?? []).length === 0 ? (
        <div className="panel px-6 py-12 text-center">
          <p className="font-heading text-xl font-semibold">No reviews yet</p>
          <p className="mt-2 text-sm text-muted-foreground">When a customer rates a product they received, the review appears here.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {(reviews ?? []).map((review) => {
            const person = people.get(review.user_id);
            const product = review.products;
            return (
              <li key={review.id} className={`panel p-5 ${review.is_hidden ? "opacity-75" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {product ? (
                        <Link href={`/product/${product.slug}#reviews`} className="hover:underline">
                          {productTitle(product.name, product.size_label)}
                        </Link>
                      ) : (
                        "Product removed"
                      )}
                      {review.is_hidden && <span className="ml-2 rounded-full bg-destructive-soft px-2.5 py-0.5 text-xs font-semibold text-destructive">Hidden</span>}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                      <Stars value={review.rating} />
                      <span className="sr-only">{review.rating} out of 5 stars</span>
                      <span className="font-semibold">{person?.full_name || review.author_name}</span>
                      {person?.phone && (
                        <a href={`tel:${person.phone}`} className="font-semibold text-primary hover:underline">
                          {person.phone}
                        </a>
                      )}
                      <span className="tabular text-muted-foreground">{formatDateTime(review.created_at)}</span>
                    </p>
                  </div>
                  <form action={setReviewHidden}>
                    <input type="hidden" name="id" value={review.id} />
                    <input type="hidden" name="hidden" value={review.is_hidden ? "false" : "true"} />
                    <button type="submit" className="h-9 rounded-full border border-input bg-card px-4 text-xs font-semibold hover:bg-secondary">
                      {review.is_hidden ? "Show on store" : "Hide from store"}
                      <span className="sr-only">: review by {review.author_name}</span>
                    </button>
                  </form>
                </div>
                {review.body ? <p className="mt-3 whitespace-pre-line">{review.body}</p> : <p className="mt-3 text-sm text-muted-foreground">Rating only, no text.</p>}
                <form action={deleteReview} className="mt-3">
                  <input type="hidden" name="id" value={review.id} />
                  <ConfirmSubmit label="Delete review" question="Delete this review for good?" confirmLabel="Yes, delete it" />
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
