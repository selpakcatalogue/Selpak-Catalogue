import request from "supertest";
import { describe, expect, it } from "vitest";

/** Address of the running site. These tests only read; they never write to the database. */
const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3200";

describe("GET /api/search", () => {
  it("returns matching categories and products as JSON", async () => {
    const response = await request(BASE).get("/api/search").query({ q: "toilet" }).expect(200).expect("Content-Type", /json/);

    expect(Array.isArray(response.body.categories)).toBe(true);
    expect(Array.isArray(response.body.products)).toBe(true);
    for (const product of response.body.products) {
      expect(product).toEqual(
        expect.objectContaining({ name: expect.any(String), slug: expect.any(String), price: expect.any(Number) }),
      );
    }
  });

  it("answers an empty search with empty lists, not an error", async () => {
    const response = await request(BASE).get("/api/search").query({ q: "" }).expect(200);
    expect(response.body).toEqual({ categories: [], products: [] });
  });

  it.each(["a'b", 'a"b', "50% off", "a;b", "(a)", "<script>alert(1)</script>"])("copes with odd characters: %s", async (q) => {
    const response = await request(BASE).get("/api/search").query({ q }).expect(200);
    expect(Array.isArray(response.body.products)).toBe(true);
  });

  it("answers an attack-shaped search safely", async () => {
    // A classic SQL-injection string is refused before it reaches the database (the route then answers 503).
    // Either way the shopper gets empty lists: no data, no crash page, no database error text.
    const response = await request(BASE).get("/api/search").query({ q: "'; drop table products; --" });
    expect([200, 503]).toContain(response.status);
    expect(response.body).toEqual({ categories: [], products: [] });
  });

  it("lets browsers cache suggestions for a minute", async () => {
    const response = await request(BASE).get("/api/search").query({ q: "toilet" });
    expect(response.headers["cache-control"]).toContain("max-age=60");
  });
});

describe("public files", () => {
  it("robots.txt keeps private pages out of search engines", async () => {
    const response = await request(BASE).get("/robots.txt").expect(200);
    for (const path of ["/account", "/checkout", "/cart", "/login"]) {
      expect(response.text).toContain(`Disallow: ${path}`);
    }
  });

  it("sitemap.xml lists pages", async () => {
    const response = await request(BASE).get("/sitemap.xml").expect(200);
    expect(response.text).toContain("<urlset");
    expect(response.text.match(/<url>/g)?.length ?? 0).toBeGreaterThan(5);
  });

  it("an unknown page answers 404", async () => {
    await request(BASE).get("/this-page-does-not-exist").expect(404);
  });

  it("sends the no-sniff security header", async () => {
    const response = await request(BASE).get("/");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });
});
