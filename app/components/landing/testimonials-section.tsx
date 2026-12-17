import { Link } from "react-router";
import { StarRating } from "~/components/star-rating";
import { UserAvatar } from "~/components/user-avatar";
import type { Testimonial } from "~/modules/landing/index.server";
import { SectionHeading } from "./section-heading";

export function TestimonialsSection({
  testimonials,
}: {
  testimonials: Testimonial[];
}) {
  if (testimonials.length === 0) return null;
  return (
    <section id="testimonials" className="border-y border-border bg-muted/50">
      <div className="mx-auto max-w-6xl px-6 py-20">
        <SectionHeading
          title="Rated highly by Students"
          subtitle="Top ratings from Students taking our courses."
        />
        <ul className="mt-10 grid gap-6 sm:grid-cols-3">
          {testimonials.map((t) => (
            <li
              key={t.id}
              className="rounded-xl border border-border bg-background p-6"
            >
              <StarRating average={t.rating} count={1} showCount={false} />
              <p className="mt-4 text-sm">
                Rated{" "}
                <Link
                  to={`/courses/${t.courseSlug}`}
                  className="font-semibold hover:text-primary"
                >
                  {t.courseTitle}
                </Link>
              </p>
              <div className="mt-6 flex items-center gap-3">
                <UserAvatar
                  name={t.studentName}
                  avatarUrl={t.studentAvatarUrl}
                />
                <span className="text-sm font-medium">{t.studentName}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
