import { db } from "~/db";
import {
  getLandingPage,
  type Db,
  type LandingViewer,
} from "./lib/landing-page";

export type {
  ContinueLearningCourse,
  LandingCategory,
  LandingInstructor,
  LandingPage,
  LandingViewer,
  PopularCourse,
  Testimonial,
} from "./lib/landing-page";

/**
 * The landing page bound to a database. The app uses `landing`, which reads
 * the app database; tests build their own against a test database.
 */
export function createLanding(database: Db) {
  return {
    /**
     * Everything `/` shows. Popular means most enrolments; only published
     * courses count. `continueLearning` is filled in for Students only.
     */
    get(viewer: LandingViewer) {
      return getLandingPage(database, viewer);
    },
  };
}

// Pure so a route importing this only for its loader doesn't pull the
// database into the client bundle (see `~/db`).
export const landing = /* @__PURE__ */ createLanding(db);
