# Express Book Reviews API

## Run

From `final_project`, install dependencies and start the API:

```sh
npm install
npm start
```

The server listens on port 5000 by default. Set `PORT`, `JWT_SECRET`, and
`SESSION_SECRET` to configure the server; if the secrets are omitted, random
secrets are generated at startup. Data is held in memory and is reset when the
process restarts.

## Routes

- `GET /` — all books
- `GET /isbn/:isbn`, `GET /author/:author`, `GET /title/:title` — book searches
- `GET /review/:isbn` — reviews for one book
- `POST /register` — JSON `{ "username": "...", "password": "..." }`
- `POST /customer/login` — same JSON credentials; returns a bearer token and
  establishes a session cookie
- `PUT /customer/auth/review/:isbn` — authenticated JSON
  `{ "review": "..." }`
- `DELETE /customer/auth/review/:isbn` — authenticated review deletion

Review changes are scoped to the authenticated username. Send the login token
as `Authorization: Bearer <token>` or use the session cookie. Reviews and user
accounts are in-memory; use persistent storage for deployments that need data
to survive restarts.

`router/general.js` exports `getAllBooks()`, `getBooksByISBN(isbn)`,
`getBooksByAuthor(author)`, and `getBooksByTitle(title)`. These use Axios to
call the API, with `BOOKS_API_URL` available to override its base URL.