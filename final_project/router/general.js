const express = require('express');
const axios = require('axios');
const books = require("./booksdb.js");
const { isValid, users } = require("./auth_users.js");
const crypto = require('crypto');
const public_users = express.Router();

public_users.post("/register", (req,res) => {
  const body = req.body || {};
  const username = typeof body.username === 'string' ? body.username.trim() : body.username;
  const { password } = body;
  if (typeof username !== 'string' || !username.trim() ||
      typeof password !== 'string' || !password) {
    return res.status(400).json({ message: 'Username and password are required' });
  }
  if (isValid(username)) {
    return res.status(409).json({ message: 'Username already exists' });
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');
  users.push({ username, salt, passwordHash });
  return res.status(201).json({ message: 'User successfully registered' });
});

// Get the book list available in the shop
public_users.get('/',function (req, res) {
  return res.status(200).json(books);
});

// Get book details based on ISBN
public_users.get('/isbn/:isbn',function (req, res) {
  const book = books[req.params.isbn];
  if (!book) return res.status(404).json({ message: 'Book not found' });
  return res.status(200).json(book);
 });
  
// Get book details based on author
public_users.get('/author/:author',function (req, res) {
  const author = req.params.author.toLocaleLowerCase();
  const matches = Object.fromEntries(Object.entries(books)
    .filter(([, book]) => book.author.toLocaleLowerCase() === author));
  if (Object.keys(matches).length === 0) {
    return res.status(404).json({ message: 'No books found for author' });
  }
  return res.status(200).json(matches);
});

// Get all books based on title
public_users.get('/title/:title',function (req, res) {
  const title = req.params.title.toLocaleLowerCase();
  const matches = Object.fromEntries(Object.entries(books)
    .filter(([, book]) => book.title.toLocaleLowerCase().includes(title)));
  if (Object.keys(matches).length === 0) {
    return res.status(404).json({ message: 'No books found for title' });
  }
  return res.status(200).json(matches);
});

//  Get book review
public_users.get('/review/:isbn',function (req, res) {
  const book = books[req.params.isbn];
  if (!book) return res.status(404).json({ message: 'Book not found' });
  return res.status(200).json(book.reviews);
});

const getApi = () => axios.create({
  baseURL: process.env.BOOKS_API_URL || 'http://localhost:5000'
});

async function getAllBooks() {
  const response = await getApi().get('/');
  return response.data;
}

async function getBooksByISBN(isbn) {
  const response = await getApi().get(`/isbn/${encodeURIComponent(isbn)}`);
  return response.data;
}

async function getBooksByAuthor(author) {
  const response = await getApi().get(`/author/${encodeURIComponent(author)}`);
  return response.data;
}

async function getBooksByTitle(title) {
  const response = await getApi().get(`/title/${encodeURIComponent(title)}`);
  return response.data;
}

module.exports.general = public_users;
module.exports.getAllBooks = getAllBooks;
module.exports.getBooksByISBN = getBooksByISBN;
module.exports.getBooksByAuthor = getBooksByAuthor;
module.exports.getBooksByTitle = getBooksByTitle;
