import jpeg from 'npm:jpeg-js@0.4.4';
import {handler} from '../_shared/club-gallery-upload.mjs';
Deno.serve(handler(Deno.env,jpeg));
