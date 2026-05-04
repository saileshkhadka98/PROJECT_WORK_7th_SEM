import NotificationBell from "../components/NotificationBell";
import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import useQueueSocket from "../services/useQueueSocket";
import PrescriptionDetailModal from "../components/PrescriptionDetailModal";
import PatientVisitHistory from "../components/PatientVisitHistory";

function PatientDashboard() {
  const navigate = useNavigate();
  const username = localStorage.getItem("username");
  const userId = localStorage.getItem("user_id");

  // Updated state to handle multiple tokens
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

  // --- 1. DATA FETCHING LOGIC ---
  const fetchData = useCallback(async () => {
    try {
      const [tokenRes, aptRes, presRes, profileRes] = await Promise.allSettled([
        API.get("/queues/my-token/"),
        API.get("/appointments/patient-appointments/"),
        API.get("/medical/patient-prescriptions/"),
        API.get("/auth/me/"),
      ]);

      // Logic updated to support multiple tokens and specific appointment dates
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
      setLoading(false);
    }
  }, []);

  // --- 2. WEBSOCKET INTEGRATION ---
const { queueData, connected } = useQueueSocket(username, "notifications"); 

useEffect(() => {
    fetchData();
}, [fetchData]);

// Listen for real-time updates from WebSocket
useEffect(() => {
    if (queueData && (queueData.type === 'token_notification' || queueData.message === 'REFRESH_DASHBOARD')) {
        console.log("⚡ Live Token Update Received! Refreshing dashboard...");
        fetchData();
    }
}, [queueData, fetchData]);

// Also listen to manual sync events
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

  // This function allows the "View Rx" button in History to work[cite: 1]
  const handleOpenPrescription = async (id) => {
    try {
      // First check if we already have the prescription in our local list to save a network call
      const existing = prescriptions.find(p => p.id === id);
      if (existing) {
        setSelectedPrescription(existing);
      } else {
        // Otherwise fetch the specific details from the backend[cite: 1]
        const res = await API.get(`/medical/prescriptions/${id}/`);
        setSelectedPrescription(res.data);
      }
    } catch (err) {
      console.error("Error loading prescription details:", err);
    }
  };

  // --- 4. EVENT HANDLERS ---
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
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar - UNCHANGED */}
      <div className="w-64 bg-blue-900 text-white flex flex-col min-h-screen fixed">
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

          {/* <--- ADDED: Visit History Sidebar Button[cite: 1] */}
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
            onClick={() => navigate("/book-appointment")}
            className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 bg-green-700 text-white hover:bg-green-800 mt-4"
          >
            ➕ Book Appointment
          </button>
        </nav>

        <div className="p-4 border-t border-blue-700 relative" ref={profileRef}>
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
      </div>

      {/* Main Content */}
      <div className="ml-64 flex-1 p-8">
        {/* Header Section with Bell */}
        <div className="flex justify-between items-start mb-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">
              Welcome back, {username}!
            </h2>
            <p className="text-gray-500 mt-1">Here's your health summary</p>
          </div>

          <div className="mt-1">
            {profile?.id && <NotificationBell userId={profile.id} />}
          </div>
        </div>

        {/* Connection Status - UNCHANGED */}
        <div
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold mb-6 shadow-sm border
                      ${
                        connected
                          ? "bg-green-50 text-green-700 border-green-200"
                          : "bg-red-50 text-red-700 border-red-200"
                      }
                      `}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${connected ? "bg-green-500 animate-pulse" : "bg-red-500"}`}
          ></span>
          {connected ? "Live Connected" : "Reconnecting..."}
        </div>

        {/* Stats Cards - UNCHANGED */}
        <div className="grid grid-cols-3 gap-6 mb-8">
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
          <div className="bg-green-50 rounded-xl shadow-sm p-6 border-l-4 border-green-500">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-gray-500 text-sm">Prescriptions</p>
                <p className="text-3xl font-bold text-green-800 mt-1">
                  {prescriptions.length}
                </p>
              </div>
              <span className="text-4xl">💊</span>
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

        {/* Active Token Banners - UPDATED FOR MULTIPLE TOKENS */}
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
                      🎫 Active Queue Token (Dr. {t.doctor_name || "Specialist"}
                      )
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
                      <p className="text-2xl font-bold capitalize">
                        {t.status}
                      </p>
                    </div>
                    <div className="bg-blue-700 rounded-lg p-4 text-center">
                      <p className="text-blue-200 text-xs mb-1">
                        Est. Wait Time
                      </p>
                      <p className="text-2xl font-bold">{t.ect_minutes} mins</p>
                    </div>
                  </div>
                </div>
              ),
          )}

        {/* <--- ADDED: Visit History Tab Rendering[cite: 1] */}
        {activeTab === "history" && (
          <PatientVisitHistory 
            isStaff={false} 
            onViewPrescription={handleOpenPrescription} 
          />
        )}  

        {/* Appointments Tab - UPDATED DATE LOGIC */}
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
                                        ${apt.status === "completed" ? "border-blue-500 bg-blue-50" : ""}
                                    `}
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
                        {/* Display appointment date instead of creation timestamp */}
                        <p className="text-gray-500 text-sm">
                          📅{" "}
                          {apt.slot_date && apt.slot_date !== "Walk-in"
                            ? new Date(apt.slot_date).toLocaleDateString()
                            : new Date(apt.created_at).toLocaleDateString()
                          }
                         </p>
                      </div>
                      <div className="flex flex-col items-end gap-3">
                        <span
                          className={`px-4 py-1 rounded-full text-sm font-semibold capitalize
                            ${apt.status === "confirmed" ? "bg-green-100 text-green-700" : ""}
                            ${apt.status === "pending" ? "bg-yellow-100 text-yellow-700" : ""}
                            ${apt.status === "cancelled" ? "bg-red-100 text-red-700" : ""}
                            ${apt.status === "completed" ? "bg-blue-100 text-blue-700" : ""}
                         `}
                        >
                          {apt.status}
                        </span>

                        {(apt.status === "pending" ||
                          apt.status === "confirmed") && (
                          <button
                            onClick={() => handleCancelAppointment(apt.id)}
                            className="text-[10px] uppercase tracking-wider font-bold text-red-600 hover:bg-red-100 border border-red-200 px-3 py-1 rounded-lg transition-all"
                          >
                            Cancel Appointment
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Prescriptions Tab - UNCHANGED */}
        {activeTab === "prescriptions" && (
          <div className="bg-white rounded-2xl shadow-sm p-8">
            <div className="flex justify-between items-center mb-8">
              <h3 className="text-2xl font-bold text-gray-800">
                My Prescriptions
              </h3>
              <p className="text-emerald-600 font-medium">
                Showing {filteredPrescriptions.length} of {prescriptions.length}{" "}
                prescriptions
              </p>
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 mb-8">
              <p className="text-gray-500 text-sm font-semibold uppercase tracking-wider mb-4">
                Filter Prescriptions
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
                  <p className="text-gray-500 mt-2">
                    {prescriptions.length > 0
                      ? "Try changing your filters"
                      : "Your prescriptions will appear here"}
                  </p>
                </div>
              ) : (
                filteredPrescriptions.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white border border-gray-200 rounded-2xl p-6 hover:shadow-md transition-all duration-200 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-6">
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

        {/* Modal - UNCHANGED */}
        {selectedPrescription && (
          <PrescriptionDetailModal
            prescription={selectedPrescription}
            onClose={() => setSelectedPrescription(null)}
            role="patient"
          />
        )}

        {/* Queue Token Tab - UPDATED FOR MULTIPLE TOKENS */}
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
                      <span className="font-semibold capitalize">
                        {t.status}
                      </span>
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
      </div>
    </div>
  );
}

export default PatientDashboard;