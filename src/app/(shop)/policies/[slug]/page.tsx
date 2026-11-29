import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSettings } from "@/lib/catalog";
import { getPolicies, POLICY_LINKS } from "@/lib/policies";

export function generateStaticParams() {
  return POLICY_LINKS.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const policy = getPolicies(await getSettings()).find((p) => p.slug === slug);
  if (!policy) return { title: "Page not found" };
  return { title: policy.title, description: policy.summary, alternates: { canonical: `/policies/${policy.slug}` } };
}

async function PolicyContent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policies = getPolicies(await getSettings());
  const policy = policies.find((p) => p.slug === slug);
  if (!policy) notFound();

  return (
    <div className="grid gap-6 md:grid-cols-[230px_1fr]">
      <nav aria-label="Policies" className="panel h-fit overflow-hidden py-2">
        {policies.map((p) => (
          <Link
            key={p.slug}
            href={`/policies/${p.slug}`}
            aria-current={p.slug === policy.slug ? "page" : undefined}
            className={`block border-l-[3px] px-4 py-2.5 text-sm ${p.slug === policy.slug ? "border-primary bg-secondary font-semibold text-blue-700" : "border-transparent font-medium hover:bg-secondary"}`}
          >
            {p.title}
          </Link>
        ))}
        <Link href="/contact" className="block border-l-[3px] border-transparent px-4 py-2.5 text-sm font-medium hover:bg-secondary">
          Contact us
        </Link>
      </nav>

      <article className="panel p-6 sm:p-8">
        <h1 className="text-[clamp(24px,3vw,32px)] font-bold">{policy.title}</h1>
        <p className="mt-2 text-muted-foreground">{policy.summary}</p>
        {policy.sections.map((section) => (
          <section key={section.heading} className="mt-7">
            <h2 className="text-lg font-bold">{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} className="mt-2 max-w-prose">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}

export default function PolicyPage({ params }: PageProps<"/policies/[slug]">) {
  return (
    <div className="shell py-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-[13px] text-muted-foreground">
        <Link href="/" className="hover:underline">
          Home
        </Link>
        <span aria-hidden> / </span>
        Policies
      </nav>
      <Suspense fallback={<div className="panel h-96 animate-pulse" aria-busy="true" aria-label="Loading" />}>
        <PolicyContent params={params} />
      </Suspense>
    </div>
  );
}
