# Approving a Refund Request deletes the enrollment but keeps the learner's progress

When an Admin approves a Refund Request, we hard-delete the learner's enrollment for that course at that moment (not later, when the Refund becomes an Issued Refund), which removes their access, and we leave their lesson progress, quiz attempts and video watch history untouched. Progress is stored per learner and lesson, not on the enrollment, so it outlives the enrollment. If the learner buys the course again, or an Admin restores access after a mistaken approval, their progress comes back. The purchase and the Approved Refund Request remain the lasting record of what happened.

## Considered Options

- **Soft-delete the enrollment (`endedAt`)**: rejected. Every enrollment query (access, dashboard, course list, instructor student list, analytics) would need a "not ended" filter, and any query that misses it leaks access or counts a refunded learner as a student.
- **Keep the enrollment for N days**: rejected. It needs cleanup logic and leaves access open on a course the learner has been refunded for. The grace period it offers is for progress, which survives anyway.
- **Delete progress too**: rejected. It destroys learner data for no benefit and punishes learners who come back.

## Consequences

- The enrollment's `enrolledAt` and `completedAt` are lost on approval. If certificates are added later, a refunded course should not keep its certificate.
- Do not "clean up" orphaned progress rows for refunded learners. They are kept on purpose.
