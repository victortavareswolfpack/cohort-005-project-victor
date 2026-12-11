import { useEffect } from "react";
import { Link, useFetcher, useNavigate } from "react-router";
import { CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "~/components/ui/button";
import { LessonProgressStatus } from "~/db/schema";

type NeighbourLesson = { id: number; title: string };

function useMarkComplete(
  courseSlug: string,
  lessonId: number,
  nextLesson: NeighbourLesson | null
) {
  const fetcher = useFetcher({ key: `mark-complete-${lessonId}` });
  const navigate = useNavigate();
  const justCompleted = fetcher.data?.success;
  const isMarking =
    fetcher.state !== "idle" &&
    fetcher.formData?.get("intent") === "mark-complete";

  // Navigate to next lesson after marking complete
  useEffect(() => {
    if (justCompleted && nextLesson) {
      navigate(`/courses/${courseSlug}/lessons/${nextLesson.id}`);
    }
  }, [justCompleted, nextLesson, courseSlug, navigate]);

  return { fetcher, justCompleted, isMarking };
}

export function LessonCompletion({
  courseSlug,
  lessonId,
  lessonStatus,
  nextLesson,
}: {
  courseSlug: string;
  lessonId: number;
  lessonStatus: string | null;
  nextLesson: NeighbourLesson | null;
}) {
  const { fetcher, justCompleted, isMarking } = useMarkComplete(
    courseSlug,
    lessonId,
    nextLesson
  );
  const isCompleted =
    lessonStatus === LessonProgressStatus.Completed || justCompleted;

  if (isCompleted) {
    return (
      <div className="mb-8 flex items-center gap-3">
        <div className="flex items-center gap-2 text-green-600">
          <CheckCircle2 className="size-5" />
          <span className="font-medium">Lesson completed</span>
        </div>
        {nextLesson && (
          <Link to={`/courses/${courseSlug}/lessons/${nextLesson.id}`}>
            <Button variant="outline" size="sm">
              Up next: {nextLesson.title}
              <ChevronRight className="ml-1 size-4" />
            </Button>
          </Link>
        )}
      </div>
    );
  }

  return (
    <fetcher.Form method="post" className="mb-8">
      <input type="hidden" name="intent" value="mark-complete" />
      <Button disabled={isMarking}>
        <CompleteButtonLabel isMarking={isMarking} nextLesson={nextLesson} />
      </Button>
    </fetcher.Form>
  );
}

function CompleteButtonLabel({
  isMarking,
  nextLesson,
}: {
  isMarking: boolean;
  nextLesson: NeighbourLesson | null;
}) {
  if (!nextLesson) {
    return (
      <>
        <CheckCircle2 className="mr-2 size-4" />
        {isMarking ? "Marking..." : "Mark as Complete"}
      </>
    );
  }
  if (isMarking) return "Completing...";
  return (
    <>
      Up next: {nextLesson.title}
      <ChevronRight className="ml-1 size-4" />
    </>
  );
}

export function PrevNextNav({
  course,
  prevLesson,
  nextLesson,
}: {
  course: { title: string; slug: string };
  prevLesson: NeighbourLesson | null;
  nextLesson: NeighbourLesson | null;
}) {
  return (
    <div className="flex items-center justify-between border-t pt-6">
      {prevLesson ? (
        <Link
          to={`/courses/${course.slug}/lessons/${prevLesson.id}`}
          className="flex items-center gap-2 text-sm hover:text-foreground text-muted-foreground"
        >
          <ChevronLeft className="size-4" />
          <NavLabel caption="Previous" title={prevLesson.title} />
        </Link>
      ) : (
        <div />
      )}

      {nextLesson ? (
        <Link
          to={`/courses/${course.slug}/lessons/${nextLesson.id}`}
          className="flex items-center gap-2 text-right text-sm hover:text-foreground text-muted-foreground"
        >
          <NavLabel caption="Next" title={nextLesson.title} />
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <Link
          to={`/courses/${course.slug}`}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <NavLabel caption="Back to" title={course.title} />
          <ChevronRight className="size-4" />
        </Link>
      )}
    </div>
  );
}

function NavLabel({ caption, title }: { caption: string; title: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{caption}</div>
      <div className="font-medium text-foreground">{title}</div>
    </div>
  );
}
