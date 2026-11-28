import Image from "next/image";
import Link from "next/link";
import { imageUrl, productTitle } from "@/lib/format";
import type { ProductSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AddToCart } from "./add-to-cart";
import { PriceTag } from "./price-tag";
import { WishlistButton } from "./wishlist-button";

/** One product standing on the shelf: photo, rail, price tag clipped to the rail, then name and button. */
export function ProductTile({ product, eager = false }: { product: ProductSummary; eager?: boolean }) {
  const title = productTitle(product.name, product.size_label);
  const soldOut = product.stock <= 0;

  return (
    <li className="group relative flex flex-col">
      <div className="shelf relative bg-background px-3 pt-3">
        <Link href={`/product/${product.slug}`} className="block" tabIndex={-1} aria-hidden>
          <Image
            src={imageUrl(product.image?.path)}
            alt=""
            width={320}
            height={320}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
            loading={eager ? "eager" : "lazy"}
            className={cn("mx-auto aspect-square w-full max-w-60 object-contain transition-transform duration-200 group-hover:-translate-y-1", soldOut && "opacity-50 grayscale")}
          />
        </Link>
        {product.badge && (
          <span className="absolute left-2 top-2 rounded-sm bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">
            {product.badge}
          </span>
        )}
        <WishlistButton productId={product.id} name={title} className="absolute right-2 top-2" />
      </div>

      <div className="flex flex-1 flex-col gap-2 px-3 pb-4">
        <PriceTag mrp={product.mrp} price={product.price} className="-mt-1.5" />
        <h3 className="text-sm font-semibold leading-snug" style={{ fontFamily: "var(--font-body)", letterSpacing: 0 }}>
          <Link href={`/product/${product.slug}`} className="hover:text-primary hover:underline">
            {product.name}
          </Link>
        </h3>
        <p className="text-xs text-muted-foreground">
          {[product.size_label, product.brand].filter(Boolean).join(", ")}
        </p>
        <div className="mt-auto pt-1">
          <AddToCart productId={product.id} name={title} stock={product.stock} />
        </div>
      </div>
    </li>
  );
}

/** A grid of products. Tiles touch each other so their rails join into one long shelf per row. */
export function ProductShelf({ products, eagerCount = 0, className }: { products: ProductSummary[]; eagerCount?: number; className?: string }) {
  return (
    <ul className={cn("grid grid-cols-2 gap-y-8 sm:grid-cols-3 lg:grid-cols-4", className)}>
      {products.map((product, index) => (
        <ProductTile key={product.id} product={product} eager={index < eagerCount} />
      ))}
    </ul>
  );
}
