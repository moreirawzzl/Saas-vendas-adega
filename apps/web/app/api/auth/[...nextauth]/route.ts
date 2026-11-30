import {handlers} from '../../../../auth';
import {authEnabled} from '../../../../lib/db';
export const runtime='nodejs';
export async function GET(request:Request){if(!authEnabled())return new Response('Indisponível',{status:503});return handlers.GET(request as Parameters<typeof handlers.GET>[0])}
export async function POST(request:Request){if(!authEnabled())return new Response('Indisponível',{status:503});return handlers.POST(request as Parameters<typeof handlers.POST>[0])}
