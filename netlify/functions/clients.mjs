/* Netlify: адрес /api/clients — база клиентов (см. ai/clients.mjs). */
import { handleClients } from '../../ai/clients.mjs';

export default (request, context) => handleClients(request, process.env, context?.ip || '');
export const config = { path: '/api/clients' };
