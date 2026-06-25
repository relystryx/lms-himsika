// ============================================================
// Type definitions bersama (frontend ↔ backend)
// Disusun mengikuti 15 modul aktif: auth, user, course, enrollment,
// progress, submission, certificate, forum, notification, contact,
// reviewer, otp, program, message, stats.
// Modul `event` tidak digunakan.
// ============================================================

/* ============== Enum primitif ============== */
export type Role = 'ROOT_ADMIN' | 'ADMIN' | 'MENTOR' | 'STUDENT';
export type UserStatus = 'ACTIVE' | 'PENDING' | 'INACTIVE';
export type AuthProvider = 'LOCAL' | 'GOOGLE';
export type MentorStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type CourseStatus = 'DRAFT' | 'PENDING' | 'UPDATE' | 'PUBLISHED' | 'ARCHIVED';
export type SubmissionStatus = 'PENDING' | 'REVIEWED' | 'ACCEPTED' | 'REJECTED';
export type EnrollmentStatus = 'ENROLLED' | 'PENDING_LEAVE' | 'REMOVED';
export type LessonType = 'CONTENT' | 'QUIZ' | 'SUBMISSION';
export type ReviewerStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REMOVED';
export type CertificateStatus = 'PENDING' | 'SENT';
export type MessageType = 'TEXT' | 'IMAGE' | 'APPROVAL_REQUEST';

/* ============== User & profile ============== */
export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: UserStatus;
  provider?: AuthProvider;
  mentorStatus?: MentorStatus;
  bio?: string;
  avatarUrl?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  hasPassword?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  bio?: string;
  avatarUrl?: string;
  role: Role;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
}

/* ============== Course / module / lesson ============== */
export interface Course {
  id: string;
  title: string;
  description?: string;
  thumbnail?: string;
  status: CourseStatus;
  mentorId: string;
  mentor: {
    id: string;
    name: string;
    email?: string;
    avatarUrl?: string;
    bio?: string;
    role?: Role;
  };
  modules?: Module[];
  _count?: { modules: number; enrollments: number };
  totalLessons?: number;
  contributors?: CourseContributor[];
  reviewers?: CourseReviewer[];
  createdAt: string;
  updatedAt: string;
}

export interface Module {
  id: string;
  title: string;
  order: number;
  courseId: string;
  lessons?: Lesson[];
  _count?: { lessons: number };
}

export interface Lesson {
  id: string;
  title: string;
  type: LessonType;
  content?: string;
  quizData?: QuizData;
  submissionConfig?: SubmissionConfig;
  order: number;
  moduleId: string;
  completed?: boolean;
  module?: Module & { course?: { id: string; title: string; mentorId: string } };
}

/* ============== Quiz ============== */
export interface QuizData {
  rules?: string;
  passingGrade?: number;
  duration?: number;
  displayCount?: number;
  questions: QuizQuestion[];
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
}

export interface QuizAttempt {
  id: string;
  score?: number;
  totalQuestions: number;
  passed?: boolean;
  startedAt: string;
  completedAt?: string;
  answers?: Record<string, number>;
  questionIds?: string[];
}

export interface QuizAttemptDetail extends QuizAttempt {
  details: {
    questionId: string;
    question: string;
    options: string[];
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
  }[];
}

/* ============== Submission ============== */
export interface SubmissionConfig {
  introduction?: string;
  criteria?: string;
  grading?: string;
  other?: string;
}

export interface Submission {
  id: string;
  content?: string;
  fileUrl?: string;
  status: SubmissionStatus;
  feedback?: string;
  grade?: number;
  rating?: number;
  reviewData?: {
    checklist?: { item: string; checked: boolean }[];
    notes?: string;
  };
  userId: string;
  lessonId: string;
  reviewerId?: string;
  user?: { id: string; name: string; email: string; avatarUrl?: string };
  lesson?: {
    id: string;
    title: string;
    submissionConfig?: SubmissionConfig;
    module?: { courseId?: string; course?: { id: string; title: string; mentorId?: string } };
  };
  reviewer?: { id: string; name: string; avatarUrl?: string };
  createdAt: string;
  updatedAt: string;
}

/* ============== Enrollment & progress ============== */
export interface Enrollment {
  id: string;
  status: EnrollmentStatus;
  leaveReason?: string;
  leaveNote?: string;
  enrolledAt: string;
  course: Course;
  progress?: {
    total: number;
    completed: number;
    percentage: number;
  };
}

export interface Progress {
  courseId: string;
  courseTitle: string;
  totalLessons: number;
  completedLessons: number;
  percentage: number;
  modules: (Module & { lessons: (Lesson & { completed: boolean })[] })[];
}

/* ============== Certificate ============== */
export interface Certificate {
  id: string;
  userId: string;
  courseId: string;
  status: CertificateStatus;
  fileUrl?: string;
  adminNote?: string;
  issuedAt: string;
  updatedAt: string;
  user?: { id: string; name: string; email: string; avatarUrl?: string };
  course?: { id: string; title: string; mentor?: { name: string; avatarUrl?: string } };
}

/* ============== Forum ============== */
export interface ForumMessage {
  id: string;
  courseId: string;
  userId: string;
  content: string;
  isPrivate: boolean;
  threadType?: string;
  metadata?: Record<string, unknown>;
  parentId?: string;
  user: {
    id: string;
    name: string;
    avatarUrl?: string;
    role: Role;
    email?: string;
    status?: string;
  };
  replies?: ForumMessage[];
  createdAt: string;
  updatedAt: string;
}

/* ============== Contributor & reviewer ============== */
export interface CourseContributor {
  id: string;
  courseId: string;
  userId: string;
  reason?: string;
  user: { id: string; name: string; avatarUrl?: string; email?: string };
  createdAt: string;
}

export interface CourseReviewer {
  id: string;
  courseId: string;
  userId: string;
  reason?: string;
  status: ReviewerStatus;
  user: { id: string; name: string; avatarUrl?: string; email?: string; role?: Role };
  createdAt: string;
}

/* ============== Notification ============== */
export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  read: boolean;
  createdAt: string;
}

/* ============== Program ============== */
export interface Program {
  id: string;
  title: string;
  description?: string;
  thumbnail?: string;
  link?: string;
  category: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

/* ============== Mentor application ============== */
export interface MentorApplication {
  id: string;
  userId: string;
  reason: string;
  expertise: string;
  portfolioLink?: string;
  cvUrl?: string;
  status: MentorStatus;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name: string | null;
    email: string;
    avatarUrl?: string | null;
    role?: Role;
    status?: UserStatus;
  };
}

/* ============== Direct message & group chat ============== */
export interface ChatGroup {
  id: string;
  name: string;
  courseId?: string;
  createdAt: string;
}

export interface MessageAttachment {
  id: string;
  url: string;
  type: string;
  filename?: string;
}

export interface Message {
  id: string;
  senderId: string;
  receiverId?: string;
  groupId?: string;
  content?: string;
  type: MessageType;
  metadata?: Record<string, unknown>;
  isEdited: boolean;
  deletedFor?: string[];
  createdAt: string;
  updatedAt: string;
  sender: { id: string; name: string; email: string; avatarUrl?: string; role: Role };
  receiver?: { id: string; name: string; email: string; avatarUrl?: string; role: Role };
  attachments?: MessageAttachment[];
}

export interface Conversation {
  type: 'dm' | 'group';
  partner?: { id: string; name: string; email: string; avatarUrl?: string; role: Role };
  group?: ChatGroup;
  lastMessage: Partial<Message>;
  unreadCount: number;
}

/* ============== API response envelope ============== */
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  errors?: { field: string; message: string }[];
}

export interface LoginResponse {
  user: User;
  token: string;
}

export type ActivateResponse = LoginResponse;

export interface GoogleRegisterResponse extends LoginResponse {
  needsPasswordSetup?: boolean;
  redirectTo?: string;
}
