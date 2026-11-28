import Image from "next/image";
import Link from "next/link";
import { Banknote, PackageCheck, Truck } from "lucide-react";
import { PriceTag } from "@/components/shop/price-tag";
import { ProductShelf } from "@/components/shop/product-shelf";
import { getCategories, getHomeCollections, getProducts, getSettings } from "@/lib/catalog";
import { formatPrice, imageUrl, productTitle } from "@/lib/format";

export default async function HomePage() {
  const [settings, categories, collections, fallback] = await Promise.all([
    getSettings(),
    getCategories(),
    getHomeCollections(),
    getProducts({ sort: "newest" }),
  ]);

  // The hero shelf shows the first three products of the first home collection.
  const heroProducts = (collections[0]?.products ?? fallback.items).slice(0, 3);

  const promises = [
    {
      icon: Truck,
      title:
        settings.free_shipping_min > 0
          ? `Free delivery over ${formatPrice(settings.free_shipping_min)}`
          : settings.shipping_fee > 0
            ? `Delivery for ${formatPrice(settings.shipping_fee)}`
            : "Free delivery",
      text:
        settings.free_shipping_min > 0 && settings.shipping_fee > 0
          ? `${formatPrice(settings.shipping_fee)} delivery on smaller orders.`
          : "Delivered to your door.",
    },
    ...(settings.cod_enabled
      ? [{ icon: Banknote, title: "Cash on delivery", text: "Pay when your order arrives." }]
      : []),
    { icon: PackageCheck, title: "Change of mind?", text: "Cancel any order before it is packed." },
  ];

  return (
    <>
      <section className="bg-secondary">
        <div className="shell grid items-end gap-10 pt-10 md:grid-cols-[1fr_1.1fr] md:pt-16">
          <div className="pb-10 md:pb-16">
            <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">
              {settings.hero_title ?? settings.store_name}
            </h1>
            {settings.hero_subtitle && (
              <p className="mt-5 max-w-md text-lg text-muted-foreground">{settings.hero_subtitle}</p>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/shop"
                className="inline-flex h-12 items-center rounded-full bg-primary px-7 text-base font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Shop all products
              </Link>
              <a
                href="#categories"
                className="inline-flex h-12 items-center rounded-full border border-input bg-background px-7 text-base font-semibold hover:bg-accent"
              >
                Browse categories
              </a>
            </div>
          </div>

          {heroProducts.length > 0 && (
            <ul className="shelf grid grid-cols-3 items-end" aria-label="Featured products">
              {heroProducts.map((product, index) => (
                <li key={product.id} className="relative px-1 sm:px-3">
                  <Link href={`/product/${product.slug}`} className="group block">
                    <Image
                      src={imageUrl(product.image?.path)}
                      alt={productTitle(product.name, product.size_label)}
                      width={360}
                      height={360}
                      sizes="(max-width: 768px) 33vw, 220px"
                      preload={index === 0}
                      loading="eager"
                      className="aspect-square w-full object-contain mix-blend-multiply transition-transform duration-200 group-hover:-translate-y-1"
                    />
                    <PriceTag mrp={product.mrp} price={product.price} className="absolute -bottom-4 left-1 sm:left-3" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="h-10" />
      </section>

      <section aria-label="Why shop here" className="border-b">
        <ul className="shell grid gap-6 py-6 sm:grid-cols-3">
          {promises.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <Icon className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden />
              <div>
                <p className="font-semibold">{title}</p>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section id="categories" className="shell scroll-mt-40 py-12">
        <h2 className="text-2xl font-bold sm:text-3xl">Shop by category</h2>
        <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {categories.map((category) => (
            <li key={category.id}>
              <Link
                href={`/category/${category.slug}`}
                className="group flex h-full flex-col rounded-lg bg-secondary p-4 hover:bg-accent"
              >
                <Image
                  src={imageUrl(category.image_path)}
                  alt=""
                  width={200}
                  height={200}
                  sizes="(max-width: 640px) 45vw, 160px"
                  className="mx-auto aspect-square w-full max-w-36 object-contain mix-blend-multiply transition-transform duration-200 group-hover:scale-105"
                />
                <span className="mt-3 font-semibold">{category.name}</span>
                {category.description && <span className="mt-0.5 text-xs text-muted-foreground">{category.description}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {collections.map((collection) => (
        <section key={collection.slug} className="shell py-8" aria-labelledby={`collection-${collection.slug}`}>
          <div className="mb-6 flex items-baseline justify-between gap-4">
            <h2 id={`collection-${collection.slug}`} className="text-2xl font-bold sm:text-3xl">
              {collection.title}
            </h2>
            <Link href="/shop" className="shrink-0 text-sm font-semibold text-primary underline-offset-4 hover:underline">
              See all products
            </Link>
          </div>
          <ProductShelf products={collection.products.slice(0, 8)} />
        </section>
      ))}
    </>
  );
}
