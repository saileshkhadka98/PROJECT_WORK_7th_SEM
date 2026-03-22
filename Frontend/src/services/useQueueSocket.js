import { useState, useEffect, useRef } from 'react'

const useQueueSocket = (doctorId) => {
    const [queueData, setQueueData] = useState([])
    const [connected, setConnected] = useState(false)
    const socketRef = useRef(null)

    useEffect(() => {
        if (!doctorId) return

        const connectWebSocket = () => {
            const ws = new WebSocket(
                `ws://127.0.0.1:8000/ws/queues/${doctorId}/`
            )

            ws.onopen = () => {
                console.log('WebSocket connected')
                setConnected(true)
            }

            ws.onmessage = (event) => {
                const data = JSON.parse(event.data)
                if (data.type === 'queue_update') {
                    setQueueData(data.data)
                }
            }

            ws.onclose = () => {
                console.log('WebSocket disconnected')
                setConnected(false)
                setTimeout(connectWebSocket, 3000)
            }

            ws.onerror = (error) => {
                console.error('WebSocket error:', error)
                ws.close()
            }

            socketRef.current = ws
        }

        connectWebSocket()

        return () => {
            if (socketRef.current) {
                socketRef.current.close()
            }
        }
    }, [doctorId])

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