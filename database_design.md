# Database Design for User Authentication

## 1. User Table (`users`)
This table stores the core user information and credentials.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | UUID / INT | PRIMARY KEY, AUTO_INCREMENT | Unique identifier for the user. |
| `email` | VARCHAR(255) | UNIQUE, NOT NULL | User's email address (used for login). |
| `password_hash` | VARCHAR(255) | NOT NULL | The salted and hashed password. |
| `salt` | VARCHAR(255) | NOT NULL | A unique salt for this user's password. |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date and time of account creation. |
| `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Date and time of last update. |

## 2. Session Tokens Table (`tokens`)
This table manages secure sessions and refresh tokens.

| Column | Type | Constraints | Description |
| --- | --- | --- | --- |
| `id` | UUID | PRIMARY KEY | Unique identifier for the token. |
| `user_id` | UUID / INT | FOREIGN KEY (users.id) | The user this token belongs to. |
| `token_hash` | VARCHAR(255) | UNIQUE, NOT NULL | Hashed version of the token (never store raw tokens). |
| `type` | ENUM | ('access', 'refresh') | The type of token. |
| `expires_at` | TIMESTAMP | NOT NULL | When the token expires. |
| `revoked` | BOOLEAN | DEFAULT FALSE | Whether the token has been manually revoked. |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | When the session started. |

---

## Best Practices for Password Encryption

1.  **Never store plain-text passwords.**
2.  **Use a strong hashing algorithm:** Use `Argon2id` (recommended) or `bcrypt`. Avoid `MD5` or `SHA-1`.
3.  **Unique Salt per User:** Always use a unique, random salt for every user to prevent rainbow table attacks.
4.  **Work Factor (Cost):** Configure the hashing algorithm with a high enough cost factor to make brute-force attacks expensive, but not so high that it degrades server performance.
5.  **Peppering (Optional):** Consider adding a "pepper" (a secret key stored in environment variables, not the database) to the password before hashing for an extra layer of security.

## Secure Session Management

1.  **Use HttpOnly and Secure Cookies:** Store session tokens in `HttpOnly` cookies to prevent XSS attacks and `Secure` cookies to ensure they are only sent over HTTPS.
2.  **SameSite Attribute:** Set `SameSite=Strict` or `SameSite=Lax` to mitigate CSRF attacks.
3.  **Token Rotation:** Implement refresh token rotation (issue a new refresh token every time one is used) to detect and mitigate token theft.
4.  **Short-lived Access Tokens:** Keep access tokens short-lived (e.g., 15 minutes) and use refresh tokens (e.g., 7 days) to maintain the session.
