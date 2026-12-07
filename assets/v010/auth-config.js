/* Legacy deployment URL only. Never credentials. Canonical mode must not initialize this transport. */
'use strict';
if(window.GASBOLA_RELEASE_POLICY?.supabaseOnly===false&&typeof window.GASBOLA_RELEASE_GATE?.ready==='function'){
 window.GASBOLA_AUTH_ENDPOINT='https://script.google.com/macros/s/AKfycbzw9aayQNWSKjpevmkx9JhFXM7y3xEpsXKovjzJQzMk2DQIKhafbVBaY-eqPUyc_MqH/exec';
}else{
 window.GASBOLA_AUTH_ENDPOINT=undefined;
}
