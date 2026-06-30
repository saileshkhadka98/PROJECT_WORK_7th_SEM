// Frontend/src/pages/PatientDashboard.jsx
import NotificationBell from "../components/NotificationBell";
import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import useQueueSocket from "../services/useQueueSocket";
import PrescriptionDetailModal from "../components/PrescriptionDetailModal";
import PatientVisitHistory from "../components/PatientVisitHistory";

import { paymentService } from "../services/paymentService";
import PaymentModal from "../components/PaymentModal";

import jsPDF from "jspdf";
import DashboardLayout from "../components/DashboardLayout";

function PatientDashboard() {
  const navigate = useNavigate();
  const username = localStorage.getItem("username");
  const userId = localStorage.getItem("user_id");

  const [tokens, setTokens] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("appointments");
  const [profile, setProfile] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [doctorId, setDoctorId] = useState(null);
  const profileRef = useRef(null);
  const [selectedPrescription, setSelectedPrescription] = useState(null);

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [filteredPrescriptions, setFilteredPrescriptions] = useState([]);

  //Payment Modal State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentAppointment, setPaymentAppointment] = useState(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState("");

  // Manual input state variables for the Self-Service layout form
  const [manualCategory, setManualCategory] = useState(
    "Appointment Consultation Fee",
  );
  const [manualAmount, setManualAmount] = useState("");

  const [payments, setPayments] = useState([]);

  // --- 1. DATA FETCHING LOGIC ---
  const fetchData = useCallback(async () => {
    try {
      const [tokenRes, aptRes, presRes, profileRes] = await Promise.allSettled([
        API.get("/queues/my-token/"),
        API.get("/appointments/patient-appointments/"),
        API.get("/medical/patient-prescriptions/"),
        API.get("/auth/me/"),
      ]);

      if (tokenRes.status === "fulfilled") {
        const data = tokenRes.value.data;
        const tokenList = Array.isArray(data)
          ? data
          : data?.token_number
            ? [data]
            : [];
        setTokens(tokenList);
        if (tokenList.length > 0) setDoctorId(tokenList[0].doctor);
      } else {
        setTokens([]);
        setDoctorId(null);
      }

      if (aptRes.status === "fulfilled") setAppointments(aptRes.value.data);
      if (presRes.status === "fulfilled") setPrescriptions(presRes.value.data);
      if (profileRes.status === "fulfilled") setProfile(profileRes.value.data);
    } catch (err) {
      console.error("Dashboard sync error:", err);
    } finally {
      loading && setLoading(false);
    }
  }, [loading]);

  // --- 2. WEBSOCKET INTEGRATION ---
  const { queueData, connected } = useQueueSocket(username, "notifications");

  const fetchPayments = useCallback(async () => {
    try {
      const res = await API.get("/payments/my-payments/");
      setPayments(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Failed to fetch payments:", err);
    }
  }, []);

  useEffect(() => {
    fetchData();
    fetchPayments();
  }, [fetchData, fetchPayments]);

  useEffect(() => {
    if (
      queueData &&
      (queueData.type === "token_notification" ||
        queueData.message === "REFRESH_DASHBOARD")
    ) {
      console.log("⚡ Live Token Update Received! Refreshing dashboard...");
      fetchData();
    }
  }, [queueData, fetchData]);

  useEffect(() => {
    const handleSync = () => {
      console.log("🔄 Manual sync triggered");
      fetchData();
    };

    window.addEventListener("syncDashboard", handleSync);
    return () => window.removeEventListener("syncDashboard", handleSync);
  }, [fetchData]);

  // --- 3. UI HELPERS & LISTENERS ---
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfile(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    let result = [...prescriptions];
    if (dateFrom) {
      const fromDate = new Date(dateFrom);
      fromDate.setHours(0, 0, 0, 0);
      result = result.filter((p) => new Date(p.issued_at) >= fromDate);
    }
    if (dateTo) {
      const toDate = new Date(dateTo + "T23:59:59");
      result = result.filter((p) => new Date(p.issued_at) <= toDate);
    }
    setFilteredPrescriptions(result);
  }, [prescriptions, dateFrom, dateTo]);

  const handleOpenPrescription = async (id) => {
    try {
      const existing = prescriptions.find((p) => p.id === id);
      if (existing) {
        setSelectedPrescription(existing);
      } else {
        const res = await API.get(`/medical/prescriptions/${id}/`);
        setSelectedPrescription(res.data);
      }
    } catch (err) {
      console.error("Error loading prescription details:", err);
    }
  };

  // --- 4. PAYMENT HANDLER & RECEIPT GENERATION ---
  const downloadReceipt = (payment) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFontSize(22);
    doc.setTextColor(92, 45, 145);
    doc.text("Smart Clinic", pageWidth / 2, 25, { align: "center" });

    doc.setFontSize(16);
    doc.setTextColor(0, 0, 0);
    doc.text("Official Payment Receipt", pageWidth / 2, 35, {
      align: "center",
    });

    doc.setDrawColor(92, 45, 145);
    doc.setLineWidth(1.5);
    doc.line(20, 45, pageWidth - 20, 45);

    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);

    doc.text(`Receipt No: #${payment.id}`, 20, 60);
    doc.text(`Date: ${new Date(payment.created_at).toLocaleString()}`, 20, 70);
    doc.text(`Transaction ID: ${payment.transaction_id || "N/A"}`, 20, 80);
    doc.text(`Payment Method: ${payment.payment_method.toUpperCase()}`, 20, 90);

    doc.setFillColor(240, 253, 244);
    doc.roundedRect(20, 105, pageWidth - 40, 35, 5, 5, "F");

    doc.setFontSize(18);
    doc.setTextColor(16, 185, 129);
    doc.text(
      `Rs. ${parseFloat(payment.amount).toFixed(2)}`,
      pageWidth / 2,
      125,
      { align: "center" },
    );

    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    doc.text("Amount Paid", pageWidth / 2, 115, { align: "center" });

    doc.setFontSize(13);
    doc.text("Thank you for choosing Smart Clinic!", pageWidth / 2, 155, {
      align: "center",
    });

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text("This is a computer generated receipt.", pageWidth / 2, 165, {
      align: "center",
    });

    doc.save(`Smart_Clinic_Receipt_${payment.id}.pdf`);
  };

  const handleTriggerPayment = async (appointmentData) => {
    setPaymentLoading(true);
    setPaymentError("");

    try {
      const response = await paymentService.initiatePayment(
        appointmentData.doctor_fee || appointmentData.amount,
        "appointment",
        appointmentData.id,
      );

      if (response.payment_url) {
        window.location.href = response.payment_url;
      } else {
        setPaymentError("Failed to get payment URL from server.");
      }
    } catch (error) {
      console.error("Payment Error:", error);
      setPaymentError(
        error.message || "Unable to initiate payment. Please try again.",
      );
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleManualPaymentSubmit = () => {
    if (!manualAmount || parseFloat(manualAmount) <= 0) {
      alert("Please provide a valid transaction payment amount.");
      return;
    }

    handleTriggerPayment({
      id: "SELF-PAY",
      doctor_name: manualCategory,
      doctor_fee: parseFloat(manualAmount),
      symptoms: `Self-Service Patient Portal Payment: ${manualCategory}`,
    });
  };

  const applyQuickFilter = (type) => {
    const today = new Date();
    let from = "";
    let to = "";

    switch (type) {
      case "7days":
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(today.getDate() - 7);
        from = sevenDaysAgo.toISOString().split("T")[0];
        to = today.toISOString().split("T")[0];
        break;
      case "30days":
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(today.getDate() - 30);
        from = thirtyDaysAgo.toISOString().split("T")[0];
        to = today.toISOString().split("T")[0];
        break;
      case "thisMonth":
        const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
        from = firstDay.toISOString().split("T")[0];
        to = today.toISOString().split("T")[0];
        break;
      case "all":
        from = "";
        to = "";
        break;
      default:
        return;
    }
    setDateFrom(from);
    setDateTo(to);
  };

  const clearAllFilters = () => {
    setDateFrom("");
    setDateTo("");
  };

  const handleCancelToken = async (tokenId, e) => {
    if (e) e.stopPropagation();
    if (!tokenId) return;
    if (!window.confirm("Are you sure you want to cancel your queue token?"))
      return;

    try {
      await API.put(`/queues/cancel/${tokenId}/`);
      fetchData();
    } catch (err) {
      console.error(err);
      alert("Could not cancel the token.");
    }
  };

  const handleCancelAppointment = async (appointment_id) => {
    if (!window.confirm("Are you sure you want to cancel this appointment?"))
      return;
    try {
      await API.put(`/appointments/cancel/${appointment_id}/`);
      fetchData();
    } catch (err) {
      console.error("Cancellation Error:", err);
      alert("Could not cancel the appointment.");
    }
  };

  const handleCheckIn = async (appointment_id) => {
    try {
      const res = await API.post(`/appointments/check-in/${appointment_id}/`);
      alert(`Checked in! Your token number is ${res.data.token_number}.`);
      fetchData();
    } catch (err) {
      console.error("Check-in Error:", err);
      alert(
        err.response?.data?.error || "Could not check in for this appointment.",
      );
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-800 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout
      role="patient"
      profile={profile}
      sidebarContent={
        <>
          {/* Original Sidebar - Fully Preserved */}
          <div className="p-6 border-b border-blue-700">
            <h1 className="text-xl font-bold">Smart Clinic</h1>
            <p className="text-blue-300 text-sm mt-1">Patient Portal</p>
          </div>

          <nav className="flex-1 p-4 space-y-2">
            <button
              onClick={() => setActiveTab("appointments")}
              className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === "appointments" ? "bg-blue-700 text-white" : "text-blue-300 hover:bg-blue-800"}`}
            >
              🗓️ Appointments
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === "history" ? "bg-blue-700 text-white" : "text-blue-300 hover:bg-blue-800"}`}
            >
              📜 Visit History
            </button>
            <button
              onClick={() => setActiveTab("prescriptions")}
              className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === "prescriptions" ? "bg-blue-700 text-white" : "text-blue-300 hover:bg-blue-800"}`}
            >
              💊 Prescriptions
            </button>
            <button
              onClick={() => setActiveTab("queue")}
              className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === "queue" ? "bg-blue-700 text-white" : "text-blue-300 hover:bg-blue-800"}`}
            >
              🎫 My Queue Token
            </button>
            <button
              onClick={() => setActiveTab("billing")}
              className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === "billing" ? "bg-blue-700 text-white" : "text-blue-300 hover:bg-blue-800"}`}
            >
              💳 Self Payment Portal
            </button>
            <button
              onClick={() => setActiveTab("payments")}
              className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === "payments" ? "bg-blue-700 text-white" : "text-blue-300 hover:bg-blue-800"}`}
            >
              💰 Payment History
            </button>

            <button
              onClick={() => navigate("/book-appointment")}
              className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 bg-green-700 text-white hover:bg-green-800 mt-4"
            >
              ➕ Book Appointment
            </button>
          </nav>

          <div
            className="p-4 border-t border-blue-700 relative"
            ref={profileRef}
          >
            {showProfile && (
              <div className="absolute bottom-20 left-4 right-4 bg-white rounded-xl shadow-xl overflow-hidden z-50">
                <div className="bg-blue-800 p-4 flex items-center gap-3">
                  <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-xl">
                    {username ? username[0].toUpperCase() : "U"}
                  </div>
                  <div>
                    <p className="text-white font-bold text-sm">
                      {profile?.username}
                    </p>
                    <p className="text-blue-300 text-xs capitalize">
                      {profile?.role}
                    </p>
                  </div>
                </div>
                <div className="p-3 space-y-2">
                  <div className="flex items-center gap-2 text-gray-600 text-sm">
                    <span>📧</span>
                    <span className="truncate">{profile?.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600 text-sm">
                    <span>👤</span>
                    <span className="capitalize">{profile?.role}</span>
                  </div>
                </div>
                <div className="border-t border-gray-100 p-2">
                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg transition text-sm font-semibold flex items-center gap-2"
                  >
                    🚪 Logout
                  </button>
                </div>
              </div>
            )}
            <button
              onClick={() => setShowProfile(!showProfile)}
              className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-blue-800 transition"
            >
              <div className="w-9 h-9 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                {username ? username[0].toUpperCase() : "U"}
              </div>
              <div className="text-left overflow-hidden">
                <p className="text-white font-semibold text-sm truncate">
                  {username}
                </p>
                <p className="text-blue-300 text-xs">Patient</p>
              </div>
            </button>
          </div>
        </>
      }
    >
      {/* ==================== MAIN CONTENT (Responsive) ==================== */}
      <div className="flex justify-between items-start mb-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">
            Welcome back, {username}!
          </h2>
          <p className="text-gray-500 mt-1">Here's your health summary</p>
        </div>
      </div>

      <div
        className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold mb-6 shadow-sm border ${connected ? "bg-green-50 text-green-700 border-green-200" : "bg-red-50 text-red-700 border-red-200"}`}
      >
        <span
          className={`w-2.5 h-2.5 rounded-full ${connected ? "bg-green-500 animate-pulse" : "bg-red-500"}`}
        ></span>
        {connected ? "Live Connected" : "Reconnecting..."}
      </div>

      {/* Responsive Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-blue-50 rounded-xl shadow-sm p-6 border-l-4 border-blue-500">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">Total Appointments</p>
              <p className="text-3xl font-bold text-blue-800 mt-1">
                {appointments.length}
              </p>
            </div>
            <span className="text-4xl">🗓️</span>
          </div>
        </div>

        <div className="bg-emerald-50 rounded-xl shadow-sm p-6 border-l-4 border-emerald-500">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">Active Services</p>
              <p className="text-3xl font-bold text-emerald-800 mt-1">
                {appointments.length + prescriptions.length}
              </p>
            </div>
            <span className="text-4xl">🧾</span>
          </div>
        </div>

        <div className="bg-purple-50 rounded-xl shadow-sm p-6 border-l-4 border-purple-500">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">Queue Status</p>
              <p className="text-3xl font-bold text-purple-800 mt-1 capitalize">
                {tokens.length > 0 ? `${tokens.length} Active` : "None"}
              </p>
            </div>
            <span className="text-4xl">🎫</span>
          </div>
        </div>
      </div>

      {/* All Original Content Below - Fully Preserved */}
      {tokens.length > 0 &&
        tokens.map(
          (t) =>
            t.status !== "cancelled" && (
              <div
                key={t.id}
                className="bg-gradient-to-r from-blue-800 to-blue-600 text-white rounded-xl p-6 mb-4 shadow-md"
              >
                <div className="flex justify-between items-start mb-4">
                  <h3 className="text-lg font-bold">
                    🎫 Active Queue Token (Dr. {t.doctor_name || "Specialist"})
                  </h3>
                  <button
                    onClick={(e) => handleCancelToken(t.id, e)}
                    className="bg-red-500 hover:bg-red-600 text-white text-xs px-3 py-1 rounded-lg transition font-semibold"
                  >
                    Cancel Token
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-blue-700 rounded-lg p-4 text-center">
                    <p className="text-blue-200 text-xs mb-1">Token Number</p>
                    <p className="text-3xl font-bold">{t.token_number}</p>
                  </div>
                  <div className="bg-blue-700 rounded-lg p-4 text-center">
                    <p className="text-blue-200 text-xs mb-1">Status</p>
                    <p className="text-2xl font-bold capitalize">{t.status}</p>
                  </div>
                  <div className="bg-blue-700 rounded-lg p-4 text-center">
                    <p className="text-blue-200 text-xs mb-1">Est. Wait Time</p>
                    <p className="text-2xl font-bold">{t.ect_minutes} mins</p>
                  </div>
                </div>
              </div>
            ),
        )}

      {activeTab === "history" && (
        <PatientVisitHistory
          isStaff={false}
          onViewPrescription={handleOpenPrescription}
        />
      )}

      {activeTab === "appointments" && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-6">
            My Appointments
          </h3>
          {appointments.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-6xl mb-4">📅</p>
              <p className="text-gray-500 text-lg font-semibold">
                No appointments yet
              </p>
              <p className="text-gray-400 text-sm mt-2">
                Click "Book Appointment" from the sidebar
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {appointments.map((apt) => (
                <div
                  key={apt.id}
                  className={`rounded-xl p-4 hover:shadow-md transition border-l-4
                                ${apt.status === "confirmed" ? "border-green-500 bg-green-50" : ""}
                                ${apt.status === "pending" ? "border-yellow-500 bg-yellow-50" : ""}
                                ${apt.status === "cancelled" ? "border-red-500 bg-red-50" : ""}
                                ${apt.status === "completed" ? "border-blue-500 bg-blue-50" : ""}`}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-gray-800">
                        Appointment #{apt.id}
                      </p>
                      <p className="text-gray-500 text-sm mt-1">
                        🩺 {apt.doctor_name}
                      </p>
                      <p className="text-gray-500 text-sm">
                        🤒 {apt.symptoms || "No symptoms noted"}
                      </p>
                      <p className="text-gray-500 text-sm">
                        📅{" "}
                        {apt.slot_date && apt.slot_date !== "Walk-in"
                          ? new Date(apt.slot_date).toLocaleDateString()
                          : new Date(apt.created_at).toLocaleDateString()}
                      </p>
                      {apt.queue_token && (
                        <p className="text-blue-700 text-sm font-bold mt-2">
                          🎫 Token {apt.queue_token.token_number} —{" "}
                          <span className="capitalize">
                            {apt.queue_token.status}
                          </span>{" "}
                          (Est. wait: {apt.queue_token.ect_minutes} min)
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-3">
                      <span
                        className={`px-4 py-1 rounded-full text-sm font-semibold capitalize
                            ${apt.status === "confirmed" ? "bg-green-100 text-green-700" : ""}
                            ${apt.status === "pending" ? "bg-yellow-100 text-yellow-700" : ""}
                            ${apt.status === "cancelled" ? "bg-red-100 text-red-700" : ""}
                            ${apt.status === "completed" ? "bg-blue-100 text-blue-700" : ""}`}
                      >
                        {apt.status}
                      </span>

                      <div className="flex gap-2">
                        {apt.status === "confirmed" && !apt.queue_token && (
                          <button
                            onClick={() => handleCheckIn(apt.id)}
                            className="text-[10px] uppercase tracking-wider font-bold text-white bg-blue-600 hover:bg-blue-700 px-3 py-1 rounded-lg transition-all shadow-sm"
                          >
                            ✅ Check In
                          </button>
                        )}

                        {(apt.status === "pending" ||
                          apt.status === "confirmed") && (
                          <button
                            onClick={() => handleCancelAppointment(apt.id)}
                            className="text-[10px] uppercase tracking-wider font-bold text-red-600 hover:bg-red-100 border border-red-200 px-3 py-1 rounded-lg transition-all"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {/* Self-Service Payment Portal - Updated */}
      {activeTab === "billing" && (
        <div className="bg-white rounded-xl shadow-sm p-6 max-w-xl mx-auto border border-gray-100">
          <div className="mb-6 text-center">
            <h3 className="text-xl font-bold text-gray-800">
              Self-Service Payment Portal
            </h3>
            <p className="text-sm text-gray-500 mt-1">
              Select a category and enter your processing details manually
            </p>
          </div>

          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider">
                Payment Category
              </label>
              <select
                value={manualCategory}
                onChange={(e) => setManualCategory(e.target.value)}
                className="w-full text-sm border border-gray-300 rounded-xl p-3 bg-white"
              >
                <option value="Appointment Consultation Fee">
                  🩺 Appointment Consultation Fee
                </option>
                <option value="Pharmacy & Prescription Pack">
                  💊 Pharmacy & Prescription Pack
                </option>
                <option value="Physical Token Issuance Slip">
                  🎫 Physical Token Issuance Slip
                </option>
                <option value="Lab Report & Diagnostic Test">
                  🔬 Lab Report & Diagnostic Test
                </option>
                <option value="Emergency Care & Miscellaneous">
                  🚨 Emergency Care & Miscellaneous
                </option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider">
                Amount to Pay (Rs.)
              </label>
              <div className="relative">
                <span className="absolute left-4 top-3.5 text-gray-400 font-bold text-sm">
                  Rs.
                </span>
                <input
                  type="number"
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  placeholder="0.00"
                  min="1"
                  className="w-full text-sm border border-gray-300 rounded-xl p-3 pl-12"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={handleManualPaymentSubmit}
                disabled={paymentLoading}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm uppercase tracking-wider py-3.5 rounded-xl transition disabled:opacity-70"
              >
                {paymentLoading
                  ? "Processing..."
                  : "Proceed to Digital Payment Gateway 💳"}
              </button>
            </div>

            {paymentError && (
              <p className="text-red-600 text-center mt-4">{paymentError}</p>
            )}
          </div>
        </div>
      )}

      {/* Prescriptions Filtering Management layout */}
      {activeTab === "prescriptions" && (
        <div className="bg-white rounded-2xl shadow-sm p-8">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-2xl font-bold text-gray-800">
              My Prescriptions
            </h3>
            <p className="text-emerald-600 font-medium">
              Showing {filteredPrescriptions.length} of {prescriptions.length}{" "}
              entries
            </p>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 mb-8">
            <p className="text-gray-500 text-sm font-semibold uppercase tracking-wider mb-4">
              Filter Data Matrix
            </p>
            <div className="flex flex-wrap gap-2 mb-6">
              <button
                onClick={() => applyQuickFilter("7days")}
                className="px-4 py-2 bg-white border border-gray-300 hover:border-emerald-500 rounded-lg text-sm font-medium transition"
              >
                Last 7 Days
              </button>
              <button
                onClick={() => applyQuickFilter("30days")}
                className="px-4 py-2 bg-white border border-gray-300 hover:border-emerald-500 rounded-lg text-sm font-medium transition"
              >
                Last 30 Days
              </button>
              <button
                onClick={() => applyQuickFilter("thisMonth")}
                className="px-4 py-2 bg-white border border-gray-300 hover:border-emerald-500 rounded-lg text-sm font-medium transition"
              >
                This Month
              </button>
              <button
                onClick={() => applyQuickFilter("all")}
                className="px-4 py-2 bg-white border border-gray-300 hover:border-emerald-500 rounded-lg text-sm font-medium transition"
              >
                All Time
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-gray-600 text-xs font-medium mb-1 block">
                  From Date
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-gray-600 text-xs font-medium mb-1 block">
                  To Date
                </label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            {(dateFrom || dateTo) && (
              <button
                onClick={clearAllFilters}
                className="mt-4 text-sm text-emerald-600 hover:text-emerald-700 font-medium"
              >
                Clear all filters
              </button>
            )}
          </div>

          <div className="space-y-4">
            {filteredPrescriptions.length === 0 ? (
              <div className="text-center py-16 bg-gray-50 rounded-2xl">
                <p className="text-6xl mb-4">📋</p>
                <p className="text-xl font-semibold text-gray-700">
                  No prescriptions found
                </p>
              </div>
            ) : (
              filteredPrescriptions.map((p) => (
                <div
                  key={p.id}
                  className="bg-white border border-gray-200 rounded-2xl p-6 hover:shadow-md transition-all duration-200 flex items-center justify-between"
                >
                  <div>
                    <span className="bg-emerald-100 text-emerald-700 text-sm font-bold px-3 py-1 rounded-full">
                      Rx #{String(p.id).padStart(5, "0")}
                    </span>
                    <p className="text-gray-500 text-sm mt-1">
                      {new Date(p.issued_at).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedPrescription(p)}
                    className="border border-emerald-600 text-emerald-700 hover:bg-emerald-50 px-6 py-3 rounded-xl text-sm font-medium transition"
                  >
                    View Detail
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Queue Tokens Standard Standalone Status Tracker Panel */}
      {activeTab === "queue" && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-6">
            My Queue Tokens
          </h3>
          {tokens.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {tokens.map((t) => (
                <div
                  key={t.id}
                  className="bg-blue-50 rounded-xl p-8 border border-blue-100 text-center"
                >
                  <p className="text-blue-800 font-bold text-6xl mb-4">
                    {t.token_number}
                  </p>
                  <p className="text-gray-600 mb-2">
                    Doctor:{" "}
                    <span className="font-semibold">
                      {t.doctor_name || "Specialist"}
                    </span>
                  </p>
                  <p className="text-gray-600 mb-2">
                    Status:{" "}
                    <span className="font-semibold capitalize">{t.status}</span>
                  </p>
                  <p className="text-gray-600 mb-6">
                    Est. Wait:{" "}
                    <span className="font-semibold text-blue-800">
                      {t.ect_minutes} minutes
                    </span>
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-6xl mb-4">🎫</p>
              <p className="text-gray-500 text-lg font-semibold">
                No active token in queue
              </p>
            </div>
          )}
        </div>
      )}

      {/* Payment History Tab */}
      {activeTab === "payments" && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-gray-800">
              My Payment History
            </h3>
            <button
              onClick={fetchPayments}
              className="text-blue-600 hover:text-blue-700"
            >
              ↻ Refresh
            </button>
          </div>

          {payments.length === 0 ? (
            <div className="text-center py-16 bg-gray-50 rounded-2xl">
              <p className="text-6xl mb-4">💳</p>
              <p className="text-xl font-semibold text-gray-700">
                No payments yet
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="border border-gray-200 rounded-2xl p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4"
                >
                  <div>
                    <p className="font-semibold text-lg">
                      Payment #{payment.id}
                    </p>
                    <p className="text-sm text-gray-500">
                      {new Date(payment.created_at).toLocaleDateString(
                        "en-US",
                        { year: "numeric", month: "long", day: "numeric" },
                      )}
                    </p>
                    {payment.transaction_id && (
                      <p className="text-xs text-gray-400">
                        Txn: {payment.transaction_id}
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="text-2xl font-bold text-emerald-600">
                      Rs. {parseFloat(payment.amount).toFixed(2)}
                    </p>
                    <span
                      className={`inline-block px-4 py-1 rounded-full text-sm font-semibold mt-2 ${payment.status === "Completed" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}
                    >
                      {payment.status}
                    </span>
                    {payment.status === "Completed" && (
                      <button
                        onClick={() => downloadReceipt(payment)}
                        className="mt-3 block text-blue-600 hover:text-blue-700 text-sm font-medium"
                      >
                        ⬇️ Download PDF Receipt
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {selectedPrescription && (
        <PrescriptionDetailModal
          prescription={selectedPrescription}
          onClose={() => setSelectedPrescription(null)}
          role="patient"
        />
      )}

      {isPaymentModalOpen && (
        <PaymentModal
          isOpen={isPaymentModalOpen}
          onClose={() => {
            setIsPaymentModalOpen(false);
            setPaymentAppointment(null);
            setPaymentError("");
            fetchData();
          }}
          appointment={paymentAppointment}
        />
      )}
    </DashboardLayout>
  );
}

export default PatientDashboard;
