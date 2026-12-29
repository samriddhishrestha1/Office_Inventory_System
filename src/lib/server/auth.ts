import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { getDb } from "./db";
import type { RowDataPacket, ResultSetHeader } from "mysql2";

export type AppRole = "Administrator" | "Inventory Officer" | "Employee";
export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: AppRole;
  employeeId: string | null;
  mustChangePassword: boolean;
}

interface UserRow extends RowDataPacket {
  id: string;
  username: string;
  password_hash: string;
  name: string;
  role: AppRole;
  employee_id: string | null;
  must_change_password: number;
}

interface SessionRow extends RowDataPacket {
  id: string;
  user_id: string;
  expires_at: Date;
  username: string;
  name: string;
  role: AppRole;
  employee_id: string | null;
  must_change_password: number;
}

const SESSION_DAYS = 7;
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function toAuthUser(row: Pick<UserRow, "id" | "username" | "name" | "role" | "employee_id" | "must_change_password">): AuthUser {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role,
    employeeId: row.employee_id,
    mustChangePassword: Boolean(row.must_change_password),
  };
}

/** Authenticate an individual Employee ID/username and password. */
export async function authenticate(username: string, password: string): Promise<{ user: AuthUser; token: string } | null> {
  const [rows] = await getDb().execute<UserRow[]>(
    `SELECT id, username, password_hash, name, role, employee_id, must_change_password
     FROM users WHERE username = ? AND is_active = 1 LIMIT 1`,
    [username.trim()],
  );
  const row = rows[0];
  if (!row || !(await bcrypt.compare(password, row.password_hash))) return null;
  if (row.role === "Employee" && !row.employee_id) return null;

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await getDb().execute<ResultSetHeader>(
    "INSERT INTO user_sessions (id, user_id, expires_at) VALUES (?, ?, ?)",
    [hashToken(token), row.id, expiresAt],
  );
  return { user: toAuthUser(row), token };
}

/** Resolve a session token from a secure HttpOnly cookie. */
export async function getSessionUser(token: string | undefined): Promise<AuthUser | null> {
  if (!token) return null;
  const [rows] = await getDb().execute<SessionRow[]>(
    `SELECT s.id, s.user_id, s.expires_at, u.username, u.name, u.role, u.employee_id, u.must_change_password
     FROM user_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.expires_at > UTC_TIMESTAMP() AND u.is_active = 1 LIMIT 1`,
    [hashToken(token)],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.user_id,
    username: row.username,
    name: row.name,
    role: row.role,
    employeeId: row.employee_id,
    mustChangePassword: Boolean(row.must_change_password),
  };
}

export async function destroySession(token: string | undefined): Promise<void> {
  if (!token) return;
  await getDb().execute("DELETE FROM user_sessions WHERE id = ?", [hashToken(token)]);
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
  if (newPassword.length < 10) throw new Error("New password must contain at least 10 characters");
  const [rows] = await getDb().execute<UserRow[]>(
    "SELECT id, username, password_hash, name, role, employee_id, must_change_password FROM users WHERE id = ? AND is_active = 1 LIMIT 1",
    [userId],
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
    throw new Error("Current password is incorrect");
  }
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await getDb().execute(
    "UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?",
    [passwordHash, userId],
  );
  await getDb().execute("DELETE FROM user_sessions WHERE user_id = ?", [userId]);
}

export function requireRole(user: AuthUser | null, allowed: AppRole[]): AuthUser {
  if (!user) throw new Error("Authentication required");
  if (!allowed.includes(user.role)) throw new Error("You do not have permission to perform this action");
  return user;
}

/** Use only the employee ID obtained from the verified session. */
export function requireOwnEmployee(user: AuthUser | null): string {
  if (!user) throw new Error("Authentication required");
  if (user.role !== "Employee" || !user.employeeId) throw new Error("Employee account required");
  return user.employeeId;
}
