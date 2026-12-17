import { UserAvatar } from "~/components/user-avatar";
import type { LandingInstructor } from "~/modules/landing/index.server";
import { SectionHeading } from "./section-heading";

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export function InstructorsSection({
  instructors,
}: {
  instructors: LandingInstructor[];
}) {
  if (instructors.length === 0) return null;
  return (
    <section id="instructors" className="mx-auto max-w-6xl px-6 py-20">
      <SectionHeading
        title="Learn from working developers"
        subtitle="Our instructors build software for a living."
      />
      <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {instructors.map((instructor) => (
          <li
            key={instructor.id}
            className="rounded-xl border border-border p-6"
          >
            <UserAvatar
              name={instructor.name}
              avatarUrl={instructor.avatarUrl}
              className="size-14 text-base"
            />
            <h3 className="mt-4 font-semibold">{instructor.name}</h3>
            <p className="text-xs text-muted-foreground">
              {plural(instructor.courseCount, "course")} ·{" "}
              {plural(instructor.studentCount, "student")}
            </p>
            {instructor.bio && (
              <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">
                {instructor.bio}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
