import { describe, it, expect, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import * as schema from "~/db/schema";
import { QuestionType } from "~/db/schema";
import { computeResult, getLessonQuiz, getQuizById } from "../quiz.server";
import { addLesson, addModule, addQuiz, setUp } from "./fixtures";

let world: ReturnType<typeof setUp>;
let lessonId: number;
let added: ReturnType<typeof addQuiz>;

function option(questionIndex: number, text: string) {
  const found = added.questions[questionIndex].options.find(
    (o) => o.optionText === text
  );
  if (!found) throw new Error(`no option ${text}`);
  return found.id;
}

beforeEach(() => {
  world = setUp();
  const mod = addModule(world.db, world.course.id, {
    title: "Basics",
    position: 1,
  });
  lessonId = addLesson(world.db, mod.id, { title: "Intro", position: 1 }).id;
  added = addQuiz(world.db, lessonId, [
    {
      text: "Which is a type?",
      type: QuestionType.MultipleChoice,
      position: 1,
      // The right answer is not first, so finding "the first option" fails.
      options: [
        { text: "banana", correct: false },
        { text: "string", correct: true },
      ],
    },
    {
      text: "TypeScript compiles to JavaScript",
      type: QuestionType.TrueFalse,
      position: 2,
      options: [
        { text: "True", correct: true },
        { text: "False", correct: false },
      ],
    },
  ]);
});

function answer(answers: Record<number, number>) {
  return computeResult(
    world.db,
    { userId: world.user.id, quizId: added.quiz.id },
    answers
  );
}

function allRight() {
  return {
    [added.questions[0].id]: option(0, "string"),
    [added.questions[1].id]: option(1, "True"),
  };
}

describe("getLessonQuiz", () => {
  it("has no quiz for a lesson without one", () => {
    const mod = addModule(world.db, world.course.id, {
      title: "More",
      position: 2,
    });
    const plain = addLesson(world.db, mod.id, { title: "Plain", position: 1 });
    expect(getLessonQuiz(world.db, plain.id, world.user.id)).toEqual({
      quiz: null,
      bestAttempt: null,
    });
  });

  it("returns the questions in order without the answers", () => {
    const { quiz } = getLessonQuiz(world.db, lessonId, world.user.id);
    expect(quiz).toEqual({
      id: added.quiz.id,
      title: "Check yourself",
      passingScore: 0.7,
      questions: [
        {
          id: added.questions[0].id,
          questionText: "Which is a type?",
          questionType: QuestionType.MultipleChoice,
          position: 1,
          options: [
            { id: option(0, "banana"), optionText: "banana" },
            { id: option(0, "string"), optionText: "string" },
          ],
        },
        {
          id: added.questions[1].id,
          questionText: "TypeScript compiles to JavaScript",
          questionType: QuestionType.TrueFalse,
          position: 2,
          options: [
            { id: option(1, "True"), optionText: "True" },
            { id: option(1, "False"), optionText: "False" },
          ],
        },
      ],
    });
  });

  it("has no best attempt before the Student tries", () => {
    expect(
      getLessonQuiz(world.db, lessonId, world.user.id).bestAttempt
    ).toBeNull();
  });

  it("reports the Student's best attempt", () => {
    answer({ [added.questions[0].id]: option(0, "string") });
    answer(allRight());
    answer({});
    expect(
      getLessonQuiz(world.db, lessonId, world.user.id).bestAttempt
    ).toEqual({
      score: 1,
      passed: true,
    });
  });

  it("has no best attempt for a signed-out visitor", () => {
    answer(allRight());
    expect(getLessonQuiz(world.db, lessonId, null).bestAttempt).toBeNull();
  });
});

describe("getQuizById", () => {
  it("finds the quiz and its lesson", () => {
    expect(getQuizById(world.db, added.quiz.id)?.lessonId).toBe(lessonId);
    expect(getQuizById(world.db, 9999)).toBeUndefined();
  });
});

describe("computeResult", () => {
  it("passes a perfect attempt with an A", () => {
    const result = answer(allRight());
    expect(result).toMatchObject({
      score: 1,
      passed: true,
      grade: "A",
      totalCorrect: 1 + 1,
      totalQuestions: 2,
    });
    expect(result?.questionResults).toEqual([
      {
        questionId: added.questions[0].id,
        correct: true,
        selectedOptionId: option(0, "string"),
        correctOptionId: option(0, "string"),
      },
      {
        questionId: added.questions[1].id,
        correct: true,
        selectedOptionId: option(1, "True"),
        correctOptionId: option(1, "True"),
      },
    ]);
  });

  it("marks a wrong answer and shows the right one", () => {
    const result = answer({
      [added.questions[0].id]: option(0, "banana"),
      [added.questions[1].id]: option(1, "False"),
    });
    expect(result).toMatchObject({ score: 0, passed: false, grade: "F" });
    expect(result?.questionResults[1]).toEqual({
      questionId: added.questions[1].id,
      correct: false,
      selectedOptionId: option(1, "False"),
      correctOptionId: option(1, "True"),
    });
  });

  it("counts an unanswered question as wrong", () => {
    const result = answer({ [added.questions[0].id]: option(0, "string") });
    expect(result).toMatchObject({ score: 0.5, passed: false, grade: "F" });
    expect(result?.questionResults[1]).toEqual({
      questionId: added.questions[1].id,
      correct: false,
      selectedOptionId: null,
      correctOptionId: null,
    });
  });

  it("records the attempt and only the answers given", () => {
    const result = answer({ [added.questions[0].id]: option(0, "string") });
    const attempt = world.db
      .select()
      .from(schema.quizAttempts)
      .where(eq(schema.quizAttempts.id, result?.attemptId ?? 0))
      .get();
    expect(attempt).toMatchObject({
      userId: world.user.id,
      quizId: added.quiz.id,
      score: 0.5,
      passed: false,
    });
    const answers = world.db
      .select()
      .from(schema.quizAnswers)
      .where(eq(schema.quizAnswers.attemptId, result?.attemptId ?? 0))
      .all();
    expect(answers.map((a) => [a.questionId, a.selectedOptionId])).toEqual([
      [added.questions[0].id, option(0, "string")],
    ]);
  });

  it("returns null for an unknown quiz", () => {
    expect(
      computeResult(world.db, { userId: world.user.id, quizId: 9999 }, {})
    ).toBeNull();
  });

  it("returns null when the attempt cannot be saved", () => {
    expect(
      computeResult(world.db, { userId: 9999, quizId: added.quiz.id }, {})
    ).toBeNull();
  });

  it("keeps no attempt when one of its answers cannot be saved", () => {
    expect(answer({ [added.questions[0].id]: 99999 })).toBeNull();
    const attempts = world.db
      .select()
      .from(schema.quizAttempts)
      .where(eq(schema.quizAttempts.userId, world.user.id))
      .all();
    expect(attempts).toEqual([]);
  });

  it("scores a quiz with no questions as zero", () => {
    const empty = addQuiz(world.db, lessonId, []);
    expect(
      computeResult(
        world.db,
        { userId: world.user.id, quizId: empty.quiz.id },
        {}
      )
    ).toMatchObject({ score: 0, passed: false, totalQuestions: 0 });
  });
});

describe("grades and the pass mark", () => {
  function scoreOf(correct: number, total: number) {
    const specs = Array.from({ length: total }, (_, i) => ({
      text: `Q${i}`,
      type: QuestionType.MultipleChoice,
      position: i,
      options: [
        { text: "right", correct: true },
        { text: "wrong", correct: false },
      ],
    }));
    const quiz = addQuiz(world.db, lessonId, specs);
    const answers: Record<number, number> = {};
    quiz.questions.forEach((q, i) => {
      const pick = i < correct ? "right" : "wrong";
      answers[q.id] = q.options.find((o) => o.optionText === pick)?.id ?? 0;
    });
    return computeResult(
      world.db,
      { userId: world.user.id, quizId: quiz.quiz.id },
      answers
    );
  }

  it.each([
    [9, "A", true],
    [8, "B", true],
    [7, "C", false],
    [6, "D", false],
    [5, "F", false],
  ])("%i out of 10 is a %s, passed: %s", (correct, grade, passed) => {
    expect(scoreOf(correct, 10)).toMatchObject({ grade, passed });
  });

  it.each([
    [17, 20, "B"],
    [15, 20, "C"],
    [13, 20, "D"],
    [19, 20, "A"],
  ])("%i out of %i is a %s", (correct, total, grade) => {
    expect(scoreOf(correct, total)).toMatchObject({ grade });
  });

  it("passes just above 70%", () => {
    // 71 of 100 would be slow; 5 of 7 is 71.4%
    expect(scoreOf(5, 7)).toMatchObject({ passed: true, grade: "C" });
  });
});
