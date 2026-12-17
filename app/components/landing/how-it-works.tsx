import { BarChart3, ListChecks, Search } from "lucide-react";
import { SectionHeading } from "./section-heading";

const STEPS = [
  {
    icon: Search,
    title: "Pick a course",
    body: "Browse by category and find a course that matches where you are.",
  },
  {
    icon: ListChecks,
    title: "Learn by doing",
    body: "Work through short video lessons, then check yourself with quizzes.",
  },
  {
    icon: BarChart3,
    title: "Track your progress",
    body: "See what you have finished and jump straight to your next lesson.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="mx-auto max-w-6xl px-6 py-20">
      <SectionHeading
        title="How it works"
        subtitle="Three steps from curious to capable."
      />
      <ol className="mt-10 grid gap-6 sm:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="rounded-xl border border-border p-6">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                <step.icon className="size-5 text-primary" />
              </div>
              <span className="text-sm font-medium text-muted-foreground">
                Step {index + 1}
              </span>
            </div>
            <h3 className="mt-4 font-semibold">{step.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
