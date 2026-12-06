const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../index');
const {
  getAllBooks,
  getBooksByISBN,
  getBooksByAuthor,
  getBooksByTitle
} = require('../router/general');

let server;
let baseUrl;
let token;
let otherToken;

test.before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  process.env.BOOKS_API_URL = baseUrl;
});

test.after(() => new Promise((resolve, reject) => {
  server.close((error) => error ? reject(error) : resolve());
}));

async function request(path, options) {
  const response = await fetch(`${baseUrl}${path}`, options);
  return { status: response.status, body: await response.json() };
}

test('public routes return the starter books and search matches', async () => {
  const books = await getAllBooks();
  assert.equal(Object.keys(books).length, 10);
  assert.equal((await getBooksByISBN('1')).title, 'Things Fall Apart');
  assert.equal(Object.keys(await getBooksByAuthor('Chinua Achebe')).length, 1);
  assert.equal(Object.keys(await getBooksByTitle('pride')).length, 1);
  assert.equal((await request('/isbn/not-a-book')).status, 404);
});

test('authentication protects review mutations and reviews are owner-scoped', async () => {
  assert.equal((await request('/customer/auth/review/1', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ review: 'blocked' })
  })).status, 401);

  assert.equal((await request('/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'test-reader', password: 'secure-password' })
  })).status, 201);
  assert.equal((await request('/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'test-reader', password: 'another-password' })
  })).status, 409);

  const login = await request('/customer/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'test-reader', password: 'secure-password' })
  });
  assert.equal(login.status, 200);
  token = login.body.token;
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
  assert.equal((await request('/customer/auth/review/1', {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({ review: 'first review' })
  })).status, 200);
  assert.deepEqual((await request('/review/1')).body, { 'test-reader': 'first review' });

  assert.equal((await request('/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'other-reader', password: 'other-password' })
  })).status, 201);
  const secondLogin = await request('/customer/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'other-reader', password: 'other-password' })
  });
  otherToken = secondLogin.body.token;
  const otherHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${otherToken}`
  };
  await request('/customer/auth/review/1', {
    method: 'PUT',
    headers: otherHeaders,
    body: JSON.stringify({ review: 'other review' })
  });
  assert.equal((await request('/customer/auth/review/1', {
    method: 'DELETE',
    headers: otherHeaders
  })).status, 200);
  assert.deepEqual((await request('/review/1')).body, { 'test-reader': 'first review' });

  assert.equal((await request('/customer/auth/review/1', {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({ review: 'updated review' })
  })).status, 200);
  assert.deepEqual((await request('/review/1')).body, { 'test-reader': 'updated review' });
  assert.equal((await request('/customer/auth/review/1', {
    method: 'DELETE',
    headers: authHeaders
  })).status, 200);
  assert.deepEqual((await request('/review/1')).body, {});
});

test('concurrent review writes keep each authenticated user separate', async () => {
  const requests = [
    ['test-reader', token, 'parallel-one'],
    ['other-reader', otherToken, 'parallel-two']
  ].map(([username, authToken, review]) => request('/customer/auth/review/2', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`
    },
    body: JSON.stringify({ review })
  }).then((result) => ({ username, review, result })));
  const results = await Promise.all(requests);
  assert.deepEqual(results.map(({ result }) => result.status), [200, 200]);
  assert.deepEqual((await request('/review/2')).body, {
    'test-reader': 'parallel-one',
    'other-reader': 'parallel-two'
  });
});
