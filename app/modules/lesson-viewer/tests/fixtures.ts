import * as schema from "~/db/schema";
import { markdown } from "~/lib/text";
import { createTestDb, seedBaseData, type TestDb } from "~/test/setup";

/**
 * Courses, lessons, comments and quizzes belong to other parts of the
 * product; this module only reads them, so the fixtures write them directly.
 */
export function setUp() {
  const db = createTestDb();
  const base = seedBaseData(db);
  return { db, ...base };
}

export function addModule(
  db: TestDb,
  courseId: number,
  { title, position }: { title: string; position: number }
) {
  return db
    .insert(schema.modules)
    .values({ courseId, title, position })
    .returning()
    .get();
}

export function addLesson(
  db: TestDb,
  moduleId: number,
  values: Partial<typeof schema.lessons.$inferInsert> & {
    title: string;
    position: number;
  }
) {
  return db
    .insert(schema.lessons)
    .values({ moduleId, ...values })
    .returning()
    .get();
}

export function addUser(
  db: TestDb,
  name: string,
  role: schema.UserRole = schema.UserRole.Student
) {
  return db
    .insert(schema.users)
    .values({ name, email: `${name.toLowerCase()}@example.com`, role })
    .returning()
    .get();
}

export function addWatchEvent(
  db: TestDb,
  event: {
    userId: number;
    lessonId: number;
    positionSeconds: number;
    createdAt: string;
  }
) {
  db.insert(schema.videoWatchEvents)
    .values({ ...event, eventType: "progress" })
    .run();
}

export function addComment(
  db: TestDb,
  values: {
    lessonId: number;
    userId: number;
    body: string;
    createdAt: string;
    parentId?: number;
    deletedAt?: string;
    editedAt?: string;
  }
) {
  return db
    .insert(schema.comments)
    .values({ ...values, body: markdown(values.body) })
    .returning()
    .get();
}

type QuestionSpec = {
  text: string;
  type: schema.QuestionType;
  position: number;
  options: Array<{ text: string; correct: boolean }>;
};

export function addQuiz(
  db: TestDb,
  lessonId: number,
  questions: QuestionSpec[]
) {
  const quiz = db
    .insert(schema.quizzes)
    .values({ lessonId, title: "Check yourself", passingScore: 0.7 })
    .returning()
    .get();

  const added = questions.map((spec) => {
    const question = db
      .insert(schema.quizQuestions)
      .values({
        quizId: quiz.id,
        questionText: spec.text,
        questionType: spec.type,
        position: spec.position,
      })
      .returning()
      .get();
    const options = spec.options.map((option) =>
      db
        .insert(schema.quizOptions)
        .values({
          questionId: question.id,
          optionText: option.text,
          isCorrect: option.correct,
        })
        .returning()
        .get()
    );
    return { ...question, options };
  });

  return { quiz, questions: added };
}

export function addCourse(
  db: TestDb,
  base: { instructorId: number; categoryId: number },
  slug: string
) {
  return db
    .insert(schema.courses)
    .values({
      title: slug,
      slug,
      description: slug,
      salesCopy: markdown(slug),
      instructorId: base.instructorId,
      categoryId: base.categoryId,
      status: schema.CourseStatus.Published,
    })
    .returning()
    .get();
}
