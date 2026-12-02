# Batch Management migration

## Migration summary

Laravel registers 18 routes directly responsible for managing batches, their enrollments, student course views, and extension requests. Five routes were added in Phase 1 and exercised by automated HTTP tests and equivalent Laravel and Express fixtures in MariaDB. Six additional routes were already registered in Express before this change, with full parity still to be verified. Seven direct Laravel-compatible routes remain pending, including assignment and removal. Existing Express aliases cover parts of those workflows.

Phase 1 covers the catalog and roster. Full migration and production cutover remain pending. The Laravel route count was verified with `artisan route:list` against repository source using an in-memory database configuration without querying a database.

## API mapping

All paths in this table are relative to `/api`. Same-path Express routes are also available through the configured Express API prefix. The existing Batch router also serves root-relative paths.

| Method and Laravel path | Laravel controller and action | Express implementation or dependency | Status |
| --- | --- | --- | --- |
| GET `/batches` | `ProgramSectionBatchController@index` | `BatchCatalogController.index` loads program, section, assigned staff, and non-deleted enrollment counts | Tested |
| POST `/batches` | `ProgramSectionBatchController@store` | `BatchCatalogController.store` creates a scoped and validated catalog record | Tested |
| PUT `/batches/{id}` | `ProgramSectionBatchController@update` | `BatchCatalogController.update` applies partial edits and records the actor | Tested |
| DELETE `/batches/{id}` | `ManageController@deleteBatch` | `BatchCatalogController.destroy` sets `Deleted` and retains enrollment records | Tested |
| GET `/student-sections/batch-students` | `StudentSectionController@getBatchStudents` | `BatchCatalogController.roster` loads batch metadata, scoped students, and module and topic progress | Tested |
| POST `/student-sections/assign` | `StudentSectionController@assign` | `POST /student-sections` implements baseline enrollment and curriculum copy under the Express contract. Laravel validation, section uniqueness, and communications are pending. | Partially implemented |
| DELETE `/batches/{batch_id}/students/{student_id}` | `StudentSectionController@removeStudentFromBatch` | `DELETE /student-sections/{id}` cleans up learning progress under the Express contract. The Laravel lookup and enrollment retention are pending. | Partially implemented |
| GET `/students/by-section` | `StudentSectionController@getStudentsBySection` | Section roster lookup | Pending |
| POST `/student-sections/update-expected-end-date` | `StudentSectionController@updateExpectedEndDate` | Generic enrollment update exists. The scoped Laravel date update is pending. | Partially implemented |
| POST `/student-sections/mark-self-placed` | `StudentSectionController@markSelfPlaced` | Student placement flag update | Pending |
| POST `/student-sections/mentors` | `StudentSectionController@getStudentMentors` | Group the student's batches and mentors by section | Pending |
| GET `/placement-officer/students` | `StudentSectionController@getPlacementOfficerStudents` | Placement officer roster with QA and batch filters | Pending |
| POST `/student/getStudentSections` | `StudentSectionController@getStudentSections` | `StudentCourseController.list` scopes the records by authenticated student | Partially implemented |
| POST `/student/getStudentSectionDetails` | `StudentSectionController@getStudentSectionDetails` | `StudentCourseController.details` provides curriculum and progress for an owned enrollment | Partially implemented |
| GET `/program-extensions` | `ProgramExtensionController@index` | `StudentExtensionController.staffIndex` serves the Laravel shape alongside Express staff-created extensions | Partially implemented |
| POST `/program-extensions` | `ProgramExtensionController@store` | `StudentExtensionController.submit` checks ownership, expiry, and demo status | Partially implemented |
| POST `/program-extensions/{id}/change-status` | `ProgramExtensionController@changeStatus` | `StudentExtensionController.review` enforces role and resource permissions | Partially implemented |
| GET `/student/program-extensions` | `ProgramExtensionController@studentIndex` | `StudentExtensionController.studentIndex` provides the caller's extension requests | Partially implemented |

### Supporting routes and workflows

| Consumer | Laravel workflow and routes | Express status |
| --- | --- | --- |
| Admin batch create and edit | `GET /programs`, `GET /sections`, `GET /institution-users/by-role`, `GET /institution-role/permissions` | Registered. Test the dropdown payloads and permission matrix when validating the admin form. |
| Admin enrollment and student views | `GET /students/search`, `GET /students`, `POST /students/export`, `GET /students/export/download`, `GET /students/details`, `POST /student/details`, `GET /student-cv/details` | Express has a student list. The search used by the assignment dialog is pending. The adjacent detail and export features require their own compatibility checks. |
| Learning and batch dashboard | `GET /dashboard/admin`, `GET /student/dashboard`, `POST /students/unblock-modules`, `GET /student-sections/module-unlock-requests`, `POST /student-sections/request-unlock-next-module`, `POST /student-sections/approve-module-unlock`, `POST /student-sections/complete-course`, `POST /student-section-topics/complete`, `POST /student-sections/assessment-answers`, `GET /student/assessment-answers` | Express registers relevant dashboard, progress, and assessment routes. Recheck resource scopes and trigger milestone jobs once enrollment communications are wired. |
| Staff review | `GET /students/completed-modules`, `GET /students/{student_id}/module-performance`, `GET/POST /performances`, `GET/DELETE /performances/{id}`, `GET /student-reports/list`, `GET /student-leaves`, `GET /student/tickets/list` | Express registers these workflows. Validate related batch projections and permissions during cutover. |
| Certificate and placement views | `GET /student-section-certificates`, `POST /student-section-certificates/{id}/generate`, `GET /placements/feedbacks/{student_section_id}` | Pending where the batch UI links to these workflows. |
| Admin and student Zoom screens | `GET/POST /live-classes`, `PUT/DELETE /live-classes/{id}`, `GET /zoom-accounts`, `POST /zoom/meeting-signature`, `GET /student/live-classes`, `POST /student/zoom/meeting-signature` | Pending. The admin workspace derives attendance from section enrollments. |
| Chat app | `GET /chat/recipients` and conversation provisioning | Pending. Laravel uses batch mentor assignments for eligible recipients. |
| Enrollment communications | Orientation, offer letter PDF and email, next-day mentor introduction, delayed placement check-ins, and progress-triggered WhatsApp templates | Pending. Existing Express environment variables and mail transport provide configuration and transport building blocks. |

The admin API slice declares `GET /batches/{id}` and `DELETE /batches/bulk-delete`. The Laravel route listing and frontend call-site review found the admin detail screen using `GET /student-sections/batch-students` and the batch list using one-at-a-time soft deletion. `GET /program-section-batches/{id}` remains available under the existing Express contract.

## Architecture and database mapping

The existing Express batch router authenticates staff with the shared JWT middleware and dispatches to the catalog controller. Zod parses inputs. The application use cases apply the batch access policy, call the repository, and calculate roster state. Prisma performs scoped queries and persists changes. The controller returns the Laravel field names and response envelopes.

| Laravel | Express | Phase 1 behavior |
| --- | --- | --- |
| `program_section_batches.program_id` | `sections.program_id` | Derive a batch's program from its section. Validate the supplied program–section pair. |
| `name`, `quality_analyst_id`, `batch_start_date`, `batch_end_date` | `batch_name`, `qa_id`, `start_date`, `end_date` | Translate at the API boundary. |
| `batch_type`, `no_of_interns` | Nullable columns of the same names | Preserve unknown values on existing Express rows. List responses calculate the current count from non-deleted enrollment rows. Write and roster responses return the configured count. |
| `student_sections.section_id`, `batch_id` | `student_sections.batch_id` joined through the batch | Preserve the section for historical enrollment rows by rejecting section moves once a batch has an enrollment record, including a deleted record. |
| `student_sections.expected_start_date`, `expected_end_date`, `update_by` | `start_date`, `end_date`, `updated_by` | Translate enrollment dates in roster output. Track batch writes using the authenticated actor. |
| `student_section_modules`, `student_section_module_topics` | Tables of the same names | Count completed modules and topics together. Translate existing `Locked` and `new` module states into the roster availability flag. |

Admin and Team Lead can list, create, and edit. Admin can delete under the existing permission matrix. Tutors and Instructors can read and edit assigned batches, and Quality Analysts and Placement Officers can read their assigned batches. Sales Analysts can read the catalog, with roster students limited to those they created. Only Admin and Team Lead may change section, program, and mentor assignments. Changed mentor references must resolve to active staff in the required roles.

Catalog list and roster reads use repeatable-read snapshots. Catalog create and update use serializable transactions so the session scope, assignments, related records, and enrollment history are checked with the write. Serialization conflicts reported by Prisma are retried twice. Batch deletion is a single audited status update.

The remaining enrollment change must address the existing unique key on `(student_id, batch_id)`. The Laravel rule allows only one non-deleted assignment for the same student and section and allows re-enrollment after removal. Historical and concurrent cases need data fixtures before rollout.

## Files changed

| File | Change |
| --- | --- |
| `prisma/schema.prisma` | Added nullable batch fields and widened the batch name. |
| `prisma/migrations/20261201000100_batch_catalog_parity/migration.sql` | Added the schema changes for MySQL and MariaDB. |
| `src/modules/batch/domain/entities/ProgramSectionBatch.ts` | Added catalog fields to the domain entity while keeping the existing Express serialization. |
| `src/modules/batch/domain/repositories/IBatchRepository.ts` | Defined the catalog, roster, and persistence contracts. |
| `src/modules/batch/application/dto/BatchCatalogDTO.ts` | Defined Zod schemas for path, body, and query inputs. |
| `src/modules/batch/application/use-cases/batches/BatchAccessPolicy.ts` | Mapped the existing permission matrix to scoped batch actions. |
| `src/modules/batch/application/use-cases/batches/BatchCatalogUseCases.ts` | Implemented authorization, catalog workflows, and roster status and progress. |
| `src/modules/batch/infrastructure/persistence/PrismaBatchRepository.ts` | Implemented filters, pagination, relation validation, transactions, and roster queries. |
| `src/modules/batch/presentation/controllers/BatchCatalogController.ts` | Implemented the Laravel response shapes and formatted safe error responses. |
| `src/modules/batch/presentation/routes/batchRoutes.ts` | Registered all five routes through the existing router. |
| `src/tests/integration/batchCatalogApi.test.ts` | Added Supertest coverage with mocked Prisma persistence. |
| `docs/batch-module-migration.md` | Recorded the mapping, database and frontend behavior, testing, and remaining work. |

## Testing

| Check | Result |
| --- | --- |
| `prisma generate`, `prisma validate`, and offline `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script` | Passed. The generated table definition matches the three catalog column changes. |
| `npm run typecheck`, `npm run build` | Passed. |
| `npm test -- src/tests/integration/batchCatalogApi.test.ts` | 14 passed across all five routes. Coverage includes role and resource scopes, pagination, reference validation, soft deletion, and roster calculations. |
| `npm test` | The first run used the workspace’s default local database configuration. 142 tests passed. Five existing database-backed suites timed out during setup and 43 tests were skipped. Two teardown hooks also rejected unset fixture IDs. |
| Database-independent regression run | 142 passed across 17 suites, including all 14 catalog and roster tests. |
| Laravel date model fixture | Confirmed that `2026-12-01` serializes as `2026-11-30T18:30:00.000000Z` for calendar dates using Kolkata midnight. The Express HTTP tests assert the same output. |
| Lint | The project has no configured lint command. |
| Disposable MariaDB 10.11.14 migration | `prisma migrate deploy` and `prisma migrate status` passed after the fixture-only recovery of the older migration described below. A batch and enrollment seeded before catalog migration retained their IDs, link, and values. The two new fields were null on the preexisting batch. |
| Laravel and Express HTTP parity on MariaDB | All five Phase 1 routes matched on status and successful response payloads, including the listing after deletion. Only generated creation and update timestamps were normalized. Express checks also passed for roster ownership, mentor-role validation, section moves with enrollment history, soft-delete retention, and concurrent edits. |
| Full Vitest suite against the isolated database | 183 passed and 2 failed. Both failures reproduced when the existing Welfare tests ran against the pre-change Express source with the same fixture database. The failures cover leave-proof access and leave authorization. |
| Native MySQL verification | The host MySQL binary's AppArmor profile denied the approved workspace data path. MariaDB ran from a standalone, socket-only fixture within that path. The database, scripts, and runner were removed after testing. |

## Frontend compatibility

The admin catalog requests `/batches` with optional filters and pagination. The admin batch detail requests `/student-sections/batch-students?batch_id=…`. The new routes return the Laravel-style responses through the existing Express base URLs. The older Express catalog keeps its original field names and date-only format. On a full cutover, set the admin and student apps' `VITE_API_BASE_URL` to the Express API base. The admin batch assignment form still requires the pending search and assignment routes.

The new list bounds `per_page` to 100 and preserves no-pagination requests. The roster returns a scoped 404 for a missing, deleted, or inaccessible batch. The Laravel roster used a validation error for a nonexistent batch and relied on staff authentication alone for access. Invalid request fields still return 422.

## Deployment considerations

Apply the additive migration with the project's Prisma migration process before deploying the generated client and application build. A clean migration replay currently stops in `20261130000100_login_and_extension_parity`. That migration attempts to add `sections.duration_in_months` and `topics.content_url`, which `0_init` already creates. The fixture recovery applied the missing statements and marked the older migration applied only in the disposable database before Prisma applied the new catalog migration. Repairing clean-install migration history requires a separate change based on the deployment's migration state. `DATABASE_URL`, `JWT_SECRET`, `API_PREFIX`, and `CORS_ORIGIN` continue to use the existing Express settings. The phase adds no packages or new environment variables.

The baseline table permits only a section-backed Express batch. Moving Laravel data into Express requires validating and mapping section relationships and historical program IDs before import. Source migrations and controllers disagree on status, date nullability, and mentor nullability, so inspect the actual source database schema and rows in an approved environment before import.

## Remaining issues

- Complete assignment, removal, search, student and staff enrollment views, and enrollment updates. Existing Express enrollment aliases still need review against the new batch access policy and archived status before a frontend cutover.
- Port the enrollment-triggered offer letter and WhatsApp jobs and verify them against sandbox transports. Keep communication work outside the enrollment response transaction and make persisted delivery scheduling retry-safe.
- Verify course and extension paths, batch-linked progress and placement, Zoom scheduling and attendance, and chat recipient resolution using the shared cohort data.
- Establish an authoritative institution ownership model if the deployment shares a database across institutions. The checked-in cohort, student, and staff models support role and record scoping.
- Verify on the deployment database engine and complete frontend acceptance before switching API base URLs.
