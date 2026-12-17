import { Link } from "react-router";
import { PlayCircle } from "lucide-react";
import { CourseImage } from "~/components/course-image";
import type { ContinueLearningCourse } from "~/modules/landing/index.server";

function continueHref(course: ContinueLearningCourse) {
  return course.nextLessonId
    ? `/courses/${course.slug}/lessons/${course.nextLessonId}`
    : `/courses/${course.slug}`;
}

function ContinueLearningRow({ course }: { course: ContinueLearningCourse }) {
  return (
    <li>
      <Link
        to={continueHref(course)}
        className="group flex items-center gap-4 rounded-lg p-2 transition-colors hover:bg-muted"
      >
        <CourseImage
          src={course.coverImageUrl}
          alt={course.title}
          className="aspect-video w-24 shrink-0 rounded-md object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium group-hover:text-primary">
            {course.title}
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${course.progress}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {course.completedLessons} of {course.totalLessons} lessons ·{" "}
            {course.progress}%
          </p>
        </div>
        <PlayCircle className="size-5 shrink-0 text-muted-foreground group-hover:text-primary" />
      </Link>
    </li>
  );
}

export function ContinueLearningPanel({
  courses,
}: {
  courses: ContinueLearningCourse[];
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-lg">
      <h2 className="text-lg font-semibold">Continue learning</h2>
      <p className="text-sm text-muted-foreground">
        Pick up where you left off.
      </p>
      <ul className="mt-4 space-y-2">
        {courses.map((course) => (
          <ContinueLearningRow key={course.courseId} course={course} />
        ))}
      </ul>
    </div>
  );
}
