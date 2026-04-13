import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, Observable, shareReplay, throwError } from 'rxjs';

import { API_BASE_URL } from './api.config';
import {
  ApiResponse,
  Course,
  DashboardStats,
  Enrollment,
  EnrollmentSubject,
  PaginatedData,
  RegistrarRecord,
  ReportsOverview,
  Schedule,
  Section,
  Student,
  Subject,
  SubjectPlanResponse,
} from './models';

@Injectable({ providedIn: 'root' })
export class EnrollmentApiService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, Observable<unknown>>();

  private static readonly cacheKeys = {
    publicCatalog: 'publicCatalog',
    dashboardStats: 'dashboardStats',
    students: 'students',
    courses: 'courses',
    subjects: 'subjects',
    sections: 'sections',
    schedules: 'schedules',
    enrollments: 'enrollments',
    reportsOverview: 'reportsOverview',
    printableReports: 'printableReports',
    registrarStudents: 'registrarStudents',
  } as const;

  getPublicCatalog(): Observable<{ courses: Course[] }> {
    return this.getCached(EnrollmentApiService.cacheKeys.publicCatalog, () =>
      this.http
        .get<ApiResponse<{ courses: Course[] }>>(`${API_BASE_URL}/public/catalog`)
        .pipe(map((response) => response.data)),
    );
  }

  submitPublicEnrollment(payload: Record<string, unknown>): Observable<{ student: Student; enrollment: Enrollment }> {
    return this.http
      .post<ApiResponse<{ student: Student; enrollment: Enrollment }>>(`${API_BASE_URL}/public/enrollments`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.publicCatalog,
          EnrollmentApiService.cacheKeys.dashboardStats,
          EnrollmentApiService.cacheKeys.students,
          EnrollmentApiService.cacheKeys.enrollments,
        ),
      );
  }

  getDashboardStats(): Observable<DashboardStats> {
    return this.getCached(EnrollmentApiService.cacheKeys.dashboardStats, () =>
      this.http
        .get<ApiResponse<DashboardStats>>(`${API_BASE_URL}/dashboard/stats`)
        .pipe(map((response) => response.data)),
    );
  }

  getStudents(): Observable<Student[]> {
    return this.getCached(EnrollmentApiService.cacheKeys.students, () =>
      this.http
        .get<ApiResponse<PaginatedData<Student>>>(`${API_BASE_URL}/students`, {
          params: { per_page: 100, sort: 'full_name', direction: 'asc' },
        })
        .pipe(map((response) => response.data.data)),
    );
  }

  createStudent(payload: Record<string, unknown>): Observable<Student> {
    return this.http
      .post<ApiResponse<Student>>(`${API_BASE_URL}/students`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.students,
          EnrollmentApiService.cacheKeys.dashboardStats,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  updateStudent(id: number, payload: Record<string, unknown>): Observable<Student> {
    return this.http
      .put<ApiResponse<Student>>(`${API_BASE_URL}/students/${id}`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.students,
          EnrollmentApiService.cacheKeys.dashboardStats,
          EnrollmentApiService.cacheKeys.registrarStudents,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  deleteStudent(id: number): Observable<void> {
    return this.http.delete(`${API_BASE_URL}/students/${id}`).pipe(
      map(() => void 0),
      this.invalidateOnSuccess(
        EnrollmentApiService.cacheKeys.students,
        EnrollmentApiService.cacheKeys.dashboardStats,
        EnrollmentApiService.cacheKeys.enrollments,
        EnrollmentApiService.cacheKeys.registrarStudents,
        EnrollmentApiService.cacheKeys.reportsOverview,
        EnrollmentApiService.cacheKeys.printableReports,
      ),
    );
  }

  getCourses(): Observable<Course[]> {
    return this.getCached(EnrollmentApiService.cacheKeys.courses, () =>
      this.http
        .get<ApiResponse<Course[]>>(`${API_BASE_URL}/courses`)
        .pipe(map((response) => response.data)),
    );
  }

  createCourse(payload: Record<string, unknown>): Observable<Course> {
    return this.http
      .post<ApiResponse<Course>>(`${API_BASE_URL}/courses`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.courses,
          EnrollmentApiService.cacheKeys.publicCatalog,
          EnrollmentApiService.cacheKeys.dashboardStats,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  updateCourse(id: number, payload: Record<string, unknown>): Observable<Course> {
    return this.http
      .put<ApiResponse<Course>>(`${API_BASE_URL}/courses/${id}`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.courses,
          EnrollmentApiService.cacheKeys.publicCatalog,
          EnrollmentApiService.cacheKeys.dashboardStats,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  deleteCourse(id: number): Observable<void> {
    return this.http.delete(`${API_BASE_URL}/courses/${id}`).pipe(
      map(() => void 0),
      this.invalidateOnSuccess(
        EnrollmentApiService.cacheKeys.courses,
        EnrollmentApiService.cacheKeys.publicCatalog,
        EnrollmentApiService.cacheKeys.dashboardStats,
        EnrollmentApiService.cacheKeys.reportsOverview,
        EnrollmentApiService.cacheKeys.printableReports,
      ),
    );
  }

  getSubjects(): Observable<Subject[]> {
    return this.getCached(EnrollmentApiService.cacheKeys.subjects, () =>
      this.http
        .get<ApiResponse<Subject[]>>(`${API_BASE_URL}/subjects`)
        .pipe(map((response) => response.data)),
    );
  }

  createSubject(payload: Record<string, unknown>): Observable<Subject> {
    return this.http
      .post<ApiResponse<Subject>>(`${API_BASE_URL}/subjects`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.subjects,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  updateSubject(id: number, payload: Record<string, unknown>): Observable<Subject> {
    return this.http
      .put<ApiResponse<Subject>>(`${API_BASE_URL}/subjects/${id}`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.subjects,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  deleteSubject(id: number): Observable<void> {
    return this.http.delete(`${API_BASE_URL}/subjects/${id}`).pipe(
      map(() => void 0),
      this.invalidateOnSuccess(
        EnrollmentApiService.cacheKeys.subjects,
        EnrollmentApiService.cacheKeys.reportsOverview,
        EnrollmentApiService.cacheKeys.printableReports,
      ),
    );
  }

  getSections(): Observable<Section[]> {
    return this.getCached(EnrollmentApiService.cacheKeys.sections, () =>
      this.http
        .get<ApiResponse<Section[]>>(`${API_BASE_URL}/sections`)
        .pipe(map((response) => response.data)),
    );
  }

  getSchedules(): Observable<Schedule[]> {
    return this.getCached(EnrollmentApiService.cacheKeys.schedules, () =>
      this.http
        .get<ApiResponse<Schedule[]>>(`${API_BASE_URL}/schedules`)
        .pipe(map((response) => response.data)),
    );
  }

  createSchedule(payload: Record<string, unknown>): Observable<Schedule> {
    return this.http
      .post<ApiResponse<Schedule>>(`${API_BASE_URL}/schedules`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(EnrollmentApiService.cacheKeys.schedules),
      );
  }

  updateSchedule(id: number, payload: Record<string, unknown>): Observable<Schedule> {
    return this.http
      .put<ApiResponse<Schedule>>(`${API_BASE_URL}/schedules/${id}`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(EnrollmentApiService.cacheKeys.schedules),
      );
  }

  deleteSchedule(id: number): Observable<void> {
    return this.http.delete(`${API_BASE_URL}/schedules/${id}`).pipe(
      map(() => void 0),
      this.invalidateOnSuccess(EnrollmentApiService.cacheKeys.schedules),
    );
  }

  createSection(payload: Record<string, unknown>): Observable<Section> {
    return this.http
      .post<ApiResponse<Section>>(`${API_BASE_URL}/sections`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.sections,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  updateSection(id: number, payload: Record<string, unknown>): Observable<Section> {
    return this.http
      .put<ApiResponse<Section>>(`${API_BASE_URL}/sections/${id}`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.sections,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  deleteSection(id: number): Observable<void> {
    return this.http.delete(`${API_BASE_URL}/sections/${id}`).pipe(
      map(() => void 0),
      this.invalidateOnSuccess(
        EnrollmentApiService.cacheKeys.sections,
        EnrollmentApiService.cacheKeys.reportsOverview,
        EnrollmentApiService.cacheKeys.printableReports,
      ),
    );
  }

  getEnrollments(): Observable<Enrollment[]> {
    return this.getCached(EnrollmentApiService.cacheKeys.enrollments, () =>
      this.http
        .get<ApiResponse<Enrollment[]>>(`${API_BASE_URL}/enrollments`)
        .pipe(map((response) => response.data)),
    );
  }

  getStudentSubjectPlan(
    studentId: number,
    semester: string,
    schoolYear: string,
    courseId?: number | null,
    yearLevel?: number | null,
  ): Observable<SubjectPlanResponse> {
    return this.http
      .get<ApiResponse<SubjectPlanResponse>>(`${API_BASE_URL}/students/${studentId}/subject-plan`, {
        params: {
          semester,
          school_year: schoolYear,
          ...(courseId ? { course_id: courseId } : {}),
          ...(yearLevel ? { year_level: yearLevel } : {}),
        },
      })
      .pipe(map((response) => response.data));
  }

  saveStudentSubjectPlan(
    studentId: number,
    payload: {
      semester: string;
      school_year: string;
      course_id?: number | null;
      year_level?: number | null;
      enrollment_status?: string;
      assignments: Array<{
        subject_id: number;
        checked: boolean;
        status: string;
        section_id?: number | null;
        room?: string | null;
      }>;
    },
  ): Observable<Enrollment> {
    return this.http
      .post<ApiResponse<Enrollment>>(`${API_BASE_URL}/students/${studentId}/subject-plan`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.enrollments,
          EnrollmentApiService.cacheKeys.students,
          EnrollmentApiService.cacheKeys.dashboardStats,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  createEnrollment(payload: Record<string, unknown>): Observable<Enrollment> {
    return this.http
      .post<ApiResponse<Enrollment>>(`${API_BASE_URL}/enrollments`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.enrollments,
          EnrollmentApiService.cacheKeys.students,
          EnrollmentApiService.cacheKeys.dashboardStats,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  updateEnrollment(id: number, payload: Record<string, unknown>): Observable<Enrollment> {
    return this.http
      .put<ApiResponse<Enrollment>>(`${API_BASE_URL}/enrollments/${id}`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.enrollments,
          EnrollmentApiService.cacheKeys.students,
          EnrollmentApiService.cacheKeys.dashboardStats,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  deleteEnrollment(id: number): Observable<void> {
    return this.http.delete(`${API_BASE_URL}/enrollments/${id}`).pipe(
      map(() => void 0),
      this.invalidateOnSuccess(
        EnrollmentApiService.cacheKeys.enrollments,
        EnrollmentApiService.cacheKeys.students,
        EnrollmentApiService.cacheKeys.dashboardStats,
        EnrollmentApiService.cacheKeys.reportsOverview,
        EnrollmentApiService.cacheKeys.printableReports,
      ),
    );
  }

  assignSubjectToEnrollment(
    enrollmentId: number,
    payload: { subject_id: number; section_id: number; status?: string },
  ): Observable<EnrollmentSubject> {
    return this.http
      .post<ApiResponse<EnrollmentSubject>>(`${API_BASE_URL}/enrollments/${enrollmentId}/subjects`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(EnrollmentApiService.cacheKeys.enrollments),
      );
  }

  removeEnrollmentSubject(enrollmentId: number, itemId: number): Observable<void> {
    return this.http
      .delete(`${API_BASE_URL}/enrollments/${enrollmentId}/subjects/${itemId}`)
      .pipe(
        map(() => void 0),
        this.invalidateOnSuccess(EnrollmentApiService.cacheKeys.enrollments),
      );
  }

  getReportsOverview(): Observable<ReportsOverview> {
    return this.getCached(EnrollmentApiService.cacheKeys.reportsOverview, () =>
      this.http
        .get<ApiResponse<ReportsOverview>>(`${API_BASE_URL}/reports/overview`)
        .pipe(map((response) => response.data)),
    );
  }

  getPrintableReports(): Observable<ReportsOverview> {
    return this.getCached(EnrollmentApiService.cacheKeys.printableReports, () =>
      this.http
        .get<ApiResponse<ReportsOverview>>(`${API_BASE_URL}/reports/printable`)
        .pipe(map((response) => response.data)),
    );
  }

  getRegistrarStudents(): Observable<RegistrarRecord[]> {
    return this.getCached(EnrollmentApiService.cacheKeys.registrarStudents, () =>
      this.http
        .get<ApiResponse<RegistrarRecord[]>>(`${API_BASE_URL}/registrar/students`)
        .pipe(map((response) => response.data)),
    );
  }

  sendEnrollmentToRegistrar(enrollmentId: number, payload?: { status?: string; review_status?: string; remarks?: string }): Observable<RegistrarRecord> {
    return this.http
      .post<ApiResponse<RegistrarRecord>>(`${API_BASE_URL}/registrar/enroll`, {
        enrollment_id: enrollmentId,
        ...payload,
      })
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.registrarStudents,
          EnrollmentApiService.cacheKeys.enrollments,
          EnrollmentApiService.cacheKeys.dashboardStats,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  updateRegistrarStudent(id: number, payload: { status: string; review_status?: string; remarks?: string }): Observable<RegistrarRecord> {
    return this.http
      .put<ApiResponse<RegistrarRecord>>(`${API_BASE_URL}/registrar/students/${id}`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.registrarStudents,
          EnrollmentApiService.cacheKeys.students,
          EnrollmentApiService.cacheKeys.dashboardStats,
        ),
      );
  }

  decideRegistrarStudent(id: number, payload: { decision: 'approved' | 'rejected'; remarks?: string }): Observable<RegistrarRecord> {
    return this.http
      .post<ApiResponse<RegistrarRecord>>(`${API_BASE_URL}/registrar/students/${id}/decision`, payload)
      .pipe(
        map((response) => response.data),
        this.invalidateOnSuccess(
          EnrollmentApiService.cacheKeys.registrarStudents,
          EnrollmentApiService.cacheKeys.students,
          EnrollmentApiService.cacheKeys.enrollments,
          EnrollmentApiService.cacheKeys.dashboardStats,
          EnrollmentApiService.cacheKeys.reportsOverview,
          EnrollmentApiService.cacheKeys.printableReports,
        ),
      );
  }

  private getCached<T>(cacheKey: string, loader: () => Observable<T>): Observable<T> {
    const cached = this.cache.get(cacheKey) as Observable<T> | undefined;

    if (cached) {
      return cached;
    }

    const request = loader().pipe(
      shareReplay(1),
      catchError((error) => {
        this.cache.delete(cacheKey);
        return throwError(() => error);
      }),
    );

    this.cache.set(cacheKey, request);

    return request;
  }

  private invalidate(...cacheKeys: string[]): void {
    cacheKeys.forEach((cacheKey) => this.cache.delete(cacheKey));
  }

  private invalidateOnSuccess(...cacheKeys: string[]) {
    return <T>(source: Observable<T>) =>
      source.pipe(
        map((value) => {
          this.invalidate(...cacheKeys);
          return value;
        }),
      );
  }
}
