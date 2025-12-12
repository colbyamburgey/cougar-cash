

export enum UserRole {
  ADMIN = 'ADMIN',
  STUDENT = 'STUDENT'
}

export interface AttendanceRecord {
  date: string; // ISO Date string YYYY-MM-DD
  present: boolean;
  pointsAwarded: number;
  reason?: string; // Optional reason for the points (e.g. "Good Behavior", "Attendance")
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  date: string;
  read: boolean;
  type: 'order_ready' | 'general';
}

export interface PurchaseRecord {
  id: string;
  date: string; // ISO String
  itemName: string;
  cost: number;
  category: string;
  image?: string;
  redeemed: boolean; // Tracks if the voucher has been used/collected
  expirationDate?: string; // Optional fixed expiration
  startDate?: string; // Fixed start date
  endDate?: string; // Fixed end date
  durationDays?: number; // Flexible duration (days from activation)
  activationDate?: string; // When the duration started (first scan)
  requiresFulfillment?: boolean; // If true, requires admin to mark as fulfilled/delivered
  fulfillmentStatus?: 'pending' | 'ready' | 'fulfilled'; // Tracking physical item status
}

export interface Student {
  id: string;
  role: 'STUDENT';
  loginCode: string; // 6 digit access code
  name: string;
  email: string;
  totalPoints: number;
  attendanceHistory: AttendanceRecord[];
  purchaseHistory: PurchaseRecord[];
  cart: string[]; // Array of StoreItem IDs
  favorites: string[]; // Array of StoreItem IDs
  notifications: Notification[];
}

export type AdminPermission = 'attendance' | 'calendar' | 'store' | 'scanner' | 'student-directory' | 'orders' | 'manage-admins' | 'data-sync';

export interface Admin {
  id: string;
  role: 'ADMIN';
  name: string;
  email: string;
  loginCode: string;
  permissions: AdminPermission[];
}

export interface StoreItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  image: string;
  category: string;
  quantity: number; // Inventory tracking
  expirationDate?: string;
  startDate?: string;
  endDate?: string;
  durationDays?: number; // Flexible duration length
  requiresFulfillment?: boolean; // If true, requires admin physical handover
}

export type EventType = 'special' | 'no_school' | 'break' | 'custom' | 'default';

export interface CalendarEvent {
  date: string; // YYYY-MM-DD
  title: string;
  eventType: EventType;
  pointMultiplier?: number;
  bonusPoints?: number;
  overridePoints?: number; // Allows setting exact points for a day
}

export interface CloudConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface AppState {
  currentUser: Student | Admin | null;
  students: Student[];
  admins: Admin[];
  storeItems: StoreItem[];
  calendarEvents: CalendarEvent[];
}