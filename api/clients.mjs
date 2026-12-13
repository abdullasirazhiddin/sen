/* Vercel: адрес /api/clients — база клиентов. Хранилище в Казахстане задаётся в
   Settings → Environment Variables: CLIENTS_FORWARD_URL и CLIENTS_FORWARD_TOKEN (см. ai/clients.mjs). */
import { handleClients } from '../ai/clients.mjs';

const ip = (request) => request.headers.get('x-real-ip') || '';
export const GET = (request) => handleClients(request, process.env);
export const POST = (request) => handleClients(request, process.env, ip(request));
export const DELETE = (request) => handleClients(request, process.env, ip(request));
