import { useState, useEffect, useRef } from 'react';

const useQueueSocket = (identifier, type = 'notifications') => {
    const [queueData, setQueueData] = useState([]);
    const [connected, setConnected] = useState(false);
    const socketRef = useRef(null);

    useEffect(() => {
        if (!identifier) {
            setQueueData([]);
            setConnected(false);
            return;
        }

        // Clear queue data when identifier changes to prevent showing stale data
        setQueueData([]);

        let isCurrent = true; // Flag to track if this is the current effect run

        const connect = () => {
            const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:8000/ws';
            const ws = new WebSocket(`${wsUrl}/${type}/${identifier}/`);

            ws.onopen = () => {
                console.log(`✅ WebSocket Connected: ${type}/${identifier}`);
                setConnected(true);
            };

            ws.onmessage = (e) => {
                // Only update state if this is still the current effect run
                if (!isCurrent) return;

                try {
                    const data = JSON.parse(e.data);
                    console.log("📨 Received from WebSocket:", data);

                    if (data.type === 'queue_update') {
                        console.log("🔄 Queue data updated!", data.data);
                        setQueueData(data.data || []);
                    }
                    else if (data.type === 'token_notification') {
                        console.log("🔔 Token notification received");
                        window.dispatchEvent(new Event("syncDashboard"));
                    }
                } catch (err) {
                    console.error("❌ Error parsing message:", err);
                }
            };

            ws.onclose = () => {
                console.log(`❌ Disconnected from ${type}/${identifier}`);
                setConnected(false);
                // Only attempt reconnect if this is still the current effect run
                if (isCurrent) {
                    setTimeout(connect, 2000);
                }
            };

            socketRef.current = ws;
        };

        connect();

        return () => {
            isCurrent = false; // Mark as not current before cleanup
            if (socketRef.current) socketRef.current.close();
        };
    }, [identifier, type]);

    return { queueData, connected };
};

export default useQueueSocket;