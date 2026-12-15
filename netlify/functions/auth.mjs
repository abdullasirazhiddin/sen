/* Netlify: адрес /api/auth — вход через Google, Facebook и Apple ID (см. ai/auth.mjs). */
import { handleAuth } from '../../ai/auth.mjs';

export default (request, context) => handleAuth(request, process.env, context?.ip || '');
export const config = { path: '/api/auth' };
