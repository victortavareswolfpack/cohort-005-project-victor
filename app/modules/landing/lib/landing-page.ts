import { and, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "~/db/schema";
import {
  CourseStatus,
  LessonProgressStatus,
  UserRole,
  categories,
  courseRatings,
  courses,
  enrollments,
  lessonProgress,
  lessons,
  modules,
  users,
} from "~/db/schema";

// ─── Landing Page ───
// Everything the public landing page (`/`) shows, in one call. Only published
// courses count anywhere on the page: a draft must not leak into the pitch.

export type Db = BetterSQLite3Database<typeof schema>;

/** Who is looking. Null when nobody is signed in. */
export type LandingViewer = { userId: number; role: UserRole } | null;

export const POPULAR_COURSE_LIMIT = 3;
export const INSTRUCTOR_LIMIT = 4;
export const TESTIMONIAL_LIMIT = 3;
export const CONTINUE_LEARNING_LIMIT = 3;
// A testimonial is a learner who rated a course this well or better.
export const TESTIMONIAL_MIN_RATING = 4;

export type PopularCourse = {
  id: number;
  title: string;
  slug: string;
  description: string;
  coverImageUrl: string | null;
  instructorName: string;
  categoryName: string;
  enrollmentCount: number;
  lessonCount: number;
};

export type LandingCategory = {
  name: string;
  slug: string;
  courseCount: number;
};

export type LandingInstructor = {
  id: number;
  name: string;
  avatarUrl: string | null;
  bio: string | null;
  courseCount: number;
  learnerCount: number;
};

export type Testimonial = {
  id: number;
  learnerName: string;
  learnerAvatarUrl: string | null;
  rating: number;
  courseTitle: string;
  courseSlug: string;
};

export type ContinueLearningCourse = {
  courseId: number;
  title: string;
  slug: string;
  coverImageUrl: string | null;
  progress: number;
  completedLessons: number;
  totalLessons: number;
  nextLessonId: number | null;
};

export type LandingPage = {
  /** `categoryCount` counts only categories with a published course. */
  stats: { courseCount: number; categoryCount: number };
  popularCourses: PopularCourse[];
  categories: LandingCategory[];
  instructors: LandingInstructor[];
  testimonials: Testimonial[];
  /** Null unless the viewer is a Student; empty if they have nothing in progress. */
  continueLearning: ContinueLearningCourse[] | null;
};

const isPublished = eq(courses.status, CourseStatus.Published);

function lessonCountsByCourse(database: Db, courseIds: number[]) {
  if (courseIds.length === 0) return new Map<number, number>();
  const rows = database
    .select({ courseId: modules.courseId, lessonCount: count(lessons.id) })
    .from(modules)
    .innerJoin(lessons, eq(lessons.moduleId, modules.id))
    .where(inArray(modules.courseId, courseIds))
    .groupBy(modules.courseId)
    .all();
  return new Map(rows.map((r) => [r.courseId, r.lessonCount]));
}

function getPopularCourses(database: Db): PopularCourse[] {
  const enrollmentCount = count(enrollments.id);
  const rows = database
    .select({
      id: courses.id,
      title: courses.title,
      slug: courses.slug,
      description: courses.description,
      coverImageUrl: courses.coverImageUrl,
      instructorName: users.name,
      categoryName: categories.name,
      enrollmentCount,
    })
    .from(courses)
    .innerJoin(users, eq(courses.instructorId, users.id))
    .innerJoin(categories, eq(courses.categoryId, categories.id))
    .leftJoin(enrollments, eq(enrollments.courseId, courses.id))
    .where(isPublished)
    .groupBy(courses.id)
    .orderBy(desc(enrollmentCount), desc(courses.createdAt), desc(courses.id))
    .limit(POPULAR_COURSE_LIMIT)
    .all();

  const lessonCounts = lessonCountsByCourse(
    database,
    rows.map((r) => r.id)
  );
  return rows.map((r) => ({ ...r, lessonCount: lessonCounts.get(r.id) ?? 0 }));
}

function getCategories(database: Db): LandingCategory[] {
  const courseCount = count(courses.id);
  return database
    .select({ name: categories.name, slug: categories.slug, courseCount })
    .from(categories)
    .innerJoin(courses, and(eq(courses.categoryId, categories.id), isPublished))
    .groupBy(categories.id)
    .orderBy(desc(courseCount), categories.name)
    .all();
}

function getInstructors(database: Db): LandingInstructor[] {
  const learnerCount = sql<number>`count(distinct ${enrollments.userId})`;
  return database
    .select({
      id: users.id,
      name: users.name,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      courseCount: sql<number>`count(distinct ${courses.id})`,
      learnerCount,
    })
    .from(users)
    .innerJoin(courses, and(eq(courses.instructorId, users.id), isPublished))
    .leftJoin(enrollments, eq(enrollments.courseId, courses.id))
    .groupBy(users.id)
    .orderBy(desc(learnerCount), users.name)
    .limit(INSTRUCTOR_LIMIT)
    .all();
}

function getTestimonials(database: Db): Testimonial[] {
  return database
    .select({
      id: courseRatings.id,
      learnerName: users.name,
      learnerAvatarUrl: users.avatarUrl,
      rating: courseRatings.rating,
      courseTitle: courses.title,
      courseSlug: courses.slug,
    })
    .from(courseRatings)
    .innerJoin(users, eq(courseRatings.userId, users.id))
    .innerJoin(courses, eq(courseRatings.courseId, courses.id))
    .where(and(isPublished, gte(courseRatings.rating, TESTIMONIAL_MIN_RATING)))
    .orderBy(
      desc(courseRatings.rating),
      desc(courseRatings.updatedAt),
      desc(courseRatings.id)
    )
    .limit(TESTIMONIAL_LIMIT)
    .all();
}

function countPublishedCourses(database: Db) {
  return (
    database.select({ n: count() }).from(courses).where(isPublished).get()?.n ??
    0
  );
}

function getInProgressCourses(database: Db, userId: number) {
  return database
    .select({
      courseId: courses.id,
      title: courses.title,
      slug: courses.slug,
      coverImageUrl: courses.coverImageUrl,
    })
    .from(enrollments)
    .innerJoin(courses, eq(enrollments.courseId, courses.id))
    .where(
      and(
        eq(enrollments.userId, userId),
        sql`${enrollments.completedAt} is null`
      )
    )
    .orderBy(desc(enrollments.enrolledAt), desc(enrollments.id))
    .limit(CONTINUE_LEARNING_LIMIT)
    .all();
}

type LessonWithProgress = { courseId: number; lessonId: number; done: number };

/** Every lesson of the courses, in course order, flagged done for the user. */
function getLessonsWithProgress(
  database: Db,
  userId: number,
  courseIds: number[]
): LessonWithProgress[] {
  return database
    .select({
      courseId: modules.courseId,
      lessonId: lessons.id,
      done: sql<number>`${lessonProgress.status} = ${LessonProgressStatus.Completed}`,
    })
    .from(lessons)
    .innerJoin(modules, eq(lessons.moduleId, modules.id))
    .leftJoin(
      lessonProgress,
      and(
        eq(lessonProgress.lessonId, lessons.id),
        eq(lessonProgress.userId, userId)
      )
    )
    .where(inArray(modules.courseId, courseIds))
    .orderBy(modules.position, lessons.position, lessons.id)
    .all();
}

function summariseProgress(courseLessons: LessonWithProgress[]) {
  const completedIds = new Set(
    courseLessons.filter((l) => l.done === 1).map((l) => l.lessonId)
  );
  const totalLessons = new Set(courseLessons.map((l) => l.lessonId)).size;
  const completedLessons = completedIds.size;
  return {
    totalLessons,
    completedLessons,
    progress:
      totalLessons === 0
        ? 0
        : Math.round((completedLessons / totalLessons) * 100),
    nextLessonId:
      courseLessons.find((l) => !completedIds.has(l.lessonId))?.lessonId ??
      null,
  };
}

function getContinueLearning(
  database: Db,
  userId: number
): ContinueLearningCourse[] {
  const inProgress = getInProgressCourses(database, userId);
  if (inProgress.length === 0) return [];
  const allLessons = getLessonsWithProgress(
    database,
    userId,
    inProgress.map((c) => c.courseId)
  );
  return inProgress.map((course) => ({
    ...course,
    ...summariseProgress(
      allLessons.filter((l) => l.courseId === course.courseId)
    ),
  }));
}

export function getLandingPage(
  database: Db,
  viewer: LandingViewer
): LandingPage {
  const landingCategories = getCategories(database);
  return {
    stats: {
      courseCount: countPublishedCourses(database),
      categoryCount: landingCategories.length,
    },
    popularCourses: getPopularCourses(database),
    categories: landingCategories,
    instructors: getInstructors(database),
    testimonials: getTestimonials(database),
    continueLearning:
      viewer?.role === UserRole.Student
        ? getContinueLearning(database, viewer.userId)
        : null,
  };
}
