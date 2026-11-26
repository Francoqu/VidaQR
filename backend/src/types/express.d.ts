export interface AuthContext {
  usuarioId: string;
  sesionId: string;
  correo: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export {};
