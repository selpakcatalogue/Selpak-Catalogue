import { NextResponse, type NextRequest } from "next/server";
import { getSearchSuggestions } from "@/lib/catalog";

/** Suggestions for the header search box. Read-only catalogue data, the same for everyone. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  try {
    const suggestions = await getSearchSuggestions(q);
    return NextResponse.json(suggestions, { headers: { "Cache-Control": "public, max-age=60, s-maxage=900, stale-while-revalidate=3600" } });
  } catch {
    return NextResponse.json({ categories: [], products: [] }, { status: 503 });
  }
}
