// Chỉ nạp qua node --require khi chạy test. Không đăng ký ở ứng dụng.
// Các test HTTP thật chỉ được truy cập máy cục bộ. Provider dùng test double.
const net = require('node:net')
const local = new Set(['127.0.0.1', '::1', '[::1]', 'localhost'])
for (const key of ['DATABASE_URL', 'DIRECT_DATABASE_URL']) {
  if (process.env[key] && !local.has(new URL(process.env[key]).hostname)) {
    throw new Error(key + ' phải trỏ đến PostgreSQL thử nghiệm cục bộ.')
  }
}
const connect = net.Socket.prototype.connect
net.Socket.prototype.connect = function (...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : args[0]
  const host = typeof options === 'object' ? options.host : args[1]
  if (host && typeof host === 'string' && !local.has(host)) throw new Error('Test offline chặn kết nối bên ngoài.')
  return connect.apply(this, args)
}

const localFetch = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const url = new URL(input.url || input)
  if (!local.has(url.hostname)) throw new Error('Test offline chặn fetch bên ngoài.')
  return localFetch(input, init)
}
