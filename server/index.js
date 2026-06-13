import { WebSocketServer } from 'ws';

const port = process.env.PORT || 8080;
const wss = new WebSocketServer({ port }, () => {
    console.log(`[Signaling Server] Running on port ${port}`);
});

// Rooms dictionary: roomCode -> { host: ws, clients: Map(clientId -> ws) }
const rooms = new Map();

// Helper to clean up client from a room
function removeClientFromRoom(roomCode, clientId, ws) {
    const room = rooms.get(roomCode);
    if (!room) return;

    if (ws.isHost) {
        console.log(`[Signaling Server] Host disconnected from room ${roomCode}. Closing room.`);
        // Notify all clients in the room
        room.clients.forEach((clientWs) => {
            if (clientWs.readyState === 1) {
                clientWs.send(JSON.stringify({ type: 'host-disconnected' }));
            }
        });
        rooms.delete(roomCode);
    } else {
        console.log(`[Signaling Server] Client ${clientId} disconnected from room ${roomCode}`);
        room.clients.delete(clientId);
        
        // Notify host
        if (room.host.readyState === 1) {
            room.host.send(JSON.stringify({ type: 'client-disconnected', clientId }));
        }

        // Notify other clients about player list update
        broadcastPlayerList(roomCode);
    }
}

// Helper to broadcast player list to everyone in a room
function broadcastPlayerList(roomCode) {
    const room = rooms.get(roomCode);
    if (!room) return;

    const list = [];
    // Host
    list.push({ 
        id: 'host', 
        name: 'Player 1 (Host)', 
        color: room.host.playerColor, 
        weaponType: room.host.weaponType 
    });
    
    // Clients
    let idx = 2;
    room.clients.forEach((clientWs, clientId) => {
        list.push({ 
            id: clientId, 
            name: `Player ${idx}`, 
            color: clientWs.playerColor, 
            weaponType: clientWs.weaponType 
        });
        idx++;
    });

    const payload = JSON.stringify({ type: 'player-list', players: list });
    
    if (room.host.readyState === 1) room.host.send(payload);
    room.clients.forEach((clientWs) => {
        if (clientWs.readyState === 1) {
            clientWs.send(payload);
        }
    });
}

// Generate unique player colors: Host is Blue (0x4488cc), clients get others
const colors = [
    0xcc4444, // Red
    0x44cc44, // Green
    0xccaa44, // Yellow
    0xcc44cc, // Magenta
    0x44cccc  // Cyan
];

wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.clientId = null;
    ws.roomCode = null;
    ws.isHost = false;
    ws.playerColor = 0xffffff;
    ws.weaponType = 'sword';

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            
            if (data.type === 'create') {
                let code;
                do {
                    code = Math.random().toString(36).substring(2, 7).toUpperCase();
                } while (rooms.has(code));
                
                ws.roomCode = code;
                ws.isHost = true;
                ws.clientId = 'host';
                ws.playerColor = 0x4488cc; // Host is blue
                ws.weaponType = data.weaponType || 'sword';
                
                rooms.set(code, {
                    host: ws,
                    clients: new Map()
                });
                
                ws.send(JSON.stringify({ type: 'created', code }));
                console.log(`[Signaling Server] Room created: ${code}`);
                broadcastPlayerList(code);
            }
            
            if (data.type === 'join') {
                const code = data.code?.toUpperCase();
                const room = rooms.get(code);
                if (!room) {
                    ws.send(JSON.stringify({ type: 'error', message: 'Místnost nebyla nalezena!' }));
                    return;
                }
                
                if (room.clients.size >= 5) { // Host (1) + Clients (max 5) = 6 players max
                    ws.send(JSON.stringify({ type: 'error', message: 'Místnost je plná!' }));
                    return;
                }
                
                const clientId = Math.random().toString(36).substring(2, 9);
                ws.roomCode = code;
                ws.isHost = false;
                ws.clientId = clientId;
                ws.weaponType = data.weaponType || 'sword';
                
                // Select a color from colors array
                ws.playerColor = colors[room.clients.size % colors.length];
                
                room.clients.set(clientId, ws);
                
                // Confirm join to client
                ws.send(JSON.stringify({
                    type: 'joined',
                    clientId,
                    roomCode: code,
                    color: ws.playerColor
                }));
                
                // Notify host that a new client joined
                if (room.host.readyState === 1) {
                    room.host.send(JSON.stringify({ type: 'client-joined', clientId }));
                }
                
                console.log(`[Signaling Server] Client ${clientId} joined room ${code}`);
                broadcastPlayerList(code);
            }
            
            if (data.type === 'signal') {
                const room = rooms.get(ws.roomCode);
                if (room) {
                    const targetId = data.targetId;
                    const signal = data.signal;
                    
                    if (ws.isHost) {
                        const clientWs = room.clients.get(targetId);
                        if (clientWs && clientWs.readyState === 1) {
                            clientWs.send(JSON.stringify({ type: 'signal', senderId: 'host', signal }));
                        }
                    } else {
                        if (room.host.readyState === 1) {
                            room.host.send(JSON.stringify({ type: 'signal', senderId: ws.clientId, signal }));
                        }
                    }
                }
            }

            if (data.type === 'start-game') {
                if (ws.isHost && ws.roomCode) {
                    const room = rooms.get(ws.roomCode);
                    if (room) {
                        room.clients.forEach((clientWs) => {
                            if (clientWs.readyState === 1) {
                                clientWs.send(JSON.stringify({ type: 'game-started' }));
                            }
                        });
                        ws.send(JSON.stringify({ type: 'game-started' }));
                        console.log(`[Signaling Server] Game started in room ${ws.roomCode}`);
                    }
                }
            }
        } catch (e) {
            console.error('[Signaling Server] Error processing message:', e);
        }
    });

    ws.on('close', () => {
        if (ws.roomCode) {
            removeClientFromRoom(ws.roomCode, ws.clientId, ws);
        }
    });
});
