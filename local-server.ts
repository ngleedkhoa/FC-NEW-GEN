import express from 'express';
import { createServer as createVite } from 'vite';
import api from './api/index';

const app = express();
app.use('/api', express.raw({ type: '*/*', limit: '2mb' }), async (req, res) => {
  const host = req.headers.host || 'localhost:3000';
  const hasBody = !['GET', 'HEAD', 'DELETE'].includes(req.method) && Buffer.isBuffer(req.body) && req.body.length;
  const r = await api.fetch(new Request(`http://${host}/api${req.url}`, {
    method: req.method,
    headers: req.headers as any,
    body: hasBody ? req.body : undefined,
  }));
  res.status(r.status);
  r.headers.forEach((v, k) => res.setHeader(k, v));
  res.end(Buffer.from(await r.arrayBuffer()));
});
const vite = await createVite({ server: { middlewareMode: true }, appType: 'spa' });
app.use(vite.middlewares);
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`FC NEW GEN chạy tại http://localhost:${port}  (admin: #/admin, mật khẩu local: fcnewgenadmin)`));
