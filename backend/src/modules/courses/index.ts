/** Public surface of the courses module. */
export { coursesRouter } from './courses.routes';
export { registerCoursesOpenApi } from './courses.openapi';
export {
  getCourseSnapshot,
  listPublic as listPublicCourses,
  type CourseSnapshot,
} from './courses.service';
