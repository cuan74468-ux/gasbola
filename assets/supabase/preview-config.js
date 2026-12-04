/* Fail closed until an authorized preview origin and Google provider are verified.
 * Only a publishable key may be inserted here, never secret/service_role.
 * Set redirectTo to the exact preview URL, with no query/hash.
 */
window.GASBOLA_SUPABASE_PREVIEW=Object.freeze({
 enabled:false,
 projectUrl:'https://vtguqdxzexxztocspakr.supabase.co',
 publishableKey:'',
 redirectTo:''
});
