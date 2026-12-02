import Image from "next/image";
import Link from "next/link";
import { imageUrl, productTitle } from "@/lib/format";
import type { ProductSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AddToCart } from "./add-to-cart";
import { PriceTag } from "./price-tag";
import { RatingLine } from "./stars";
import { WishlistButton } from "./wishlist-button";

/** Product card: photo in a pale blue well, offer badge, name, pack size, then price and the Add button. */
export function ProductTile({ product, eager = false }: { product: ProductSummary; eager?: boolean }) {
  const title = productTitle(product.name, product.size_label);
  const soldOut = product.stock <= 0;

  return (
    <li className="pcard">
      <div className="media-well relative aspect-[4/3]">
        {/* The photo always fits inside the well, whatever its shape. */}
        <Link href={`/product/${product.slug}`} className="absolute inset-[18px]" tabIndex={-1} aria-hidden>
          <Image
            src={imageUrl(product.image?.path)}
            alt=""
            fill
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 260px"
            loading={eager ? "eager" : "lazy"}
            className={cn("object-contain", soldOut && "opacity-50 grayscale")}
          />
        </Link>
        {product.badge && <span className="badge-pill absolute left-2.5 top-2.5">{product.badge}</span>}
        <WishlistButton productId={product.id} name={title} className="absolute right-2 top-2" />
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        <h3 className="text-[15px] font-semibold leading-snug">
          <Link href={`/product/${product.slug}`} className="text-ink hover:text-blue-700 hover:no-underline">
            {product.brand ? `${product.brand} ${product.name}` : product.name}
          </Link>
        </h3>
        <p className="text-[13px] text-muted-foreground">
          {product.size_label}
          {product.other_sizes > 0 && (
            <span className="font-semibold text-blue-700">
              {product.size_label ? ", " : ""}+{product.other_sizes} more {product.other_sizes === 1 ? "size" : "sizes"}
            </span>
          )}
        </p>
        <RatingLine average={product.rating_avg} count={product.rating_count} />
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <PriceTag mrp={product.mrp} price={product.price} />
          <AddToCart productId={product.id} name={title} stock={product.stock} />
        </div>
      </div>
    </li>
  );
}

/** A grid of product cards: 2 across on phones, 3 on tablets, 4 on desktop. */
export function ProductShelf({ products, eagerCount = 0, className }: { products: ProductSummary[]; eagerCount?: number; className?: string }) {
  return (
    <ul className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4", className)}>
      {products.map((product, index) => (
        <ProductTile key={product.id} product={product} eager={index < eagerCount} />
      ))}
    </ul>
  );
}
