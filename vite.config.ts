import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Khi chạy `npm run dev`, phục vụ /api/* bằng chính file api/index.ts (trên Vercel thì dùng serverless function). */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use('/api', async (req: any, res: any) => {
        try {
          const mod: any = await server.ssrLoadModule('/api/index.ts');
          const chunks: Buffer[] = [];
          for await (const c of req) chunks.push(c as Buffer);
          const body = Buffer.concat(chunks);
          const noBody = ['GET', 'HEAD', 'DELETE'].includes(req.method) || !body.length;
          const r: Response = await mod.default.fetch(new Request(`http://${req.headers.host}/api${req.url}`, {
            method: req.method, headers: req.headers, body: noBody ? undefined : body,
          }));
          res.statusCode = r.status;
          r.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await r.arrayBuffer()));
        } catch (e: any) {
          res.statusCode = 500; res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: String(e?.message || e) }));
        }
      });
    },
  };
}

export default defineConfig({ plugins: [react(), tailwindcss(), devApi()] });
