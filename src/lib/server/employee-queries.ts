import type { RowDataPacket } from "mysql2";
import { getDb } from "./db";
import { requireOwnEmployee, type AuthUser } from "./auth";

export interface EmployeeIssueRow extends RowDataPacket {
  id: string;
  code: string;
  item_id: string;
  item_name: string;
  item_code: string;
  quantity: number;
  issue_date: string;
  expected_return: string | null;
  asset_tag: string | null;
  remarks: string;
  returned_quantity: number;
}

/**
 * Returns only the signed-in employee's issue history.
 * Do not accept employeeId as an argument from the client.
 */
export async function getMyIssuedItems(user: AuthUser | null): Promise<EmployeeIssueRow[]> {
  const employeeId = requireOwnEmployee(user);
  const [rows] = await getDb().execute<EmployeeIssueRow[]>(
    `SELECT i.id, i.code, i.item_id, it.name AS item_name, it.code AS item_code,
            i.quantity, i.issue_date, i.expected_return, i.asset_tag, i.remarks,
            COALESCE(SUM(r.quantity), 0) AS returned_quantity
     FROM issues i
     JOIN items it ON it.id = i.item_id
     LEFT JOIN returns r ON r.issue_id = i.id
     WHERE i.employee_id = ?
     GROUP BY i.id, i.code, i.item_id, it.name, it.code, i.quantity,
              i.issue_date, i.expected_return, i.asset_tag, i.remarks
     ORDER BY i.issue_date DESC, i.code DESC`,
    [employeeId],
  );
  return rows;
}
