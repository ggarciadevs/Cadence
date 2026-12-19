export type UserRole = "PRODUCER" | "ARTIST";

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  displayName: string;
  legalName: string;
  createdAt: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  role: UserRole;
  displayName: string;
  legalName: string;
}

export interface LoginInput {
  email: string;
  password: string;
}
