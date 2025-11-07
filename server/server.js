const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const RoomManager = require('./rooms');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, '..', 'client')));

const rooms = new RoomManager();

io.on('connection', (socket) => {
  console.log('socket connected', socket.id);

  const room = rooms.getDefaultRoom();
  room.addClient(socket);

  socket.emit('initState', { strokes: room.getStrokes(), userCount: room.countClients() });
  io.to(room.name).emit('userCount', room.countClients());

  socket.on('cursor', (pos) => {
    socket.to(room.name).emit('cursor', { clientId: socket.id, pos });
  });

  socket.on('stroke.partial', (payload) => {
    socket.to(room.name).emit('stroke.partial', Object.assign({}, payload, { owner: socket.id }));
  });

  socket.on('stroke.commit', (payload) => {
    const stroke = room.commitStroke(Object.assign({}, payload, { owner: socket.id }));
    io.to(room.name).emit('stroke.commit', stroke);
  });

  socket.on('undo', ()=>{
    const removed = room.undo();
    if (removed) {
      io.to(room.name).emit('remove', { id: removed.id });
    }
  });

  socket.on('redo', ()=>{
    const redone = room.redo();
    if (redone) {
      io.to(room.name).emit('stroke.commit', redone);
    }
  });

  socket.on('disconnect', () => {
    console.log('disconnect', socket.id);
    room.removeClient(socket);
    io.to(room.name).emit('userCount', room.countClients());
    io.to(room.name).emit('client.disconnect', socket.id);
  });
});

server.listen(PORT, ()=> console.log('Server listening on', PORT));
