import { describe, it, expect, beforeEach } from "vitest";
import { createTestDb, seedBaseData, type TestDb } from "~/test/setup";
import * as schema from "~/db/schema";
import { CourseStatus, LessonProgressStatus, UserRole } from "~/db/schema";
import { markdown } from "~/lib/text";
import { createLanding, type LandingPerson } from "../index.server";

let db: TestDb;
let base: ReturnType<typeof seedBaseData>;

beforeEach(() => {
  db = createTestDb();
  base = seedBaseData(db);
});

// ─── Fixtures ───
// The landing page only reads; nothing in this module writes these tables,
// so rows go in directly. Kept in one place so a schema change touches only
// this block.

let counter = 0;

function addUser(name: string, role = UserRole.Student) {
  counter += 1;
  return db
    .insert(schema.users)
    .values({ name, email: `user-${counter}@example.com`, role })
    .returning()
    .get();
}

function addCategory(name: string) {
  counter += 1;
  return db
    .insert(schema.categories)
    .values({ name, slug: `category-${counter}` })
    .returning()
    .get();
}

function addCourse(
  title: string,
  options: {
    status?: CourseStatus;
    categoryId?: number;
    instructorId?: number;
    createdAt?: string;
  } = {}
) {
  counter += 1;
  return db
    .insert(schema.courses)
    .values({
      title,
      slug: `course-${counter}`,
      description: title,
      salesCopy: markdown(title),
      instructorId: options.instructorId ?? base.instructor.id,
      categoryId: options.categoryId ?? base.category.id,
      status: options.status ?? CourseStatus.Published,
      ...(options.createdAt ? { createdAt: options.createdAt } : {}),
    })
    .returning()
    .get();
}

function addLessons(courseId: number, perModule: number[]) {
  return perModule.flatMap((lessonCount, m) => {
    const mod = db
      .insert(schema.modules)
      .values({ courseId, title: `Module ${m}`, position: m })
      .returning()
      .get();
    return Array.from(
      { length: lessonCount },
      (_, l) =>
        db
          .insert(schema.lessons)
          .values({ moduleId: mod.id, title: `Lesson ${l}`, position: l })
          .returning()
          .get().id
    );
  });
}

function enrol(userId: number, courseId: number, completedAt?: string) {
  return db
    .insert(schema.enrollments)
    .values({ userId, courseId, completedAt: completedAt ?? null })
    .returning()
    .get();
}

function enrolMany(courseId: number, students: number) {
  for (let i = 0; i < students; i++) {
    enrol(addUser(`Student ${i}`).id, courseId);
  }
}

function complete(userId: number, lessonId: number) {
  db.insert(schema.lessonProgress)
    .values({ userId, lessonId, status: LessonProgressStatus.Completed })
    .run();
}

function rate(userId: number, courseId: number, rating: number) {
  db.insert(schema.courseRatings).values({ userId, courseId, rating }).run();
}

const landing = () => createLanding(db);
const student = (): LandingPerson => ({
  userId: base.user.id,
  role: UserRole.Student,
});

// ─── Tests ───

describe("popular courses", () => {
  it("ranks published courses by Enrollments, most first", () => {
    const quiet = addCourse("Quiet");
    const busy = addCourse("Busy");
    enrolMany(quiet.id, 1);
    enrolMany(busy.id, 3);
    enrolMany(base.course.id, 2);

    const titles = landing()
      .get(null)
      .popularCourses.map((c) => [c.title, c.enrollmentCount]);

    expect(titles).toEqual([
      ["Busy", 3],
      ["Test Course", 2],
      ["Quiet", 1],
    ]);
  });

  it("shows at most three and breaks ties with the newest first", () => {
    db.update(schema.courses)
      .set({ createdAt: "2019-01-01T00:00:00.000Z" })
      .run();
    addCourse("Newer", { createdAt: "2026-01-01T00:00:00.000Z" });
    addCourse("Old", { createdAt: "2020-01-01T00:00:00.000Z" });
    addCourse("Newest", { createdAt: "2026-06-01T00:00:00.000Z" });

    const titles = landing()
      .get(null)
      .popularCourses.map((c) => c.title);

    expect(titles).toEqual(["Newest", "Newer", "Old"]);
  });

  it("leaves out drafts however popular they are", () => {
    const draft = addCourse("Draft", { status: CourseStatus.Draft });
    enrolMany(draft.id, 5);

    const ids = landing()
      .get(null)
      .popularCourses.map((c) => c.id);

    expect(ids).toEqual([base.course.id]);
  });

  it("counts lessons across every module of the course", () => {
    addLessons(base.course.id, [2, 3]);

    const [course] = landing().get(null).popularCourses;

    expect(course).toMatchObject({
      lessonCount: 5,
      instructorName: "Test Instructor",
      categoryName: "Programming",
    });
  });
});

describe("stats and categories", () => {
  it("counts only published courses and the categories that have one", () => {
    const empty = addCategory("Empty");
    const design = addCategory("Design");
    addCourse("Draft design", {
      categoryId: empty.id,
      status: CourseStatus.Draft,
    });
    addCourse("Design 1", { categoryId: design.id });
    addCourse("Design 2", { categoryId: design.id });

    const page = landing().get(null);

    expect(page.stats).toEqual({ courseCount: 3, categoryCount: 2 });
    expect(page.categories).toEqual([
      { name: "Design", slug: design.slug, courseCount: 2 },
      { name: "Programming", slug: "programming", courseCount: 1 },
    ]);
  });
});

describe("instructors", () => {
  it("ranks instructors by distinct Students, with their published courses", () => {
    const other = addUser("Olive Other", UserRole.Instructor);
    const second = addCourse("Second", { instructorId: base.instructor.id });
    addCourse("Draft", {
      instructorId: base.instructor.id,
      status: CourseStatus.Draft,
    });
    const otherCourse = addCourse("Other", { instructorId: other.id });
    const student = addUser("Repeat");
    enrol(student.id, base.course.id);
    enrol(student.id, second.id);
    enrolMany(otherCourse.id, 2);

    const instructors = landing()
      .get(null)
      .instructors.map((i) => [i.name, i.courseCount, i.studentCount]);

    expect(instructors).toEqual([
      ["Olive Other", 1, 2],
      ["Test Instructor", 2, 1],
    ]);
  });

  it("leaves out people with no published course", () => {
    addUser("Idle", UserRole.Instructor);

    const names = landing()
      .get(null)
      .instructors.map((i) => i.name);

    expect(names).toEqual(["Test Instructor"]);
  });
});

describe("testimonials", () => {
  it("shows real ratings of four stars or more, best first, at most three", () => {
    const ratings = [3, 4, 5, 5, 4];
    const students = ratings.map((r, i) => {
      const student = addUser(`Rater ${i}`);
      rate(student.id, base.course.id, r);
      return student;
    });
    const draft = addCourse("Draft", { status: CourseStatus.Draft });
    rate(students[0].id, draft.id, 5);

    const testimonials = landing().get(null).testimonials;

    expect(testimonials.map((t) => t.rating)).toEqual([5, 5, 4]);
    expect(testimonials[0]).toMatchObject({
      courseTitle: "Test Course",
      courseSlug: "test-course",
    });
    expect(testimonials.map((t) => t.studentName)).not.toContain("Rater 0");
  });

  it("leaves out ratings from anyone who is not a Student", () => {
    rate(addUser("Ivy", UserRole.Instructor).id, base.course.id, 5);
    rate(addUser("Ada", UserRole.Admin).id, base.course.id, 5);
    rate(addUser("Sam").id, base.course.id, 4);

    const names = landing()
      .get(null)
      .testimonials.map((t) => t.studentName);

    expect(names).toEqual(["Sam"]);
  });
});

describe("continue learning", () => {
  it("is null when nobody is signed in, and for an Instructor and a Platform Admin", () => {
    enrol(base.user.id, base.course.id);
    const page = landing();

    expect(page.get(null).continueLearning).toBeNull();
    expect(
      page.get({ userId: base.instructor.id, role: UserRole.Instructor })
        .continueLearning
    ).toBeNull();
    expect(
      page.get({ userId: base.user.id, role: UserRole.Admin }).continueLearning
    ).toBeNull();
  });

  it("is empty for a Student with nothing in progress", () => {
    const done = addCourse("Done");
    enrol(base.user.id, done.id, "2026-01-01T00:00:00.000Z");

    expect(landing().get(student()).continueLearning).toEqual([]);
  });

  it("gives progress and the first unfinished lesson in course order", () => {
    const [first, second, third] = addLessons(base.course.id, [2, 2]);
    enrol(base.user.id, base.course.id);
    complete(base.user.id, first);
    complete(base.user.id, third);
    const someoneElse = addUser("Other student");
    complete(someoneElse.id, second);

    const [course] = landing().get(student()).continueLearning ?? [];

    expect(course).toMatchObject({
      courseId: base.course.id,
      slug: "test-course",
      completedLessons: 2,
      totalLessons: 4,
      progress: 50,
      nextLessonId: second,
    });
  });

  it("does not count a lesson that is only in progress", () => {
    const [only] = addLessons(base.course.id, [1]);
    enrol(base.user.id, base.course.id);
    db.insert(schema.lessonProgress)
      .values({
        userId: base.user.id,
        lessonId: only,
        status: LessonProgressStatus.InProgress,
      })
      .run();

    const [course] = landing().get(student()).continueLearning ?? [];

    expect(course).toMatchObject({ progress: 0, nextLessonId: only });
  });

  it("has no next lesson once every lesson is done, and copes with none", () => {
    const [only] = addLessons(base.course.id, [1]);
    const empty = addCourse("Empty");
    enrol(base.user.id, base.course.id);
    enrol(base.user.id, empty.id);
    complete(base.user.id, only);

    const courses = landing().get(student()).continueLearning ?? [];
    const byId = new Map(courses.map((c) => [c.courseId, c]));

    expect(byId.get(base.course.id)).toMatchObject({
      progress: 100,
      nextLessonId: null,
    });
    expect(byId.get(empty.id)).toMatchObject({
      progress: 0,
      totalLessons: 0,
      nextLessonId: null,
    });
  });

  it("leaves out a course that is no longer published", () => {
    const archived = addCourse("Archived", { status: CourseStatus.Archived });
    enrol(base.user.id, archived.id);
    enrol(base.user.id, base.course.id);

    const ids = (landing().get(student()).continueLearning ?? []).map(
      (c) => c.courseId
    );

    expect(ids).toEqual([base.course.id]);
  });

  it("shows at most three courses", () => {
    for (let i = 0; i < 4; i++) {
      enrol(base.user.id, addCourse(`Course ${i}`).id);
    }

    expect(landing().get(student()).continueLearning).toHaveLength(3);
  });
});
