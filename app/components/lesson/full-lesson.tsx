import { useFetcher } from "react-router";
import { Bookmark, BookmarkCheck, Clock, Github } from "lucide-react";
import { CommentThread } from "~/components/comment-thread";
import { LessonNote } from "~/components/lesson-note";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { YouTubePlayer } from "~/components/youtube-player";
import { formatDuration } from "~/lib/utils";
import { CurriculumSidebar } from "./curriculum-sidebar";
import { LessonCompletion, PrevNextNav } from "./lesson-navigation";
import { LessonBreadcrumb } from "./locked-lesson";
import { QuizSection } from "./quiz-section";
import { useAutoplay } from "./use-autoplay";
import type { Route } from "../../routes/+types/courses.$slug.lessons.$lessonId";

type LessonLoaderData = Route.ComponentProps["loaderData"];
type FullLessonData = Extract<LessonLoaderData, { view: "full" }>;

export function FullLesson({ data }: { data: FullLessonData }) {
  const { course, lesson, enrolled } = data;

  return (
    <div className="flex">
      <CurriculumSidebar
        course={course}
        curriculum={data.curriculum}
        currentLessonId={lesson.id}
        lessonProgressMap={data.lessonProgressMap}
        enrolled={enrolled}
      />

      <div className="flex-1 p-6 lg:p-8">
        <LessonBreadcrumb
          course={course}
          mod={data.module}
          lessonTitle={lesson.title}
        />

        <LessonColumn data={data} />
      </div>
    </div>
  );
}

function LessonColumn({ data }: { data: FullLessonData }) {
  const { course, lesson, currentUserId } = data;
  const canTake = data.enrolled && !!currentUserId;

  return (
    <div className="mx-auto max-w-4xl">
      <LessonHeader
        lesson={lesson}
        bookmarked={currentUserId ? data.bookmarked : null}
      />

      {lesson.videoUrl && (
        <LessonVideo data={data} videoUrl={lesson.videoUrl} />
      )}

      <LessonContent
        contentHtml={data.contentHtml}
        hasVideo={!!lesson.videoUrl}
      />

      {data.quiz && canTake && (
        <LessonQuiz
          lessonId={lesson.id}
          quiz={data.quiz}
          bestAttempt={data.bestAttempt}
        />
      )}

      {canTake && (
        <LessonCompletion
          courseSlug={course.slug}
          lessonId={lesson.id}
          lessonStatus={data.lessonStatus}
          nextLesson={data.nextLesson}
        />
      )}

      {/* Ticket #2 asked for the Note to sit with the discussion at the
          bottom, so the Student's private and shared thoughts form one area. */}
      {currentUserId && <LessonNote key={lesson.id} note={data.note} />}

      {/* Questions & Discussion — confidential to people with access */}
      <CommentThread
        comments={data.comments}
        currentUserId={currentUserId}
        canModerate={data.canModerate}
        canPost
        instructorName={data.instructorName}
      />

      <PrevNextNav
        course={course}
        prevLesson={data.prevLesson}
        nextLesson={data.nextLesson}
      />
    </div>
  );
}

function LessonHeader({
  lesson,
  bookmarked,
}: {
  lesson: FullLessonData["lesson"];
  /** Null when nobody is signed in, so there is nothing to bookmark. */
  bookmarked: boolean | null;
}) {
  return (
    <>
      <div className="mb-2 flex items-start justify-between gap-3">
        <h1 className="text-3xl font-bold">{lesson.title}</h1>
        {bookmarked !== null && <BookmarkToggle bookmarked={bookmarked} />}
      </div>
      <div className="mb-6 flex items-center gap-3">
        {lesson.durationMinutes && (
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Clock className="size-4" />
            {formatDuration(lesson.durationMinutes, true, false, false)}
          </div>
        )}
        {lesson.githubRepoUrl && (
          <a
            href={lesson.githubRepoUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="sm">
              <Github className="mr-1.5 size-4" />
              Open Code
            </Button>
          </a>
        )}
      </div>
    </>
  );
}

function BookmarkToggle({ bookmarked }: { bookmarked: boolean }) {
  const fetcher = useFetcher<{ ok: boolean }>();
  const isSaving = fetcher.state !== "idle";

  return (
    <fetcher.Form method="post">
      <input type="hidden" name="intent" value="toggle-bookmark" />
      <Button type="submit" variant="outline" size="sm" disabled={isSaving}>
        {bookmarked ? (
          <BookmarkCheck className="mr-1.5 size-4" />
        ) : (
          <Bookmark className="mr-1.5 size-4" />
        )}
        {bookmarked ? "Bookmarked" : "Bookmark"}
      </Button>
    </fetcher.Form>
  );
}

function LessonVideo({
  data,
  videoUrl,
}: {
  data: FullLessonData;
  videoUrl: string;
}) {
  const [autoplay, toggleAutoplay] = useAutoplay();
  const { lesson } = data;

  return (
    <YouTubePlayer
      videoUrl={videoUrl}
      lessonId={lesson.id}
      title={lesson.title}
      startPosition={data.lastWatchPosition}
      durationMinutes={lesson.durationMinutes}
      watchProgress={data.watchProgress}
      trackingEnabled={data.enrolled && !!data.currentUserId}
      autoplay={autoplay}
      onToggleAutoplay={toggleAutoplay}
    />
  );
}

function LessonContent({
  contentHtml,
  hasVideo,
}: {
  contentHtml: string | null;
  hasVideo: boolean;
}) {
  if (contentHtml) {
    return (
      <div
        className="prose prose-neutral dark:prose-invert mb-8 max-w-none"
        // oxlint-disable-next-line react/no-danger -- the instructor wrote this Markdown
        dangerouslySetInnerHTML={{ __html: contentHtml }}
      />
    );
  }
  if (hasVideo) return null;
  return (
    <Card className="mb-8">
      <CardContent className="py-12 text-center text-muted-foreground">
        No content has been added to this lesson yet.
      </CardContent>
    </Card>
  );
}

function LessonQuiz({
  lessonId,
  quiz,
  bestAttempt,
}: {
  lessonId: number;
  quiz: NonNullable<FullLessonData["quiz"]>;
  bestAttempt: FullLessonData["bestAttempt"];
}) {
  const quizFetcher = useFetcher({ key: `quiz-${lessonId}` });

  return (
    <QuizSection
      quiz={quiz}
      bestAttempt={bestAttempt}
      quizResult={quizFetcher.data?.quizResult ?? null}
      quizFetcher={quizFetcher}
      isSubmitting={quizFetcher.state !== "idle"}
    />
  );
}
