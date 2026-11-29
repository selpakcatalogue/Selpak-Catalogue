import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuyBox } from "@/components/shop/buy-box";
import { Gallery } from "@/components/shop/gallery";
import { PriceTag } from "@/components/shop/price-tag";
import { ProductShelf } from "@/components/shop/product-shelf";
import { RecentlyViewed, TrackView } from "@/components/shop/recently-viewed";
import { SizePicker } from "@/components/shop/size-picker";
import { WishlistButton } from "@/components/shop/wishlist-button";
import { getAllProductSlugs, getCategories, getProductBySlug, getRelatedProducts, getSettings } from "@/lib/catalog";
import { SITE_URL } from "@/lib/env";
import { formatPrice, imageUrl, productTitle } from "@/lib/format";

export async function generateStaticParams() {
  const slugs = await getAllProductSlugs();
  // Products added later by the admin are rendered on their first visit.
  return slugs.length ? slugs.map(({ slug }) => ({ slug })) : [{ slug: "none" }];
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  const title = productTitle(product.name, product.size_label);
  const description =
    product.description?.slice(0, 155) ??
    `Buy ${title}${product.brand ? ` by ${product.brand}` : ""} online for ${formatPrice(product.price)}.`;
  return {
    title,
    description,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: { title, description, images: product.image ? [imageUrl(product.image.path)] : undefined },
  };
}

async function ProductContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [settings, related, categories] = await Promise.all([getSettings(), getRelatedProducts(product.category.slug, [product.id, ...product.sizes.map((s) => s.id)]), getCategories()]);
  const parentId = categories.find((c) => c.slug === product.category.slug)?.parent_id;
  const mainCategory = parentId ? categories.find((c) => c.id === parentId) : undefined;
  const title = productTitle(product.name, product.size_label);
  const lowStock = product.stock > 0 && product.stock <= settings.low_stock_threshold;

  const absolute = (path: string) => (path.startsWith("http") ? path : `${SITE_URL}${path}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: title,
    image: product.images.map((image) => absolute(imageUrl(image.path))),
    description: product.description ?? undefined,
    sku: product.sku ?? undefined,
    gtin13: product.barcode?.length === 13 ? product.barcode : undefined,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/product/${product.slug}`,
      priceCurrency: "INR",
      price: product.price,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  const details: [string, string][] = [
    ...(product.brand ? ([["Brand", product.brand]] as [string, string][]) : []),
    ...(product.size_label ? ([["Pack size", product.size_label]] as [string, string][]) : []),
    ["Category", product.category.name],
    ...(product.sku ? ([["Product code", product.sku]] as [string, string][]) : []),
    ...(product.barcode ? ([["Barcode", product.barcode]] as [string, string][]) : []),
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-primary hover:underline">
          Home
        </Link>
        {mainCategory && (
          <>
            <span aria-hidden> / </span>
            <Link href={`/category/${mainCategory.slug}`} className="hover:text-primary hover:underline">
              {mainCategory.name}
            </Link>
          </>
        )}
        <span aria-hidden> / </span>
        <Link href={`/category/${product.category.slug}`} className="hover:text-primary hover:underline">
          {product.category.name}
        </Link>
      </nav>

      <div className="grid gap-10 md:grid-cols-2">
        <Gallery images={product.images} title={title} />

        <div>
          {product.brand && <p className="text-sm font-semibold text-primary">{product.brand}</p>}
          <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{product.name}</h1>
          {product.size_label && <p className="mt-2 text-lg text-muted-foreground">{product.size_label}</p>}
          {product.badge && (
            <p className="mt-3 inline-block rounded-sm bg-accent px-2.5 py-1 text-sm font-semibold text-accent-foreground">
              {product.badge}
            </p>
          )}

          <SizePicker sizes={product.sizes} currentId={product.id} />

          <PriceTag mrp={product.mrp} price={product.price} size="lg" className="mt-6" />
          {product.price < product.mrp && <p className="mt-2 text-sm text-muted-foreground">Price includes all taxes.</p>}

          {lowStock && (
            <p className="mt-4 text-sm font-semibold text-warning" role="status">
              Only {product.stock} left in stock
            </p>
          )}

          <div className="mt-6">
            <BuyBox productId={product.id} name={title} stock={product.stock} />
          </div>
          <div className="mt-4">
            <WishlistButton productId={product.id} name={title} withLabel />
          </div>

          <ul className="mt-8 space-y-2 border-t pt-6 text-sm">
            <li>
              {settings.free_shipping_min > 0
                ? `Free delivery on orders over ${formatPrice(settings.free_shipping_min)}${settings.shipping_fee > 0 ? `, otherwise ${formatPrice(settings.shipping_fee)}` : ""}.`
                : settings.shipping_fee > 0
                  ? `Delivery charge ${formatPrice(settings.shipping_fee)}.`
                  : "Free delivery."}
            </li>
            {settings.cod_enabled && <li>Cash on delivery available.</li>}
            <li>You can cancel the order any time before it is packed.</li>
          </ul>

          {product.description && (
            <div className="mt-8">
              <h2 className="text-lg font-bold">About this product</h2>
              <p className="mt-2 max-w-prose whitespace-pre-line leading-relaxed text-foreground/90">{product.description}</p>
            </div>
          )}

          <h2 className="mt-8 text-lg font-bold">Product details</h2>
          <dl className="mt-2 divide-y text-sm">
            {details.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 py-2.5">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16" aria-labelledby="related-heading">
          <h2 id="related-heading" className="mb-6 text-2xl font-bold">
            More in {product.category.name}
          </h2>
          <ProductShelf products={related.slice(0, 4)} />
        </section>
      )}

      <TrackView productId={product.id} />
      <RecentlyViewed excludeId={product.id} />
    </>
  );
}

function ProductSkeleton() {
  return (
    <div className="grid gap-10 md:grid-cols-2" aria-busy="true" aria-label="Loading product">
      <div className="aspect-square panel" />
      <div className="space-y-4">
        <div className="h-10 w-3/4 rounded bg-secondary" />
        <div className="h-6 w-1/3 rounded bg-secondary" />
        <div className="h-12 w-40 rounded bg-secondary" />
      </div>
    </div>
  );
}

export default function ProductPage({ params }: PageProps<"/product/[slug]">) {
  return (
    <div className="shell py-8">
      <Suspense fallback={<ProductSkeleton />}>
        <ProductContent params={params} />
      </Suspense>
    </div>
  );
}
