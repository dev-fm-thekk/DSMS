/** Public surface of the auth module. Other modules import ONLY from here. */
export { authRouter } from './auth.routes';
export { registerAuthOpenApi } from './auth.openapi';
export { hashPassword } from './auth.service';
