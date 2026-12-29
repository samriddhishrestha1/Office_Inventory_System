# Local MySQL setup

The database schema is in `database/schema.sql`. The current application still uses its browser-side demo store; this schema is the first backend migration layer, not yet a drop-in replacement for every screen.

## 1. Install and start MySQL

Install MySQL Community Server (or use XAMPP's MySQL service) and start it. Open MySQL Workbench or the MySQL command-line client.

## 2. Create the database and tables

Run the complete `database/schema.sql` script. It creates the `office_inventory` database and normalized tables for employees, individual user accounts, inventory, issues, returns, maintenance, activity history, settings, and sessions.

## 3. Create a restricted application user

Run this in MySQL, replacing the password with a strong unique value:

```sql
CREATE USER 'office_inventory_app'@'localhost'
  IDENTIFIED BY 'replace_with_a_strong_local_password';
GRANT SELECT, INSERT, UPDATE, DELETE
  ON office_inventory.* TO 'office_inventory_app'@'localhost';
FLUSH PRIVILEGES;
```

Use this restricted account in the application. Do not connect the application using MySQL's root account.

## 4. Configure the app

Copy `.env.example` to `.env.local`, then fill in the local database password and a randomly generated `SESSION_SECRET` (at least 32 random bytes). Keep `.env.local` out of Git. Database credentials must remain server-side and must never use a `VITE_` prefix.

## 5. Employee accounts and privacy

Create one login per employee. Set `users.username` to that employee's unique Employee ID/code, set `employee_id` to the matching row in `employees`, and store only a password hash in `password_hash`. Set `must_change_password = 1` for initial credentials. Never reuse the demo passwords in production.

Every employee-facing query must derive the employee ID from the authenticated server session, for example:

```sql
SELECT i.*, it.name AS item_name
FROM issues AS i
JOIN items AS it ON it.id = i.item_id
WHERE i.employee_id = ?;
```

The parameter must be the employee ID from the verified session, not a value sent by the browser. Administrator and Inventory Officer permissions must also be checked on the server.

## 6. Current integration status

The existing UI uses synchronous reducers and `localStorage`. Connecting this schema safely requires converting those reads and mutations to authenticated server endpoints and updating the UI to load/save asynchronously. Do not delete the old browser data until a tested import has copied the records into MySQL and the new API is active.
