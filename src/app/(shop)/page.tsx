import Image from "next/image";
import Link from "next/link";
import { Banknote, Package, PackageCheck, ShieldCheck, Truck } from "lucide-react";
import { ProductShelf } from "@/components/shop/product-shelf";
import { RecentlyViewed } from "@/components/shop/recently-viewed";
import { getCategories, getHomeCollections, getProducts, getSettings } from "@/lib/catalog";
import { formatPrice, imageUrl } from "@/lib/format";

const sectionHead = "mb-5 flex items-end justify-between gap-4";
const sectionTitle = "text-[clamp(21px,2.4vw,28px)] font-bold";

export default async function HomePage() {
  const [settings, categories, collections] = await Promise.all([
    getSettings(),
    getCategories(),
    getHomeCollections(),
  ]);

  // The hero and the yellow band show products from the first home page shelf (or newest if none).
  const featured = collections[0]?.products ?? (await getProducts({ sort: "newest" })).items;
  const heroProducts = featured.slice(0, 3);
  const bandProducts = featured.slice(3, 6);
  const [firstShelf, ...otherShelves] = collections;

  const trust = [
    ...(settings.online_payment_enabled
      ? [{ icon: ShieldCheck, title: settings.payment_test_mode ? "Online test mode" : "Secure payments", text: settings.payment_test_mode ? "Test payment screen (no real charges)" : "UPI, cards and net banking" }]
      : []),
    ...(settings.cod_enabled ? [{ icon: Banknote, title: "Cash on delivery", text: "Pay when your order arrives" }] : []),
    { icon: Truck, title: "Home delivery", text: "Delivered to your door" },
    { icon: PackageCheck, title: "Easy cancellation", text: "Cancel before the order is packed" },
  ];

  return (
    <>
      <section className="hero-bg overflow-hidden">
        <div className="shell grid items-center gap-6 py-10 md:min-h-[420px] md:grid-cols-[1.05fr_0.95fr]">
          <div>
            {settings.tagline && <p className="eyebrow !text-tag">{settings.tagline}</p>}
            <h1 className="mt-2 text-[clamp(28px,4.2vw,46px)] font-bold !text-white">{settings.hero_title ?? settings.store_name}</h1>
            {settings.hero_subtitle && <p className="mb-6 mt-3.5 max-w-[46ch] text-[17px] text-[#D6E6FF]">{settings.hero_subtitle}</p>}
            <div className="flex flex-wrap gap-3">
              <Link
                href="/shop"
                className="inline-flex h-[52px] items-center rounded-full bg-tag px-7 text-base font-semibold text-tag-foreground hover:bg-[#FFBB14] hover:no-underline"
              >
                Shop all products
              </Link>
              <a
                href="#categories"
                className="inline-flex h-[52px] items-center rounded-full border-[1.5px] border-white/50 bg-white/15 px-7 text-base font-semibold text-white hover:bg-white/25 hover:no-underline"
              >
                Browse categories
              </a>
            </div>
          </div>

          {heroProducts.length > 0 && (
            <div className="hero-art relative h-[240px] sm:h-[340px]" aria-hidden>
              {heroProducts.map((product, index) => (
                <Image
                  key={product.id}
                  src={imageUrl(product.image?.path)}
                  alt=""
                  width={520}
                  height={520}
                  sizes="(max-width: 768px) 60vw, 360px"
                  preload={index === 0}
                  fetchPriority={index === 0 ? "high" : "auto"}
                  loading={index === 0 ? "eager" : "lazy"}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="categories" className="shell scroll-mt-44 py-10">
        <h2 className={`${sectionTitle} mb-5`}>Shop by category</h2>
        <ul className="grid grid-cols-3 gap-3 lg:grid-cols-6">
          {categories.filter((c) => c.parent_id === null).map((category) => (
            <li key={category.id}>
              <Link
                href={`/category/${category.slug}`}
                className="block h-full rounded-lg border bg-card p-3.5 text-center text-ink transition hover:-translate-y-0.5 hover:no-underline hover:shadow-card"
              >
                <span className="relative mb-2.5 block h-[92px] rounded-lg bg-[var(--blue-50)]">
                  {category.image_path ? (
                    <Image src={imageUrl(category.image_path)} alt="" fill sizes="160px" className="object-contain p-2.5 mix-blend-multiply" />
                  ) : (
                    // A category the store owner has not given a photo yet.
                    <Package className="absolute inset-0 m-auto size-10 text-[var(--blue-500)]" strokeWidth={1.5} aria-hidden />
                  )}
                </span>
                <b className="block text-[15px]">{category.name}</b>
                {category.description && <span className="hidden text-xs text-muted-foreground sm:block">{category.description}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {firstShelf && (
        <section className="shell pb-10" aria-labelledby={`collection-${firstShelf.slug}`}>
          <div className={sectionHead}>
            <div>
              <h2 id={`collection-${firstShelf.slug}`} className={sectionTitle}>
                {firstShelf.title}
              </h2>
              <p className="mt-1 text-muted-foreground">Everyday essentials for the home</p>
            </div>
            <Link href="/shop" className="shrink-0 text-sm font-semibold text-primary hover:underline">
              View all
            </Link>
          </div>
          <ProductShelf products={firstShelf.products.slice(0, 8)} />
        </section>
      )}

      {settings.free_shipping_min > 0 && (
        <section className="shell pb-10" aria-label="Delivery offer">
          <div className="band-yellow grid items-center gap-6 p-6 sm:p-8 md:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="eyebrow !text-tag-foreground">Delivery offer</p>
              <h2 className={`${sectionTitle} mt-1 !text-[#3A2700]`}>Free delivery on {formatPrice(settings.free_shipping_min)} or more</h2>
              <p className="mb-5 mt-2.5 max-w-[52ch]">
                Fill your cart once and save on delivery.
                {settings.shipping_fee > 0 ? ` Smaller orders are delivered for ${formatPrice(settings.shipping_fee)}.` : ""}
              </p>
              <Link href="/shop" className="inline-flex h-11 items-center rounded-full bg-navy px-5 text-[15px] font-semibold text-white hover:bg-ink hover:no-underline">
                Start shopping
              </Link>
            </div>
            {bandProducts.length > 0 && (
              <div className="flex items-end justify-end gap-3" aria-hidden>
                {bandProducts.map((product) => (
                  // A fixed box per photo: every photo fits whatever its shape.
                  <span key={product.id} className="relative h-[110px] w-[30%] max-w-40 sm:h-[150px]">
                    <Image src={imageUrl(product.image?.path)} alt="" fill sizes="160px" className="object-contain" />
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {otherShelves.map((collection) => (
        <section key={collection.slug} className="shell pb-10" aria-labelledby={`collection-${collection.slug}`}>
          <div className={sectionHead}>
            <h2 id={`collection-${collection.slug}`} className={sectionTitle}>
              {collection.title}
            </h2>
            <Link href="/shop" className="shrink-0 text-sm font-semibold text-primary hover:underline">
              View all
            </Link>
          </div>
          <ProductShelf products={collection.products.slice(0, 8)} />
        </section>
      ))}

      <div className="shell">
        <RecentlyViewed limit={8} className="pb-10" />
      </div>

      <section aria-label="Why shop here" className="shell">
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {trust.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 rounded-lg border bg-card p-4">
              <Icon className="size-6 shrink-0 text-primary" aria-hidden />
              <div>
                <b className="block text-sm text-ink">{title}</b>
                <span className="text-[13px] text-muted-foreground">{text}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
