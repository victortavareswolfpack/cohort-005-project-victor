import { Link } from "react-router";
import type { LandingPage } from "~/modules/landing/index.server";
import { categoryHref } from "./categories-section";

// Footer columns show at most this many categories; the rest are a click
// away on the courses page.
const FOOTER_CATEGORY_LIMIT = 4;

type FooterLink = { label: string; to: string };

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: FooterLink[];
}) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="mt-4 space-y-2">
        {links.map((link) => (
          <li key={link.to}>
            <Link
              to={link.to}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function accountLinks(signedIn: boolean): FooterLink[] {
  return signedIn
    ? [
        { label: "Dashboard", to: "/dashboard" },
        { label: "Saved lessons", to: "/saved" },
        { label: "Settings", to: "/settings" },
      ]
    : [
        { label: "Sign up", to: "/signup" },
        { label: "Log in", to: "/login" },
      ];
}

// Link only to sections the page renders: an empty one renders nothing.
function exploreLinks(page: LandingPage): FooterLink[] {
  return [
    { label: "How it works", to: "/#how-it-works" },
    ...(page.instructors.length > 0
      ? [{ label: "Instructors", to: "/#instructors" }]
      : []),
    ...(page.testimonials.length > 0
      ? [{ label: "What students say", to: "/#testimonials" }]
      : []),
  ];
}

export function SiteFooter({
  signedIn,
  page,
}: {
  signedIn: boolean;
  page: LandingPage;
}) {
  const categoryLinks = page.categories
    .slice(0, FOOTER_CATEGORY_LIMIT)
    .map((c) => ({ label: c.name, to: categoryHref(c.slug) }));
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link to="/" className="text-lg font-bold tracking-tight">
            Cadence
          </Link>
          <p className="mt-3 text-sm text-muted-foreground">
            Structured courses for developers. Learn at your own pace.
          </p>
        </div>
        <FooterColumn
          title="Learn"
          links={[{ label: "All courses", to: "/courses" }, ...categoryLinks]}
        />
        <FooterColumn title="Explore" links={exploreLinks(page)} />
        <FooterColumn title="Account" links={accountLinks(signedIn)} />
      </div>
    </footer>
  );
}
