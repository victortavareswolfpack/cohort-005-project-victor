import { describe, it, expect, beforeEach } from "vitest";
import { UserRole } from "~/db/schema";
import {
  getCommentById,
  getLessonThread,
  renderThread,
} from "../discussion.server";
import { addComment, addLesson, addModule, addUser, setUp } from "./fixtures";

let world: ReturnType<typeof setUp>;
let lessonId: number;

function at(minute: number) {
  return `2026-01-01T10:${String(minute).padStart(2, "0")}:00.000Z`;
}

function post(
  values: Partial<Parameters<typeof addComment>[1]> & { minute: number }
) {
  const { minute, ...rest } = values;
  return addComment(world.db, {
    lessonId,
    userId: world.user.id,
    body: `Comment at ${minute}`,
    createdAt: at(minute),
    ...rest,
  });
}

beforeEach(() => {
  world = setUp();
  const mod = addModule(world.db, world.course.id, {
    title: "Basics",
    position: 1,
  });
  lessonId = addLesson(world.db, mod.id, { title: "Intro", position: 1 }).id;
});

describe("getLessonThread", () => {
  it("is empty for a lesson nobody has asked about", () => {
    expect(getLessonThread(world.db, lessonId)).toEqual([]);
  });

  it("is empty for an unknown lesson", () => {
    expect(getLessonThread(world.db, 9999)).toEqual([]);
  });

  it("orders questions oldest first and nests replies under them", () => {
    const second = post({ minute: 5 });
    const first = post({ minute: 1 });
    post({ minute: 7, parentId: first.id, userId: world.instructor.id });

    const thread = getLessonThread(world.db, lessonId);
    expect(thread.map((c) => c.id)).toEqual([first.id, second.id]);
    expect(thread[0].replies.map((r) => r.body)).toEqual(["Comment at 7"]);
    expect(thread[1].replies).toEqual([]);
  });

  it("orders comments posted at the same moment by id", () => {
    const a = post({ minute: 1 });
    const b = post({ minute: 1 });
    expect(getLessonThread(world.db, lessonId).map((c) => c.id)).toEqual([
      a.id,
      b.id,
    ]);
  });

  it("describes each author", () => {
    const admin = addUser(world.db, "Ada", UserRole.Admin);
    const question = post({ minute: 1, editedAt: at(2) });
    post({ minute: 3, parentId: question.id, userId: world.instructor.id });
    post({ minute: 4, parentId: question.id, userId: admin.id });

    const [thread] = getLessonThread(world.db, lessonId);
    expect(thread).toMatchObject({
      body: "Comment at 1",
      createdAt: at(1),
      editedAt: at(2),
      deleted: false,
      author: {
        id: world.user.id,
        name: "Test User",
        avatarUrl: null,
        isInstructor: false,
        isPlatformAdmin: false,
      },
    });
    expect(thread.replies.map((r) => r.author)).toMatchObject([
      { name: "Test Instructor", isInstructor: true, isPlatformAdmin: false },
      { name: "Ada", isInstructor: false, isPlatformAdmin: true },
    ]);
  });

  it("keeps a deleted question that has replies, without its body", () => {
    const question = post({ minute: 1, deletedAt: at(9), editedAt: at(2) });
    post({ minute: 3, parentId: question.id });

    const [thread] = getLessonThread(world.db, lessonId);
    expect(thread).toMatchObject({ deleted: true, body: "", editedAt: null });
    expect(thread.replies).toHaveLength(1);
  });

  it("drops a deleted question with no replies left", () => {
    const question = post({ minute: 1, deletedAt: at(9) });
    post({ minute: 3, parentId: question.id, deletedAt: at(8) });
    expect(getLessonThread(world.db, lessonId)).toEqual([]);
  });

  it("drops deleted replies", () => {
    const question = post({ minute: 1 });
    post({ minute: 3, parentId: question.id, deletedAt: at(8) });
    const kept = post({ minute: 4, parentId: question.id });
    expect(
      getLessonThread(world.db, lessonId)[0].replies.map((r) => r.id)
    ).toEqual([kept.id]);
  });

  it("leaves out a reply to a reply", () => {
    const question = post({ minute: 1 });
    const reply = post({ minute: 2, parentId: question.id });
    post({ minute: 3, parentId: reply.id });
    const [thread] = getLessonThread(world.db, lessonId);
    expect(thread.replies.map((r) => r.id)).toEqual([reply.id]);
  });

  it("shows only this lesson's comments", () => {
    const mod = addModule(world.db, world.course.id, {
      title: "More",
      position: 2,
    });
    const other = addLesson(world.db, mod.id, { title: "Other", position: 1 });
    addComment(world.db, {
      lessonId: other.id,
      userId: world.user.id,
      body: "elsewhere",
      createdAt: at(1),
    });
    expect(getLessonThread(world.db, lessonId)).toEqual([]);
  });
});

describe("getCommentById", () => {
  it("finds a comment, and nothing for an unknown id", () => {
    const comment = post({ minute: 1 });
    expect(getCommentById(world.db, comment.id)?.lessonId).toBe(lessonId);
    expect(getCommentById(world.db, 9999)).toBeUndefined();
  });
});

describe("renderThread", () => {
  it("renders bodies to HTML, nested, and blanks deleted ones", async () => {
    const question = post({ minute: 1, deletedAt: at(9) });
    post({ minute: 3, parentId: question.id, body: "Use **strict**" });

    const [rendered] = await renderThread(getLessonThread(world.db, lessonId));
    expect(rendered.bodyHtml).toBe("");
    expect(rendered.replies[0].bodyHtml).toContain("<strong>strict</strong>");
  });

  it("does not let raw HTML through", async () => {
    post({ minute: 1, body: "<script>alert(1)</script>hi" });
    const [rendered] = await renderThread(getLessonThread(world.db, lessonId));
    expect(rendered.bodyHtml).not.toContain("<script>");
  });
});
