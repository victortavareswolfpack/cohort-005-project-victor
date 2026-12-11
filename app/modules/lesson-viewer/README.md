# lesson-viewer

The data behind the Lesson page (`/courses/:slug/lessons/:lessonId`): the
course outline, the Student's progress, the Discussion thread and the quiz.
Every function takes the database as its first argument.

Entry points: `course.server.ts`, `progress.server.ts`,
`discussion.server.ts`, `quiz.server.ts`.
