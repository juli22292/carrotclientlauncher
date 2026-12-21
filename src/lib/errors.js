export const cleanError = error => String(error?.message || error).replace(/^Error invoking remote method '[^']+': Error: /, '');
