import React, { useState, useEffect } from 'react';
import { toast, Toaster } from 'react-hot-toast';
import API from '../services/api';

const NotificationBell = ({ userId }) => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  // 1. Fetch History on Mount
  useEffect(() => {
    if (userId && userId !== "undefined") {
      fetchNotifications();
    }
  }, [userId]);

  const fetchNotifications = async () => {
    try {
      const response = await API.get('/notifications/');
      setNotifications(response.data);
      setUnreadCount(response.data.filter(n => !n.is_read).length);
    } catch (err) {
      console.error("Failed to fetch notifications", err);
    }
  };

  // NEW: Request Browser Permission for Push Notifications
  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  // 2. SINGLE WebSocket Listener
  useEffect(() => {
    if (!userId || userId === "undefined") return;

    const socket = new WebSocket(`ws://127.0.0.1:8000/ws/notifications/${userId}/`);

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'send_notification') {
        setNotifications(prev => [data, ...prev]);
        setUnreadCount(prev => prev + 1);

        // A. TRIGGER TOAST (EXISTING)
        toast.success(
          <div className="flex flex-col">
            <span className="font-bold">{data.title}</span>
            <span className="text-sm">{data.message}</span>
          </div>,
          { duration: 5000, position: 'top-right' }
        );

        // B. NEW: TRIGGER BROWSER PUSH (For background alerts)
        if (Notification.permission === "granted") {
          new Notification(data.title, {
            body: data.message,
            icon: "/favicon.ico" 
          });
        }

        // C. NEW: TRIGGER GLOBAL SYNC
        // This tells the PatientDashboard to call fetchData()
        window.dispatchEvent(new Event("syncDashboard"));
      }
    };

    socket.onopen = () => console.log("Notification WebSocket Connected ✅");
    socket.onerror = (err) => console.error("WebSocket Error:", err);

    return () => {
      console.log("Closing Notification WebSocket");
      socket.close();
    };
  }, [userId]);

  // 3. Click Outside Handler
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (isOpen && !event.target.closest(".notification-wrapper")) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleToggle = async () => {
    if (isOpen && unreadCount > 0) {
      try {
        await API.post('/notifications/mark-read/');
        setUnreadCount(0);
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      } catch (err) {
        console.error(err);
      }
    }
    setIsOpen(!isOpen);
  };

  if (!userId) return null;

  return (
    <div className="relative notification-wrapper">
      <Toaster /> 
      
      <button 
        onClick={handleToggle}
        className="relative p-2 text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
      >
        <span className="text-2xl">🔔</span>
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl border border-gray-200 bg-white shadow-2xl z-50 overflow-hidden">
          <div className="bg-gray-50 p-3 border-b font-bold text-gray-700">
            Notifications
          </div>
          <div className="max-h-96 overflow-y-auto">
            {notifications.filter(n => !n.is_read).length === 0 ? (
              <div className="p-6 text-center text-sm text-gray-400">No new notifications</div>
            ) : (
              notifications
                .filter(n => !n.is_read)
                .map((n, i) => (
                  <div key={i} className="border-b p-4 hover:bg-gray-50 transition-colors bg-blue-50/50">
                    <h4 className="text-sm font-bold text-gray-800">{n.title}</h4>
                    <p className="text-xs text-gray-600 mt-1">{n.message}</p>
                    <span className="text-[10px] text-gray-400 mt-2 block">
                      {n.created_at 
                        ? new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                        : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      }
                    </span>
                  </div>
                ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;