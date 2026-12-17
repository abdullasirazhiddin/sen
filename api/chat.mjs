/* Vercel: адрес /api/chat. Ключ — в Settings → Environment Variables → GEMINI_API_KEY. */
import { handleChat } from '../ai/handler.mjs';

export const GET = (request) => handleChat(request, process.env);
export const POST = (request) => handleChat(request, process.env, request.headers.get('x-real-ip') || '');
export const OPTIONS = (request) => handleChat(request, process.env); // запросы с сайта Lupil mind (CORS)
