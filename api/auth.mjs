/* Vercel: адрес /api/auth — вход через Google (Facebook и Apple ID выключены).
   Ключи задаются в Settings → Environment Variables: AUTH_SECRET, GOOGLE_CLIENT_ID,
   FACEBOOK_APP_ID, FACEBOOK_APP_SECRET, APPLE_CLIENT_ID (см. ai/auth.mjs). */
import { handleAuth } from '../ai/auth.mjs';

const ip = (request) => request.headers.get('x-real-ip') || '';
export const GET = (request) => handleAuth(request, process.env);
export const POST = (request) => handleAuth(request, process.env, ip(request));
export const OPTIONS = (request) => handleAuth(request, process.env); // запросы с сайта Lupil mind (CORS)
