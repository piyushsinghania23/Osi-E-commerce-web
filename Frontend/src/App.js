import React, { useState, useEffect } from 'react';

const API = 'http://localhost:4000/api';

function App() {
  const [items, setItems] = useState([]);
  const [filters, setFilters] = useState({ priceMin: '', priceMax: '', category: '' });
  const [cart, setCart] = useState([]);
  const [authForm, setAuthForm] = useState({ username: '', password: '' });
  const [signupMode, setSignupMode] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [token, setToken] = useState(localStorage.getItem('token') || '');

  // Load cart from localStorage
  useEffect(() => {
    const savedCart = localStorage.getItem('cart');
    if (savedCart) setCart(JSON.parse(savedCart));
  }, []);

  // Save cart to localStorage on change
  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify(cart));
  }, [cart]);

  // Fetch items with filters
  useEffect(() => {
    let url = new URL(API + '/items');
    Object.entries(filters).forEach(([k, v]) => {
      if (v) url.searchParams.append(k, v);
    });
    fetch(url)
      .then(res => res.json())
      .then(setItems);
  }, [filters]);

  // Sync cart with backend after login
  useEffect(() => {
    if (token) {
      fetch(API + '/cart', { headers: { Authorization: 'Bearer ' + token } })
        .then(res => res.json())
        .then(serverCart => {
          setCart(prevCart => {
            const merged = [...serverCart];
            prevCart.forEach(localItem => {
              const found = merged.find(i => i.itemId === localItem.itemId);
              if (found) {
                found.quantity = Math.max(found.quantity, localItem.quantity);
              } else {
                merged.push(localItem);
              }
            });
            // push merged cart to server
            merged.forEach(({ itemId, quantity }) => {
              fetch(API + '/cart', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
                body: JSON.stringify({ itemId, quantity }),
              });
            });
            return merged;
          });
        });
    }
  }, [token]);

  function login() {
    fetch(API + (signupMode ? '/signup' : '/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(authForm),
    })
      .then(res => res.json())
      .then(data => {
        if (data.token) {
          setToken(data.token);
          setIsLoggedIn(true);
          localStorage.setItem('token', data.token);
          localStorage.setItem('userId', data.userId); // still stored, but no state
        } else if (data.message) {
          alert(data.message);
          if (signupMode) setSignupMode(false);
        } else if (data.error) {
          alert(data.error);
        }
      });
  }

  function logout() {
    setToken('');
    setIsLoggedIn(false);
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
  }

  function addToCart(itemId) {
    const existing = cart.find(c => c.itemId === itemId);
    if (existing) {
      setCart(cart.map(c => c.itemId === itemId ? { ...c, quantity: c.quantity + 1 } : c));
    } else {
      setCart([...cart, { itemId, quantity: 1 }]);
    }
    if (token) {
      fetch(API + '/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ itemId, quantity: 1 }),
      });
    }
  }

  function removeFromCart(itemId) {
    setCart(cart.filter(c => c.itemId !== itemId));
    if (token) {
      fetch(API + '/cart/' + itemId, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + token },
      });
    }
  }

  const totalCartQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartItemsDetailed = cart.map(({ itemId, quantity }) => {
    const item = items.find(i => i.id === itemId) || { name: 'Unknown', price: 0 };
    return { ...item, quantity };
  });

  const totalPrice = cartItemsDetailed.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (!isLoggedIn) {
    return (
      <div style={{ maxWidth: 400, margin: 'auto', padding: 20 }}>
        <h2>{signupMode ? 'Sign Up' : 'Login'}</h2>
        <input
          type="text"
          placeholder="Username"
          value={authForm.username}
          onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })}
          style={{ display: 'block', marginBottom: 10, width: '100%' }}
        />
        <input
          type="password"
          placeholder="Password"
          value={authForm.password}
          onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
          style={{ display: 'block', marginBottom: 10, width: '100%' }}
        />
        <button onClick={login} style={{ marginRight: 10 }}>
          {signupMode ? 'Sign Up' : 'Login'}
        </button>
        <button onClick={() => setSignupMode(!signupMode)}>
          {signupMode ? 'Back to Login' : 'Sign Up'}
        </button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 800, margin: 'auto', padding: 20 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
        <h1>E-Commerce App</h1>
        <button onClick={logout}>Logout</button>
      </header>

      <section style={{ marginBottom: 20 }}>
        <h3>Filters</h3>
        <label>
          Min Price:{' '}
          <input
            type="number"
            value={filters.priceMin}
            onChange={(e) => setFilters({ ...filters, priceMin: e.target.value })}
          />
        </label>{' '}
        <label>
          Max Price:{' '}
          <input
            type="number"
            value={filters.priceMax}
            onChange={(e) => setFilters({ ...filters, priceMax: e.target.value })}
          />
        </label>{' '}
        <label>
          Category:{' '}
          <input
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
          />
        </label>{' '}
        <button onClick={() => setFilters({ priceMin: '', priceMax: '', category: '' })}>
          Clear Filters
        </button>
      </section>

      <section style={{ marginBottom: 20 }}>
        <h3>Items</h3>
        <ul>
          {items.map(item => (
            <li key={item.id} style={{ marginBottom: 10 }}>
              {item.name} - ${item.price} ({item.category}){' '}
              <button onClick={() => addToCart(item.id)}>Add to Cart</button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3>Cart ({totalCartQuantity} items)</h3>
        {cartItemsDetailed.length === 0 && <p>Cart is empty</p>}
        <ul>
          {cartItemsDetailed.map(item => (
            <li key={item.id} style={{ marginBottom: 10 }}>
              {item.name} - ${item.price} x {item.quantity} = ${item.price * item.quantity}{' '}
              <button onClick={() => removeFromCart(item.id)}>Remove</button>
            </li>
          ))}
        </ul>
        <h4>Total Price: ${totalPrice}</h4>
      </section>
    </div>
  );
}

export default App;
