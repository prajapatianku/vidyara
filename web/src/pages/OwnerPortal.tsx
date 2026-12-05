import React, { useState, useEffect } from 'react';
import { BookOpen, Users, LayoutGrid, QrCode, CreditCard, Settings, CheckCircle, RefreshCw, Plus, ArrowLeft, LogOut, Phone, Mail, Trash2, Send, MessageSquare, Check, X, Copy, ExternalLink, UserCheck, AlertCircle, Printer, Edit2, Bell } from 'lucide-react';
import { upsertLibraryAccount } from '../services/SupabaseService';

const getDefaultNextDueDate = (): string => {
  const d = new Date();
  d.setDate(d.getDate() + 28);
  return d.toISOString().split('T')[0];
};

const getStudentName = (s: any) => s.fullName || s.name || 'Student';
const getStudentPhone = (s: any) => s.whatsapp || s.mobile || s.phone || '';
const getStudentSeat = (s: any) => s.assignedSeatNumber || s.seatNo || '';
const getStudentShift = (s: any) => s.assignedShiftName || s.shift || 'Full Day';
const getStudentFee = (s: any) => (s.dueAmount && s.dueAmount > 0) ? s.dueAmount : (s.monthlyFee ?? s.feeAmount ?? 1000);
const getStudentMonthlyFee = (s: any) => s.monthlyFee ?? s.feeAmount ?? 1000;
const getStudentDueDate = (s: any) => s.feeDueDate || s.nextDueDate || '';

const getDaysUntilDue = (dueDateStr: string): number => {
  if (!dueDateStr) return 999;
  const parsed = new Date(dueDateStr + 'T00:00:00');
  if (isNaN(parsed.getTime())) return 999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
};

interface OwnerPortalProps {
  accountData: any;
  onLogout: () => void;
  onBackToMarketing: () => void;
}

export const OwnerPortal: React.FC<OwnerPortalProps> = ({ accountData, onLogout, onBackToMarketing }) => {
  const [account, setAccount] = useState<any>(accountData);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'seats' | 'students' | 'pending' | 'attendance' | 'payments' | 'settings'>('dashboard');
  const [syncState, setSyncState] = useState<'synced' | 'pending' | 'error'>('synced');
  const [lastSyncedTime, setLastSyncedTime] = useState<string>('Just now');

  // Modals & UI Controls
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [studentFilter, setStudentFilter] = useState<'all' | 'reminders' | 'paid'>('all');
  const [remindedIds, setRemindedIds] = useState<Record<string, boolean>>({});

  // Add Student Form State
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentPhone, setNewStudentPhone] = useState('');
  const [newStudentSeat, setNewStudentSeat] = useState('1');
  const [newStudentShift, setNewStudentShift] = useState('Full Day');
  const [newStudentFee, setNewStudentFee] = useState('1000');
  const [newStudentDueDate, setNewStudentDueDate] = useState(getDefaultNextDueDate());

  // Edit Student Form State
  const [editingStudent, setEditingStudent] = useState<any>(null);
  const [editStudentName, setEditStudentName] = useState('');
  const [editStudentPhone, setEditStudentPhone] = useState('');
  const [editStudentSeat, setEditStudentSeat] = useState('');
  const [editStudentShift, setEditStudentShift] = useState('Full Day');
  const [editStudentFee, setEditStudentFee] = useState('1000');
  const [editStudentDueDate, setEditStudentDueDate] = useState('');

  // Approval Modal State
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [approvalSeat, setApprovalSeat] = useState('');
  const [approvalFee, setApprovalFee] = useState('1000');

  useEffect(() => {
    if (accountData) {
      setAccount(accountData);
    }
  }, [accountData]);

  const accTargetId = account?.accountId || account?.id || account?.ownerProfile?.phone || account?.phone || 'acc_default';
  const registrationUrl = `${window.location.origin}/#register-student?accId=${accTargetId}`;
  const primaryQrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(registrationUrl)}`;
  const fallbackQrImageUrl = `https://quickchart.io/qr?size=300&text=${encodeURIComponent(registrationUrl)}`;

  const handleManualSync = async () => {
    setSyncState('pending');
    const success = await upsertLibraryAccount(account.accountId || accTargetId, account);
    if (success) {
      setSyncState('synced');
      setLastSyncedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } else {
      setSyncState('error');
    }
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim() || !newStudentPhone.trim()) return;

    const seatNum = parseInt(newStudentSeat) || (account.students?.length || 0) + 1;
    const feeVal = parseInt(newStudentFee) || 1000;
    const dueStr = newStudentDueDate || getDefaultNextDueDate();
    const newStudentObj = {
      id: 'std_' + Date.now(),
      name: newStudentName.trim(),
      fullName: newStudentName.trim(),
      phone: newStudentPhone.trim(),
      mobile: newStudentPhone.trim(),
      whatsapp: newStudentPhone.trim(),
      seatNo: seatNum,
      assignedSeatNumber: String(seatNum),
      shift: newStudentShift,
      assignedShiftName: newStudentShift,
      feeAmount: feeVal,
      monthlyFee: feeVal,
      dueAmount: 0,
      dueStatus: 'PAID',
      joinDate: new Date().toISOString().split('T')[0],
      joiningDate: new Date().toISOString().split('T')[0],
      feeDueDate: dueStr
    };

    const updatedStudents = [...(account.students || []), newStudentObj];
    const updatedAccount = {
      ...account,
      studentsCount: updatedStudents.length,
      occupiedSeatsCount: Math.min(account.library?.totalSeats || 60, updatedStudents.length),
      students: updatedStudents
    };

    setAccount(updatedAccount);
    setShowAddStudentModal(false);
    setNewStudentName('');
    setNewStudentPhone('');
    setNewStudentDueDate(getDefaultNextDueDate());
    await upsertLibraryAccount(accTargetId, updatedAccount);
  };

  const handleApproveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;

    const seatNum = parseInt(approvalSeat) || (account.students?.length || 0) + 1;
    const feeNum = parseInt(approvalFee) || 1000;
    const dueStr = getDefaultNextDueDate();

    const newStudentObj = {
      id: 'std_' + Date.now(),
      name: selectedRequest.studentName,
      fullName: selectedRequest.studentName,
      phone: selectedRequest.mobile,
      mobile: selectedRequest.mobile,
      whatsapp: selectedRequest.mobile,
      email: selectedRequest.email || '',
      course: selectedRequest.course || '',
      seatNo: seatNum,
      assignedSeatNumber: String(seatNum),
      shift: selectedRequest.requestedShift || 'Full Day',
      assignedShiftName: selectedRequest.requestedShift || 'Full Day',
      feeAmount: feeNum,
      monthlyFee: feeNum,
      dueAmount: feeNum,
      dueStatus: 'DUE',
      joinDate: new Date().toISOString().split('T')[0],
      joiningDate: new Date().toISOString().split('T')[0],
      feeDueDate: dueStr
    };

    const updatedRequests = (account.registrationRequests || []).map((req: any) =>
      req.id === selectedRequest.id ? { ...req, status: 'approved' } : req
    );

    const updatedStudents = [...(account.students || []), newStudentObj];

    const updatedAccount = {
      ...account,
      registrationRequests: updatedRequests,
      studentsCount: updatedStudents.length,
      occupiedSeatsCount: Math.min(account.library?.totalSeats || 60, updatedStudents.length),
      students: updatedStudents
    };

    setAccount(updatedAccount);
    setSelectedRequest(null);
    await upsertLibraryAccount(accTargetId, updatedAccount);
  };

  const handleRejectRequest = async (requestId: string) => {
    if (!confirm('Reject this student registration request?')) return;

    const updatedRequests = (account.registrationRequests || []).map((req: any) =>
      req.id === requestId ? { ...req, status: 'rejected' } : req
    );

    const updatedAccount = {
      ...account,
      registrationRequests: updatedRequests
    };

    setAccount(updatedAccount);
    await upsertLibraryAccount(accTargetId, updatedAccount);
  };

  const handleDeleteStudent = async (studentId: string) => {
    if (!confirm('Are you sure you want to delete this student from database?')) return;
    const updatedStudents = (account.students || []).filter((s: any) => s.id !== studentId);
    const updatedAccount = {
      ...account,
      studentsCount: updatedStudents.length,
      occupiedSeatsCount: Math.min(account.library?.totalSeats || 60, updatedStudents.length),
      students: updatedStudents
    };
    setAccount(updatedAccount);
    await upsertLibraryAccount(accTargetId, updatedAccount);
  };

  const handleStartEditStudent = (student: any) => {
    setEditingStudent(student);
    setEditStudentName(getStudentName(student));
    setEditStudentPhone(getStudentPhone(student));
    setEditStudentSeat(getStudentSeat(student)?.toString() || '');
    setEditStudentShift(getStudentShift(student));
    setEditStudentFee(getStudentMonthlyFee(student)?.toString() || '1000');
    setEditStudentDueDate(getStudentDueDate(student) || getDefaultNextDueDate());
  };

  const handleSaveEditStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent || !editStudentName.trim() || !editStudentPhone.trim()) return;

    const feeVal = parseInt(editStudentFee) || getStudentMonthlyFee(editingStudent);
    const updatedStudents = (account.students || []).map((s: any) => {
      if (s.id === editingStudent.id) {
        return {
          ...s,
          name: editStudentName.trim(),
          fullName: editStudentName.trim(),
          phone: editStudentPhone.trim(),
          mobile: editStudentPhone.trim(),
          whatsapp: editStudentPhone.trim(),
          seatNo: parseInt(editStudentSeat) || s.seatNo,
          assignedSeatNumber: editStudentSeat.trim() || s.assignedSeatNumber || String(s.seatNo || ''),
          shift: editStudentShift,
          assignedShiftName: editStudentShift,
          feeAmount: feeVal,
          monthlyFee: feeVal,
          feeDueDate: editStudentDueDate || s.feeDueDate
        };
      }
      return s;
    });

    const updatedAccount = {
      ...account,
      students: updatedStudents
    };

    setAccount(updatedAccount);
    setEditingStudent(null);
    await upsertLibraryAccount(accTargetId, updatedAccount);
  };

  const reminderDaysBefore: number = account.library?.reminderDaysBefore ?? 7;

  const handleChangeReminderDays = async (days: number) => {
    const updatedAccount = {
      ...account,
      library: {
        ...(account.library || {}),
        reminderDaysBefore: days
      }
    };
    setAccount(updatedAccount);
    await upsertLibraryAccount(accTargetId, updatedAccount);
  };

  const isStudentReminderCandidate = (student: any, leadDays: number = reminderDaysBefore) => {
    const daysLeft = getDaysUntilDue(getStudentDueDate(student));
    return (student.dueAmount && student.dueAmount > 0) || daysLeft <= leadDays;
  };

  const openWhatsAppReminder = (student: any) => {
    const libDisplayName = (account.library?.name || 'VIDYARA LIBRARY').trim();
    const sName = getStudentName(student);
    const sFee = getStudentFee(student);
    const dueStr = getStudentDueDate(student);
    const daysLeft = getDaysUntilDue(dueStr);
    const seatLabel = getStudentSeat(student) ? `Seat ${getStudentSeat(student)}` : 'Floating';
    const shiftLabel = getStudentShift(student);

    let headline = '📢 *FEE PAYMENT REMINDER*';
    let bodyLine = `This is a friendly reminder that your monthly library fee of *₹${sFee}* is due${dueStr ? ` on *${dueStr}*` : ''}. Kindly renew on time.`;
    if (daysLeft >= 1 && daysLeft <= 30) {
      headline = `🔔 *UPCOMING FEE REMINDER (${daysLeft} DAY${daysLeft > 1 ? 'S' : ''} LEFT)*`;
      bodyLine = `This is a friendly advance reminder that your monthly library fee of *₹${sFee}* is due in *${daysLeft} day${daysLeft > 1 ? 's' : ''}* (Due Date: *${dueStr}*). Kindly renew on time to keep your seat reserved.`;
    } else if (daysLeft === 0) {
      headline = '🚨 *FEE DUE TODAY REMINDER*';
      bodyLine = `This is a gentle reminder that your monthly library fee of *₹${sFee}* is *due today (${dueStr})*.`;
    } else if (daysLeft < 0 && daysLeft > -365) {
      headline = '📢 *OVERDUE FEE REMINDER*';
      bodyLine = `This is a reminder that your library fee of *₹${sFee}* was due on *${dueStr}* (${Math.abs(daysLeft)} day${Math.abs(daysLeft) > 1 ? 's' : ''} overdue). Kindly clear your dues at your earliest convenience.`;
    }

    const upiLine = account.library?.upiId ? `\n💳 *Pay via UPI:* ${account.library.upiId}` : '';
    const message = `🏛️ *${libDisplayName.toUpperCase()}*\n${headline}\n\nDear *${sName}*,\n\n${bodyLine}\n\n📌 *Details:*\n• Shift: ${shiftLabel}\n• Seat: ${seatLabel}\n• Fee Amount: *₹${sFee}*${upiLine}\n\nThank you!\n*${libDisplayName} Management*`;

    let digits = getStudentPhone(student).replace(/\D/g, '');
    if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    const targetPhone = digits.length === 10 ? `91${digits}` : digits;

    setRemindedIds((prev) => ({ ...prev, [student.id]: true }));
    window.open(`https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const reminderCandidates = (account.students || []).filter((s: any) => isStudentReminderCandidate(s, reminderDaysBefore));
  const pendingRequests = (account.registrationRequests || []).filter((req: any) => req.status === 'pending');

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: '#F8FAFC' }}>
      {/* Top Header & Navigation Bar */}
      <header style={{
        backgroundColor: '#FFFFFF',
        borderBottom: '1px solid #E2E8F0',
        padding: '12px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: 0,
        zIndex: 100
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #4F378B 0%, #6750A4 50%, #7F67BE 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#FFFFFF'
          }}>
            <BookOpen size={22} />
          </div>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 900, color: '#1C1B1F', lineHeight: 1.1 }}>
              {account.library?.name || 'Vidyara Library'}
            </h2>
            <p style={{ fontSize: '12px', color: '#6750A4', fontWeight: 700 }}>
              Owner: {account.ownerProfile?.fullName || 'Owner'} ({account.ownerProfile?.phone || ''})
            </p>
          </div>
        </div>

        {/* Sync Status Badge & Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            onClick={() => setShowQrModal(true)}
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              border: '1px solid #6750A4',
              backgroundColor: '#F3EDF7',
              color: '#6750A4',
              fontWeight: 800,
              fontSize: '13px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <QrCode size={16} /> Registration QR
          </button>

          <div style={{
            padding: '6px 12px',
            borderRadius: '20px',
            fontSize: '12px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            backgroundColor: syncState === 'synced' ? '#ECFDF5' : '#FEF3C7',
            color: syncState === 'synced' ? '#059669' : '#D97706'
          }}>
            {syncState === 'synced' ? <CheckCircle size={14} /> : <RefreshCw size={14} className="spin" />}
            {syncState === 'synced' ? `Cloud Synced (${lastSyncedTime})` : 'Syncing...'}
          </div>

          <button onClick={handleManualSync} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}>
            Sync Cloud
          </button>

          <button onClick={onLogout} style={{
            padding: '8px 16px',
            borderRadius: '8px',
            border: 'none',
            backgroundColor: '#FEE2E2',
            color: '#991B1B',
            fontWeight: 800,
            fontSize: '13px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </header>

      {/* Main Layout Container */}
      <div style={{ flex: 1, display: 'flex' }}>
        {/* Sidebar */}
        <aside style={{
          width: '240px',
          backgroundColor: '#FFFFFF',
          borderRight: '1px solid #E2E8F0',
          padding: '24px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}>
          <button onClick={() => setActiveTab('dashboard')} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', borderRadius: '10px', border: 'none', backgroundColor: activeTab === 'dashboard' ? '#F3EDF7' : 'transparent', color: activeTab === 'dashboard' ? '#6750A4' : '#475569', fontWeight: activeTab === 'dashboard' ? 800 : 600, cursor: 'pointer', textAlign: 'left' }}>
            <BookOpen size={20} /> Dashboard
          </button>
          <button onClick={() => setActiveTab('pending')} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', borderRadius: '10px', border: 'none', backgroundColor: activeTab === 'pending' ? '#F3EDF7' : 'transparent', color: activeTab === 'pending' ? '#6750A4' : '#475569', fontWeight: activeTab === 'pending' ? 800 : 600, cursor: 'pointer', textAlign: 'left' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <UserCheck size={20} /> Pending Requests
            </span>
            {pendingRequests.length > 0 && (
              <span style={{ backgroundColor: '#EF4444', color: '#FFFFFF', fontSize: '11px', fontWeight: 900, borderRadius: '10px', padding: '2px 8px' }}>
                {pendingRequests.length}
              </span>
            )}
          </button>
          <button onClick={() => setActiveTab('seats')} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', borderRadius: '10px', border: 'none', backgroundColor: activeTab === 'seats' ? '#F3EDF7' : 'transparent', color: activeTab === 'seats' ? '#6750A4' : '#475569', fontWeight: activeTab === 'seats' ? 800 : 600, cursor: 'pointer', textAlign: 'left' }}>
            <LayoutGrid size={20} /> Visual Seat Map
          </button>
          <button onClick={() => setActiveTab('students')} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', borderRadius: '10px', border: 'none', backgroundColor: activeTab === 'students' ? '#F3EDF7' : 'transparent', color: activeTab === 'students' ? '#6750A4' : '#475569', fontWeight: activeTab === 'students' ? 800 : 600, cursor: 'pointer', textAlign: 'left' }}>
            <Users size={20} /> Students Directory
          </button>
          <button onClick={() => setActiveTab('attendance')} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', borderRadius: '10px', border: 'none', backgroundColor: activeTab === 'attendance' ? '#F3EDF7' : 'transparent', color: activeTab === 'attendance' ? '#6750A4' : '#475569', fontWeight: activeTab === 'attendance' ? 800 : 600, cursor: 'pointer', textAlign: 'left' }}>
            <QrCode size={20} /> Admission & Attendance QR
          </button>
          <button onClick={() => setActiveTab('payments')} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', borderRadius: '10px', border: 'none', backgroundColor: activeTab === 'payments' ? '#F3EDF7' : 'transparent', color: activeTab === 'payments' ? '#6750A4' : '#475569', fontWeight: activeTab === 'payments' ? 800 : 600, cursor: 'pointer', textAlign: 'left' }}>
            <CreditCard size={20} /> Dues & Payments
          </button>
          <button onClick={() => setActiveTab('settings')} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px', borderRadius: '10px', border: 'none', backgroundColor: activeTab === 'settings' ? '#F3EDF7' : 'transparent', color: activeTab === 'settings' ? '#6750A4' : '#475569', fontWeight: activeTab === 'settings' ? 800 : 600, cursor: 'pointer', textAlign: 'left' }}>
            <Settings size={20} /> Settings & SaaS Tier
          </button>
        </aside>

        {/* Dynamic Main Workspace */}
        <main style={{ flex: 1, padding: '32px', maxWidth: '1200px' }}>
          {/* DASHBOARD TAB */}
          {activeTab === 'dashboard' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h3 style={{ fontSize: '24px', fontWeight: 900 }}>Library Owner Dashboard</h3>
                <button
                  onClick={() => setShowQrModal(true)}
                  style={{ padding: '10px 18px', backgroundColor: '#6750A4', color: '#FFFFFF', borderRadius: '10px', border: 'none', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  <QrCode size={18} /> Show Registration QR
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px', marginBottom: '32px' }}>
                <div style={{ backgroundColor: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                  <p style={{ fontSize: '13px', color: '#64748B', fontWeight: 700 }}>Total Registered Students</p>
                  <h4 style={{ fontSize: '32px', fontWeight: 900, color: '#6750A4', marginTop: '8px' }}>{account.students?.length || 0}</h4>
                </div>
                <div style={{ backgroundColor: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                  <p style={{ fontSize: '13px', color: '#64748B', fontWeight: 700 }}>Pending Online Registrations</p>
                  <h4 style={{ fontSize: '32px', fontWeight: 900, color: pendingRequests.length > 0 ? '#EF4444' : '#10B981', marginTop: '8px' }}>
                    {pendingRequests.length}
                  </h4>
                </div>
                <div style={{ backgroundColor: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                  <p style={{ fontSize: '13px', color: '#64748B', fontWeight: 700 }}>Fee Reminders ({reminderDaysBefore}d Window)</p>
                  <h4 style={{ fontSize: '32px', fontWeight: 900, color: reminderCandidates.length > 0 ? '#D97706' : '#10B981', marginTop: '8px' }}>
                    {reminderCandidates.length}
                  </h4>
                </div>
                <div style={{ backgroundColor: '#FFFFFF', padding: '24px', borderRadius: '16px', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                  <p style={{ fontSize: '13px', color: '#64748B', fontWeight: 700 }}>Seat Occupancy</p>
                  <h4 style={{ fontSize: '32px', fontWeight: 900, color: '#059669', marginTop: '8px' }}>
                    {account.occupiedSeatsCount || 0} / {account.library?.totalSeats || 60}
                  </h4>
                </div>
              </div>

              {/* Fee Reminders Card (7 Days Before Due Date) */}
              <div style={{ backgroundColor: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '16px', padding: '24px', marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <h4 style={{ fontSize: '18px', fontWeight: 800, color: '#065F46', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                      <Bell size={20} /> Upcoming Fee Reminders ({reminderCandidates.length})
                    </h4>
                    <p style={{ fontSize: '12px', color: '#047857', margin: '4px 0 0 0' }}>
                      Click Remind to send an instant WhatsApp fee reminder to the student.
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label style={{ fontSize: '12px', fontWeight: 700, color: '#065F46' }}>Remind Before:</label>
                    <select
                      value={reminderDaysBefore}
                      onChange={(e) => handleChangeReminderDays(parseInt(e.target.value))}
                      style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #10B981', backgroundColor: '#FFFFFF', fontWeight: 700, fontSize: '12px', color: '#065F46' }}
                    >
                      <option value={7}>7 Days Before (Default)</option>
                      <option value={5}>5 Days Before</option>
                      <option value={3}>3 Days Before</option>
                      <option value={0}>Due Today / Overdue</option>
                    </select>
                  </div>
                </div>

                {reminderCandidates.length === 0 ? (
                  <p style={{ fontSize: '13px', color: '#047857', margin: 0, fontWeight: 600 }}>
                    ✅ No students have fees due within the next {reminderDaysBefore} days.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {reminderCandidates.map((student: any) => {
                      const dueStr = getStudentDueDate(student);
                      const daysLeft = getDaysUntilDue(dueStr);
                      const badge = daysLeft === 0 ? 'Due Today' : (daysLeft > 0 && daysLeft < 900 ? `Due in ${daysLeft}d` : (daysLeft < 0 ? `${Math.abs(daysLeft)}d Overdue` : 'Pending Due'));
                      return (
                        <div key={student.id} style={{ backgroundColor: '#FFFFFF', padding: '14px 16px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #D1FAE5' }}>
                          <div>
                            <p style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', margin: '0 0 4px 0' }}>
                              {getStudentName(student)} <span style={{ fontSize: '11px', color: daysLeft <= 0 ? '#DC2626' : '#D97706', marginLeft: '6px' }}>({badge})</span>
                            </p>
                            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>
                              📞 {getStudentPhone(student)} • Seat {getStudentSeat(student) || 'N/A'} • {getStudentShift(student)} • Due: {dueStr || 'N/A'} • <strong>₹{getStudentFee(student)}</strong>
                            </p>
                          </div>
                          <button
                            onClick={() => openWhatsAppReminder(student)}
                            style={{ padding: '8px 14px', backgroundColor: '#128C7E', color: '#FFFFFF', borderRadius: '8px', border: 'none', fontWeight: 800, fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                          >
                            <MessageSquare size={14} /> {remindedIds[student.id] ? 'Reminded ✓' : 'Remind'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Pending Approvals Card on Dashboard */}
              {pendingRequests.length > 0 && (
                <div style={{ backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: '16px', padding: '24px', marginBottom: '32px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <h4 style={{ fontSize: '18px', fontWeight: 800, color: '#991B1B', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <AlertCircle size={20} /> Pending Online Student Registrations ({pendingRequests.length})
                    </h4>
                    <button
                      onClick={() => setActiveTab('pending')}
                      style={{ padding: '6px 14px', borderRadius: '8px', backgroundColor: '#EF4444', color: '#FFFFFF', border: 'none', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}
                    >
                      View All Requests
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {pendingRequests.slice(0, 3).map((req: any) => (
                      <div key={req.id} style={{ backgroundColor: '#FFFFFF', padding: '16px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #FECACA' }}>
                        <div>
                          <p style={{ fontSize: '15px', fontWeight: 800, color: '#0F172A', margin: '0 0 4px 0' }}>{req.studentName}</p>
                          <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>
                            📞 {req.mobile} • 📚 {req.course} • ⏰ {req.requestedShift}
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedRequest(req);
                            setApprovalSeat(req.preferredSeat?.replace(/\D/g, '') || '');
                          }}
                          style={{ padding: '8px 16px', backgroundColor: '#059669', color: '#FFFFFF', borderRadius: '8px', border: 'none', fontWeight: 800, fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                        >
                          <Check size={16} /> Review & Approve
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PENDING REQUESTS TAB */}
          {activeTab === 'pending' && (
            <div>
              <h3 style={{ fontSize: '24px', fontWeight: 900, marginBottom: '16px' }}>
                Pending Student Registrations ({pendingRequests.length})
              </h3>
              <p style={{ fontSize: '14px', color: '#64748B', marginBottom: '24px' }}>
                Students who scanned your Registration QR code and submitted their details online.
              </p>

              {pendingRequests.length === 0 ? (
                <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '40px', textAlign: 'center', border: '1px solid #E2E8F0' }}>
                  <UserCheck size={48} color="#94A3B8" style={{ marginBottom: '12px' }} />
                  <h4 style={{ fontSize: '18px', fontWeight: 800, color: '#334155' }}>No Pending Registration Requests</h4>
                  <p style={{ fontSize: '14px', color: '#64748B' }}>When students scan your library QR code, their applications will appear here.</p>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '20px' }}>
                  {pendingRequests.map((req: any) => (
                    <div key={req.id} style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', padding: '20px', border: '1px solid #E2E8F0', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                        <div>
                          <h4 style={{ fontSize: '18px', fontWeight: 900, color: '#0F172A', margin: '0 0 4px 0' }}>{req.studentName}</h4>
                          <p style={{ fontSize: '13px', color: '#6750A4', fontWeight: 700, margin: 0 }}>📞 {req.mobile}</p>
                        </div>
                        <span style={{ backgroundColor: '#FEF3C7', color: '#D97706', padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 800 }}>
                          PENDING
                        </span>
                      </div>

                      <div style={{ backgroundColor: '#F8FAFC', padding: '12px', borderRadius: '10px', marginBottom: '16px', fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div><strong>Target Exam:</strong> {req.course}</div>
                        <div><strong>Requested Shift:</strong> {req.requestedShift}</div>
                        <div><strong>Preferred Seat:</strong> {req.preferredSeat || 'Any Available'}</div>
                      </div>

                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button
                          onClick={() => {
                            setSelectedRequest(req);
                            setApprovalSeat(req.preferredSeat?.replace(/\D/g, '') || '');
                          }}
                          style={{ flex: 1, padding: '10px', backgroundColor: '#059669', color: '#FFFFFF', borderRadius: '10px', border: 'none', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                        >
                          <Check size={16} /> Approve Admission
                        </button>
                        <button
                          onClick={() => handleRejectRequest(req.id)}
                          style={{ padding: '10px 14px', backgroundColor: '#FEE2E2', color: '#991B1B', borderRadius: '10px', border: 'none', fontWeight: 800, cursor: 'pointer' }}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VISUAL SEAT MAP */}
          {activeTab === 'seats' && (
            <div>
              <h3 style={{ fontSize: '24px', fontWeight: 900, marginBottom: '12px' }}>
                Visual Seat Map ({account.library?.totalSeats || 60} Total Seats)
              </h3>
              <p style={{ fontSize: '14px', color: '#64748B', marginBottom: '24px' }}>
                Green = Available Desk, Blue = Occupied Desk.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(68px, 1fr))', gap: '12px', backgroundColor: '#FFFFFF', padding: '24px', borderRadius: '20px', border: '1px solid #E2E8F0' }}>
                {Array.from({ length: account.library?.totalSeats || 60 }).map((_, idx) => {
                  const isOccupied = idx < (account.students?.length || 0);
                  return (
                    <div key={idx} style={{
                      height: '68px',
                      borderRadius: '12px',
                      backgroundColor: isOccupied ? '#EFF6FF' : '#ECFDF5',
                      border: `2px solid ${isOccupied ? '#3B82F6' : '#10B981'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 900,
                      fontSize: '15px',
                      color: isOccupied ? '#1D4ED8' : '#047857',
                      cursor: 'pointer'
                    }}>
                      <span>{idx + 1}</span>
                      <span style={{ fontSize: '9px', fontWeight: 700 }}>{isOccupied ? 'OCCUPIED' : 'FREE'}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STUDENTS DIRECTORY */}
          {activeTab === 'students' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
                <h3 style={{ fontSize: '24px', fontWeight: 900, margin: 0 }}>Students Directory ({account.students?.length || 0})</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <select
                    value={reminderDaysBefore}
                    onChange={(e) => handleChangeReminderDays(parseInt(e.target.value))}
                    style={{ padding: '10px 12px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 700, fontSize: '13px', color: '#0F172A' }}
                  >
                    <option value={7}>Remind 7 Days Before ★</option>
                    <option value={5}>Remind 5 Days Before</option>
                    <option value={3}>Remind 3 Days Before</option>
                    <option value={0}>Due Today / Overdue</option>
                  </select>
                  <button
                    onClick={() => setShowAddStudentModal(true)}
                    style={{
                      padding: '12px 20px',
                      backgroundColor: '#6750A4',
                      color: '#FFFFFF',
                      borderRadius: '12px',
                      border: 'none',
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      boxShadow: '0 4px 12px rgba(103,80,164,0.3)'
                    }}
                  >
                    <Plus size={18} /> Register Student
                  </button>
                </div>
              </div>

              {/* Filter Tabs */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => setStudentFilter('all')}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '20px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: studentFilter === 'all' ? '#6750A4' : '#FFFFFF',
                    color: studentFilter === 'all' ? '#FFFFFF' : '#334155',
                    fontWeight: 700,
                    fontSize: '12px',
                    cursor: 'pointer'
                  }}
                >
                  All ({account.students?.length || 0})
                </button>
                <button
                  onClick={() => setStudentFilter('reminders')}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '20px',
                    border: '1px solid #10B981',
                    backgroundColor: studentFilter === 'reminders' ? '#128C7E' : '#ECFDF5',
                    color: studentFilter === 'reminders' ? '#FFFFFF' : '#065F46',
                    fontWeight: 700,
                    fontSize: '12px',
                    cursor: 'pointer'
                  }}
                >
                  Due in {reminderDaysBefore} Days / Overdue ({reminderCandidates.length})
                </button>
              </div>

              {/* Students Table */}
              <div style={{ backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0', overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '14px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#64748B', fontWeight: 700 }}>
                      <th style={{ padding: '16px 20px' }}>Seat #</th>
                      <th style={{ padding: '16px 20px' }}>Student Name</th>
                      <th style={{ padding: '16px 20px' }}>Phone</th>
                      <th style={{ padding: '16px 20px' }}>Shift</th>
                      <th style={{ padding: '16px 20px' }}>Due Date</th>
                      <th style={{ padding: '16px 20px' }}>Monthly Fee</th>
                      <th style={{ padding: '16px 20px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(account.students || [])
                      .filter((s: any) => studentFilter === 'reminders' ? isStudentReminderCandidate(s, reminderDaysBefore) : true)
                      .map((student: any) => {
                        const dueStr = getStudentDueDate(student);
                        const daysLeft = getDaysUntilDue(dueStr);
                        const statusPill = daysLeft === 0
                          ? { text: 'Due Today', bg: '#FEE2E2', fg: '#991B1B' }
                          : (daysLeft > 0 && daysLeft <= reminderDaysBefore)
                            ? { text: `Due in ${daysLeft}d`, bg: '#FEF3C7', fg: '#92400E' }
                            : (daysLeft < 0)
                              ? { text: `${Math.abs(daysLeft)}d Overdue`, bg: '#FEE2E2', fg: '#991B1B' }
                              : { text: dueStr || 'Active', bg: '#ECFDF5', fg: '#065F46' };

                        return (
                          <tr key={student.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                            <td style={{ padding: '16px 20px', fontWeight: 800, color: '#6750A4' }}>Seat {getStudentSeat(student) || 'N/A'}</td>
                            <td style={{ padding: '16px 20px', fontWeight: 700, color: '#0F172A' }}>{getStudentName(student)}</td>
                            <td style={{ padding: '16px 20px', color: '#475569' }}>{getStudentPhone(student)}</td>
                            <td style={{ padding: '16px 20px' }}>
                              <span style={{ backgroundColor: '#F1F5F9', color: '#334155', padding: '4px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: 700 }}>
                                {getStudentShift(student)}
                              </span>
                            </td>
                            <td style={{ padding: '16px 20px' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                <span style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>{dueStr || 'Not set'}</span>
                                <span style={{ backgroundColor: statusPill.bg, color: statusPill.fg, padding: '2px 8px', borderRadius: '10px', fontSize: '10px', fontWeight: 800, width: 'fit-content' }}>
                                  {statusPill.text}
                                </span>
                              </div>
                            </td>
                            <td style={{ padding: '16px 20px', fontWeight: 800, color: '#059669' }}>₹{getStudentFee(student)}</td>
                            <td style={{ padding: '16px 20px', display: 'flex', gap: '8px' }}>
                              <button
                                onClick={() => handleStartEditStudent(student)}
                                style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#F8FAFC', color: '#0F172A', fontWeight: 700, fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                              >
                                <Edit2 size={14} /> Edit
                              </button>
                              <button
                                onClick={() => openWhatsAppReminder(student)}
                                style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #128C7E', backgroundColor: '#128C7E', color: '#FFFFFF', fontWeight: 700, fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                              >
                                <MessageSquare size={14} /> {remindedIds[student.id] ? 'Reminded ✓' : 'Remind'}
                              </button>
                              <button
                                onClick={() => handleDeleteStudent(student.id)}
                                style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', backgroundColor: '#FEE2E2', color: '#991B1B', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ATTENDANCE & ADMISSION QR TAB */}
          {activeTab === 'attendance' && (
            <div>
              <h3 style={{ fontSize: '24px', fontWeight: 900, marginBottom: '20px' }}>Student Admission QR & Live Scanner</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>
                {/* Admission QR Poster Card */}
                <div style={{ backgroundColor: '#FFFFFF', padding: '32px', borderRadius: '24px', border: '1px solid #E2E8F0', textAlign: 'center', boxShadow: '0 4px 12px rgba(0,0,0,0.02)' }}>
                  <h4 style={{ fontSize: '18px', fontWeight: 900, color: '#0F172A', marginBottom: '4px' }}>
                    {account.library?.name || 'Vidyara Library'} Registration QR
                  </h4>
                  <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '20px' }}>
                    Display or print this QR code at your reception for instant student self-admission.
                  </p>
                  <div style={{ padding: '16px', backgroundColor: '#FFFFFF', borderRadius: '16px', border: '2px dashed #6750A4', display: 'inline-block', marginBottom: '20px' }}>
                    <img
                      src={primaryQrImageUrl}
                      onError={(e) => { (e.currentTarget as HTMLImageElement).src = fallbackQrImageUrl; }}
                      alt="Student Registration QR Code"
                      style={{ width: '220px', height: '220px', display: 'block' }}
                    />
                  </div>
                  <div style={{ backgroundColor: '#F8FAFC', padding: '12px', borderRadius: '10px', fontSize: '12px', color: '#475569', wordBreak: 'break-all', marginBottom: '20px', border: '1px solid #E2E8F0' }}>
                    {registrationUrl}
                  </div>
                  <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(registrationUrl);
                        alert('Registration link copied to clipboard!');
                      }}
                      style={{ padding: '10px 16px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
                    >
                      <Copy size={16} /> Copy Link
                    </button>
                    <button
                      onClick={() => window.open(registrationUrl, '_blank')}
                      style={{ padding: '10px 16px', borderRadius: '10px', border: 'none', backgroundColor: '#6750A4', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
                    >
                      <ExternalLink size={16} /> Open Form
                    </button>
                  </div>
                </div>

                {/* Attendance Scanner Card */}
                <div style={{ backgroundColor: '#FFFFFF', padding: '32px', borderRadius: '24px', border: '1px solid #E2E8F0', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <QrCode size={64} color="#6750A4" style={{ marginBottom: '16px' }} />
                  <h4 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '8px' }}>Student Attendance Scanner</h4>
                  <p style={{ fontSize: '14px', color: '#64748B', maxWidth: '340px', marginBottom: '24px' }}>
                    Point camera at student ID pass to record live check-in and check-out timestamps.
                  </p>
                  <button style={{ padding: '14px 28px', backgroundColor: '#6750A4', color: '#FFFFFF', borderRadius: '12px', border: 'none', fontWeight: 800, cursor: 'pointer' }}>
                    Start Live Scanner
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PAYMENTS & DUES TAB */}
          {activeTab === 'payments' && (
            <div>
              <h3 style={{ fontSize: '24px', fontWeight: 900, marginBottom: '16px' }}>Student Fee Collection & Receipts</h3>
              <p style={{ fontSize: '14px', color: '#64748B', marginBottom: '24px' }}>
                Domain A: Manage student monthly fees, receipts, and automatic WhatsApp due alerts.
              </p>
            </div>
          )}

          {/* SETTINGS TAB */}
          {activeTab === 'settings' && (
            <div>
              <h3 style={{ fontSize: '24px', fontWeight: 900, marginBottom: '24px' }}>Library Profile & SaaS Settings</h3>
              <div style={{ backgroundColor: '#FFFFFF', padding: '28px', borderRadius: '20px', border: '1px solid #E2E8F0' }}>
                <h4 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '12px' }}>Active SaaS Subscription Plan</h4>
                <div style={{ padding: '16px', backgroundColor: '#F3EDF7', borderRadius: '12px', color: '#6750A4', fontWeight: 800, fontSize: '16px', marginBottom: '16px' }}>
                  {account.saasSubscription?.planType || 'FREE'} PLAN ACTIVE
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* REGISTRATION QR CODE MODAL */}
      {showQrModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 300, padding: '20px' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '24px', padding: '32px', width: '100%', maxWidth: '420px', textAlign: 'center', position: 'relative' }}>
            <h3 style={{ fontSize: '20px', fontWeight: 900, marginBottom: '4px', color: '#0F172A' }}>
              Student Registration QR Code
            </h3>
            <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '20px' }}>
              Students can scan this QR code on their phone to fill self-admission details online.
            </p>

            <div style={{ padding: '16px', backgroundColor: '#FFFFFF', borderRadius: '16px', border: '2px dashed #6750A4', display: 'inline-block', marginBottom: '20px' }}>
              <img
                src={primaryQrImageUrl}
                onError={(e) => { (e.currentTarget as HTMLImageElement).src = fallbackQrImageUrl; }}
                alt="Registration QR Code"
                style={{ width: '220px', height: '220px', display: 'block' }}
              />
            </div>

            <div style={{ backgroundColor: '#F8FAFC', padding: '12px', borderRadius: '10px', fontSize: '12px', color: '#475569', wordBreak: 'break-all', marginBottom: '20px', border: '1px solid #E2E8F0' }}>
              {registrationUrl}
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(registrationUrl);
                  alert('Registration link copied to clipboard!');
                }}
                style={{ flex: 1, padding: '12px', borderRadius: '10px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
              >
                <Copy size={16} /> Copy Link
              </button>
              <button
                onClick={() => setShowQrModal(false)}
                style={{ padding: '12px 20px', borderRadius: '10px', border: 'none', backgroundColor: '#6750A4', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* APPROVE ADMISSION MODAL */}
      {selectedRequest && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 300, padding: '20px' }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '24px', padding: '32px', width: '100%', maxWidth: '440px' }}>
            <h3 style={{ fontSize: '20px', fontWeight: 900, marginBottom: '6px', color: '#0F172A' }}>
              Approve Student Admission
            </h3>
            <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '20px' }}>
              Assign seat number and monthly fee for <strong>{selectedRequest.studentName}</strong>.
            </p>

            <form onSubmit={handleApproveRequest} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ backgroundColor: '#F3EDF7', padding: '12px', borderRadius: '12px', fontSize: '13px' }}>
                <p style={{ margin: '0 0 4px 0' }}><strong>Mobile:</strong> {selectedRequest.mobile}</p>
                <p style={{ margin: '0 0 4px 0' }}><strong>Target Exam:</strong> {selectedRequest.course}</p>
                <p style={{ margin: 0 }}><strong>Requested Shift:</strong> {selectedRequest.requestedShift}</p>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '4px' }}>Assign Seat Number</label>
                <input
                  type="number"
                  required
                  value={approvalSeat}
                  onChange={(e) => setApprovalSeat(e.target.value)}
                  placeholder="e.g. 15"
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, marginBottom: '4px' }}>Monthly Admission Fee (₹)</label>
                <input
                  type="number"
                  required
                  value={approvalFee}
                  onChange={(e) => setApprovalFee(e.target.value)}
                  placeholder="1000"
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
                <button
                  type="button"
                  onClick={() => setSelectedRequest(null)}
                  style={{ padding: '10px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', cursor: 'pointer', fontWeight: 700 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ padding: '10px 20px', borderRadius: '8px', border: 'none', backgroundColor: '#059669', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}
                >
                  Approve & Save Student
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD STUDENT MODAL */}
      {showAddStudentModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '20px', padding: '32px', width: '100%', maxWidth: '440px' }}>
            <h3 style={{ fontSize: '20px', fontWeight: 900, marginBottom: '20px' }}>Register New Student</h3>
            <form onSubmit={handleAddStudent} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Student Name</label>
                <input type="text" required value={newStudentName} onChange={(e) => setNewStudentName(e.target.value)} placeholder="e.g. Rahul Sharma" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Mobile Phone</label>
                <input type="tel" required value={newStudentPhone} onChange={(e) => setNewStudentPhone(e.target.value)} placeholder="10-digit phone" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Seat Number</label>
                  <input type="number" value={newStudentSeat} onChange={(e) => setNewStudentSeat(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Shift</label>
                  <select value={newStudentShift} onChange={(e) => setNewStudentShift(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}>
                    <option>Full Day</option>
                    <option>Morning</option>
                    <option>Afternoon</option>
                    <option>Evening</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Monthly Fee (₹)</label>
                  <input type="number" value={newStudentFee} onChange={(e) => setNewStudentFee(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Next Fee Due Date</label>
                  <input type="date" value={newStudentDueDate} onChange={(e) => setNewStudentDueDate(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                <button type="button" onClick={() => setShowAddStudentModal(false)} style={{ padding: '10px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '10px 20px', borderRadius: '8px', border: 'none', backgroundColor: '#6750A4', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}>Save Student</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT STUDENT MODAL */}
      {editingStudent && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}>
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: '20px', padding: '32px', width: '100%', maxWidth: '440px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ fontSize: '20px', fontWeight: 900, margin: 0 }}>Edit Student & Shift</h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveEditStudent} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Student Name</label>
                <input
                  type="text"
                  required
                  value={editStudentName}
                  onChange={(e) => setEditStudentName(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Mobile Phone</label>
                <input
                  type="tel"
                  required
                  value={editStudentPhone}
                  onChange={(e) => setEditStudentPhone(e.target.value)}
                  style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Seat Number</label>
                  <input
                    type="number"
                    value={editStudentSeat}
                    onChange={(e) => setEditStudentSeat(e.target.value)}
                    style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Preferred Shift</label>
                  <select
                    value={editStudentShift}
                    onChange={(e) => setEditStudentShift(e.target.value)}
                    style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                  >
                    <option>Full Day</option>
                    <option>Morning</option>
                    <option>Afternoon</option>
                    <option>Evening</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Monthly Fee (₹)</label>
                  <input
                    type="number"
                    value={editStudentFee}
                    onChange={(e) => setEditStudentFee(e.target.value)}
                    style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>Next Fee Due Date</label>
                  <input
                    type="date"
                    value={editStudentDueDate}
                    onChange={(e) => setEditStudentDueDate(e.target.value)}
                    style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #CBD5E1' }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  style={{ padding: '10px 16px', borderRadius: '8px', border: '1px solid #CBD5E1', backgroundColor: '#FFFFFF', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ padding: '10px 20px', borderRadius: '8px', border: 'none', backgroundColor: '#6750A4', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
