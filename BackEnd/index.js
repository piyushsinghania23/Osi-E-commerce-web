const express = require('express');
const jwt = require('jsonwebtoken');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(bodyParser.json());

const SECRET = 'your_jwt_secret'; // Change this to a secure secret in production

// In-memory data storage
let users = [];
let items = [
  { id: 1, name: 'Item A', price: 10, category: 'Books' },
  { id: 2, name: 'Item B', price: 20, category: 'Electronics' },
  { id: 3, name: 'Item C', price: 15, category: 'Books' },
];
let carts = {}; // userId -> [{itemId, quantity}]

// Middleware to authenticate JWT token
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).send({ error: 'No token provided' });
  const token = authHeader.split(' ')[1];
  jwt.verify(token, SECRET, (err, decoded) => {
    if (err) return res.status(401).send({ error: 'Invalid token' });
    req.userId = decoded.id;
    next();
  });
}

// Signup API
app.post('/api/signup', (req, res) => {
  const { username, password } = req.body;
  if (users.find(u => u.username === username)) {
    return res.status(400).send({ error: 'User  already exists' });
  }
  const id = users.length + 1;
  users.push({ id, username, password });
  res.send({ message: 'User  created' });
});

// Login API
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = users.find(u => u.username === username && u.password === password);
  if (!user) return res.status(401).send({ error: 'Invalid credentials' });
  const token = jwt.sign({ id: user.id }, SECRET, { expiresIn: '1h' });
  res.send({ token, userId: user.id });
});

// Get items with optional filters
app.get('/api/items', (req, res) => {
  let filtered = items;
  const { priceMin, priceMax, category } = req.query;
  if (priceMin) filtered = filtered.filter(i => i.price >= +priceMin);
  if (priceMax) filtered = filtered.filter(i => i.price <= +priceMax);
  if (category) filtered = filtered.filter(i => i.category === category);
  res.send(filtered);
});

// Add item
app.post('/api/items', (req, res) => {
  const { name, price, category } = req.body;
  const id = items.length ? items[items.length - 1].id + 1 : 1;
  const newItem = { id, name, price, category };
  items.push(newItem);
  res.send(newItem);
});

// Update item
app.put('/api/items/:id', (req, res) => {
  const id = +req.params.id;
  const item = items.find(i => i.id === id);
  if (!item) return res.status(404).send({ error: 'Item not found' });
  const { name, price, category } = req.body;
  if (name) item.name = name;
  if (price) item.price = price;
  if (category) item.category = category;
  res.send(item);
});

// Delete item
app.delete('/api/items/:id', (req, res) => {
  const id = +req.params.id;
  const index = items.findIndex(i => i.id === id);
  if (index === -1) return res.status(404).send({ error: 'Item not found' });
  items.splice(index, 1);
  res.send({ message: 'Deleted' });
});

// Cart APIs (authenticated)
app.get('/api/cart', authenticate, (req, res) => {
  const cart = carts[req.userId] || [];
  res.send(cart);
});

app.post('/api/cart', authenticate, (req, res) => {
  const { itemId, quantity } = req.body;
  if (!itemId || !quantity) return res.status(400).send({ error: 'itemId and quantity required' });
  if (!items.find(i => i.id === itemId)) return res.status(400).send({ error: 'Invalid itemId' });
  if (!carts[req.userId]) carts[req.userId] = [];
  const cart = carts[req.userId];
  const existing = cart.find(c => c.itemId === itemId);
  if (existing) {
    existing.quantity += quantity;
  } else {
    cart.push({ itemId, quantity });
  }
  res.send(cart);
});

app.delete('/api/cart/:itemId', authenticate, (req, res) => {
  const itemId = +req.params.itemId;
  if (!carts[req.userId]) return res.send([]);
  carts[req.userId] = carts[req.userId].filter(c => c.itemId !== itemId);
  res.send(carts[req.userId]);
});

const PORT = 4000;
app.listen(PORT, () => console.log(`Backend running on http://localhost:${PORT}`));