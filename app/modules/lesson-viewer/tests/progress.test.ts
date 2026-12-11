import { describe, it, expect, beforeEach } from "vitest";
import { LessonProgressStatus } from "~/db/schema";
import { markLessonComplete, recordLessonVisit } from "../progress.server";
import {
  addCourse,
  addLesson,
  addModule,
  addWatchEvent,
  setUp,
} from "./fixtures";

const NOW = new Date("2026-03-01T12:00:00.000Z");

let world: ReturnType<typeof setUp>;
let video: {
  id: number;
  videoUrl: string | null;
  durationMinutes: number | null;
};
let reading: {
  id: number;
  videoUrl: string | null;
  durationMinutes: number | null;
};

function visit(lesson = video) {
  return recordLessonVisit(
    world.db,
    { userId: world.user.id, courseId: world.course.id },
    lesson
  );
}

beforeEach(() => {
  world = setUp();
  const mod = addModule(world.db, world.course.id, {
    title: "Basics",
    position: 1,
  });
  video = addLesson(world.db, mod.id, {
    title: "Video",
    position: 1,
    videoUrl: "https://youtube.com/watch?v=abc",
    durationMinutes: 10,
  });
  reading = addLesson(world.db, mod.id, { title: "Reading", position: 2 });
});

describe("recordLessonVisit", () => {
  it("marks a first visit in progress", () => {
    const result = visit();
    expect(result.lessonStatus).toBe(LessonProgressStatus.InProgress);
    expect(result.lessonProgressMap).toEqual({
      [video.id]: LessonProgressStatus.InProgress,
    });
  });

  it("keeps a completed lesson completed", () => {
    markLessonComplete(
      world.db,
      { userId: world.user.id, lessonId: video.id },
      NOW
    );
    expect(visit().lessonStatus).toBe(LessonProgressStatus.Completed);
  });

  it("shows a completed lesson as completed in the course map", () => {
    markLessonComplete(
      world.db,
      { userId: world.user.id, lessonId: video.id },
      NOW
    );
    expect(visit().lessonProgressMap).toStrictEqual({
      [video.id]: LessonProgressStatus.Completed,
    });
  });

  it("ignores the Student's progress in other courses", () => {
    const other = addCourse(
      world.db,
      { instructorId: world.instructor.id, categoryId: world.category.id },
      "other"
    );
    const mod = addModule(world.db, other.id, { title: "Else", position: 1 });
    const elsewhere = addLesson(world.db, mod.id, { title: "X", position: 1 });
    markLessonComplete(
      world.db,
      { userId: world.user.id, lessonId: elsewhere.id },
      NOW
    );
    expect(visit().lessonProgressMap).toStrictEqual({
      [video.id]: LessonProgressStatus.InProgress,
    });
  });

  it("lists progress for every lesson the Student has touched", () => {
    markLessonComplete(
      world.db,
      { userId: world.user.id, lessonId: reading.id },
      NOW
    );
    expect(visit().lessonProgressMap).toEqual({
      [video.id]: LessonProgressStatus.InProgress,
      [reading.id]: LessonProgressStatus.Completed,
    });
  });

  it("ignores another Student's progress", () => {
    markLessonComplete(
      world.db,
      { userId: world.instructor.id, lessonId: reading.id },
      NOW
    );
    expect(visit().lessonProgressMap).toEqual({
      [video.id]: LessonProgressStatus.InProgress,
    });
  });

  it("starts the video at zero with no watch events", () => {
    expect(visit()).toMatchObject({ lastWatchPosition: 0, watchProgress: 0 });
  });

  it("resumes from the latest event and reports the furthest point", () => {
    const ref = { userId: world.user.id, lessonId: video.id };
    addWatchEvent(world.db, {
      ...ref,
      positionSeconds: 300,
      createdAt: "2026-01-01T10:00:00.000Z",
    });
    addWatchEvent(world.db, {
      ...ref,
      positionSeconds: 120,
      createdAt: "2026-01-01T10:05:00.000Z",
    });
    // 300 of 600 seconds
    expect(visit()).toMatchObject({
      lastWatchPosition: 120,
      watchProgress: 50,
    });
  });

  it("rounds the watch progress", () => {
    const ref = { userId: world.user.id, lessonId: video.id };
    addWatchEvent(world.db, {
      ...ref,
      positionSeconds: 100,
      createdAt: "2026-01-01T10:00:00.000Z",
    });
    // 100 / 600 = 16.67%
    expect(visit().watchProgress).toBe(17);
  });

  it("caps the watch progress at 100", () => {
    const ref = { userId: world.user.id, lessonId: video.id };
    addWatchEvent(world.db, {
      ...ref,
      positionSeconds: 900,
      createdAt: "2026-01-01T10:00:00.000Z",
    });
    expect(visit().watchProgress).toBe(100);
  });

  it("ignores another Student's watch events", () => {
    const ref = { userId: world.instructor.id, lessonId: video.id };
    addWatchEvent(world.db, {
      ...ref,
      positionSeconds: 300,
      createdAt: "2026-01-01T10:00:00.000Z",
    });
    expect(visit()).toMatchObject({ lastWatchPosition: 0, watchProgress: 0 });
  });

  it("reports no progress for a video with no duration", () => {
    const ref = { userId: world.user.id, lessonId: video.id };
    addWatchEvent(world.db, {
      ...ref,
      positionSeconds: 300,
      createdAt: "2026-01-01T10:00:00.000Z",
    });
    expect(visit({ ...video, durationMinutes: null })).toMatchObject({
      lastWatchPosition: 300,
      watchProgress: 0,
    });
  });

  it("skips the video state for a lesson without a video", () => {
    const ref = { userId: world.user.id, lessonId: reading.id };
    addWatchEvent(world.db, {
      ...ref,
      positionSeconds: 300,
      createdAt: "2026-01-01T10:00:00.000Z",
    });
    expect(visit(reading)).toMatchObject({
      lastWatchPosition: 0,
      watchProgress: 0,
    });
  });

  function visitAsPartOf(courseId: number) {
    return recordLessonVisit(
      world.db,
      { userId: world.user.id, courseId },
      reading
    );
  }

  it("returns an empty map for a course with no modules", () => {
    const other = addCourse(
      world.db,
      { instructorId: world.instructor.id, categoryId: world.category.id },
      "empty"
    );
    expect(visitAsPartOf(other.id).lessonProgressMap).toStrictEqual({});
  });

  it("returns an empty map for a course whose modules have no lessons", () => {
    const other = addCourse(
      world.db,
      { instructorId: world.instructor.id, categoryId: world.category.id },
      "hollow"
    );
    addModule(world.db, other.id, { title: "Empty", position: 1 });
    expect(visitAsPartOf(other.id).lessonProgressMap).toStrictEqual({});
  });
});

describe("markLessonComplete", () => {
  it("completes a lesson the Student has not opened", () => {
    const row = markLessonComplete(
      world.db,
      { userId: world.user.id, lessonId: reading.id },
      NOW
    );
    expect(row.status).toBe(LessonProgressStatus.Completed);
    expect(row.completedAt).toBe(NOW.toISOString());
  });

  it("completes a lesson in progress, keeping one row", () => {
    visit();
    const row = markLessonComplete(
      world.db,
      { userId: world.user.id, lessonId: video.id },
      NOW
    );
    expect(row.status).toBe(LessonProgressStatus.Completed);
    expect(row.completedAt).toBe(NOW.toISOString());
    expect(visit().lessonStatus).toBe(LessonProgressStatus.Completed);
  });
});
