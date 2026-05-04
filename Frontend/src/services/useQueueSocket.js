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

        const connect = () => {
            const ws = new WebSocket(`ws://127.0.0.1:8000/ws/${type}/${identifier}/`);

            ws.onopen = () => {
                console.log(`✅ WebSocket Connected: ${type}/${identifier}`);
                setConnected(true);
            };

            ws.onmessage = (e) => {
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
                setTimeout(connect, 2000); // auto reconnect
            };

            socketRef.current = ws;
        };

        connect();

        return () => {
            if (socketRef.current) socketRef.current.close();
        };
    }, [identifier, type]);

    return { queueData, connected };
};

export default useQueueSocket;