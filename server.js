const express = require('express');
const http = require('http');
const os = require('os');
const path = require('path');
const { Server } = require('socket.io');
require("dotenv").config()

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const ROOM = process.env.ROOM || 'chat-123';
const MAX_CACHE = process.env.MAX_CACHE || 50
const cache = new Map();
let counter = 0;

const list = () => Array.from(cache, ([id, text]) => ({ id, text }));

app.use(express.static(path.join(__dirname, 'public')));

// whole Map in a readable format (plain text so the code stays untouched)
app.get('/cache', (req, res) => {
  let out = '';
  for (const [id, msg] of cache) {
    out += `===== Message #${id} =====\n${msg}\n\n`;
  }
  res.type('text/plain; charset=utf-8').send(out || 'Cache is empty');
});

io.on('connection', (socket) => {
  socket.join(ROOM);

  socket.emit('history', list());

  socket.on('message', (msg) => {
    if (typeof msg !== 'string' || !msg) return;

    const id = ++counter;
    cache.set(id, msg);
    if (cache.size > MAX_CACHE) {
      cache.delete(cache.keys().next().value);
    }

    io.to(ROOM).emit('message', { id, text: msg });
  });

  socket.on('delete', (id) => {
    if (cache.delete(id)) io.to(ROOM).emit('deleted', id);
  });

  socket.on('clear', () => {
    cache.clear();
    io.to(ROOM).emit('cleared');
  });

  socket.on('get-cache', () => {
    socket.emit('cache', list());
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Running on port ${PORT}`);
  try {
    for (const addrs of Object.values(os.networkInterfaces())) {
      for (const i of addrs) {
        if (i.family === 'IPv4' && !i.internal) console.log(`http://${i.address}:${PORT}`);
      }
    }
  } catch {}
});

