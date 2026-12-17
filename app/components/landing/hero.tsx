import { Link } from "react-router";
import { ArrowRight, CheckCircle2, Circle, PlayCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import type { ContinueLearningCourse } from "~/modules/landing/index.server";
import { ContinueLearningPanel } from "./continue-learning-panel";

function HeroActions({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="mt-10 flex flex-wrap items-center gap-4">
      <Button asChild size="lg">
        <Link to="/courses">
          Browse Courses
          <ArrowRight className="ml-2 size-4" />
        </Link>
      </Button>
      {signedIn ? (
        <Button asChild size="lg" variant="outline">
          <Link to="/dashboard">Go to your dashboard</Link>
        </Button>
      ) : (
        <Button asChild size="lg" variant="outline">
          <Link to="/signup">Sign up free</Link>
        </Button>
      )}
    </div>
  );
}

const PREVIEW_LESSONS = [
  { title: "Set up your project", done: true },
  { title: "Types from the ground up", done: true },
  { title: "Quiz: narrowing", done: false },
  { title: "Build a typed API client", done: false },
];

// Not a real course: shows someone who isn't signed in, or has nothing in
// progress, what a course looks like from inside. Labelled as an example so
// it can't pass for one.
function LearningPreview() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl border border-border bg-card p-6 shadow-lg"
    >
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Module 1 · Foundations
        </p>
        <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
          Example
        </span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/2 rounded-full bg-primary" />
      </div>
      <ul className="mt-6 space-y-4">
        {PREVIEW_LESSONS.map((lesson) => (
          <li key={lesson.title} className="flex items-center gap-3 text-sm">
            {lesson.done ? (
              <CheckCircle2 className="size-5 text-primary" />
            ) : (
              <Circle className="size-5 text-muted-foreground" />
            )}
            <span className={lesson.done ? "text-muted-foreground" : ""}>
              {lesson.title}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex items-center gap-2 rounded-lg bg-primary/10 px-4 py-3 text-sm font-medium text-primary">
        <PlayCircle className="size-4" />
        Up next: Quiz: narrowing
      </div>
    </div>
  );
}

export function Hero({
  signedIn,
  continueLearning,
}: {
  signedIn: boolean;
  continueLearning: ContinueLearningCourse[] | null;
}) {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-20 lg:grid-cols-2 lg:py-28">
      <div>
        <p className="mb-4 inline-flex rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground">
          Self-paced courses for developers
        </p>
        <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">
          Learn to code,
          <br />
          <span className="text-muted-foreground">at your own pace</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          Structured courses built by experienced instructors. Track your
          progress, take quizzes, and build real-world skills.
        </p>
        <HeroActions signedIn={signedIn} />
      </div>
      {continueLearning && continueLearning.length > 0 ? (
        <ContinueLearningPanel courses={continueLearning} />
      ) : (
        <LearningPreview />
      )}
    </section>
  );
}
