# StumblePriz Clean Railway Backend

## Railway
1. Create a GitHub repository and upload this folder.
2. In Railway, create a project and deploy the GitHub repository.
3. Add a PostgreSQL service.
4. Add `JWT_SECRET` as a Railway variable.
5. Railway provides `DATABASE_URL` to the service.
6. Open the generated domain.

## API
POST `/user/create` — `{ "username": "...", "password": "..." }`
POST `/user/login/` — same body
GET `/user/me` — Bearer token
GET `/admin/users` — Bearer token
POST `/admin/users/:id/ban`
POST `/admin/users/:id/unban`
PATCH `/admin/users/:id/currency` — `{ "gems": 100, "coins": 500 }`
