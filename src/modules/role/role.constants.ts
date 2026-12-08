export interface ModuleDefinition {
  id: string;
  name: string;
  description: string;
  category: 'Academics' | 'People' | 'Operations' | 'Finance' | 'Administration';
  actions: {
    id: string;
    label: string;
    description: string;
  }[];
}

export const MODULES_CATALOG: ModuleDefinition[] = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    description: 'Overview metrics, analytics summaries, and live status',
    category: 'Administration',
    actions: [
      { id: 'read', label: 'View Dashboard', description: 'View institute dashboard cards and charts' },
    ],
  },
  {
    id: 'students',
    name: 'Student Management',
    description: 'Student profiles, enrollments, admissions, and records',
    category: 'People',
    actions: [
      { id: 'read', label: 'View Students', description: 'Search and browse student directory' },
      { id: 'create', label: 'Add Student', description: 'Enroll and register new students' },
      { id: 'update', label: 'Edit Student', description: 'Update student profiles and status' },
      { id: 'delete', label: 'Delete Student', description: 'Archive or remove student records' },
      { id: 'export', label: 'Export Data', description: 'Download CSV/Excel student rosters' },
    ],
  },
  {
    id: 'teachers',
    name: 'Teacher / Staff Management',
    description: 'Faculty profiles, subject allocations, and teacher directory',
    category: 'People',
    actions: [
      { id: 'read', label: 'View Teachers', description: 'Browse teacher profiles and workloads' },
      { id: 'create', label: 'Add Teacher', description: 'Onboard new faculty members' },
      { id: 'update', label: 'Edit Teacher', description: 'Modify faculty profiles and assignments' },
      { id: 'delete', label: 'Delete Teacher', description: 'Remove or deactivate teacher profiles' },
    ],
  },
  {
    id: 'courses',
    name: 'Course Catalog & Syllabus',
    description: 'Course creation, modules, video lectures, and syllabus builders',
    category: 'Academics',
    actions: [
      { id: 'read', label: 'View Courses', description: 'Explore published and draft courses' },
      { id: 'create', label: 'Create Course', description: 'Build curriculum and upload materials' },
      { id: 'update', label: 'Edit Course', description: 'Modify course content and pricing' },
      { id: 'delete', label: 'Delete Course', description: 'Archive or delete courses' },
    ],
  },
  {
    id: 'batches',
    name: 'Batches & Classrooms',
    description: 'Class sections, cohorts, timetable slots, and room allocations',
    category: 'Academics',
    actions: [
      { id: 'read', label: 'View Batches', description: 'View active batch schedules and rosters' },
      { id: 'create', label: 'Create Batch', description: 'Setup new batches and academic cohorts' },
      { id: 'update', label: 'Edit Batch', description: 'Adjust batch timings and limits' },
      { id: 'delete', label: 'Delete Batch', description: 'Remove or close batches' },
    ],
  },
  {
    id: 'subjects',
    name: 'Subjects & Curriculum',
    description: 'Academic subjects, chapters, and curriculum mapping',
    category: 'Academics',
    actions: [
      { id: 'read', label: 'View Subjects', description: 'Browse subjects list' },
      { id: 'create', label: 'Add Subject', description: 'Create new subjects' },
      { id: 'delete', label: 'Delete Subject', description: 'Remove subjects' },
    ],
  },
  {
    id: 'attendance',
    name: 'Attendance Tracking',
    description: 'Daily roll call, RFID/biometric logs, and monthly attendance sheets',
    category: 'Operations',
    actions: [
      { id: 'read', label: 'View Attendance', description: 'Check attendance history and statistics' },
      { id: 'mark', label: 'Mark Attendance', description: 'Take daily attendance for students' },
      { id: 'update', label: 'Edit Attendance', description: 'Correct past attendance entries' },
      { id: 'export', label: 'Export Reports', description: 'Download attendance spreadsheets' },
    ],
  },
  {
    id: 'exams',
    name: 'Exams & Question Bank',
    description: 'Online quizzes, periodic tests, mock papers, and automated grading',
    category: 'Operations',
    actions: [
      { id: 'read', label: 'View Exams', description: 'View scheduled and past assessments' },
      { id: 'create', label: 'Create Exam', description: 'Draft tests, questions, and mark schemes' },
      { id: 'update', label: 'Edit Exam', description: 'Update schedules and question sets' },
      { id: 'delete', label: 'Delete Exam', description: 'Cancel and delete exams' },
      { id: 'grade', label: 'Evaluate & Publish', description: 'Score answers and publish report cards' },
    ],
  },
  {
    id: 'assignments',
    name: 'Homework & Assignments',
    description: 'Weekly task submissions, file attachments, and teacher feedback',
    category: 'Operations',
    actions: [
      { id: 'read', label: 'View Assignments', description: 'Check assignments and submissions' },
      { id: 'create', label: 'Create Assignment', description: 'Publish homework deadlines and notes' },
      { id: 'update', label: 'Edit Assignment', description: 'Modify instructions and due dates' },
      { id: 'delete', label: 'Delete Assignment', description: 'Remove assignments' },
      { id: 'grade', label: 'Grade Submissions', description: 'Review student work and give marks' },
    ],
  },
  {
    id: 'certificates',
    name: 'Certificates & Credentials',
    description: 'Course completion credentials, verification hashes, and badge generator',
    category: 'Operations',
    actions: [
      { id: 'read', label: 'View Certificates', description: 'Browse issued certificates' },
      { id: 'create', label: 'Generate Certificate', description: 'Issue digital certificates' },
      { id: 'delete', label: 'Revoke Certificate', description: 'Revoke or cancel certificates' },
    ],
  },
  {
    id: 'fees',
    name: 'Fee Management & Collections',
    description: 'Fee structures, receipt generation, outstanding dues, and cashbook logs',
    category: 'Finance',
    actions: [
      { id: 'read', label: 'View Fees', description: 'View structures, ledger, and payment records' },
      { id: 'create', label: 'Create Fee Structure', description: 'Define tuition, exam, or transport fee' },
      { id: 'collect', label: 'Record Payment', description: 'Collect fees and generate invoice receipts' },
      { id: 'export', label: 'Export Fee Reports', description: 'Download audit trails and income ledgers' },
      { id: 'delete', label: 'Delete / Waive', description: 'Waive or delete incorrect fee entries' },
    ],
  },
  {
    id: 'live_classes',
    name: 'Live Classrooms & Webinars',
    description: 'Zoom, Google Meet, and Jitsi live lectures with auto-recording links',
    category: 'Academics',
    actions: [
      { id: 'read', label: 'View Schedule', description: 'Check upcoming live classroom sessions' },
      { id: 'create', label: 'Schedule Session', description: 'Book a new live class broadcast' },
      { id: 'start', label: 'Host / Start Session', description: 'Launch session as moderator/host' },
      { id: 'delete', label: 'Cancel Session', description: 'Cancel scheduled live classes' },
    ],
  },
  {
    id: 'communication',
    name: 'Broadcasts & Notifications',
    description: 'Institute-wide SMS, email notices, push announcements, and chat channels',
    category: 'Operations',
    actions: [
      { id: 'read', label: 'View Announcements', description: 'Read past circulars and messages' },
      { id: 'create', label: 'Send Announcement', description: 'Publish circulars to students/faculty' },
      { id: 'delete', label: 'Delete Announcement', description: 'Delete obsolete announcements' },
    ],
  },
  {
    id: 'reports',
    name: 'Reports & Analytics',
    description: 'Financial revenue curves, student attendance trends, and performance insights',
    category: 'Finance',
    actions: [
      { id: 'read', label: 'View Reports', description: 'Inspect analytics graphs and statistics' },
      { id: 'export', label: 'Export Analytics', description: 'Download PDF / CSV summary reports' },
    ],
  },
  {
    id: 'roles',
    name: 'Roles & Permissions (RBAC)',
    description: 'Define custom access control, grant module actions, and assign staff roles',
    category: 'Administration',
    actions: [
      { id: 'read', label: 'View Roles', description: 'Inspect roles and permission policies' },
      { id: 'create', label: 'Create Role', description: 'Create customized roles with granular permissions' },
      { id: 'update', label: 'Edit Role', description: 'Change module actions for roles' },
      { id: 'delete', label: 'Delete Role', description: 'Delete unused custom roles' },
      { id: 'assign', label: 'Assign Staff Roles', description: 'Assign roles to staff members' },
    ],
  },
  {
    id: 'settings',
    name: 'Institute Profile & Settings',
    description: 'Branding logo, colors, subdomain settings, and billing packages',
    category: 'Administration',
    actions: [
      { id: 'read', label: 'View Settings', description: 'Inspect institute profile and licenses' },
      { id: 'update', label: 'Edit Settings', description: 'Update logo, domain, and configurations' },
    ],
  },
];

export interface RoleTemplate {
  name: string;
  slug: string;
  description: string;
  permissions: {
    module: string;
    actions: string[];
  }[];
}

export const DEFAULT_ROLE_TEMPLATES: RoleTemplate[] = [
  {
    name: 'Accountant',
    slug: 'accountant',
    description: 'Complete control over fee collection, invoice receipts, and financial audit reports.',
    permissions: [
      { module: 'dashboard', actions: ['read'] },
      { module: 'fees', actions: ['read', 'create', 'collect', 'export', 'delete'] },
      { module: 'students', actions: ['read', 'export'] },
      { module: 'reports', actions: ['read', 'export'] },
    ],
  },
  {
    name: 'Academic Coordinator',
    slug: 'academic-coordinator',
    description: 'Oversees courses, batch schedules, syllabus, teacher workloads, and student attendance.',
    permissions: [
      { module: 'dashboard', actions: ['read'] },
      { module: 'courses', actions: ['read', 'create', 'update', 'delete'] },
      { module: 'batches', actions: ['read', 'create', 'update', 'delete'] },
      { module: 'subjects', actions: ['read', 'create', 'delete'] },
      { module: 'students', actions: ['read', 'create', 'update'] },
      { module: 'teachers', actions: ['read', 'create', 'update'] },
      { module: 'attendance', actions: ['read', 'mark', 'update', 'export'] },
      { module: 'communication', actions: ['read', 'create'] },
    ],
  },
  {
    name: 'Examination Controller',
    slug: 'examination-controller',
    description: 'Manages quizzes, term exams, grading, report cards, and digital certificates.',
    permissions: [
      { module: 'dashboard', actions: ['read'] },
      { module: 'exams', actions: ['read', 'create', 'update', 'delete', 'grade'] },
      { module: 'certificates', actions: ['read', 'create', 'delete'] },
      { module: 'students', actions: ['read'] },
      { module: 'batches', actions: ['read'] },
      { module: 'reports', actions: ['read', 'export'] },
    ],
  },
  {
    name: 'Receptionist / Front Desk',
    slug: 'receptionist',
    description: 'Handles new student inquiries, admissions, parent coordination, and daily attendance.',
    permissions: [
      { module: 'dashboard', actions: ['read'] },
      { module: 'students', actions: ['read', 'create', 'update'] },
      { module: 'attendance', actions: ['read', 'mark'] },
      { module: 'courses', actions: ['read'] },
      { module: 'batches', actions: ['read'] },
      { module: 'communication', actions: ['read', 'create'] },
    ],
  },
  {
    name: 'Senior Teacher / Faculty Lead',
    slug: 'faculty-lead',
    description: 'Conducts live lectures, builds course syllabus, sets homework assignments, and evaluates exams.',
    permissions: [
      { module: 'dashboard', actions: ['read'] },
      { module: 'courses', actions: ['read', 'create', 'update'] },
      { module: 'batches', actions: ['read'] },
      { module: 'live_classes', actions: ['read', 'create', 'start'] },
      { module: 'assignments', actions: ['read', 'create', 'update', 'grade'] },
      { module: 'exams', actions: ['read', 'create', 'update', 'grade'] },
      { module: 'attendance', actions: ['read', 'mark'] },
      { module: 'communication', actions: ['read', 'create'] },
    ],
  },
];
