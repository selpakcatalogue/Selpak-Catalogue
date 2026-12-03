// Smoke tests: read-only, public pages. They never sign in and never place an order.
describe("storefront smoke", () => {
  it("shows the home page with a way into the shop", () => {
    cy.visit("/");
    cy.title().should("contain", "Household Store");
    cy.get("h1").filter(":visible").first().should("not.be.empty");
    cy.get('a[href^="/product/"], a[href="/shop"], a[href^="/category/"]').its("length").should("be.greaterThan", 0);
  });

  it("lists products on the shop page and opens one", () => {
    cy.visit("/shop");
    cy.get('a[href^="/product/"]').its("length").should("be.greaterThan", 3);
    cy.get('a[href^="/product/"]').filter(":visible").first().click();
    cy.location("pathname").should("match", /^\/product\//);
    cy.get("h1").filter(":visible").first().should("not.be.empty");
    cy.contains("button", /add to cart/i).should("be.visible");
  });

  it("answers the search API", () => {
    cy.request("/api/search?q=toilet").then((response) => {
      expect(response.status).to.eq(200);
      expect(response.body).to.have.keys(["categories", "products"]);
    });
  });

  it("shows a not-found page for an unknown address", () => {
    cy.request({ url: "/this-page-does-not-exist", failOnStatusCode: false }).its("status").should("eq", 404);
  });
});
