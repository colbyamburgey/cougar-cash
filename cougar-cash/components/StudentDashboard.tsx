
import React, { useState, useEffect } from 'react';
import { Student, CalendarEvent, PurchaseRecord } from '../types';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface StudentDashboardProps {
  student: Student;
  calendarEvents: CalendarEvent[];
  onViewHistory: () => void;
  onClearNotifications?: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({ student, calendarEvents, onViewHistory, onClearNotifications }) => {
  const [selectedPass, setSelectedPass] = useState<PurchaseRecord | null>(null);
  const [faceIdEnabled, setFaceIdEnabled] = useState(false);

  useEffect(() => {
    // Check if Face ID is enabled for this specific user on this device
    const storedId = localStorage.getItem('last_student_id');
    setFaceIdEnabled(storedId === student.id);
  }, [student.id]);

  const handleToggleFaceId = () => {
    if (faceIdEnabled) {
      localStorage.removeItem('last_student_id');
      setFaceIdEnabled(false);
    } else {
      // Simulate setup
      const confirmSetup = window.confirm("Enable Face ID for faster login on this device?");
      if (confirmSetup) {
          localStorage.setItem('last_student_id', student.id);
          setFaceIdEnabled(true);
      }
    }
  }

  // Process data for chart - take last 5 weekdays (Monday-Friday)
  const data = student.attendanceHistory
    .filter(entry => {
       const [y, m, d] = entry.date.split('-').map(Number);
       const date = new Date(y, m - 1, d);
       const day = date.getDay();
       return day >= 1 && day <= 5; // 1=Mon ... 5=Fri
    })
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-5)
    .map(entry => {
       const [y, m, d] = entry.date.split('-').map(Number);
       const date = new Date(y, m - 1, d);
       return {
         name: date.toLocaleDateString('en-US', { weekday: 'short' }),
         points: entry.pointsAwarded
       };
    });

  const upcomingEvents = calendarEvents
    .filter(e => new Date(e.date) >= new Date())
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 3);

  // Filter vouchers that are NOT redeemed, OR if they are marked ready for pickup, OR if it's an Athletic Pass
  const walletItems = student.purchaseHistory.filter(item => 
    (!item.redeemed || (item.requiresFulfillment && item.fulfillmentStatus === 'ready') || item.category === 'Athletic Pass') && (
      item.category.toLowerCase().includes('voucher') || 
      item.category.toLowerCase().includes('privilege') ||
      item.category.toLowerCase().includes('food') ||
      item.category.toLowerCase().includes('apparel') ||
      item.category.toLowerCase().includes('supplies') ||
      item.category === 'Athletic Pass'
    )
  );
  
  const unreadNotifications = student.notifications.filter(n => !n.read);

  return (
    <div className="space-y-6 p-4 pb-24 relative">
      
      {/* Notifications Modal */}
      {unreadNotifications.length > 0 && (
         <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in duration-300">
               <div className="bg-[#0040ba] p-4 text-white flex items-center justify-center">
                   <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center animate-bounce">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                   </div>
               </div>
               <div className="p-6 text-center">
                  <h3 className="text-xl font-extrabold text-slate-800 mb-2">You have updates!</h3>
                  <div className="space-y-4 max-h-[300px] overflow-y-auto mb-4">
                      {unreadNotifications.map(notif => (
                          <div key={notif.id} className="bg-blue-50 p-3 rounded-xl border border-blue-100 text-left">
                              <p className="font-bold text-[#0040ba] text-sm">{notif.title}</p>
                              <p className="text-slate-600 text-sm mt-1">{notif.message}</p>
                              <p className="text-xs text-slate-400 mt-2 text-right">{new Date(notif.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                          </div>
                      ))}
                  </div>
                  <button 
                     onClick={onClearNotifications}
                     className="w-full py-3 bg-[#0040ba] text-white font-bold rounded-xl shadow-lg hover:bg-blue-800 transition-colors"
                  >
                     Got it!
                  </button>
               </div>
            </div>
         </div>
      )}

      {/* Welcome Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Hi, {student.name.split(' ')[0]}! 👋</h1>
        <p className="text-slate-500 text-sm font-medium">Logged in as {student.name}</p>
      </div>

      {/* Hero Stats */}
      <div 
        onClick={onViewHistory}
        className="bg-[#0040ba] rounded-2xl p-6 text-white shadow-lg relative overflow-hidden cursor-pointer hover:bg-blue-800 transition-colors active:scale-[0.99]"
      >
        <div className="relative z-10 flex justify-between items-start">
          <div>
            <p className="text-blue-100 text-sm font-medium uppercase tracking-wider flex items-center gap-1">
              Cougar Cash Balance
              <svg className="w-4 h-4 text-blue-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </p>
            <h1 className="text-5xl font-extrabold mt-2 flex items-baseline gap-1">
              {student.totalPoints}
              <span className="text-xl font-medium text-blue-300">pts</span>
            </h1>
            <p className="text-blue-200 mt-1 text-sm">Tap to view transaction history</p>
          </div>
          <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
             {/* Simple Coin Icon */}
             <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </div>
        </div>
        
        {/* Claw Mark Scratch Background SVG */}
        <div className="absolute right-[-10px] bottom-[-20px] opacity-10 transform pointer-events-none">
          <svg width="180" height="180" viewBox="0 0 100 100" fill="currentColor" className="text-white">
            <path d="M20,10 C25,25 20,40 10,55 C15,40 25,30 35,15 Z M40,8 C45,28 42,45 35,60 C40,45 50,30 60,12 Z M65,10 C68,30 63,50 55,65 C62,50 75,35 85,15 Z" />
          </svg>
        </div>
      </div>

      {/* Wallet / Vouchers Section */}
      {walletItems.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
            <svg className="w-5 h-5 text-[#0040ba]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
            My Wallet <span className="text-xs bg-[#0040ba] text-white px-2 py-0.5 rounded-full">{walletItems.length}</span>
          </h3>
          <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
            {walletItems.map((item, idx) => {
              const isDuration = item.durationDays && item.durationDays > 0;
              const isActive = isDuration && item.activationDate;
              const requiresFulfillment = item.requiresFulfillment;
              const isReady = item.fulfillmentStatus === 'ready';
              const isAthleticPass = item.category === 'Athletic Pass';

              return (
                <button 
                  key={idx} 
                  onClick={() => setSelectedPass(item)}
                  className={`snap-center shrink-0 w-64 rounded-xl overflow-hidden relative shadow-md text-white border-l-4 text-left transition-transform active:scale-95 group ${
                    isAthleticPass ? 'bg-slate-900 border-blue-500' :
                    isActive ? 'bg-slate-800 border-green-500' : 
                    isReady ? 'bg-slate-800 border-green-400' :
                    requiresFulfillment ? 'bg-slate-800 border-orange-400' :
                    isDuration ? 'bg-slate-800 border-blue-400' :
                    'bg-slate-900 border-[#0040ba]'
                  }`}
                >
                   <div className="absolute top-0 right-0 p-2 opacity-50 group-hover:opacity-80">
                      {isAthleticPass ? (
                        <svg className="w-12 h-12 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                      ) : isReady ? (
                        <svg className="w-12 h-12 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M5 13l4 4L19 7" /></svg>
                      ) : requiresFulfillment ? (
                        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
                      ) : (
                        <svg className="w-12 h-12" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C7.5 2 4 4.5 4 6C4 7.5 6 9 6 10.5C6 12 5 14 5 16C5 19 8 21.5 12 21.5C16 21.5 19 19 19 16C19 14 18 12 18 10.5C18 9 20 7.5 20 6C20 4.5 16.5 2 12 2Z"/></svg>
                      )}
                   </div>
                   <div className={`p-4 relative z-10 h-32 flex flex-col justify-between ${isAthleticPass ? 'bg-gradient-to-br from-slate-900 to-slate-800' : 'bg-gradient-to-br from-slate-800/80 to-black/50'}`}>
                      <div>
                        <span className={`text-[10px] uppercase tracking-widest px-2 py-0.5 rounded ${isAthleticPass ? 'text-blue-400 border border-blue-400/30' : 'text-blue-300 border border-blue-300/30'}`}>
                            {item.category}
                        </span>
                        <h4 className={`font-bold text-lg mt-2 leading-tight pr-8 ${isAthleticPass ? 'text-blue-50' : ''}`}>{item.itemName}</h4>
                      </div>
                      <div className="flex justify-between items-end">
                         <span className="text-xs text-slate-400">
                           {isAthleticPass ? student.name : isActive ? 'Active Pass' : isReady ? 'Ready for Pickup' : requiresFulfillment ? 'Ordered' : item.date.split('T')[0]}
                         </span>
                         <span className={`text-[10px] font-bold px-2 py-1 rounded ${
                           isAthleticPass ? 'bg-blue-600 text-white' :
                           isActive ? 'bg-green-500 text-white' : 
                           isReady ? 'bg-green-500 text-white' :
                           requiresFulfillment ? 'bg-orange-500 text-white' : 'bg-white text-[#0040ba]'
                         }`}>
                           {isAthleticPass ? 'OFFICIAL' : isActive ? 'ACTIVE' : isReady ? 'READY' : requiresFulfillment ? 'PENDING' : 'TAP TO USE'}
                         </span>
                      </div>
                   </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Point Rules Card */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="font-bold text-slate-800 mb-3 text-lg">Weekly Earning Rates</h3>
        <div className="flex justify-between text-center divide-x divide-slate-100">
          <div className="flex-1 px-2">
            <span className="block text-2xl font-bold text-green-600">5</span>
            <span className="text-xs text-slate-500 uppercase font-semibold">Mon</span>
          </div>
          <div className="flex-1 px-2">
            <span className="block text-2xl font-bold text-slate-600">1</span>
            <span className="text-xs text-slate-500 uppercase font-semibold">Tue-Thu</span>
          </div>
          <div className="flex-1 px-2">
            <span className="block text-2xl font-bold text-green-600">5</span>
            <span className="text-xs text-slate-500 uppercase font-semibold">Fri</span>
          </div>
        </div>
      </div>

      {/* Upcoming Special Days */}
      <div className="bg-orange-50 p-5 rounded-xl border border-orange-100 shadow-sm">
        <h3 className="font-bold text-orange-800 mb-3 flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
          Upcoming Events
        </h3>
        {upcomingEvents.length > 0 ? (
          <ul className="space-y-3">
            {upcomingEvents.map((evt, i) => (
              <li key={i} className={`flex justify-between items-center bg-white p-3 rounded-lg border 
                ${evt.eventType === 'no_school' ? 'border-red-200 bg-red-50' : 
                  evt.eventType === 'break' ? 'border-teal-200 bg-teal-50' : 'border-orange-100'}`}>
                <div>
                  <div className={`font-semibold ${
                    evt.eventType === 'no_school' ? 'text-red-700' : 
                    evt.eventType === 'break' ? 'text-teal-700' : 'text-slate-800'
                  }`}>{evt.title}</div>
                  <div className="text-xs text-slate-500">{evt.date}</div>
                </div>
                <span className={`font-bold px-2 py-1 rounded text-xs ${
                  evt.eventType === 'no_school' || evt.eventType === 'break' 
                  ? 'text-slate-500 bg-slate-100' 
                  : 'text-orange-600 bg-orange-100'
                }`}>
                   {evt.eventType === 'no_school' || evt.eventType === 'break' 
                     ? 'NO SCHOOL' 
                     : (evt.overridePoints ? `${evt.overridePoints} pts` : `+${5 + (evt.bonusPoints || 0)} pts`)
                   }
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-orange-600/70 italic">No events coming up soon.</p>
        )}
      </div>

      {/* Chart */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <h3 className="font-bold text-slate-800 mb-4 text-lg">Attendance Trends (Mon-Fri)</h3>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id="colorPoints" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0040ba" stopOpacity={0.1}/>
                  <stop offset="95%" stopColor="#0040ba" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#94a3b8'}} />
              <YAxis hide />
              <Tooltip 
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              />
              <Area type="monotone" dataKey="points" stroke="#0040ba" strokeWidth={3} fillOpacity={1} fill="url(#colorPoints)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Account Security Section */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${faceIdEnabled ? 'bg-green-100 text-green-600' : 'bg-slate-100 text-slate-400'}`}>
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.2-2.858.571-4.181m1.584-3.568c.28-.27.575-.525.88-.766m10.873 0a13.971 13.971 0 011.69 1.545M12 1.5a13.856 13.856 0 00-3.328 1.458" /></svg>
              </div>
              <div>
                  <h3 className="font-bold text-slate-800">Face ID Login</h3>
                  <p className="text-xs text-slate-500">{faceIdEnabled ? 'Connected to this device' : 'Not setup on this device'}</p>
              </div>
          </div>
          <button 
              onClick={handleToggleFaceId}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${faceIdEnabled ? 'bg-red-50 text-red-600 hover:bg-red-100' : 'bg-[#0040ba] text-white hover:bg-blue-800'}`}
          >
              {faceIdEnabled ? 'Disconnect' : 'Connect'}
          </button>
      </div>

      {/* Wallet Pass Modal */}
      {selectedPass && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => setSelectedPass(null)}>
           <div className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl animate-in zoom-in duration-300" onClick={e => e.stopPropagation()}>
             {/* Pass Header */}
             <div className={`p-6 text-white relative overflow-hidden ${selectedPass.category === 'Athletic Pass' ? 'bg-slate-900' : selectedPass.activationDate ? 'bg-green-600' : selectedPass.fulfillmentStatus === 'ready' ? 'bg-green-500' : selectedPass.requiresFulfillment ? 'bg-orange-500' : 'bg-[#0040ba]'}`}>
               <div className="relative z-10 flex justify-between items-center">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-sm ${selectedPass.category === 'Athletic Pass' ? 'bg-blue-600 text-white' : 'bg-white/20'}`}>
                     {selectedPass.requiresFulfillment ? (
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
                     ) : selectedPass.category === 'Athletic Pass' ? (
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                     ) : (
                        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M21 7.28V5C21 3.9 20.11 3 19 3H5C3.9 3 3 3.9 3 5V19C3 20.11 3.9 21 5 21H19C20.11 21 21 20.11 21 19V16.72C21.59 16.37 22 15.74 22 15V9C22 8.26 21.59 7.63 21 7.28ZM20 15H13V9H20V15ZM5 19V5H19V7H13C11.9 7 11 7.9 11 9V15C11 16.1 11.9 17 13 17H19V19H5Z" />
                        </svg>
                     )}
                  </div>
                  <span className={`font-bold tracking-widest text-sm opacity-80 ${selectedPass.category === 'Athletic Pass' ? 'text-blue-300' : ''}`}>
                      {selectedPass.category === 'Athletic Pass' ? 'ATHLETIC PASS' : selectedPass.fulfillmentStatus === 'ready' ? 'READY FOR PICKUP' : selectedPass.requiresFulfillment ? 'ORDER CONFIRMED' : 'COUGAR CASH PASS'}
                  </span>
               </div>
               <div className="absolute -right-6 -bottom-6 opacity-10">
                  <svg width="120" height="120" viewBox="0 0 100 100" fill="white">
                     <path d="M20,10 C25,25 20,40 10,55 C15,40 25,30 35,15 Z M40,8 C45,28 42,45 35,60 C40,45 50,30 60,12 Z M65,10 C68,30 63,50 55,65 C62,50 75,35 85,15 Z" />
                  </svg>
               </div>
             </div>
             
             {/* Pass Details */}
             <div className="p-8 pb-4">
                <div className="mb-6">
                  <p className="text-xs font-bold text-slate-400 uppercase">Item</p>
                  <h2 className="text-2xl font-bold text-slate-900 leading-tight">{selectedPass.itemName}</h2>
                  {selectedPass.durationDays && selectedPass.durationDays > 0 && (
                     <div className="mt-1 text-sm text-purple-600 font-bold">
                        {selectedPass.activationDate 
                           ? `Expires: ${new Date(new Date(selectedPass.activationDate).getTime() + selectedPass.durationDays * 86400000).toLocaleDateString()}` 
                           : `Valid for ${selectedPass.durationDays} days once activated`
                        }
                     </div>
                  )}
                  {selectedPass.startDate && selectedPass.endDate && (
                      <div className="mt-1 text-sm text-blue-600 font-bold">
                        Valid: {selectedPass.startDate} to {selectedPass.endDate}
                      </div>
                  )}
                </div>
                
                <div className="flex justify-between mb-8">
                   <div>
                     <p className="text-xs font-bold text-slate-400 uppercase">Student</p>
                     <p className="font-semibold text-slate-800">{student.name}</p>
                   </div>
                   <div className="text-right">
                     <p className="text-xs font-bold text-slate-400 uppercase">Issued</p>
                     <p className="font-semibold text-slate-800">{selectedPass.date.split('T')[0]}</p>
                   </div>
                </div>

                {/* Barcode Visual or Pickup Instructions */}
                {selectedPass.requiresFulfillment ? (
                    selectedPass.fulfillmentStatus === 'ready' ? (
                        <div className="bg-green-50 p-6 rounded-lg flex flex-col items-center justify-center border border-green-200 text-center animate-pulse">
                            <img 
                                src={`https://bwipjs-api.metafloor.com/?bcid=code128&text=${selectedPass.id}&scale=3&height=12&includetext`} 
                                alt="Pickup Barcode" 
                                className="w-full max-w-[240px] h-auto object-contain mb-2 mix-blend-multiply"
                            />
                            <h4 className="font-bold text-green-800 mb-1">Ready for Pickup!</h4>
                            <p className="text-sm text-green-700">Scan this at the store to collect your item.</p>
                            <p className="text-xs text-green-500 mt-2 font-mono">Order ID: {selectedPass.id}</p>
                        </div>
                    ) : (
                        <div className="bg-orange-50 p-6 rounded-lg flex flex-col items-center justify-center border border-orange-100 text-center">
                            <svg className="w-12 h-12 text-orange-400 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                            <h4 className="font-bold text-orange-800 mb-1">Pending Pickup</h4>
                            <p className="text-sm text-orange-700">Please wait for notification that your item is ready.</p>
                            <p className="text-xs text-orange-500 mt-2 font-mono">Order ID: {selectedPass.id}</p>
                        </div>
                    )
                ) : (
                    <div className="bg-slate-100 p-4 rounded-lg flex flex-col items-center justify-center border border-slate-200">
                       <img 
                            src={`https://bwipjs-api.metafloor.com/?bcid=code128&text=${selectedPass.id}&scale=3&height=12&includetext`} 
                            alt="Redemption Barcode" 
                            className="w-full max-w-[240px] h-auto object-contain mb-2 mix-blend-multiply opacity-90"
                       />
                    </div>
                )}
                
                <p className="text-center text-xs text-slate-400 mt-4">
                  {selectedPass.category === 'Athletic Pass' 
                    ? "Official School Athletic Pass. Non-Transferable."
                    : selectedPass.requiresFulfillment 
                    ? (selectedPass.fulfillmentStatus === 'ready' ? "Admin will scan this to confirm collection." : "Status will update when ready.")
                    : selectedPass.activationDate 
                      ? "Pass is ACTIVE. Show to staff." 
                      : (selectedPass.durationDays ? "Scan to ACTIVATE this pass." : "Scan to REDEEM this voucher.")
                  }
                </p>
             </div>

             <button onClick={() => setSelectedPass(null)} className="w-full py-4 bg-slate-50 text-[#0040ba] font-bold border-t border-slate-100 hover:bg-slate-100 transition-colors">
               Close Pass
             </button>
           </div>
        </div>
      )}
    </div>
  );
};
