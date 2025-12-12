

import React from 'react';
import { Student } from '../types';

interface TransactionHistoryProps {
  student: Student;
  onBack: () => void;
}

export const TransactionHistory: React.FC<TransactionHistoryProps> = ({ student, onBack }) => {
  // Combine attendance and purchases into one sorted list
  const history = [
    ...student.attendanceHistory.map(a => ({
      type: 'earn',
      date: a.date, // YYYY-MM-DD
      title: a.reason || 'Attendance Bonus',
      amount: a.pointsAwarded,
      details: a.present ? 'Present' : 'Absent'
    })),
    ...student.purchaseHistory.map(p => ({
      type: 'spend',
      date: p.date.split('T')[0], // YYYY-MM-DD
      timestamp: p.date,
      title: p.itemName,
      amount: p.cost,
      details: p.category
    }))
  ].sort((a, b) => {
    // Sort descending
    const dateA = new Date((a as any).timestamp || a.date).getTime();
    const dateB = new Date((b as any).timestamp || b.date).getTime();
    return dateB - dateA;
  });

  return (
    <div className="p-4 pb-24 min-h-screen bg-white">
      <div className="flex items-center gap-4 mb-6 sticky top-0 bg-white/95 backdrop-blur py-2 border-b border-slate-100 z-10">
        <button onClick={onBack} className="p-2 -ml-2 text-slate-500 hover:bg-slate-50 rounded-full">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <h2 className="text-xl font-bold text-slate-800">Transaction History</h2>
      </div>

      <div className="space-y-4">
        {history.length === 0 ? (
          <p className="text-center text-slate-500 py-10">No transactions yet.</p>
        ) : (
          history.map((item, idx) => (
            <div key={idx} className="flex justify-between items-center p-4 rounded-xl border border-slate-100 shadow-sm bg-white">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  item.type === 'earn' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'
                }`}>
                  {item.type === 'earn' ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>
                  )}
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800">{item.title}</h3>
                  <p className="text-xs text-slate-400">{item.date} • {item.details}</p>
                </div>
              </div>
              <span className={`font-bold ${item.type === 'earn' ? 'text-green-600' : 'text-slate-900'}`}>
                {item.type === 'earn' ? '+' : '-'}{item.amount}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};