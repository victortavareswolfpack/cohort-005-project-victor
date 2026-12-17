import type { Route } from "./+types/home";
import { DevUI } from "~/components/dev-ui";
import { getCurrentUserId, getDevCountry } from "~/lib/session";
import { getCountryTierInfo, COUNTRIES } from "~/lib/ppp";
import { eq } from "drizzle-orm";
import { db } from "~/db";
import { users } from "~/db/schema";
import { landing } from "~/modules/landing/index.server";
import { SiteHeader } from "~/components/landing/site-header";
import { Hero } from "~/components/landing/hero";
import { StatsStrip } from "~/components/landing/stats-strip";
import { FeaturedCourses } from "~/components/landing/featured-courses";
import { HowItWorks } from "~/components/landing/how-it-works";
import { CategoriesSection } from "~/components/landing/categories-section";
import { InstructorsSection } from "~/components/landing/instructors-section";
import { TestimonialsSection } from "~/components/landing/testimonials-section";
import { SiteFooter } from "~/components/landing/site-footer";

function getAllUsers() {
  return db.select().from(users).all();
}

function getUserById(id: number) {
  return db.select().from(users).where(eq(users.id, id)).get();
}

export function meta() {
  return [
    { title: "Cadence — Learn at your own pace" },
    {
      name: "description",
      content:
        "A modern course platform for developers. Browse courses, track your progress, and learn at your own pace.",
    },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const currentUserId = await getCurrentUserId(request);
  const currentUser = currentUserId ? getUserById(currentUserId) : null;
  const devCountry = await getDevCountry(request);

  return {
    page: landing.get(
      currentUser ? { userId: currentUser.id, role: currentUser.role } : null
    ),
    users: getAllUsers().map((u) => ({ id: u.id, name: u.name, role: u.role })),
    currentUser: currentUser
      ? { id: currentUser.id, name: currentUser.name, role: currentUser.role }
      : null,
    devCountry,
    countryTierInfo: getCountryTierInfo(devCountry),
    countries: COUNTRIES,
  };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { page, currentUser, ...devUI } = loaderData;
  const signedIn = currentUser !== null;
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader signedIn={signedIn} />
      <Hero signedIn={signedIn} continueLearning={page.continueLearning} />
      <StatsStrip
        totalCourses={page.stats.courseCount}
        totalCategories={page.stats.categoryCount}
      />
      <FeaturedCourses featuredCourses={page.popularCourses} />
      <HowItWorks />
      <CategoriesSection categories={page.categories} />
      <InstructorsSection instructors={page.instructors} />
      <TestimonialsSection testimonials={page.testimonials} />
      <SiteFooter signedIn={signedIn} categories={page.categories} />
      <DevUI {...devUI} currentUser={currentUser} />
    </div>
  );
}
