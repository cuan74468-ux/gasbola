import {handler} from '../_shared/ai-gateway-http.mjs';
Deno.serve(handler(Deno.env));
