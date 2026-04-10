import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import useQueueSocket from "../services/useQueueSocket";

function PatientDashboard() {
  const navigate = useNavigate();
  const username = localStorage.getItem("username");
  const [token, setToken] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("appointments");
  const [profile, setProfile] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [doctorId, setDoctorId] = useState(null);
  const profileRef = useRef(null);

 // Connect using username and the 'notifications' type
  const { queueData, connected } = useQueueSocket(username, 'notifications');

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfile(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Listen for the "Ping" from the server to auto-refresh
useEffect(() => {
  if (!queueData) return;

  // 1. Handle Notifications (Refresh everything)
  if (queueData.type === 'token_notification') {
    console.log("Live Update Received: Fetching new data...");
    fetchData();
  } 
  
  // 2. Handle Standard Queue Updates (Smooth internal update)
  else if (Array.isArray(queueData) && token) {
    const updatedToken = queueData.find((q) => q.id === token.id);
    if (updatedToken) {
      // Only update if the data is actually different to avoid extra renders
      if (updatedToken.status !== token.status || updatedToken.ect_minutes !== token.ect_minutes) {
        setToken((prev) => ({
          ...prev,
          ect_minutes: updatedToken.ect_minutes,
          status: updatedToken.status,
        }));
      }
    }
  }
  // IMPORTANT: Remove 'token' from dependencies to stop the loop!
}, [queueData]);

  const fetchData = async () => {
    try {
      const tokenRes = await API.get("/queues/my-token/");
      if (tokenRes.data && tokenRes.data.token_number) {
        setToken(tokenRes.data);
        setDoctorId(tokenRes.data.doctor);
      }
      else {
        setToken(null); // Clear token if response is empty or invalid
        setDoctorId(null);
      }
    } catch (err) {
      console.error(err);
      setToken(null); // Clear token on error to avoid stale data
    }
    try {
      const aptRes = await API.get("/appointments/patient-appointments/");
      setAppointments(aptRes.data);
    } catch (err) {
      console.error(err);
    }
    try {
      const presRes = await API.get("/medical/patient-prescriptions/");
      setPrescriptions(presRes.data);
    } catch (err) {
      console.error(err);
    }
    try {
      const profileRes = await API.get("/auth/me/");
      setProfile(profileRes.data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  // --- NEW CANCEL TOKEN FUNCTION ---
 const handleCancelToken = async (e) => {
    if (e) e.stopPropagation();
    if (!token || !token.id) return;

    // 1. Ask for confirmation
    if (!window.confirm("Are you sure you want to cancel your queue token?")) {
      return; 
    }

    try {
      // 2. Cancel on the backend
      await API.put(`/queues/cancel/${token.id}/`);
      
      // 3. Update the UI instantly!
      setToken(null); 
      fetchData(); 
      
      // DELETED: alert("Token cancelled successfully.");
      
    } catch (err) {
      console.error(err);
      // Keep the error alert just in case something actually goes wrong
      alert("Could not cancel the token."); 
    }
  };

  // --- NEW CANCEL APPOINTMENT FUNCTION ---
  const handleCancelAppointment = async (appointment_id) => {
  // 1. Confirm with the patient
    if (!window.confirm("Are you sure you want to cancel this appointment?")) {
      return;
    }

    try {
        // 2. Call your Cancel View (Check if your URL matches /appointments/cancel/id/)
      await API.put(`/appointments/cancel/${appointment_id}/`);
    
      // 3. Update the UI instantly by re-fetching data
      fetchData(); 
    
     // No alert needed, the UI will change automatically!
   } catch (err) {
     console.error("Cancellation Error:", err);
     alert("Could not cancel the appointment. Please try again.");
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
      {/* Sidebar */}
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

        {/* Profile Button with Floating Popup */}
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
        {/* Header */}
        <div className="mb-4">
          <h2 className="text-2xl font-bold text-gray-800">
            Welcome back, {username}! 👋
          </h2>
          <p className="text-gray-500 mt-1">Here's your health summary</p>
        </div>

        {/* Connection Status - Always show for a "Live" feel */}
        <div
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold mb-6 shadow-sm border
                      ${connected 
                        ? "bg-green-50 text-green-700 border-green-200" 
                        : "bg-red-50 text-red-700 border-red-200"}
                  `}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${connected ? "bg-green-500 animate-pulse" : "bg-red-500"}`}
          ></span>
          {connected ? "Live Connected" : "Reconnecting..."}
        </div>

        {/* Stats Cards */}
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
                  {token ? token.status : "None"}
                </p>
              </div>
              <span className="text-4xl">🎫</span>
            </div>
          </div>
        </div>

        {/* Active Token Banner */}
        {token && token.status !== 'cancelled' && (
          <div className="bg-gradient-to-r from-blue-800 to-blue-600 text-white rounded-xl p-6 mb-8 shadow-md">
            <div className="flex justify-between items-start mb-4">
               <h3 className="text-lg font-bold">🎫 Active Queue Token</h3>
               <button 
                onClick={handleCancelToken}
                className="bg-red-500 hover:bg-red-600 text-white text-xs px-3 py-1 rounded-lg transition font-semibold"
               >
                 Cancel Token
               </button>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-blue-700 rounded-lg p-4 text-center">
                <p className="text-blue-200 text-xs mb-1">Token Number</p>
                <p className="text-3xl font-bold">{token.token_number}</p>
              </div>
              <div className="bg-blue-700 rounded-lg p-4 text-center">
                <p className="text-blue-200 text-xs mb-1">Status</p>
                <p className="text-2xl font-bold capitalize">{token.status}</p>
              </div>
              <div className="bg-blue-700 rounded-lg p-4 text-center">
                <p className="text-blue-200 text-xs mb-1">Est. Wait Time</p>
                <p className="text-2xl font-bold">{token.ect_minutes} mins</p>
              </div>
            </div>
          </div>
        )}

        {/* Appointments Tab */}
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
                        <p className="text-gray-500 text-sm">
                          📅 {new Date(apt.created_at).toLocaleDateString()}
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

                        {(apt.status === "pending" || apt.status === "confirmed") && (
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

        {/* Prescriptions Tab */}
        {activeTab === "prescriptions" && (
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-6">
              My Prescriptions
            </h3>
            {prescriptions.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-6xl mb-4">💊</p>
                <p className="text-gray-500 text-lg font-semibold">
                  No prescriptions yet
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {prescriptions.map((presc) => (
                  <div
                    key={presc.id}
                    className="border border-gray-100 rounded-xl p-4 hover:shadow-md transition"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="font-semibold text-gray-800">
                          {presc.diagnosis}
                        </p>
                        <p className="text-gray-500 text-sm mt-1">
                          {presc.instructions}
                        </p>
                        <div className="mt-3 space-y-1">
                          {presc.medicines.map((med, index) => (
                            <div
                              key={index}
                              className="bg-blue-50 rounded-lg px-3 py-2 text-sm text-blue-800"
                            >
                              💊 {med.name} {med.dosage} — {med.frequency} for{" "}
                              {med.duration}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="ml-4 text-right">
                        <p className="text-xs text-gray-400">Follow-up</p>
                        <p className="text-sm font-semibold text-gray-700">
                          {presc.follow_up_date || "None"}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Queue Token Tab */}
        {activeTab === "queue" && (
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-6">
              My Queue Token
            </h3>
            {token ? (
              <div className="text-center py-8">
                <div className="bg-blue-50 rounded-xl p-8 max-w-sm mx-auto">
                  <p className="text-blue-800 font-bold text-6xl mb-4">
                    {token.token_number}
                  </p>
                  <p className="text-gray-600 mb-2">
                    Status:{" "}
                    <span className="font-semibold capitalize">
                      {token.status}
                    </span>
                  </p>
                  <p className="text-gray-600 mb-6">
                    Est. Wait:{" "}
                    <span className="font-semibold text-blue-800">
                      {token.ect_minutes} minutes
                    </span>
                  </p>
                  
                </div>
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