const express = require('express');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const books = require("./booksdb.js");
const regd_users = express.Router();

let users = [];
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

const isValid = (username) => users.some((user) => user.username === username);

const authenticatedUser = (username, password) => {
  const user = users.find((entry) => entry.username === username);
  if (!user || typeof password !== 'string') return false;
  const passwordHash = crypto.scryptSync(password, user.salt, 64);
  return crypto.timingSafeEqual(passwordHash, Buffer.from(user.passwordHash, 'hex'));
}

//only registered users can login
regd_users.post("/login", (req,res) => {
  const { username, password } = req.body || {};
  if (!authenticatedUser(username, password)) {
    return res.status(401).json({ message: 'Invalid username or password' });
  }
  req.session.user = { username };
  const token = jwt.sign({ username }, JWT_SECRET, { expiresIn: '1h' });
  return res.status(200).json({ message: 'Login successful', token });
});

// Add a book review
regd_users.put("/auth/review/:isbn", (req, res) => {
  const { isbn } = req.params;
  const { review } = req.body || {};
  if (!Object.prototype.hasOwnProperty.call(books, isbn)) {
    return res.status(404).json({ message: 'Book not found' });
  }
  if (typeof review !== 'string' || review.trim() === '') {
    return res.status(400).json({ message: 'A non-empty review is required' });
  }
  books[isbn].reviews[req.user.username] = review.trim();
  return res.status(200).json({ message: 'Review saved', review: books[isbn].reviews });
});

regd_users.delete("/auth/review/:isbn", (req, res) => {
  const { isbn } = req.params;
  if (!Object.prototype.hasOwnProperty.call(books, isbn)) {
    return res.status(404).json({ message: 'Book not found' });
  }
  if (!Object.prototype.hasOwnProperty.call(books[isbn].reviews, req.user.username)) {
    return res.status(404).json({ message: 'Review not found' });
  }
  delete books[isbn].reviews[req.user.username];
  return res.status(200).json({ message: 'Review deleted' });
});

module.exports.authenticated = regd_users;
module.exports.isValid = isValid;
module.exports.users = users;
module.exports.JWT_SECRET = JWT_SECRET;
