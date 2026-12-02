import { NextResponse, type NextRequest } from "next/server";
import { getBrands, getCategories, getProducts } from "@/lib/catalog";
import { parseListingParams, rawFromUrl } from "@/lib/listing-params";

/**
 * One more page of the product list, for the "Show more products" button.
 * Takes the same filters as the list's own address. Read-only catalogue data, the same for everyone.
 */
export async function GET(request: NextRequest) {
  try {
    const [categories, brands] = await Promise.all([getCategories(), getBrands()]);
    const parsed = parseListingParams(rawFromUrl(request.nextUrl.searchParams), categories, brands);
    const result = await getProducts({ ...parsed.filter, page: parsed.page });
    return NextResponse.json(
      { items: result.items, total: result.total, page: result.page },
      // Short, because the catalogue cache behind it is refreshed the moment the admin saves something.
      { headers: { "Cache-Control": "public, max-age=30, s-maxage=60" } },
    );
  } catch {
    return NextResponse.json({ items: [], total: 0, page: 1 }, { status: 503 });
  }
}
