import { useState, useEffect, useRef } from 'react'

// 1. CHANGED: renamed doctorId to 'id' and added 'type'
const useQueueSocket = (id, type = 'queues') => { 
    const [queueData, setQueueData] = useState([])
    const [connected, setConnected] = useState(false)
    const socketRef = useRef(null)
    const reconnectRef = useRef(null)

    useEffect(() => {
        // 2. CHANGED: using 'id' instead of 'doctorId'
        if (!id) return

        if (reconnectRef.current) {
            clearTimeout(reconnectRef.current)
        }

        if (socketRef.current) {
            socketRef.current.onclose = null
            socketRef.current.close()
        }

        const connectWebSocket = () => {
            // 3. EXACT CHANGE: Dynamic URL to handle /queues/ or /notifications/
            const ws = new WebSocket(
                `ws://127.0.0.1:8000/ws/${type}/${id}/`
            )

            ws.onopen = () => {
                console.log(`WebSocket connected to ${type}:`, id)
                setConnected(true)
            }

            ws.onmessage = (event) => {
                const data = JSON.parse(event.data)
                // 4. ADDED: Handlers for both types of messages
                if (data.type === 'queue_update') {
                    setQueueData(data.data)
                } else if (data.type === 'token_notification') {
                    setQueueData(data) // Send the ping to the dashboard
                }
            }

            ws.onclose = () => {
                console.log('WebSocket disconnected:', id)
                setConnected(false)
                reconnectRef.current = setTimeout(connectWebSocket, 3000)
            }

            ws.onerror = (error) => {
                console.error('WebSocket error:', error)
                ws.close()
            }

            socketRef.current = ws
        }

        connectWebSocket()

        return () => {
            if (reconnectRef.current) {
                clearTimeout(reconnectRef.current)
            }
            if (socketRef.current) {
                socketRef.current.onclose = null
                socketRef.current.close()
            }
        }
    }, [id, type]) // 5. CHANGED: dependencies updated

    const requestRefresh = () => {
        if (socketRef.current &&
            socketRef.current.readyState === WebSocket.OPEN) {
            socketRef.current.send(JSON.stringify({
                type: 'refresh'
            }))
        }
    }

    return { queueData, connected, requestRefresh }
}

export default useQueueSocket