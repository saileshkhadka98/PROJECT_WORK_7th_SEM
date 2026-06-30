import NotificationBell from "../components/NotificationBell";
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import useQueueSocket from "../services/useQueueSocket";
import PrescriptionDetailModal from "../components/PrescriptionDetailModal";
import PatientVisitHistory from "../components/PatientVisitHistory";
import DashboardLayout from "../components/DashboardLayout"; // ← NEW IMPORT

function DoctorDashboard() {
  const navigate = useNavigate();
  const username = localStorage.getItem("username");

  // Original States - Fully Preserved
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("appointments");
  const [profile, setProfile] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [isAvailable, setIsAvailable] = useState(false);
  const [doctorId, setDoctorId] = useState(null);

  // Prescription filtering states
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [patientFilter, setPatientFilter] = useState("");
  const [filteredPrescriptions, setFilteredPrescriptions] = useState([]);

  const profileRef = useRef(null);
  const { queueData, connected } = useQueueSocket(doctorId, "queues");

  // Slots States
  const [slots, setSlots] = useState([]);
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [slotForm, setSlotForm] = useState({
    date: "",
    start_time: "",
    end_time: "",
    slot_duration: 15,
  });
  const [slotMessage, setSlotMessage] = useState("");
  const [slotError, setSlotError] = useState("");
  const [slotLoading, setSlotLoading] = useState(false);

  // NEW: Multi-select delete states
  const [selectedSlots, setSelectedSlots] = useState([]);

  // ==================== ALL ORIGINAL LOGIC (100% Unchanged) ====================
  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (queueData && Array.isArray(queueData)) {
      console.log("Doctor Queue Updated:", queueData);
    }
  }, [queueData]);

  useEffect(() => {
    if (doctorId) {
      console.log("✅ Doctor ID updated, Socket should connect to:", doctorId);
    }
  }, [doctorId]);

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
    if (patientFilter.trim()) {
      const searchTerm = patientFilter.toLowerCase().trim();
      result = result.filter((p) =>
        (p.patient_username || "").toLowerCase().includes(searchTerm),
      );
    }
    setFilteredPrescriptions(result);
  }, [prescriptions, dateFrom, dateTo, patientFilter]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfile(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchData = async () => {
    try {
      const profileRes = await API.get("/auth/me/");
      setProfile(profileRes.data);

      const doctorRes = await API.get("/auth/doctors-list/");

      const myDoctor = doctorRes.data.find(
        (d) =>
          d.user === profileRes.data.id ||
          d.id === profileRes.data.id ||
          d.username === profileRes.data.username,
      );

      if (myDoctor) {
        setIsAvailable(myDoctor.is_available);
        setDoctorId(myDoctor.id);
        console.log("✅ Doctor ID successfully set:", myDoctor.id);
      } else {
        console.warn("⚠️ Could not find matching doctor in list");
      }

      const [aptRes, presRes, slotsRes] = await Promise.all([
        API.get("/appointments/doctor-appointments/"),
        API.get("/medical/doctor-prescriptions/"),
        API.get("/appointments/my-slots/"),
      ]);

      setAppointments(aptRes.data);
      setPrescriptions(presRes.data);
      
      //  Filter out old slots (only show today and future)
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const filteredSlots = (slotsRes.data || []).filter(slot => {
        const slotDate = new Date(slot.date);
        return slotDate >= today;
      });

      setSlots(filteredSlots);
    } catch (err) {
      console.error("Data fetch error in Doctor Dashboard:", err);
      if (err.response?.status === 401) {
        console.error("❌ 401 Unauthorized - Please login again");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleSync = () => {
      console.log(
        "👨‍⚕️ Sync signal received: Refreshing dashboard components...",
      );
      fetchData();
    };
    window.addEventListener("syncDashboard", handleSync);
    return () => window.removeEventListener("syncDashboard", handleSync);
  }, []);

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
    setPatientFilter("");
  };

  const handleAvailability = async () => {
    try {
      await API.put("/auth/doctor-availability/", {
        is_available: !isAvailable,
      });
      setIsAvailable(!isAvailable);
    } catch (err) {
      console.error("Availability update error:", err);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const applyTimePreset = (preset) => {
    if (preset === "morning") {
      setSlotForm((prev) => ({
        ...prev,
        start_time: "09:00",
        end_time: "12:00",
      }));
    } else if (preset === "evening") {
      setSlotForm((prev) => ({
        ...prev,
        start_time: "16:00",
        end_time: "19:00",
      }));
    }
    setSlotError("");
  };

  const handleCreateSlotBlock = async (e) => {
    e.preventDefault();
    if (slotForm.end_time <= slotForm.start_time) {
      setSlotError("End time must be after start time");
      return;
    }
    if (!slotForm.slot_duration || Number(slotForm.slot_duration) < 5) {
      setSlotError("Slot duration must be at least 5 minutes");
      return;
    }
    setSlotLoading(true);
    setSlotError("");
    setSlotMessage("");
    try {
      const res = await API.post("/appointments/create-slot-block/", {
        date: slotForm.date,
        start_time: slotForm.start_time,
        end_time: slotForm.end_time,
        slot_duration: Number(slotForm.slot_duration),
      });

      const newSlots = res.data.slots || [];
      setSlots((prev) =>
        [...prev, ...newSlots].sort((a, b) => {
          if (a.date !== b.date) return a.date.localeCompare(b.date);
          return a.start_time.localeCompare(b.start_time);
        }),
      );

      const skippedNote =
        res.data.skipped && res.data.skipped.length > 0
          ? ` (${res.data.skipped.map((s) => s.reason).join("; ")})`
          : "";

      setSlotMessage(
        `${res.data.created_count} slot(s) created successfully! ✅${skippedNote}`,
      );
      setShowAddSlot(false);
      setSlotForm({
        date: "",
        start_time: "",
        end_time: "",
        slot_duration: 15,
      });
    } catch (err) {
      setSlotError(err.response?.data?.error || "Failed to create slots");
    } finally {
      setSlotLoading(false);
      setTimeout(() => {
        setSlotMessage("");
        setSlotError("");
      }, 6000);
    }
  };

  const handleCompleteAppointment = async (appointmentId) => {
    try {
      await API.put(`/appointments/complete/${appointmentId}/`);
      setAppointments((prev) => prev.filter((a) => a.id !== appointmentId));
    } catch (err) {
      console.error("Failed to complete appointment:", err);
    }
  };

  const handleDeleteSlot = async (slotId) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this time slot? This action cannot be undone.",
      )
    ) {
      return;
    }
    setSlotMessage("");
    setSlotError("");
    try {
      await API.delete(`/appointments/delete-slot/${slotId}/`);
      setSlots((prev) => prev.filter((s) => s.id !== slotId));
      setSlotMessage("Slot deleted successfully ✅");
    } catch (err) {
      setSlotError(err.response?.data?.error || "Failed to delete slot");
    }
    setTimeout(() => {
      setSlotMessage("");
      setSlotError("");
    }, 4000);
  };

// ==================== MULTI-DELETE FUNCTIONS ====================
  const toggleSlotSelection = (slotId) => {
    setSelectedSlots(prev =>
      prev.includes(slotId)
        ? prev.filter(id => id !== slotId)
        : [...prev, slotId]
    );
  };

  const toggleSelectAll = () => {
    const unbookedSlots = slots.filter(s => !s.is_booked);
    if (selectedSlots.length === unbookedSlots.length) {
      setSelectedSlots([]);
    } else {
      setSelectedSlots(unbookedSlots.map(s => s.id));
    }
  };

  const handleDeleteSelectedSlots = async () => {
    if (selectedSlots.length === 0) return;

    if (!window.confirm(`Delete ${selectedSlots.length} selected slot(s)? This cannot be undone.`)) {
      return;
    }

    let successCount = 0;

    for (const slotId of selectedSlots) {
      try {
        await API.delete(`/appointments/delete-slot/${slotId}/`);
        successCount++;
      } catch (err) {
        console.error(`Failed to delete slot ${slotId}`, err);
      }
    }

    setSlotMessage(`Successfully deleted ${successCount} slot(s)!`);
    setSelectedSlots([]);

    // Refresh data
    fetchData();

    // Auto clear message after 4 seconds
    setTimeout(() => {
      setSlotMessage("");
    }, 4000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout
      role="doctor"
      profile={profile}
      sidebarContent={
        <>
          {/* Original Sidebar - Fully Preserved */}
          <div className="p-6 border-b border-emerald-800">
            <h1 className="text-xl font-bold">Smart Clinic</h1>
            <p className="text-emerald-400 text-sm mt-1">Doctor Portal</p>
          </div>

          <nav className="flex-1 p-4 space-y-2">
            <button
              onClick={() => setActiveTab("appointments")}
              className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === "appointments" ? "bg-emerald-700 text-white" : "text-emerald-300 hover:bg-emerald-800"}`}
            >
              🗓️ My Schedule
            </button>
            <button
              onClick={() => setActiveTab("queue")}
              className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === "queue" ? "bg-emerald-700 text-white" : "text-emerald-300 hover:bg-emerald-800"}`}
            >
              🎫 Queue View
            </button>
            <button
              onClick={() => setActiveTab("prescriptions")}
              className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === "prescriptions" ? "bg-emerald-700 text-white" : "text-emerald-300 hover:bg-emerald-800"}`}
            >
              💊 Prescriptions
            </button>
            <button
              onClick={() => setActiveTab("slots")}
              className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === "slots" ? "bg-emerald-700 text-white" : "text-emerald-300 hover:bg-emerald-800"}`}
            >
              📅 My Slots
            </button>

            <div className="mt-4 px-4 py-3 bg-emerald-800 rounded-lg">
              <p className="text-emerald-400 text-xs mb-2">My Availability</p>
              <button
                onClick={handleAvailability}
                className={`w-full py-2 rounded-lg font-semibold text-sm transition ${isAvailable ? "bg-emerald-600 text-white hover:bg-emerald-700" : "bg-gray-600 text-white hover:bg-gray-700"}`}
              >
                {isAvailable ? "🟢 Available" : "🔴 Unavailable"}
              </button>
            </div>
          </nav>

          <div
            className="p-4 border-t border-emerald-800 relative"
            ref={profileRef}
          >
            {showProfile && (
              <div className="absolute bottom-20 left-4 right-4 bg-white rounded-xl shadow-xl overflow-hidden z-50">
                <div className="bg-emerald-800 p-4 flex items-center gap-3">
                  <div className="w-12 h-12 bg-emerald-600 rounded-full flex items-center justify-center text-white font-bold text-xl">
                    {username ? username[0].toUpperCase() : "D"}
                  </div>
                  <div>
                    <p className="text-white font-bold text-sm">
                      {profile?.username}
                    </p>
                    <p className="text-emerald-300 text-xs capitalize">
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
                    <span>🆔</span>
                    <span>
                      NMC:{" "}
                      <strong>
                        {profile?.nmc_registration_number || "Not Provided"}
                      </strong>
                    </span>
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
              className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-emerald-800 transition"
            >
              <div className="w-9 h-9 bg-emerald-600 rounded-full flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                {username ? username[0].toUpperCase() : "D"}
              </div>
              <div className="text-left overflow-hidden">
                <p className="text-white font-semibold text-sm truncate">
                  Dr. {username}
                </p>
                <p className="text-emerald-400 text-xs">Doctor</p>
              </div>
            </button>
          </div>
        </>
      }
    >
      {/* ==================== MAIN CONTENT (Responsive) ==================== */}
      <div className="mb-6 flex justify-between items-start">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">
            Welcome, Dr. {username}!
          </h2>
          <p className="text-gray-500 mt-1">Here's your clinic summary</p>
        </div>
      </div>

      <div
        className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-6 ${connected ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
      >
        <span
          className={`w-2 h-2 rounded-full ${connected ? "bg-green-500" : "bg-red-500"}`}
        ></span>
        {connected ? "Live Connected" : "Reconnecting..."}
      </div>

      {/* Responsive Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mb-8">
        <div className="bg-emerald-50 rounded-xl shadow-sm p-6 border-l-4 border-emerald-500">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">Today's Appointments</p>
              <p className="text-3xl font-bold text-emerald-800 mt-1">
                {appointments.length}
              </p>
            </div>
            <span className="text-4xl">🗓️</span>
          </div>
        </div>
        <div className="bg-blue-50 rounded-xl shadow-sm p-6 border-l-4 border-blue-500">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">Prescriptions Written</p>
              <p className="text-3xl font-bold text-blue-800 mt-1">
                {prescriptions.length}
              </p>
            </div>
            <span className="text-4xl">💊</span>
          </div>
        </div>
        <div className="bg-teal-50 rounded-xl shadow-sm p-6 border-l-4 border-teal-500">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">My Time Slots</p>
              <p className="text-3xl font-bold text-teal-800 mt-1">
                {slots.length}
              </p>
            </div>
            <span className="text-4xl">📅</span>
          </div>
        </div>
        <div
          className={`rounded-xl shadow-sm p-6 border-l-4 ${isAvailable ? "bg-emerald-50 border-emerald-500" : "bg-red-50 border-red-500"}`}
        >
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">My Status</p>
              <p
                className={`text-2xl font-bold mt-1 ${isAvailable ? "text-emerald-800" : "text-red-800"}`}
              >
                {isAvailable ? "Available" : "Unavailable"}
              </p>
            </div>
            <span className="text-4xl">{isAvailable ? "🟢" : "🔴"}</span>
          </div>
        </div>
      </div>

      {/* All Original Tabs - Fully Preserved */}
      {activeTab === "appointments" && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-6">
            Today's Schedule
          </h3>
          {appointments.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-6xl mb-4">🗓️</p>
              <p className="text-gray-500 text-lg font-semibold">
                No appointments today
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {appointments.map((apt) => (
                <div
                  key={apt.id}
                  className={`rounded-xl p-4 hover:shadow-md transition border-l-4 ${apt.status === "confirmed" ? "border-emerald-500 bg-emerald-50" : ""} ${apt.status === "pending" ? "border-yellow-500 bg-yellow-50" : ""} ${apt.status === "completed" ? "border-blue-500 bg-blue-50" : ""}`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold text-gray-800">
                        👤 {apt.patient_name}
                      </p>
                      <p className="text-gray-500 text-sm mt-1">
                        🕐 {apt.slot_time}
                      </p>
                      <p className="text-gray-500 text-sm">
                        🤒 {apt.symptoms || "No symptoms noted"}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span
                        className={`px-4 py-1 rounded-full text-sm font-semibold ${apt.status === "confirmed" ? "bg-emerald-100 text-emerald-700" : ""} ${apt.status === "pending" ? "bg-yellow-100 text-yellow-700" : ""} ${apt.status === "completed" ? "bg-blue-100 text-blue-700" : ""}`}
                      >
                        {apt.status}
                      </span>
                      {apt.status === "confirmed" && (
                        <div className="flex gap-2">
                          <button
                            onClick={() =>
                              navigate(`/write-prescription/${apt.id}`)
                            }
                            className="bg-emerald-700 text-white px-3 py-1 rounded-lg text-sm hover:bg-emerald-800 transition"
                          >
                            ✍️ Write Prescription
                          </button>
                          <button
                            onClick={() => handleCompleteAppointment(apt.id)}
                            className="bg-blue-700 text-white px-3 py-1 rounded-lg text-sm hover:bg-blue-800 transition"
                          >
                            ✅ Complete Appointment
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "queue" && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h3 className="text-lg font-bold text-gray-800 mb-6">Queue View</h3>
          {!queueData || queueData.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-6xl mb-4">🎫</p>
              <p className="text-gray-500 text-lg font-semibold">
                No patients in queue
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {queueData.map((item, index) => (
                <div
                  key={item.id}
                  className={`rounded-xl p-4 border-l-4 transition
                                        ${item.status === "serving" ? "border-emerald-500 bg-emerald-50" : "border-gray-200 bg-gray-50"}
                                    `}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="bg-emerald-800 text-white text-xs px-2 py-1 rounded-full font-bold">
                          #{index + 1}
                        </span>
                        <p className="font-semibold text-gray-800">
                          {item.token_number}
                        </p>
                        <p className="text-gray-600 text-sm">
                          {item.patient_name}
                        </p>
                        {item.status === "serving" && (
                          <button
                            onClick={() =>
                              item.appointment_id
                                ? navigate(
                                    `/write-prescription/${item.appointment_id}`,
                                  )
                                : navigate(
                                    `/write-prescription-walkin/${item.patient_id}`,
                                  )
                            }
                            className="bg-emerald-700 text-white px-3 py-1 rounded text-sm"
                          >
                            {" "}
                            Serve Patient{" "}
                          </button>
                        )}
                      </div>
                      <p className="text-gray-500 text-sm mt-1">
                        ⏱️ ECT: {item.ect_minutes} minutes
                      </p>
                      <p className="text-gray-500 text-sm capitalize">
                        🚨 Urgency: {item.urgency}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span
                        className={`px-4 py-1 rounded-full text-sm font-semibold
                                                    ${item.urgency === "emergency" ? "bg-red-100 text-red-700" : ""}
                                                    ${item.urgency === "appointment" ? "bg-blue-100 text-blue-700" : ""}
                                                    ${item.urgency === "normal" ? "bg-yellow-100 text-yellow-700" : ""}
                                                    ${item.urgency === "routine" ? "bg-gray-100 text-gray-700" : ""}
                                                `}
                      >
                        {item.urgency}
                      </span>
                      {item.status === "serving" && item.appointment_id && (
                        <button
                          onClick={() =>
                            navigate(
                              `/write-prescription/${item.appointment_id}`,
                            )
                          }
                          className="bg-emerald-700 text-white px-3 py-1 rounded-lg text-sm hover:bg-emerald-800 transition"
                        >
                          ✍️ Write Prescription
                        </button>
                      )}
                      {item.status === "serving" &&
                        !item.appointment_id &&
                        item.patient_id && (
                          <button
                            onClick={() =>
                              navigate(
                                `/write-prescription-walkin/${item.patient_id}`,
                              )
                            }
                            className="bg-emerald-700 text-white px-3 py-1 rounded-lg text-sm hover:bg-emerald-800 transition"
                          >
                            ✍️ Write Prescription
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

      {activeTab === "prescriptions" && (
        <div className="bg-white rounded-2xl shadow-sm p-8">
          <div className="flex justify-between items-center mb-8">
            <h3 className="text-2xl font-bold text-gray-800">
              Prescriptions History
            </h3>
            <p className="text-emerald-600 font-medium">
              Showing {filteredPrescriptions.length} of {prescriptions.length}{" "}
              prescriptions
            </p>
          </div>

          {/* Filters */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 mb-8">
            <p className="text-gray-500 text-sm font-semibold uppercase tracking-wider mb-4">
              Filter Patient History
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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-gray-600 text-xs font-medium mb-1 block">
                  From Date
                </label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-emerald-500 transition"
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
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-emerald-500 transition"
                />
              </div>
              <div>
                <label className="text-gray-600 text-xs font-medium mb-1 block">
                  Patient Username
                </label>
                <input
                  type="text"
                  value={patientFilter}
                  onChange={(e) => setPatientFilter(e.target.value)}
                  placeholder="Search patient..."
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-emerald-500 transition placeholder-gray-400"
                />
              </div>
            </div>

            {(dateFrom || dateTo || patientFilter) && (
              <button
                onClick={clearAllFilters}
                className="mt-4 text-sm text-emerald-600 hover:text-emerald-700 font-medium"
              >
                Clear all filters
              </button>
            )}
          </div>

          {/* Prescription List */}
          <div className="space-y-4">
            {filteredPrescriptions.length === 0 ? (
              <div className="text-center py-16 bg-gray-50 rounded-2xl">
                <p className="text-6xl mb-4">📋</p>
                <p className="text-xl font-semibold text-gray-700">
                  No prescriptions found
                </p>
                <p className="text-gray-500 mt-2">
                  {prescriptions.length > 0
                    ? "Try adjusting your filters"
                    : "Prescriptions you write will appear here"}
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
                    <div>
                      <p className="text-xl font-semibold text-gray-800">
                        👤 {p.patient_username || "Walk-in Patient"}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => setSelectedPrescription(p)}
                      className="border border-emerald-600 text-emerald-700 hover:bg-emerald-50 font-medium py-3 px-6 rounded-xl transition"
                    >
                      View Detail
                    </button>
                    <button
                      onClick={() => navigate(`/update-prescription/${p.id}`)}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-3 px-6 rounded-xl transition flex items-center justify-center gap-2"
                    >
                      ✏️ Edit / Follow-up
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ==================== UPDATED SLOTS TAB ==================== */}
      {activeTab === "slots" && (
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-bold text-gray-800">My Time Slots</h3>
              <p className="text-gray-500 text-sm mt-1">
                Manage your appointment slots for patients to book
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowAddSlot(true);
                  setSlotError("");
                  setSlotMessage("");
                }}
                className="bg-emerald-700 text-white px-5 py-2.5 rounded-lg hover:bg-emerald-800 transition font-semibold flex items-center gap-2"
              >
                + Add Slot
              </button>

              {selectedSlots.length > 0 && (
                <button
                  onClick={handleDeleteSelectedSlots}
                  className="bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-lg font-semibold flex items-center gap-2 transition"
                >
                  🗑️ Delete Selected ({selectedSlots.length})
                </button>
              )}
            </div>
          </div>

          {/* Select All */}
          {slots.length > 0 && (
            <div className="flex items-center gap-2 mb-4 px-1">
              <input
                type="checkbox"
                checked={selectedSlots.length === slots.filter(s => !s.is_booked).length}
                onChange={toggleSelectAll}
                className="w-5 h-5 accent-emerald-600 cursor-pointer"
              />
              <span className="text-sm text-gray-600 font-medium">Select All Unbooked Slots</span>
            </div>
          )}

          {slotMessage && (
            <div className="bg-green-100 text-green-700 p-4 rounded-lg mb-6 text-sm font-semibold">
              {slotMessage}
            </div>
          )}
          {slotError && (
            <div className="bg-red-100 text-red-700 p-4 rounded-lg mb-6 text-sm font-semibold">
              {slotError}
            </div>
          )}

          {slots.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-6xl mb-4">📅</p>
              <p className="text-gray-500 text-lg font-semibold">No time slots yet</p>
              <p className="text-gray-400 text-sm mt-2">Click "Add Slot" to create your first appointment slot</p>
            </div>
          ) : (
            <div className="space-y-3">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className={`rounded-xl p-5 border-l-4 flex justify-between items-center transition-all
                              ${slot.is_booked ? "border-blue-400 bg-blue-50" : "border-emerald-400 bg-emerald-50"}`}
                >
                  <div className="flex items-center gap-4">
                    <input
                      type="checkbox"
                      checked={selectedSlots.includes(slot.id)}
                      onChange={() => toggleSlotSelection(slot.id)}
                      disabled={slot.is_booked}
                      className="w-5 h-5 accent-emerald-600 cursor-pointer"
                    />
                    <div>
                      <div className="flex items-center gap-4 flex-wrap">
                        <p className="font-bold text-gray-800">
                          📆 {new Date(slot.date).toLocaleDateString("en-US", {
                            weekday: "short", year: "numeric", month: "short", day: "numeric"
                          })}
                        </p>
                        <p className="text-gray-600 font-semibold">
                          🕐 {slot.start_time.slice(0, 5)} — {slot.end_time.slice(0, 5)}
                        </p>
                        <span className={`px-4 py-1 rounded-full text-xs font-bold
                          ${slot.is_booked ? "bg-blue-200 text-blue-800" : "bg-emerald-200 text-emerald-800"}`}>
                          {slot.is_booked ? "🔒 Booked" : "✅ Available"}
                        </span>
                      </div>
                      {slot.is_booked && (
                        <p className="text-xs text-blue-600 mt-2">A patient has already booked this slot</p>
                      )}
                    </div>
                  </div>

                  {!slot.is_booked && (
                    <button
                      onClick={() => handleDeleteSlot(slot.id)}
                      className="bg-red-100 hover:bg-red-200 text-red-700 px-5 py-2.5 rounded-lg text-sm font-semibold transition flex items-center gap-2"
                    >
                      🗑️ Delete
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Original Modals */}
      {selectedPrescription && (
        <PrescriptionDetailModal
          prescription={selectedPrescription}
          onClose={() => setSelectedPrescription(null)}
          role="doctor"
        />
      )}

      {showAddSlot && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all">
          <div className="bg-white rounded-xl shadow-xl p-8 w-full max-w-md">
            <h3 className="text-xl font-bold text-gray-800 mb-1">
              Add New Time Slot
            </h3>
            <p className="text-gray-500 text-sm mb-8">
              Create a slot for patients to book appointments with you
            </p>

            {slotError && (
              <div className="bg-red-100 text-red-700 p-4 rounded-lg mb-6 text-sm font-semibold">
                ⚠️ {slotError}
              </div>
            )}

            <form onSubmit={handleCreateSlotBlock}>
              <div className="mb-6">
                <label className="block text-gray-700 mb-2 text-sm font-semibold">
                  Date
                </label>
                <input
                  type="date"
                  value={slotForm.date}
                  onChange={(e) =>
                    setSlotForm({ ...slotForm, date: e.target.value })
                  }
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-emerald-500"
                  min={new Date().toISOString().split("T")[0]}
                  required
                />
              </div>

              {/* Quick presets */}
              <div className="mb-6">
                <label className="block text-gray-700 mb-2 text-sm font-semibold">
                  Quick Presets
                </label>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => applyTimePreset("morning")}
                    className="flex-1 border-2 border-emerald-200 hover:border-emerald-500 rounded-lg py-2.5 text-sm font-semibold text-emerald-700 transition"
                  >
                    ☀️ Morning (09:00–12:00)
                  </button>
                  <button
                    type="button"
                    onClick={() => applyTimePreset("evening")}
                    className="flex-1 border-2 border-emerald-200 hover:border-emerald-500 rounded-lg py-2.5 text-sm font-semibold text-emerald-700 transition"
                  >
                    🌙 Evening (16:00–19:00)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="block text-gray-700 mb-2 text-sm font-semibold">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={slotForm.start_time}
                    onChange={(e) =>
                      setSlotForm({ ...slotForm, start_time: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-gray-700 mb-2 text-sm font-semibold">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={slotForm.end_time}
                    onChange={(e) =>
                      setSlotForm({ ...slotForm, end_time: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              {slotForm.start_time &&
                slotForm.end_time &&
                slotForm.end_time <= slotForm.start_time && (
                  <p className="text-red-500 text-xs mb-4">
                    ⚠️ End time must be after start time
                  </p>
                )}

              <div className="mb-8">
                <label className="block text-gray-700 mb-2 text-sm font-semibold">
                  Slot Duration (minutes)
                </label>
                <select
                  value={slotForm.slot_duration}
                  onChange={(e) =>
                    setSlotForm({ ...slotForm, slot_duration: e.target.value })
                  }
                  className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-emerald-500"
                >
                  <option value={10}>10 minutes</option>
                  <option value={15}>15 minutes</option>
                  <option value={20}>20 minutes</option>
                  <option value={30}>30 minutes</option>
                </select>
                {slotForm.start_time &&
                  slotForm.end_time &&
                  slotForm.end_time > slotForm.start_time && (
                    <p className="text-gray-500 text-xs mt-2">
                      This will generate approximately{" "}
                      {Math.floor(
                        (new Date(`2000-01-01T${slotForm.end_time}`) -
                          new Date(`2000-01-01T${slotForm.start_time}`)) /
                          60000 /
                          Number(slotForm.slot_duration),
                      )}{" "}
                      slot(s).
                    </p>
                  )}
              </div>

              <div className="flex gap-4">
                <button
                  type="submit"
                  disabled={
                    slotLoading ||
                    (slotForm.start_time &&
                      slotForm.end_time &&
                      slotForm.end_time <= slotForm.start_time)
                  }
                  className="flex-1 bg-emerald-700 text-white py-3 rounded-lg hover:bg-emerald-800 transition font-semibold disabled:opacity-50"
                >
                  {slotLoading ? "Generating Slots..." : "Generate Slots"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddSlot(false);
                    setSlotForm({
                      date: "",
                      start_time: "",
                      end_time: "",
                      slot_duration: 15,
                    });
                    setSlotError("");
                  }}
                  className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-lg hover:bg-gray-300 transition font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export default DoctorDashboard;
