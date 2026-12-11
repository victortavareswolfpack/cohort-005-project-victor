import { describe, it, expect, beforeEach } from "vitest";
import {
  getCourseWithDetails,
  getLessonById,
  getModuleById,
  getUserById,
  lessonNeighbours,
} from "../course.server";
import { addLesson, addModule, setUp } from "./fixtures";

let world: ReturnType<typeof setUp>;
let lessonIds: { intro: number; setup: number; types: number };

beforeEach(() => {
  world = setUp();
  // Inserted out of order, so the tests see the sort by position.
  const second = addModule(world.db, world.course.id, {
    title: "Types",
    position: 2,
  });
  const first = addModule(world.db, world.course.id, {
    title: "Basics",
    position: 1,
  });
  const types = addLesson(world.db, second.id, { title: "Types", position: 1 });
  const setup = addLesson(world.db, first.id, { title: "Setup", position: 2 });
  const intro = addLesson(world.db, first.id, { title: "Intro", position: 1 });
  lessonIds = { intro: intro.id, setup: setup.id, types: types.id };
});

describe("getCourseWithDetails", () => {
  it("returns the course with its instructor and category", () => {
    const course = getCourseWithDetails(world.db, world.course.id);
    expect(course).toMatchObject({
      id: world.course.id,
      title: "Test Course",
      slug: "test-course",
      instructorName: "Test Instructor",
      categoryName: "Programming",
    });
  });

  it("lists modules and their lessons in position order", () => {
    const course = getCourseWithDetails(world.db, world.course.id);
    expect(
      course?.modules.map((m) => ({
        title: m.title,
        lessons: m.lessons.map((l) => l.title),
      }))
    ).toEqual([
      { title: "Basics", lessons: ["Intro", "Setup"] },
      { title: "Types", lessons: ["Types"] },
    ]);
  });

  it("returns a course with no modules", () => {
    const fresh = setUp();
    const course = getCourseWithDetails(fresh.db, fresh.course.id);
    expect(course?.modules).toEqual([]);
  });

  it("returns a module with no lessons", () => {
    const fresh = setUp();
    addModule(fresh.db, fresh.course.id, { title: "Empty", position: 1 });
    const course = getCourseWithDetails(fresh.db, fresh.course.id);
    expect(course?.modules.map((m) => m.lessons)).toEqual([[]]);
  });

  it("returns null for an unknown course", () => {
    expect(getCourseWithDetails(world.db, 9999)).toBeNull();
  });
});

describe("single lookups", () => {
  it("finds a lesson, its module and a user by id", () => {
    const lesson = getLessonById(world.db, lessonIds.setup);
    expect(lesson?.title).toBe("Setup");
    expect(getModuleById(world.db, lesson?.moduleId ?? 0)?.title).toBe(
      "Basics"
    );
    expect(getUserById(world.db, world.instructor.id)?.name).toBe(
      "Test Instructor"
    );
  });

  it("returns undefined for unknown ids", () => {
    expect(getLessonById(world.db, 9999)).toBeUndefined();
    expect(getModuleById(world.db, 9999)).toBeUndefined();
    expect(getUserById(world.db, 9999)).toBeUndefined();
  });
});

describe("lessonNeighbours", () => {
  function neighbours(lessonId: number) {
    const course = getCourseWithDetails(world.db, world.course.id);
    if (!course) throw new Error("course missing");
    const { prevLesson, nextLesson } = lessonNeighbours(course, lessonId);
    return { prev: prevLesson?.title ?? null, next: nextLesson?.title ?? null };
  }

  it("has no previous lesson for the first lesson", () => {
    expect(neighbours(lessonIds.intro)).toEqual({ prev: null, next: "Setup" });
  });

  it("crosses into the next module", () => {
    expect(neighbours(lessonIds.setup)).toEqual({
      prev: "Intro",
      next: "Types",
    });
  });

  it("has no next lesson for the last lesson", () => {
    expect(neighbours(lessonIds.types)).toEqual({ prev: "Setup", next: null });
  });

  it("has null, not a missing entry, at either end", () => {
    const course = getCourseWithDetails(world.db, world.course.id);
    if (!course) throw new Error("course missing");
    expect(lessonNeighbours(course, lessonIds.intro).prevLesson).toBeNull();
    expect(lessonNeighbours(course, lessonIds.types).nextLesson).toBeNull();
  });

  it("names the module of each neighbour", () => {
    const course = getCourseWithDetails(world.db, world.course.id);
    if (!course) throw new Error("course missing");
    const { nextLesson } = lessonNeighbours(course, lessonIds.setup);
    expect(nextLesson).toEqual({
      id: lessonIds.types,
      title: "Types",
      moduleId: course.modules[1].id,
      moduleTitle: "Types",
    });
  });
});
