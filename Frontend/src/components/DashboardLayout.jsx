import { useState } from 'react';
import NotificationBell from './NotificationBell';

function DashboardLayout({ 
    children, 
    role = 'doctor', 
    profile,
    sidebarContent 
}) {
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // Role-based color mapping
    const theme = {
        doctor: {
            sidebar: 'bg-emerald-900',
            accent: 'emerald',
            mobileBar: 'bg-emerald-900'
        },
        receptionist: {
            sidebar: 'bg-purple-900',
            accent: 'purple',
            mobileBar: 'bg-purple-900'
        },
        patient: {
            sidebar: 'bg-blue-900',
            accent: 'blue',
            mobileBar: 'bg-blue-900'
        }
    };

    const currentTheme = theme[role] || theme.doctor;

    return (
        <div className="min-h-screen bg-gray-50 flex">
            {/* Sidebar */}
            <div className={`w-64 ${currentTheme.sidebar} text-white flex flex-col min-h-screen fixed md:static z-50 transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
                {sidebarContent}
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* Mobile Top Bar */}
                <div className={`md:hidden ${currentTheme.mobileBar} text-white p-4 flex items-center justify-between sticky top-0 z-40 shadow-sm`}>
                    <div className="flex items-center gap-3">
                        <button 
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            className="text-3xl focus:outline-none active:scale-95"
                        >
                            ☰
                        </button>
                        <h1 className="text-lg font-bold">Smart Clinic</h1>
                    </div>
                    {profile?.id && <NotificationBell userId={profile.id} />}
                </div>

                {/* Main Scrollable Content */}
                <div className="flex-1 p-4 md:p-8 overflow-auto">
                    {children}
                </div>
            </div>

            {/* Mobile Overlay */}
            {sidebarOpen && (
                <div 
                    className="fixed inset-0 bg-black/50 z-40 md:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}
        </div>
    );
}

export default DashboardLayout;