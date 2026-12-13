/* Netlify: адрес /api/chat. Ключ — в Site configuration → Environment variables → GEMINI_API_KEY. */
import { handleChat } from '../../ai/handler.mjs';

export default (request, context) => handleChat(request, process.env, context?.ip || '');
export const config = { path: '/api/chat' };
