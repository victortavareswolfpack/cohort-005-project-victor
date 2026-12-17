import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import type { LandingCategory } from "~/modules/landing/index.server";
import { SectionHeading } from "./section-heading";

export function categoryHref(slug: string) {
  return `/courses?category=${encodeURIComponent(slug)}`;
}

export function CategoriesSection({
  categories,
}: {
  categories: LandingCategory[];
}) {
  if (categories.length === 0) return null;
  return (
    <section id="categories" className="border-y border-border bg-muted/50">
      <div className="mx-auto max-w-6xl px-6 py-20">
        <SectionHeading
          title="Browse by category"
          subtitle="Find the topic you want to get better at."
        />
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <li key={category.slug}>
              <Link
                to={categoryHref(category.slug)}
                className="group flex items-center justify-between rounded-xl border border-border bg-background p-5 transition-shadow hover:shadow-md"
              >
                <div>
                  <p className="font-semibold group-hover:text-primary">
                    {category.name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {category.courseCount}{" "}
                    {category.courseCount === 1 ? "course" : "courses"}
                  </p>
                </div>
                <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
