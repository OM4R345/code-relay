const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const os = require('os');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const ROOM = 'chat-123';
const MAX_CACHE = 50;       // عدد الرسائل المحفوظة (يحذف الأقدم)
const cache = new Map();    // id -> نص الرسالة كما هو
let counter = 0;

// الصفحة تُرسل static
app.use(express.static(path.join(__dirname, 'public')));

// عرض الماب كاملة بتنسيق منظم (نص عادي ليبقى الكود كما هو)
app.get('/cache', (req, res) => {
  let out = '';
  for (const [id, msg] of cache) {
    out += `===== رسالة #${id} =====\n${msg}\n\n`;
  }
  res.type('text/plain; charset=utf-8').send(out || 'الكاش فارغ');
});

io.on('connection', (socket) => {
  socket.join(ROOM);

  // الأجهزة الجديدة تستلم آخر الرسائل
  socket.emit('history', [...cache.values()]);

  socket.on('message', (msg) => {
    if (typeof msg !== 'string' || !msg) return;

    cache.set(++counter, msg);
    if (cache.size > MAX_CACHE) {
      cache.delete(cache.keys().next().value);
    }

    io.to(ROOM).emit('message', msg);
  });

  socket.on('get-cache', () => {
    socket.emit('cache', [...cache.values()]);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Running on port ${PORT}`));
server.listen(PORT, () => {
  console.log(`Running on port ${PORT}`);
  try {
    for (const list of Object.values(os.networkInterfaces())) {
      for (const i of list) {
        if (i.family === 'IPv4' && !i.internal) {
         console.log(`http://${i.address}:${PORT}`);
        }
      }
    }
  } catch {}
});
