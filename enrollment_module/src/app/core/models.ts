export interface ApiResponse<T> {
  message: string;
  data: T;
}

export interface PaginatedData<T> {
  current_page: number;
  data: T[];
  last_page: number;
  per_page: number;
  total: number;
}

export interface DashboardStats {
  total_students: number;
  enrolled: number;
  pending: number;
  courses: number;
  summary_cards: {
    total_enrolled_students: number;
    active_students: number;
    inactive_students: number;
    pending_students: number;
    new_students: number;
    old_students: number;
    transferees: number;
    not_enrolled_students: number;
    pending_requirements: number;
    with_balance: number;
    dropped_students: number;
    cleared_students: number;
    changes: Record<string, number>;
  };
  enrollment_percentage: {
    enrolled: number;
    not_enrolled: number;
    percentage: number;
  };
  activity: {
    daily: ChartPoint[];
    weekly: ChartPoint[];
    monthly: ChartPoint[];
    recent_timeline: TimelineItem[];
  };
  status_breakdown: {
    enrolled: number;
    active: number;
    inactive: number;
    pending: number;
    dropped: number;
    cleared: number;
  };
  balance_breakdown: {
    with_balance: number;
    cleared: number;
  };
  progress: {
    enrolled: number;
    pending: number;
    percentage: number;
    daily_trend: ChartPoint[];
    weekly_trend: ChartPoint[];
    monthly_trend: ChartPoint[];
  };
  monitoring: {
    pending_requirements: Student[];
    incomplete_documents: Student[];
    unpaid_balances: Student[];
  };
  course_breakdown: ChartPoint[];
  alerts: {
    pending_requirements: Student[];
    with_balance: Student[];
    not_enrolled: Student[];
  };
  top_courses: Course[];
}

export interface ChartPoint {
  label: string;
  value: number;
}

export interface TimelineItem {
  type: 'enrolled' | 'active' | 'pending' | 'dropped' | 'cleared' | 'admin';
  title: string;
  description: string;
  date: string;
}

export interface Student {
  id: number;
  user_id?: number | null;
  student_number: string;
  course_id?: number | null;
  year_level?: number;
  status: string;
  student_type: 'new' | 'old' | 'transferee';
  outstanding_balance: number | string;
  documents_complete: boolean;
  pending_requirements_count: number;
  full_name: string;
  gender: string;
  birthdate: string;
  address: string;
  contact_number: string;
  email: string;
  course?: Course | null;
}

export interface StudentAcademicRecord {
  subject_id: number;
  subject_code?: string | null;
  subject_name?: string | null;
  units?: number | null;
  grade?: string | null;
  status: 'passed' | 'failed' | 'inc' | 'credited' | 'not_credited';
}

export interface StudentProfile {
  id: number;
  student_number: string;
  name: string;
  email: string;
  student_type: 'new' | 'old' | 'transferee';
  year_level: number;
  course: {
    id?: number | null;
    name?: string | null;
  } | null;
  basic_info: {
    gender?: string | null;
    birthdate?: string | null;
    address?: string | null;
    contact_number?: string | null;
  };
  academic_summary: {
    completed_count: number;
    failed_count: number;
    inc_count: number;
    dropped_count: number;
  };
  academic_records: {
    completed_subjects: StudentAcademicRecord[];
    failed_subjects: StudentAcademicRecord[];
    inc_subjects: StudentAcademicRecord[];
  };
}

export interface Course {
  id: number;
  student_id?: number | null;
  course_name: string;
  description?: string | null;
  enrollments_count?: number;
  students_count?: number;
  student?: Student | null;
}

export interface Schedule {
  id: number;
  student_id?: number | null;
  section_id: number;
  day: string;
  start_time: string;
  end_time: string;
  duration_minutes?: number;
  session?: 'Morning' | 'Afternoon';
  room?: string | null;
  student?: Student | null;
}

export interface Subject {
  id: number;
  student_id?: number | null;
  subject_code: string;
  subject_name: string;
  units: number;
  course_id?: number | null;
  year_level?: number;
  semester?: 'First Semester' | 'Second Semester' | 'Summer';
  course?: Course | null;
  student?: Student | null;
  sections?: Section[];
}

export interface Section {
  id: number;
  student_id?: number | null;
  subject_id: number;
  section_code: string;
  capacity: number;
  faculty_id?: number | null;
  semester: string;
  school_year: string;
  room?: string | null;
  subject?: Subject | null;
  student?: Student | null;
  schedules?: Schedule[];
}

export interface EnrollmentSubject {
  id: number;
  enrollment_id: number;
  subject_id: number;
  section_id: number;
  units: number;
  status: string;
  subject?: Subject | null;
  section?: Section | null;
}

export interface Enrollment {
  id: number;
  student_id: number;
  course_id: number;
  semester: string;
  school_year: string;
  status: string;
  enrollment_date: string;
  total_units?: number;
  finalized_at?: string | null;
  student?: Student | null;
  course?: Course | null;
  enrollment_subjects?: EnrollmentSubject[];
}

export interface ReportsOverview {
  student_status_summary: Record<string, number>;
  students: Student[];
  courses: Course[];
  subjects: Subject[];
  sections: Section[];
  latest_enrollments: Enrollment[];
  finalized_enrollments?: Enrollment[];
  class_lists: Section[];
  subject_assignments: Enrollment[];
  credited_subjects: Array<{
    id: number;
    status: string;
    student?: Student | null;
    subject?: Subject | null;
  }>;
  registrar_records: RegistrarRecord[];
  student_evaluation_report: Array<{
    student_id: string;
    student_name: string;
    course?: string | null;
    student_type: string;
    year_level?: number | null;
    units: number;
    status: string;
    evaluated: boolean;
  }>;
  evaluation_report: Array<{
    student_id: string;
    student_name: string;
    course?: string | null;
    student_type: string;
    status: string;
    total_subjects_evaluated: number;
    eligible_subjects: number;
    failed_subjects: number;
    inc_subjects: number;
    credited_subjects: number;
  }>;
  enrollment_report: Array<{
    enrollment_id: number;
    student_id?: string | null;
    student_name?: string | null;
    course?: string | null;
    total_units: number;
    date_enrolled?: string | null;
    status: string;
  }>;
}

export interface SubjectPlanItem {
  id: number;
  subject_code: string;
  subject_name: string;
  units: number;
  year_level: number;
  semester: 'First Semester' | 'Second Semester' | 'Summer';
  checked: boolean;
  status: 'credited' | 'selected' | 'not_credited' | 'dropped';
  section_id?: number | null;
  term?: '1st Term' | '2nd Term' | null;
  room?: string | null;
  can_enroll?: boolean;
  missing_prerequisites?: Array<{
    id: number;
    subject_code: string;
    subject_name: string;
  }>;
  available_sections: Array<{
    id: number;
    section_code: string;
    room?: string | null;
  }>;
}

export interface SubjectPlanResponse {
  student: Student;
  course?: Course | null;
  year_level: number;
  semester: 'First Semester' | 'Second Semester' | 'Summer';
  school_year: string;
  enrollment?: Enrollment | null;
  total_units?: number;
  locked?: boolean;
  subjects: SubjectPlanItem[];
}

export interface EvaluatedSection {
  section_id: number;
  section_code: string;
  room?: string | null;
  schedules: Array<{
    day: string;
    start_time: string;
    end_time: string;
    room?: string | null;
  }>;
}

export interface SubjectEvaluationItem {
  subject_id: number;
  subject_code: string;
  subject_name: string;
  units: number;
  prerequisite_status: 'met' | 'not met';
  evaluation_status: 'eligible' | 'failed' | 'inc' | 'credited' | 'not_credited';
  can_be_assigned: boolean;
  is_selected: boolean;
  missing_prerequisites: Array<{
    subject_id: number;
    subject_code: string;
    subject_name: string;
  }>;
  available_sections: EvaluatedSection[];
  selected_section_id?: number | null;
}

export interface SubjectEvaluationResponse {
  student: {
    id: number;
    student_number: string;
    name: string;
    student_type: 'new' | 'old' | 'transferee';
    course?: string | null;
    year_level: number;
  };
  semester: 'First Semester' | 'Second Semester' | 'Summer';
  school_year: string;
  subjects: SubjectEvaluationItem[];
}

export interface EnrollmentWorkflowSubject {
  subject_id: number;
  subject_code?: string | null;
  subject_name?: string | null;
  units: number;
  status: string;
  section_id?: number | null;
  schedule?: Array<{
    day: string;
    start_time: string;
    end_time: string;
    room?: string | null;
  }>;
}

export interface EnrollmentWorkflowResult {
  enrollment_id: number | null;
  student: {
    id: number;
    student_number: string;
    name: string;
    student_type: 'new' | 'old' | 'transferee';
    course?: string | null;
    year_level: number;
  };
  semester: string;
  school_year: string;
  total_units: number;
  status: 'valid' | 'warning' | 'invalid';
  is_locked: boolean;
  subjects: EnrollmentWorkflowSubject[];
  issues: string[];
  warnings: string[];
}

export interface EnrollmentValidationResponse {
  valid: boolean;
  issues: string[];
  selected_subjects: number;
  blocked_subjects: Array<{
    subject_id: number;
    subject_code: string;
    subject_name: string;
  }>;
}

export interface EnrollmentUnitsResponse {
  total_units: number;
  valid: boolean;
  minimum_units: number;
  maximum_units: number;
  message: string;
}

export interface RegistrarRecord {
  id: number;
  student_id?: number | null;
  enrollment_id?: number | null;
  course_id?: number | null;
  student_number?: string | null;
  full_name: string;
  email?: string | null;
  contact_number?: string | null;
  student_type?: string | null;
  year_level?: number | null;
  semester?: string | null;
  school_year?: string | null;
  status: string;
  review_status: 'pending' | 'approved' | 'rejected';
  remarks?: string | null;
  total_units: number;
  subjects?: Array<{
    subject_id: number;
    subject_code?: string | null;
    subject_name?: string | null;
    units: number;
    status: string;
    section_id?: number | null;
    section_code?: string | null;
    room?: string | null;
  }>;
  transferred_at?: string | null;
  finalized_at?: string | null;
  student?: Student | null;
  course?: Course | null;
  enrollment?: Enrollment | null;
}
