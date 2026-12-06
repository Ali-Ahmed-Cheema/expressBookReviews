const express = require('express');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const session = require('express-session')
const auth_users = require('./router/auth_users.js');
const customer_routes = auth_users.authenticated;
const genl_routes = require('./router/general.js').general;

const app = express();
const JWT_SECRET = auth_users.JWT_SECRET;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

app.use(express.json());

app.use("/customer", session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false
}));

app.use("/customer/auth", function auth(req, res, next) {
  const authorization = req.get('Authorization');
  if (authorization && authorization.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(authorization.slice(7), JWT_SECRET);
    } catch (error) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
  } else if (req.session.user) {
    req.user = req.session.user;
  } else {
    return res.status(401).json({ message: 'Authentication required' });
  }
  next();
});

app.use("/customer", customer_routes);
app.use("/", genl_routes);

const PORT = process.env.PORT || 5000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));
}

module.exports = app;
