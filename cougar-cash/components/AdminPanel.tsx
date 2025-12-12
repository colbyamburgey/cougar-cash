import React, { useState, useRef, useEffect } from 'react';
import { Student, CalendarEvent, StoreItem, EventType, Admin, Notification, AdminPermission, AttendanceRecord, CloudConfig } from '../types';
import { getDayPoints } from '../utils/points';
import { suggestCalendarEvents } from '../services/geminiService';
import { CalendarView } from './CalendarView';

interface AdminPanelProps {
  currentAdmin: Admin;
  students: Student[];
  admins: Admin[];
  calendarEvents: CalendarEvent[];
  storeItems: StoreItem[];
  onUpdateStudents: (students: Student[]) => void;
  onUpdateAdmins: (admins: Admin[]) => void;
  onUpdateEvents: (events: CalendarEvent[]) => void;
  onUpdateStoreItems: (items: StoreItem[]) => void;
  onRedeemItem: (code: string) => { success: boolean; message: string };
  cloudConfig: CloudConfig | null;
  onUpdateCloudConfig: (config: CloudConfig | null) => void;
}

type AdminTool = 'none' | 'attendance' | 'calendar' | 'store' | 'scanner' | 'student-directory' | 'orders' | 'manage-admins' | 'data-sync';
type PassType = 'standard' | 'fixed_dates' | 'duration';
type SortOption = 'lastName' | 'firstName' | 'pointsHigh' | 'pointsLow';

export const AdminPanel: React.FC<AdminPanelProps> = ({ 
  currentAdmin,
  students, 
  admins,
  calendarEvents, 
  storeItems,
  onUpdateStudents,
  onUpdateAdmins,
  onUpdateEvents,
  onUpdateStoreItems,
  onRedeemItem,
  cloudConfig,
  onUpdateCloudConfig
}) => {
  const [activeTool, setActiveTool] = useState<AdminTool>('none');
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);

  // Student Directory State
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOption, setSortOption] = useState<SortOption>('lastName');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [pointAdjustment, setPointAdjustment] = useState<{ amount: string; reason: string }>({ amount: '0', reason: '' });
  const [isAddingStudent, setIsAddingStudent] = useState(false);
  const [newStudentForm, setNewStudentForm] = useState({ name: '', email: '' });
  
  // Bulk Student Management State
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isBulkPointsModalOpen, setIsBulkPointsModalOpen] = useState(false);
  const [bulkPointsForm, setBulkPointsForm] = useState({ amount: '', reason: '' });
  const studentCsvRef = useRef<HTMLInputElement>(null);

  // Recovery State
  const [deletedStudents, setDeletedStudents] = useState<Student[]>([]);
  const [showDeletedModal, setShowDeletedModal] = useState(false);

  // Admin Management State
  const [editingAdminId, setEditingAdminId] = useState<string | null>(null);
  const [newAdminForm, setNewAdminForm] = useState({ name: '', email: '', loginCode: '' });
  const [newAdminPermissions, setNewAdminPermissions] = useState<AdminPermission[]>(['attendance', 'scanner', 'store', 'orders', 'student-directory']);

  const PERMISSIONS_LIST: { id: AdminPermission; label: string; icon: React.ReactNode; color: string; description: string }[] = [
    { 
        id: 'attendance', 
        label: 'Attendance Upload', 
        color: 'bg-blue-50 text-blue-600 group-hover:bg-blue-600',
        description: 'Upload daily CSV logs.',
        icon: <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
    },
    { 
        id: 'calendar', 
        label: 'Calendar Manager',
        color: 'bg-purple-50 text-purple-600 group-hover:bg-purple-600',
        description: 'Set special events & point multipliers.',
        icon: <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg> 
    },
    { 
        id: 'store', 
        label: 'Store Inventory',
        color: 'bg-teal-50 text-teal-600 group-hover:bg-teal-600',
        description: 'Manage items, stock, and costs.',
        icon: <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>
    },
    { 
        id: 'orders', 
        label: 'Orders Fulfillment',
        color: 'bg-yellow-50 text-yellow-600 group-hover:bg-yellow-600',
        description: 'Track and fulfill physical item orders.',
        icon: <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
    },
    { 
        id: 'scanner', 
        label: 'Redemption Scanner',
        color: 'bg-orange-50 text-orange-600 group-hover:bg-orange-600',
        description: 'Scan student passes to redeem.',
        icon: <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 14.5v.01M12 13c0 5.523 4.477 10 10 10S22 18.523 22 13 17.523 3 12 3 2 7.477 2 13s4.477 10 10 10z" /></svg>
    },
    { 
        id: 'student-directory', 
        label: 'Student Directory',
        color: 'bg-pink-50 text-pink-600 group-hover:bg-pink-600',
        description: 'View accounts, points, and history.',
        icon: <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
    },
    { 
        id: 'manage-admins', 
        label: 'Manage Admins',
        color: 'bg-slate-100 text-slate-600 group-hover:bg-slate-700',
        description: 'Add or remove administrative access.',
        icon: <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
    },
  ];

  // Scanner State
  const [scanCode, setScanCode] = useState('');
  const [scanResult, setScanResult] = useState<{success: boolean; message: string} | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const scannerRef = useRef<any>(null);

  // Calendar State
  const [editingDate, setEditingDate] = useState<string | null>(null);
  
  // Bulk Edit State
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [bulkDates, setBulkDates] = useState<string[]>([]);
  
  const [editEventForm, setEditEventForm] = useState<{
    title: string;
    overridePoints: string;
    eventType: EventType;
  }>({ title: '', overridePoints: '', eventType: 'default' });
  
  // Store State
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [passType, setPassType] = useState<PassType>('standard');
  const [newItem, setNewItem] = useState<{
    name: string;
    description: string;
    cost: number;
    category: string;
    image: string;
    quantity: number;
    expirationDate: string;
    startDate: string;
    endDate: string;
    durationDays: number;
    requiresFulfillment: boolean;
  }>({ 
    name: '', description: '', cost: 0, category: 'Voucher', image: '', quantity: 50,
    expirationDate: '', startDate: '', endDate: '', durationDays: 0, requiresFulfillment: false
  });
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cloud Config State - Kept for prop compatibility but unused in UI
  const [firebaseForm, setFirebaseForm] = useState<CloudConfig>({
      apiKey: '',
      authDomain: '',
      projectId: '',
      storageBucket: '',
      messagingSenderId: '',
      appId: ''
  });
  
  useEffect(() => {
      if (cloudConfig) {
          setFirebaseForm(cloudConfig);
      }
  }, [cloudConfig]);

  // --- Orders / Fulfillment Logic ---
  const pendingOrders = students.flatMap(s => 
    s.purchaseHistory
        .filter(p => !p.redeemed && p.requiresFulfillment && p.fulfillmentStatus !== 'fulfilled')
        .map(p => ({ ...p, student: s }))
  ).sort((a, b) => {
      // Prioritize Pending over Ready, then by date
      if (a.fulfillmentStatus !== b.fulfillmentStatus) {
          return a.fulfillmentStatus === 'ready' ? 1 : -1;
      }
      return new Date(a.date).getTime() - new Date(b.date).getTime();
  });

  const handleMarkReadyForPickup = (studentId: string, purchaseId: string, itemName: string) => {
    const updatedStudents = students.map(student => {
        if (student.id === studentId) {
            const newNotification: Notification = {
                id: `notif-${Date.now()}`,
                title: 'Order Ready for Pickup!',
                message: `Your ${itemName} is ready for pickup at the school store.`,
                date: new Date().toISOString(),
                read: false,
                type: 'order_ready'
            };

            return {
                ...student,
                notifications: [...student.notifications, newNotification],
                purchaseHistory: student.purchaseHistory.map(p => 
                    p.id === purchaseId ? { ...p, fulfillmentStatus: 'ready' as const } : p
                )
            };
        }
        return student;
    });
    onUpdateStudents(updatedStudents);
  };

  const handlePrintOrders = () => {
      const printWindow = window.open('', '', 'height=600,width=800');
      if (!printWindow) return;

      const htmlContent = `
        <html>
            <head>
                <title>Order Fulfillment List</title>
                <style>
                    body { font-family: sans-serif; padding: 20px; }
                    h1 { text-align: center; margin-bottom: 20px; color: #333; }
                    p { text-align: center; color: #666; margin-bottom: 30px; }
                    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                    th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
                    th { background-color: #f2f2f2; font-weight: bold; }
                    tr:nth-child(even) { background-color: #f9f9f9; }
                    .status-ready { color: green; font-weight: bold; }
                    .status-pending { color: orange; font-weight: bold; }
                    @media print {
                        body { padding: 0; }
                        button { display: none; }
                    }
                </style>
            </head>
            <body>
                <h1>Order Fulfillment List</h1>
                <p>Generated on ${new Date().toLocaleString()}</p>
                <table>
                    <thead>
                        <tr>
                            <th>Date Ordered</th>
                            <th>Student Name</th>
                            <th>Item Name</th>
                            <th>Status</th>
                            <th>Check</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${pendingOrders.map(order => `
                            <tr>
                                <td>${new Date(order.date).toLocaleDateString()}</td>
                                <td>${order.student.name}</td>
                                <td>${order.itemName}</td>
                                <td class="${order.fulfillmentStatus === 'ready' ? 'status-ready' : 'status-pending'}">
                                    ${order.fulfillmentStatus === 'ready' ? 'Ready for Pickup' : 'Pending Fulfillment'}
                                </td>
                                <td><div style="width: 20px; height: 20px; border: 1px solid #999;"></div></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <script>
                    window.onload = function() { window.print(); }
                </script>
            </body>
        </html>
      `;
      
      printWindow.document.write(htmlContent);
      printWindow.document.close();
  };

  // --- Scanner Effect (Custom UI) ---
  const processRedemption = (code: string) => {
    const result = onRedeemItem(code);
    setScanResult(result);
  };

  const handleStopCamera = async () => {
      if (scannerRef.current) {
          try {
              if (scannerRef.current.isScanning) {
                  await scannerRef.current.stop();
              }
              scannerRef.current.clear();
          } catch (err) {
              console.error("Error stopping scanner", err);
          }
          scannerRef.current = null;
      }
      setShowCamera(false);
  };

  useEffect(() => {
    if (activeTool === 'scanner' && showCamera) {
        const startScanner = async () => {
            const Html5Qrcode = (window as any).Html5Qrcode;
            const Html5QrcodeSupportedFormats = (window as any).Html5QrcodeSupportedFormats;

            if (!Html5Qrcode) {
                console.error("Html5Qrcode library not loaded");
                setScanResult({ success: false, message: "Scanner library not loaded." });
                return;
            }

            // Ensure previous instance is cleared
            if (scannerRef.current) {
                try {
                    await scannerRef.current.stop();
                    scannerRef.current.clear();
                } catch(e) {}
            }

            // Initialize with barcode formats
            const config = { 
                verbose: false,
                formatsToSupport: Html5QrcodeSupportedFormats ? [
                    Html5QrcodeSupportedFormats.QR_CODE,
                    Html5QrcodeSupportedFormats.CODE_128,
                    Html5QrcodeSupportedFormats.CODE_39,
                    Html5QrcodeSupportedFormats.EAN_13,
                    Html5QrcodeSupportedFormats.UPC_A,
                    Html5QrcodeSupportedFormats.UPC_E
                ] : undefined
            };

            const html5QrCode = new Html5Qrcode("reader", config);
            scannerRef.current = html5QrCode;

            try {
                await html5QrCode.start(
                    { facingMode: "environment" },
                    { 
                        fps: 10, 
                        qrbox: { width: 280, height: 150 } // Wider box for barcodes
                    },
                    (decodedText: string) => {
                        // Success callback
                        setScanCode(decodedText);
                        processRedemption(decodedText);
                        // Stop camera automatically on success
                        handleStopCamera();
                    },
                    (errorMessage: any) => {
                        // Ignore errors during scanning (e.g. no QR code found in frame)
                    }
                );
            } catch (err) {
                console.error("Error starting camera", err);
                setScanResult({ success: false, message: "Could not access camera. Please allow permissions." });
                setShowCamera(false);
            }
        };

        // Delay slightly to ensure DOM element exists
        const timer = setTimeout(startScanner, 100);

        return () => {
            clearTimeout(timer);
            if(scannerRef.current) {
                try {
                    scannerRef.current.stop().then(() => scannerRef.current.clear());
                } catch(e) {}
            }
        };
    } else {
        // Cleanup if user navigates away or toggles off
        if (scannerRef.current) {
            try {
                scannerRef.current.stop().then(() => scannerRef.current.clear());
                scannerRef.current = null;
            } catch(e) {}
        }
    }
  }, [activeTool, showCamera]);


  // --- Attendance Logic ---
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      processCSV(text);
    };
    reader.readAsText(file);
    // Reset file input so the same file can be uploaded again if needed
    if (event.target) event.target.value = '';
  };

  const processCSV = (csvText: string) => {
    // Fix: Use local date to ensure points are awarded for the current day in the user's timezone,
    // rather than UTC (which might be tomorrow).
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const today = `${year}-${month}-${day}`;

    // Split by regex to handle both \n (Unix) and \r\n (Windows)
    const lines = csvText.split(/\r?\n/);
    let updatedCount = 0;

    // Create a Set of present names for faster lookup
    const presentNames = new Set<string>();

    lines.forEach((line, index) => {
      const parts = line.split(',');
      if (parts.length < 2) return;
      
      const name = parts[0].trim();
      const status = parts[1].trim().toLowerCase();
      
      // Skip header row if exists
      if (index === 0 && (name.toLowerCase() === 'name' || name.toLowerCase().includes('student'))) return;

      if (name && status === 'present') {
         presentNames.add(name.toLowerCase());
      }
    });

    // Use map to create a new array with updated students (Immutable update pattern)
    // This ensures React detects state changes properly.
    const updatedStudents = students.map(student => {
       if (presentNames.has(student.name.toLowerCase())) {
         const hasRecord = student.attendanceHistory.some(r => r.date === today);
         
         if (!hasRecord) {
           const { points } = getDayPoints(today, calendarEvents);
           
           if (points > 0) {
             updatedCount++;
             const newRecord: AttendanceRecord = {
                 date: today,
                 present: true,
                 pointsAwarded: points,
                 reason: 'Daily Attendance'
             };

             const newNotification: Notification = {
                id: `notif-${Date.now()}-${Math.random()}`,
                title: 'Points Earned!',
                message: `You earned ${points} points for Daily Attendance.`,
                date: new Date().toISOString(),
                read: false,
                type: 'general'
             };

             return {
               ...student,
               totalPoints: student.totalPoints + points,
               attendanceHistory: [
                 ...student.attendanceHistory,
                 newRecord
               ],
               notifications: [newNotification, ...student.notifications]
             };
           }
         }
       }
       return student;
    });

    if (updatedCount > 0) {
      onUpdateStudents(updatedStudents);
      setUploadStatus(`Successfully processed attendance for ${updatedCount} students.`);
    } else {
      setUploadStatus(`No new records added. Date: ${today}. Check if students already have attendance today or if names match exactly.`);
    }
  };

  // --- Student Bulk Import Logic ---
  const handleStudentBatchUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      processStudentBatchCSV(text);
    };
    reader.readAsText(file);
    // Reset value so same file can be selected again
    if(event.target) event.target.value = '';
  };

  const processStudentBatchCSV = (text: string) => {
    const lines = text.split('\n');
    const newStudents: Student[] = [];
    let addedCount = 0;
    let duplicateCount = 0;

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      
      const parts = trimmed.split(',');
      if (parts.length < 2) return; 

      const name = parts[0].trim();
      const email = parts[1].trim();
      
      // Skip header row if it exists
      if (idx === 0 && name.toLowerCase() === 'name' && email.toLowerCase() === 'email') return;

      if (name && email) {
         if (students.some(s => s.email.toLowerCase() === email.toLowerCase()) || newStudents.some(s => s.email.toLowerCase() === email.toLowerCase())) {
            duplicateCount++;
            return;
         }

         newStudents.push({
            id: `std-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            role: 'STUDENT',
            loginCode: Math.floor(100000 + Math.random() * 900000).toString(),
            name,
            email,
            totalPoints: 0,
            attendanceHistory: [],
            purchaseHistory: [
                // Automatically add Athletic Pass
                {
                    id: `ATH-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
                    date: new Date().toISOString(),
                    itemName: 'LCC Athletic Pass',
                    cost: 0,
                    category: 'Athletic Pass',
                    redeemed: false,
                    image: '', 
                    requiresFulfillment: false
                }
            ],
            cart: [],
            favorites: [],
            notifications: []
         });
         addedCount++;
      }
    });

    if (newStudents.length > 0) {
        onUpdateStudents([...students, ...newStudents]);
        alert(`Successfully added ${addedCount} new students.${duplicateCount > 0 ? ` Skipped ${duplicateCount} duplicates.` : ''}`);
    } else {
        alert('No new students added. Ensure CSV format is "Name, Email".');
    }
  };

  // --- Single Student Add Logic ---
  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentForm.name || !newStudentForm.email) return;

    if (students.some(s => s.email.toLowerCase() === newStudentForm.email.toLowerCase())) {
        alert("A student with this email already exists.");
        return;
    }

    const newStudent: Student = {
        id: `std-${Date.now()}`,
        role: 'STUDENT',
        loginCode: Math.floor(100000 + Math.random() * 900000).toString(),
        name: newStudentForm.name,
        email: newStudentForm.email,
        totalPoints: 0,
        attendanceHistory: [],
        purchaseHistory: [
            {
                id: `ATH-${Date.now()}`,
                date: new Date().toISOString(),
                itemName: 'LCC Athletic Pass',
                cost: 0,
                category: 'Athletic Pass',
                redeemed: false,
                image: '', 
                requiresFulfillment: false
            }
        ],
        cart: [],
        favorites: [],
        notifications: []
    };

    onUpdateStudents([...students, newStudent]);
    setNewStudentForm({ name: '', email: '' });
    setIsAddingStudent(false);
    alert(`Added ${newStudent.name}. Access Code: ${newStudent.loginCode}`);
  };

  // --- Bulk Delete Logic ---
  const handleBulkDeleteStudents = () => {
    if (selectedStudentIds.length === 0) return;

    if (window.confirm(`Are you sure you want to delete ${selectedStudentIds.length} student accounts?\n\nThey will be moved to 'Recently Deleted' where they can be recovered.`)) {
        const studentsToDelete = students.filter(s => selectedStudentIds.includes(s.id));
        setDeletedStudents(prev => [...studentsToDelete, ...prev]);

        onUpdateStudents(students.filter(s => !selectedStudentIds.includes(s.id)));
        setSelectedStudentIds([]);
    }
  };

  const toggleStudentSelection = (id: string) => {
     setSelectedStudentIds(prev => 
       prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]
     );
  };

  // --- Bulk Points Logic ---
  const handleBulkGivePoints = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseInt(bulkPointsForm.amount);
    if (isNaN(amount)) return;

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const today = `${year}-${month}-${day}`;

    const reason = bulkPointsForm.reason || 'Bulk Adjustment';

    const updatedStudents = students.map(s => {
        if (selectedStudentIds.includes(s.id)) {
            const newRecord: AttendanceRecord = {
                date: today,
                present: true,
                pointsAwarded: amount,
                reason: reason
            };

            const newNotification: Notification = {
                id: `notif-${Date.now()}-${Math.random()}`,
                title: amount > 0 ? 'Points Earned!' : 'Points Adjustment',
                message: `You ${amount > 0 ? 'received' : 'lost'} ${Math.abs(amount)} points. Reason: ${reason}.`,
                date: new Date().toISOString(),
                read: false,
                type: 'general'
             };

            return {
                ...s,
                totalPoints: s.totalPoints + amount,
                attendanceHistory: [...s.attendanceHistory, newRecord],
                notifications: [newNotification, ...s.notifications]
            };
        }
        return s;
    });

    onUpdateStudents(updatedStudents);
    setIsBulkPointsModalOpen(false);
    setBulkPointsForm({ amount: '', reason: '' });
    setSelectedStudentIds([]);
    alert(`Successfully awarded ${amount} points to ${selectedStudentIds.length} students.`);
  };


  // --- Print Student Codes Logic ---
  const handlePrintCodes = () => {
    const printWindow = window.open('', '', 'height=600,width=800');
    if (!printWindow) return;

    const htmlContent = `
        <html>
            <head>
                <title>Student Login Codes</title>
                <style>
                    body { font-family: sans-serif; padding: 20px; }
                    h1 { text-align: center; margin-bottom: 20px; color: #333; }
                    p { text-align: center; color: #666; margin-bottom: 30px; }
                    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                    th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
                    th { background-color: #f2f2f2; font-weight: bold; }
                    tr:nth-child(even) { background-color: #f9f9f9; }
                    .code { font-family: monospace; font-weight: bold; font-size: 1.2em; letter-spacing: 2px; }
                    @media print {
                        body { padding: 0; }
                        button { display: none; }
                    }
                </style>
            </head>
            <body>
                <h1>Student Access Codes Directory</h1>
                <p>Total Students: ${students.length} • Generated on ${new Date().toLocaleDateString()}</p>
                <table>
                    <thead>
                        <tr>
                            <th>Student Name</th>
                            <th>Email</th>
                            <th>Access Code</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${students.map(s => `
                            <tr>
                                <td>${s.name}</td>
                                <td>${s.email}</td>
                                <td class="code">${s.loginCode}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <script>
                    window.onload = function() { window.print(); }
                </script>
            </body>
        </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  // --- Calendar Logic ---
  const handleDateClick = (date: string) => {
    if (isBulkMode) {
      setBulkDates(prev => {
        if (prev.includes(date)) return prev.filter(d => d !== date);
        return [...prev, date];
      });
      return;
    }

    setEditingDate(date);
    const existing = calendarEvents.find(e => e.date === date);
    const { points } = getDayPoints(date, calendarEvents);
    
    setEditEventForm({
      title: existing?.title || '',
      overridePoints: existing?.overridePoints?.toString() || (existing?.eventType === 'no_school' || existing?.eventType === 'break' ? '0' : points.toString()),
      eventType: existing?.eventType || 'default'
    });
  };

  const handleSaveDay = () => {
    if (!editingDate) return;
    
    const newEvents = calendarEvents.filter(e => e.date !== editingDate);
    const points = parseInt(editEventForm.overridePoints);
    const eventType = editEventForm.eventType;

    if (eventType !== 'default' || editEventForm.title) {
        newEvents.push({
          date: editingDate,
          title: editEventForm.title || (eventType === 'no_school' ? 'No School' : eventType === 'break' ? 'Holiday Break' : 'Manual Adjustment'),
          overridePoints: (eventType === 'custom') ? (isNaN(points) ? 0 : points) : undefined,
          eventType: eventType
        });
    }

    onUpdateEvents(newEvents);
    setEditingDate(null);
  };

  const handleBulkSave = () => {
    if (bulkDates.length === 0) return;

    let newEvents = calendarEvents.filter(e => !bulkDates.includes(e.date));
    const points = parseInt(editEventForm.overridePoints);
    const eventType = editEventForm.eventType;

    if (eventType !== 'default' || editEventForm.title) {
      bulkDates.forEach(date => {
        newEvents.push({
          date: date,
          title: editEventForm.title || (eventType === 'no_school' ? 'No School' : eventType === 'break' ? 'Holiday Break' : 'Manual Adjustment'),
          overridePoints: (eventType === 'custom') ? (isNaN(points) ? 0 : points) : undefined,
          eventType: eventType
        });
      });
    }

    onUpdateEvents(newEvents);
    setBulkDates([]);
    setIsBulkMode(false);
    setEditEventForm({ title: '', overridePoints: '', eventType: 'default' });
  };

  const handleAiSuggestEvents = async () => {
    setIsGenerating(true);
    const month = new Date().toLocaleString('default', { month: 'long' });
    const suggestions = await suggestCalendarEvents(month);
    if (suggestions.length > 0) {
      const newEvents = [...calendarEvents];
      suggestions.forEach(s => {
        if (!newEvents.find(e => e.date === s.date)) {
          newEvents.push({ ...s, eventType: 'special' });
        }
      });
      onUpdateEvents(newEvents);
    }
    setIsGenerating(false);
  };

  const toggleBulkMode = () => {
    setIsBulkMode(!isBulkMode);
    setBulkDates([]);
    setEditEventForm({ title: '', overridePoints: '', eventType: 'default' });
  };

  // --- Store Logic ---
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewItem(prev => ({ ...prev, image: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEditItem = (item: StoreItem) => {
    setEditingItemId(item.id);
    
    let type: PassType = 'standard';
    if (item.startDate && item.endDate) type = 'fixed_dates';
    if (item.durationDays && item.durationDays > 0) type = 'duration';

    setPassType(type);

    setNewItem({
      name: item.name,
      description: item.description,
      cost: item.cost,
      category: item.category,
      image: item.image,
      quantity: item.quantity,
      expirationDate: item.expirationDate || '',
      startDate: item.startDate || '',
      endDate: item.endDate || '',
      durationDays: item.durationDays || 0,
      requiresFulfillment: item.requiresFulfillment || false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveItem = () => {
    if (!newItem.name || newItem.cost <= 0) return;

    const itemData = {
      name: newItem.name,
      description: newItem.description,
      cost: Number(newItem.cost),
      category: newItem.category,
      quantity: Number(newItem.quantity),
      expirationDate: passType === 'standard' ? newItem.expirationDate : undefined,
      startDate: passType === 'fixed_dates' ? newItem.startDate : undefined,
      endDate: passType === 'fixed_dates' ? newItem.endDate : undefined,
      durationDays: passType === 'duration' ? Number(newItem.durationDays) : undefined,
      requiresFulfillment: newItem.requiresFulfillment,
      image: newItem.image
    };

    if (editingItemId) {
      onUpdateStoreItems(storeItems.map(item => item.id === editingItemId ? { ...item, ...itemData } : item));
      setEditingItemId(null);
    } else {
      onUpdateStoreItems([...storeItems, { ...itemData, id: `item-${Date.now()}` } as StoreItem]);
    }

    setNewItem({ 
      name: '', description: '', cost: 0, category: 'Voucher', image: '', quantity: 50,
      expirationDate: '', startDate: '', endDate: '', durationDays: 0, requiresFulfillment: false
    });
    setPassType('standard');
    setEditingItemId(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    alert("Item saved successfully!");
  };

  const handleDeleteItem = (id: string) => {
      if(window.confirm("Delete this item?")) {
          onUpdateStoreItems(storeItems.filter(i => i.id !== id));
      }
  };

  // --- Admin Management Logic ---
  const handleSaveAdmin = () => {
      if (!newAdminForm.name || !newAdminForm.email || !newAdminForm.loginCode) return;
      
      const adminData = {
          name: newAdminForm.name,
          email: newAdminForm.email,
          loginCode: newAdminForm.loginCode,
          permissions: newAdminPermissions,
          role: 'ADMIN' as const
      };

      if (editingAdminId) {
          onUpdateAdmins(admins.map(a => a.id === editingAdminId ? { ...a, ...adminData } : a));
          setEditingAdminId(null);
      } else {
          onUpdateAdmins([...admins, { ...adminData, id: `adm-${Date.now()}` }]);
      }
      
      setNewAdminForm({ name: '', email: '', loginCode: '' });
      setNewAdminPermissions(['attendance', 'scanner', 'store', 'orders', 'student-directory']);
      setEditingAdminId(null);
      alert("Admin saved.");
  };

  const handleDeleteAdmin = (id: string) => {
      if (admins.length <= 1) {
          alert("Cannot delete the last admin.");
          return;
      }
      if (window.confirm("Delete this admin?")) {
          onUpdateAdmins(admins.filter(a => a.id !== id));
      }
  };

  const handleEditAdmin = (admin: Admin) => {
      setEditingAdminId(admin.id);
      setNewAdminForm({ name: admin.name, email: admin.email, loginCode: admin.loginCode });
      setNewAdminPermissions(admin.permissions || []);
  };

  // --- Cloud Logic (Deprecated/Removed from UI) ---
  const handleSaveCloudConfig = (e: React.FormEvent) => {
      e.preventDefault();
      onUpdateCloudConfig(firebaseForm);
      alert("Cloud config updated. Refresh to apply changes.");
  };

  // Return logic with BACK TO HUB navigation structure
  return (
      <div className="min-h-screen bg-slate-50 p-6">
          {activeTool === 'none' ? (
              // --- DASHBOARD GRID VIEW ---
              <div className="max-w-7xl mx-auto">
                  <div className="flex justify-between items-end mb-8">
                    <div>
                        <h1 className="text-3xl font-extrabold text-[#0040ba]">Admin Hub</h1>
                        <p className="text-slate-500 font-medium">Welcome back, {currentAdmin.name}</p>
                    </div>
                    {/* Cloud indicator removed as feature is removed from UI */}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Render tool cards */}
                    {PERMISSIONS_LIST.filter(p => currentAdmin.permissions?.includes(p.id)).map(tool => (
                        <button 
                        key={tool.id}
                        onClick={() => setActiveTool(tool.id)}
                        className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-lg hover:border-[#0040ba] transition-all text-left group relative h-48 flex flex-col"
                        >
                        {tool.id === 'orders' && pendingOrders.length > 0 && (
                            <div className="absolute top-4 right-4 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full animate-pulse">
                                {pendingOrders.length} Pending
                            </div>
                        )}
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 transition-colors group-hover:text-white ${tool.color}`}>
                            {tool.icon}
                        </div>
                        <h3 className="text-xl font-bold text-slate-800 mb-1 group-hover:text-[#0040ba] transition-colors">{tool.label}</h3>
                        <p className="text-sm text-slate-500 mt-auto">
                            {tool.description}
                        </p>
                        </button>
                    ))}
                  </div>
              </div>
          ) : (
              // --- ACTIVE TOOL VIEW ---
              <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                  <div className="mb-4">
                      <button onClick={() => setActiveTool('none')} className="text-[#0040ba] flex items-center gap-1 font-bold hover:underline">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                          Back to Admin Hub
                      </button>
                  </div>

                  {activeTool === 'attendance' && (
                    <div className="max-w-xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
                        <h2 className="text-2xl font-bold mb-6 text-slate-800">Attendance Upload</h2>
                        <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center hover:bg-slate-50 transition-colors">
                            <input 
                                type="file" 
                                accept=".csv"
                                onChange={handleFileUpload}
                                className="hidden" 
                                id="attendance-upload"
                            />
                            <label htmlFor="attendance-upload" className="cursor-pointer flex flex-col items-center">
                                <svg className="w-12 h-12 text-slate-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                                <span className="font-bold text-[#0040ba]">Click to Upload CSV</span>
                                <span className="text-sm text-slate-500 mt-1">Format: Name, Status (Present)</span>
                            </label>
                        </div>
                        {uploadStatus && (
                            <div className={`mt-4 p-4 rounded-lg text-sm ${uploadStatus.includes('Successfully') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                                {uploadStatus}
                            </div>
                        )}
                    </div>
                  )}

                  {activeTool === 'scanner' && (
                    <div className="max-w-md mx-auto">
                        <h2 className="text-2xl font-bold mb-6 text-slate-800 text-center">Redemption Scanner</h2>
                        
                        <div className="bg-black rounded-2xl overflow-hidden shadow-xl aspect-video relative mb-6">
                            {showCamera ? (
                                <div id="reader" className="w-full h-full"></div>
                            ) : (
                                <div className="flex flex-col items-center justify-center h-full text-white/50">
                                    <svg className="w-12 h-12 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                    <p>Camera Off</p>
                                </div>
                            )}
                        </div>
                        
                        <div className="flex gap-4 mb-6">
                            <button 
                                onClick={() => setShowCamera(!showCamera)}
                                className={`flex-1 py-3 rounded-xl font-bold transition-colors ${showCamera ? 'bg-red-100 text-red-600 hover:bg-red-200' : 'bg-[#0040ba] text-white hover:bg-blue-800'}`}
                            >
                                {showCamera ? 'Stop Camera' : 'Start Camera'}
                            </button>
                        </div>

                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                            <h3 className="font-bold text-slate-800 mb-2">Manual Entry</h3>
                            <div className="flex gap-2">
                                <input 
                                    type="text" 
                                    placeholder="Enter code manually..."
                                    value={scanCode}
                                    onChange={e => setScanCode(e.target.value)}
                                    className="flex-1 p-3 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none font-mono uppercase"
                                />
                                <button 
                                    onClick={() => processRedemption(scanCode)}
                                    disabled={!scanCode}
                                    className="px-6 bg-slate-800 text-white rounded-lg font-bold hover:bg-black disabled:opacity-50"
                                >
                                    Verify
                                </button>
                            </div>
                        </div>

                        {scanResult && (
                            <div className={`mt-6 p-6 rounded-2xl text-center animate-in zoom-in duration-300 ${scanResult.success ? 'bg-green-500 text-white' : 'bg-red-500 text-white'}`}>
                                <div className="text-4xl mb-2">{scanResult.success ? '✓' : '✕'}</div>
                                <h3 className="text-xl font-bold">{scanResult.success ? 'Success!' : 'Error'}</h3>
                                <p className="mt-1 opacity-90">{scanResult.message}</p>
                            </div>
                        )}
                    </div>
                  )}

                  {activeTool === 'store' && (
                    <div className="max-w-4xl mx-auto">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-2xl font-bold text-slate-800">Store Inventory</h2>
                            <button 
                                onClick={() => {
                                    setEditingItemId(null);
                                    setNewItem({ 
                                        name: '', description: '', cost: 0, category: 'Voucher', image: '', quantity: 50,
                                        expirationDate: '', startDate: '', endDate: '', durationDays: 0, requiresFulfillment: false
                                    });
                                }}
                                className="text-sm text-[#0040ba] font-bold hover:underline"
                            >
                                Reset Form
                            </button>
                        </div>

                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Item Name</label>
                                    <input 
                                        type="text" 
                                        value={newItem.name}
                                        onChange={e => setNewItem({...newItem, name: e.target.value})}
                                        className="w-full p-3 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none"
                                        placeholder="e.g. Free Pizza Slice"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Category</label>
                                    <select 
                                        value={newItem.category}
                                        onChange={e => setNewItem({...newItem, category: e.target.value})}
                                        className="w-full p-3 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none"
                                    >
                                        <option value="Voucher">Voucher</option>
                                        <option value="Privilege">Privilege</option>
                                        <option value="Apparel">Apparel</option>
                                        <option value="School Supplies">School Supplies</option>
                                        <option value="Athletic Pass">Athletic Pass</option>
                                        <option value="Food/Drink">Food/Drink</option>
                                    </select>
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Description</label>
                                    <textarea 
                                        value={newItem.description}
                                        onChange={e => setNewItem({...newItem, description: e.target.value})}
                                        className="w-full p-3 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none h-20"
                                        placeholder="Describe the item..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Cost (Points)</label>
                                    <input 
                                        type="number" 
                                        value={newItem.cost}
                                        onChange={e => setNewItem({...newItem, cost: Number(e.target.value)})}
                                        className="w-full p-3 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Quantity</label>
                                    <input 
                                        type="number" 
                                        value={newItem.quantity}
                                        onChange={e => setNewItem({...newItem, quantity: Number(e.target.value)})}
                                        className="w-full p-3 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none"
                                    />
                                </div>

                                {/* Pass Type Logic */}
                                <div className="md:col-span-2 bg-slate-50 p-4 rounded-xl border border-slate-100">
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-3">Redemption Type</label>
                                    <div className="flex gap-4 mb-4">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input type="radio" checked={passType === 'standard'} onChange={() => setPassType('standard')} />
                                            <span className="text-sm font-medium">Standard / One-time</span>
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input type="radio" checked={passType === 'fixed_dates'} onChange={() => setPassType('fixed_dates')} />
                                            <span className="text-sm font-medium">Fixed Date Range</span>
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input type="radio" checked={passType === 'duration'} onChange={() => setPassType('duration')} />
                                            <span className="text-sm font-medium">Flexible Duration</span>
                                        </label>
                                    </div>

                                    {passType === 'standard' && (
                                        <div>
                                            <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Expiration Date (Optional)</label>
                                            <input 
                                                type="date" 
                                                value={newItem.expirationDate}
                                                onChange={e => setNewItem({...newItem, expirationDate: e.target.value})}
                                                className="w-full p-3 border border-slate-300 rounded-lg bg-white"
                                            />
                                        </div>
                                    )}
                                    {passType === 'fixed_dates' && (
                                        <div className="flex gap-4">
                                            <div className="flex-1">
                                                <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Start Date</label>
                                                <input 
                                                    type="date" 
                                                    value={newItem.startDate}
                                                    onChange={e => setNewItem({...newItem, startDate: e.target.value})}
                                                    className="w-full p-3 border border-slate-300 rounded-lg bg-white"
                                                />
                                            </div>
                                            <div className="flex-1">
                                                <label className="block text-xs font-bold text-slate-400 uppercase mb-1">End Date</label>
                                                <input 
                                                    type="date" 
                                                    value={newItem.endDate}
                                                    onChange={e => setNewItem({...newItem, endDate: e.target.value})}
                                                    className="w-full p-3 border border-slate-300 rounded-lg bg-white"
                                                />
                                            </div>
                                        </div>
                                    )}
                                    {passType === 'duration' && (
                                        <div>
                                            <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Duration (Days)</label>
                                            <input 
                                                type="number" 
                                                value={newItem.durationDays}
                                                onChange={e => setNewItem({...newItem, durationDays: Number(e.target.value)})}
                                                className="w-full p-3 border border-slate-300 rounded-lg bg-white"
                                                placeholder="e.g. 7 for one week"
                                            />
                                            <p className="text-xs text-slate-400 mt-1">Pass starts counting down when student first scans it.</p>
                                        </div>
                                    )}
                                </div>

                                <div className="md:col-span-2">
                                    <label className="flex items-center gap-3 p-4 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                                        <input 
                                            type="checkbox" 
                                            checked={newItem.requiresFulfillment}
                                            onChange={e => setNewItem({...newItem, requiresFulfillment: e.target.checked})}
                                            className="w-5 h-5 text-[#0040ba] rounded"
                                        />
                                        <div>
                                            <span className="block font-bold text-slate-800">Requires Physical Fulfillment?</span>
                                            <span className="block text-xs text-slate-500">If checked, student must pick up item. Admin marks as "Ready" then "Fulfilled".</span>
                                        </div>
                                    </label>
                                </div>

                                <div className="md:col-span-2">
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Image</label>
                                    <input 
                                        type="file" 
                                        ref={fileInputRef}
                                        onChange={handleImageUpload}
                                        accept="image/*"
                                        className="w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-bold file:bg-[#0040ba] file:text-white hover:file:bg-blue-800"
                                    />
                                    {newItem.image && (
                                        <div className="mt-4 w-32 h-32 rounded-lg overflow-hidden border border-slate-200">
                                            <img src={newItem.image} alt="Preview" className="w-full h-full object-cover" />
                                        </div>
                                    )}
                                </div>
                            </div>
                            
                            <div className="mt-8">
                                <button 
                                    onClick={handleSaveItem}
                                    className="w-full py-4 bg-[#0040ba] text-white font-bold rounded-xl shadow-lg hover:bg-blue-800 transition-colors"
                                >
                                    {editingItemId ? 'Update Item' : 'Create Item'}
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {storeItems.map(item => (
                                <div key={item.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col relative group">
                                    <div className="h-32 bg-slate-100 rounded-lg mb-4 overflow-hidden">
                                        <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                    </div>
                                    <h4 className="font-bold text-slate-800">{item.name}</h4>
                                    <p className="text-sm text-slate-500">{item.cost} pts • {item.quantity} left</p>
                                    
                                    <div className="mt-4 flex gap-2">
                                        <button 
                                            onClick={() => handleEditItem(item)}
                                            className="flex-1 py-2 bg-slate-100 text-slate-600 font-bold rounded-lg text-xs hover:bg-slate-200"
                                        >
                                            Edit
                                        </button>
                                        <button 
                                            onClick={() => handleDeleteItem(item.id)}
                                            className="flex-1 py-2 bg-red-50 text-red-600 font-bold rounded-lg text-xs hover:bg-red-100"
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                  )}

                  {activeTool === 'calendar' && (
                    <div className="max-w-4xl mx-auto">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-2xl font-bold text-slate-800">Calendar Manager</h2>
                            <div className="flex gap-2">
                                <button 
                                    onClick={handleAiSuggestEvents}
                                    disabled={isGenerating}
                                    className="text-sm bg-[#0040ba]/10 text-[#0040ba] px-4 py-2 rounded-lg hover:bg-[#0040ba]/20 font-bold transition-colors"
                                >
                                    {isGenerating ? 'Thinking...' : '✨ Suggest Events'}
                                </button>
                                <button 
                                    onClick={toggleBulkMode}
                                    className={`text-sm px-4 py-2 rounded-lg font-bold transition-colors ${isBulkMode ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 text-slate-600'}`}
                                >
                                    {isBulkMode ? 'Finish Bulk Edit' : 'Bulk Edit'}
                                </button>
                            </div>
                        </div>
                        
                        {isBulkMode && (
                            <div className="bg-orange-50 border border-orange-200 p-4 rounded-xl mb-6 flex items-center justify-between">
                                <span className="text-orange-800 font-medium text-sm">Select multiple dates then define event below. Selected: {bulkDates.length}</span>
                                <button onClick={handleBulkSave} disabled={bulkDates.length === 0} className="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-bold shadow-sm disabled:opacity-50">Apply to Selected</button>
                            </div>
                        )}

                        {(editingDate || (isBulkMode && bulkDates.length > 0)) && (
                            <div className="bg-white p-6 rounded-2xl shadow-lg border border-slate-200 mb-6 animate-in slide-in-from-top-4">
                                <h3 className="font-bold text-lg mb-4 text-slate-800">{isBulkMode ? `Bulk Edit (${bulkDates.length} days)` : `Editing ${editingDate}`}</h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Event Type</label>
                                        <select 
                                            value={editEventForm.eventType}
                                            onChange={e => setEditEventForm({...editEventForm, eventType: e.target.value as EventType})}
                                            className="w-full p-3 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none"
                                        >
                                            <option value="default">Standard Day</option>
                                            <option value="special">Special Event</option>
                                            <option value="no_school">No School</option>
                                            <option value="break">Holiday Break</option>
                                            <option value="custom">Manual Adjustment</option>
                                        </select>
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Event Title</label>
                                        <input 
                                            type="text" 
                                            value={editEventForm.title}
                                            onChange={e => setEditEventForm({...editEventForm, title: e.target.value})}
                                            className="w-full p-3 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none"
                                            placeholder="e.g. Spirit Day"
                                        />
                                    </div>
                                    {editEventForm.eventType !== 'no_school' && editEventForm.eventType !== 'break' && (
                                        <div>
                                            <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Points Override</label>
                                            <input 
                                                type="number" 
                                                value={editEventForm.overridePoints}
                                                onChange={e => setEditEventForm({...editEventForm, overridePoints: e.target.value})}
                                                className="w-full p-3 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none"
                                                placeholder="Leave empty for default"
                                            />
                                        </div>
                                    )}
                                </div>
                                <div className="flex justify-end gap-3 mt-6">
                                    <button 
                                        onClick={() => { setEditingDate(null); if(isBulkMode) setBulkDates([]); }}
                                        className="px-6 py-2 text-slate-500 font-bold hover:bg-slate-50 rounded-lg"
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        onClick={isBulkMode ? handleBulkSave : handleSaveDay}
                                        className="px-6 py-2 bg-[#0040ba] text-white font-bold rounded-lg hover:bg-blue-800 shadow-md"
                                    >
                                        Save Changes
                                    </button>
                                </div>
                            </div>
                        )}

                        <CalendarView 
                            events={calendarEvents} 
                            onDateClick={handleDateClick}
                            selectedDates={isBulkMode ? bulkDates : (editingDate ? [editingDate] : [])}
                        />
                    </div>
                  )}
                  
                  {activeTool === 'student-directory' && (
                    <div className="max-w-6xl mx-auto">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-2xl font-bold text-slate-800">Student Directory</h2>
                            <div className="flex gap-2">
                                <button onClick={() => setIsAddingStudent(true)} className="text-sm bg-[#0040ba] text-white px-4 py-2 rounded-lg font-bold hover:bg-blue-800 shadow-md flex items-center gap-1">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                                    Add Student
                                </button>
                                <button onClick={handlePrintCodes} className="text-sm bg-slate-100 text-slate-600 px-4 py-2 rounded-lg font-bold hover:bg-slate-200">🖨️ Print Codes</button>
                                <input 
                                    type="file" 
                                    accept=".csv"
                                    onChange={handleStudentBatchUpload}
                                    className="hidden" 
                                    id="batch-student-upload"
                                />
                                <label htmlFor="batch-student-upload" className="text-sm bg-[#0040ba]/10 text-[#0040ba] px-4 py-2 rounded-lg font-bold hover:bg-[#0040ba]/20 cursor-pointer">
                                    📤 Import CSV
                                </label>
                            </div>
                        </div>
                        
                        {/* Search and Filter */}
                        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 flex gap-4">
                            <input 
                                type="text" 
                                placeholder="Search students..." 
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="flex-1 p-2 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none"
                            />
                            <select 
                                value={sortOption}
                                onChange={e => setSortOption(e.target.value as SortOption)}
                                className="p-2 border border-slate-300 rounded-lg outline-none"
                            >
                                <option value="lastName">Last Name</option>
                                <option value="firstName">First Name</option>
                                <option value="pointsHigh">Points (High-Low)</option>
                                <option value="pointsLow">Points (Low-High)</option>
                            </select>
                        </div>

                        {/* Bulk Actions */}
                        {selectedStudentIds.length > 0 && (
                            <div className="bg-[#0040ba] text-white p-4 rounded-xl shadow-lg mb-6 flex items-center justify-between animate-in slide-in-from-top-2">
                                <span className="font-bold">{selectedStudentIds.length} students selected</span>
                                <div className="flex gap-3">
                                    <button onClick={() => setIsBulkPointsModalOpen(true)} className="px-4 py-2 bg-white text-[#0040ba] rounded-lg font-bold text-sm">Give/Remove Points</button>
                                    <button onClick={handleBulkDeleteStudents} className="px-4 py-2 bg-red-500 text-white rounded-lg font-bold text-sm hover:bg-red-600">Delete</button>
                                </div>
                            </div>
                        )}

                        {/* Single Student Add Modal */}
                        {isAddingStudent && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                                <form onSubmit={handleAddStudent} className="bg-white p-6 rounded-2xl shadow-2xl max-w-md w-full animate-in zoom-in duration-200">
                                    <h3 className="font-bold text-xl mb-4 text-slate-800">Add New Student</h3>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Full Name</label>
                                            <input 
                                                type="text" 
                                                value={newStudentForm.name}
                                                onChange={e => setNewStudentForm({...newStudentForm, name: e.target.value})}
                                                className="w-full p-3 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none"
                                                placeholder="e.g. John Doe"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Email Address</label>
                                            <input 
                                                type="email" 
                                                value={newStudentForm.email}
                                                onChange={e => setNewStudentForm({...newStudentForm, email: e.target.value})}
                                                className="w-full p-3 border border-slate-300 rounded-lg focus:border-[#0040ba] outline-none"
                                                placeholder="e.g. john@school.edu"
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="flex justify-end gap-3 mt-6">
                                        <button 
                                            type="button" 
                                            onClick={() => setIsAddingStudent(false)} 
                                            className="px-4 py-2 text-slate-500 font-bold hover:bg-slate-50 rounded-lg"
                                        >
                                            Cancel
                                        </button>
                                        <button 
                                            type="submit" 
                                            className="px-6 py-2 bg-[#0040ba] text-white font-bold rounded-lg hover:bg-blue-800"
                                        >
                                            Add Student
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}

                        {/* Bulk Points Modal */}
                        {isBulkPointsModalOpen && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
                                <form onSubmit={handleBulkGivePoints} className="bg-white p-6 rounded-2xl shadow-2xl max-w-sm w-full">
                                    <h3 className="font-bold text-xl mb-4 text-slate-800">Bulk Adjust Points</h3>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Amount (+ or -)</label>
                                            <input 
                                                type="number" 
                                                value={bulkPointsForm.amount}
                                                onChange={e => setBulkPointsForm({...bulkPointsForm, amount: e.target.value})}
                                                className="w-full p-3 border border-slate-300 rounded-lg"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Reason</label>
                                            <input 
                                                type="text" 
                                                value={bulkPointsForm.reason}
                                                onChange={e => setBulkPointsForm({...bulkPointsForm, reason: e.target.value})}
                                                className="w-full p-3 border border-slate-300 rounded-lg"
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="flex justify-end gap-3 mt-6">
                                        <button type="button" onClick={() => setIsBulkPointsModalOpen(false)} className="px-4 py-2 text-slate-500 font-bold">Cancel</button>
                                        <button type="submit" className="px-4 py-2 bg-[#0040ba] text-white font-bold rounded-lg">Apply</button>
                                    </div>
                                </form>
                            </div>
                        )}

                        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase font-bold">
                                    <tr>
                                        <th className="p-4 w-10">
                                            <input 
                                                type="checkbox" 
                                                checked={selectedStudentIds.length === students.length && students.length > 0}
                                                onChange={() => {
                                                if (selectedStudentIds.length === students.length) setSelectedStudentIds([]);
                                                else setSelectedStudentIds(students.map(s => s.id));
                                                }}
                                            />
                                        </th>
                                        <th className="p-4">Name</th>
                                        <th className="p-4">Email</th>
                                        <th className="p-4">Points</th>
                                        <th className="p-4">Access Code</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {students
                                        .filter(s => s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.email.toLowerCase().includes(searchTerm.toLowerCase()))
                                        .sort((a, b) => {
                                            if (sortOption === 'lastName') return a.name.split(' ').pop()!.localeCompare(b.name.split(' ').pop()!);
                                            if (sortOption === 'firstName') return a.name.localeCompare(b.name);
                                            if (sortOption === 'pointsHigh') return b.totalPoints - a.totalPoints;
                                            if (sortOption === 'pointsLow') return a.totalPoints - b.totalPoints;
                                            return 0;
                                        })
                                        .map(student => (
                                        <tr key={student.id} className="hover:bg-blue-50/30">
                                            <td className="p-4">
                                                <input 
                                                    type="checkbox" 
                                                    checked={selectedStudentIds.includes(student.id)}
                                                    onChange={() => toggleStudentSelection(student.id)}
                                                />
                                            </td>
                                            <td className="p-4 font-bold text-slate-700">{student.name}</td>
                                            <td className="p-4 text-slate-500 text-sm">{student.email}</td>
                                            <td className="p-4 font-bold text-[#0040ba]">{student.totalPoints}</td>
                                            <td className="p-4 font-mono text-xs bg-slate-100 rounded px-2 py-1 w-fit select-all">{student.loginCode}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {students.length === 0 && <div className="p-8 text-center text-slate-400">No students found. Upload a CSV to get started.</div>}
                        </div>
                    </div>
                  )}

                  {activeTool === 'manage-admins' && (
                    <div className="max-w-2xl mx-auto">
                        <h2 className="text-2xl font-bold mb-6 text-slate-800">Manage Administrators</h2>
                        
                        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8">
                            <h3 className="font-bold text-lg mb-4">{editingAdminId ? 'Edit Admin' : 'Add New Admin'}</h3>
                            <div className="space-y-4">
                                <input 
                                    type="text" 
                                    placeholder="Name" 
                                    value={newAdminForm.name}
                                    onChange={e => setNewAdminForm({...newAdminForm, name: e.target.value})}
                                    className="w-full p-3 border border-slate-300 rounded-lg"
                                />
                                <input 
                                    type="email" 
                                    placeholder="Email" 
                                    value={newAdminForm.email}
                                    onChange={e => setNewAdminForm({...newAdminForm, email: e.target.value})}
                                    className="w-full p-3 border border-slate-300 rounded-lg"
                                />
                                <input 
                                    type="text" 
                                    placeholder="Login Code" 
                                    value={newAdminForm.loginCode}
                                    onChange={e => setNewAdminForm({...newAdminForm, loginCode: e.target.value})}
                                    className="w-full p-3 border border-slate-300 rounded-lg font-mono"
                                />
                                
                                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                                    <label className="block text-xs font-bold text-slate-400 uppercase mb-3">Permissions</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {PERMISSIONS_LIST.map(perm => (
                                            <label key={perm.id} className="flex items-center gap-2 cursor-pointer p-2 hover:bg-white rounded-lg transition-colors">
                                                <input 
                                                    type="checkbox" 
                                                    checked={newAdminPermissions.includes(perm.id)}
                                                    onChange={e => {
                                                        if(e.target.checked) setNewAdminPermissions([...newAdminPermissions, perm.id]);
                                                        else setNewAdminPermissions(newAdminPermissions.filter(p => p !== perm.id));
                                                    }}
                                                    className="rounded text-[#0040ba] focus:ring-[#0040ba]"
                                                />
                                                <span className="text-sm font-medium text-slate-700">{perm.label}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>
                                
                                <div className="flex justify-end gap-3 pt-4">
                                    {editingAdminId && <button onClick={() => setEditingAdminId(null)} className="px-4 py-2 text-slate-500 font-bold">Cancel</button>}
                                    <button onClick={handleSaveAdmin} className="px-6 py-2 bg-[#0040ba] text-white font-bold rounded-lg hover:bg-blue-800">Save Admin</button>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4">
                            {admins.map(admin => (
                                <div key={admin.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex justify-between items-center">
                                    <div>
                                        <h4 className="font-bold text-slate-800">{admin.name}</h4>
                                        <p className="text-sm text-slate-500">{admin.email}</p>
                                        <div className="flex gap-2 mt-2">
                                            {admin.permissions?.map(p => (
                                                <span key={p} className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full uppercase">{p}</span>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <button onClick={() => handleEditAdmin(admin)} className="p-2 text-slate-400 hover:text-[#0040ba] hover:bg-blue-50 rounded-lg">
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                        </button>
                                        <button onClick={() => handleDeleteAdmin(admin.id)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg">
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                  )}
                  
                  {activeTool === 'orders' && (
                    <div className="max-w-5xl mx-auto">
                        <div className="flex justify-between items-center mb-8">
                            <div>
                                <h2 className="text-2xl font-bold text-slate-800">Order Fulfillment</h2>
                                <p className="text-slate-500">Manage physical items purchased by students.</p>
                            </div>
                            <button onClick={handlePrintOrders} className="bg-slate-100 text-slate-700 px-4 py-2 rounded-lg font-bold hover:bg-slate-200 flex items-center gap-2">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" /></svg>
                                Print List
                            </button>
                        </div>

                        {pendingOrders.length === 0 ? (
                            <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-300">
                                <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                </div>
                                <h3 className="text-xl font-bold text-slate-800">All Caught Up!</h3>
                                <p className="text-slate-500">No pending orders to fulfill.</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {pendingOrders.map((order, idx) => (
                                    <div key={`${order.id}-${idx}`} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-4">
                                        <div className="flex items-center gap-4 flex-1">
                                            <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${order.fulfillmentStatus === 'ready' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                                                {order.fulfillmentStatus === 'ready' ? '✓' : '!'}
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h4 className="font-bold text-slate-800 text-lg">{order.itemName}</h4>
                                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${order.fulfillmentStatus === 'ready' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                                                        {order.fulfillmentStatus === 'ready' ? 'Ready for Pickup' : 'Pending'}
                                                    </span>
                                                </div>
                                                <p className="text-slate-600">Ordered by <span className="font-bold">{order.student.name}</span></p>
                                                <p className="text-xs text-slate-400">{new Date(order.date).toLocaleString()}</p>
                                            </div>
                                        </div>
                                        
                                        <div className="flex gap-2 w-full md:w-auto">
                                            {order.fulfillmentStatus !== 'ready' && (
                                                <button 
                                                    onClick={() => handleMarkReadyForPickup(order.student.id, order.id, order.itemName)}
                                                    className="flex-1 md:flex-none px-6 py-2 bg-[#0040ba] text-white font-bold rounded-lg hover:bg-blue-800 transition-colors"
                                                >
                                                    Mark Ready
                                                </button>
                                            )}
                                            <button 
                                                disabled={order.fulfillmentStatus !== 'ready'}
                                                className="flex-1 md:flex-none px-6 py-2 bg-slate-100 text-slate-400 font-bold rounded-lg cursor-not-allowed"
                                                title="Scan student pass to complete"
                                            >
                                                Scan to Finish
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                  )}
              </div>
          )}
      </div>
  );
};